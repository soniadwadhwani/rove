using System.Net.Http.Json;
using System.Net.Mail;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace Rove.Api;

// Reads the supported destinations once at start-up. Read-only afterwards (no database).
public class DestinationStore
{
    public IReadOnlyList<Destination> All { get; }

    public DestinationStore(IWebHostEnvironment env)
    {
        var json = File.ReadAllText(Path.Combine(env.ContentRootPath, "Data", "destinations.json"));
        All = JsonSerializer.Deserialize<List<Destination>>(json, Json.Web)!;
    }

    public Destination? Find(string? id) => All.FirstOrDefault(d => d.Id == id);

    // Autocomplete: match on name or country.
    public IEnumerable<Destination> Search(string q) =>
        All.Where(d => $"{d.Name} {d.Country}".Contains(q, StringComparison.OrdinalIgnoreCase)).Take(6);
}

// Talks to Groq (OpenAI-compatible API). The key stays on the server.
// Returns null on ANY problem (no key, timeout, bad JSON) so callers can use the rules-only fallback.
public class GroqClient(HttpClient http, IConfiguration config, ILogger<GroqClient> log)
{
    internal static readonly string[] KeyNames = ["GROQ_API_KEY", "GROQ_API_KEY_BACKUP1", "GROQ_API_KEY_BACKUP2", "GROQ_API_KEY_BACKUP3"];

    public async Task<T?> AskAsync<T>(string system, string user, CancellationToken ct) where T : class
    {
        var keys = KeyNames.Select(name => config[name]?.Trim())
            .Where(key => !string.IsNullOrEmpty(key)).Distinct(StringComparer.Ordinal);

        try
        {
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
            timeout.CancelAfter(TimeSpan.FromSeconds(config.GetValue("Groq:TimeoutSeconds", 20)));

            foreach (var key in keys)
            {
                using var req = new HttpRequestMessage(HttpMethod.Post, "chat/completions")
                {
                    Content = JsonContent.Create(new
                    {
                        model = config["Groq:Model"],
                        temperature = 0.7,
                        response_format = new { type = "json_object" }, // forces valid JSON text
                        messages = new object[]
                        {
                            new { role = "system", content = system },
                            new { role = "user", content = user }
                        }
                    })
                };
                req.Headers.Authorization = new("Bearer", key);

                using var res = await http.SendAsync(req, timeout.Token);
                if (res.StatusCode == System.Net.HttpStatusCode.TooManyRequests) continue;
                res.EnsureSuccessStatusCode();

                var body = await res.Content.ReadFromJsonAsync<JsonElement>(timeout.Token);
                var text = body.GetProperty("choices")[0].GetProperty("message").GetProperty("content").GetString();
                return JsonSerializer.Deserialize<T>(text!, Json.Web);
            }
            return null;
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException
                                      or KeyNotFoundException or InvalidOperationException or ArgumentNullException)
        {
            log.LogWarning(ex, "Groq call failed, using fallback");
            return null;
        }
    }
}

// Sends enquiries to the Rove team through Resend. The key stays on the server.
public class EmailSender(HttpClient http, IConfiguration config)
{
    public async Task<bool> SendAsync(EnquiryRequest e)
    {
        var key = config["RESEND_API_KEY"];
        var to = config["ENQUIRY_TO_EMAIL"];
        if (string.IsNullOrWhiteSpace(key) || string.IsNullOrWhiteSpace(to)) return false;

        var kind = e.Itinerary is null ? "Contact" : "Booking";
        var text = $"Name: {e.Name}\nEmail: {e.Email}\n\nNotes:\n{e.Notes}\n\n{e.Itinerary}";

        try
        {
            using var req = new HttpRequestMessage(HttpMethod.Post, "https://api.resend.com/emails")
            {
                Content = JsonContent.Create(new
                {
                    from = "Rove <onboarding@resend.dev>", // Resend's test sender
                    to = new[] { to },
                    reply_to = e.Email,                    // so the team can reply straight to the traveller
                    subject = $"{kind} enquiry from {e.Name}",
                    text
                })
            };
            req.Headers.Authorization = new("Bearer", key);
            using var res = await http.SendAsync(req);
            return res.IsSuccessStatusCode;
        }
        catch (Exception ex) when (ex is HttpRequestException or OperationCanceledException)
        {
            return false;
        }
    }
}

// Same rules as the Angular form (spec section 7.1). The server re-checks because the browser can be bypassed.
public static partial class EnquiryRules
{
    [GeneratedRegex(@"^[\p{L} \-]{2,60}$")]
    private static partial Regex NameRule();

    public static string? Validate(EnquiryRequest e)
    {
        if (!NameRule().IsMatch(e.Name ?? "")) return "Name must be 2 to 60 letters, spaces or hyphens.";
        if (!MailAddress.TryCreate(e.Email, out var mail) || mail.Address != e.Email) return "Enter a valid email address.";
        if ((e.Notes?.Length ?? 0) > 500) return "Notes can be at most 500 characters.";
        if (!e.Consent) return "Please agree to be contacted about this enquiry.";
        if ((e.Itinerary?.Length ?? 0) > 10000) return "The itinerary summary is too long.";
        return null;
    }
}
