using System.Text.Json;

namespace Rove.Api;

public record ServiceCheck(string Name, string Status, string Detail);

public class ServiceHealth(HttpClient http, IConfiguration config)
{
    public Task<ServiceCheck[]> CheckAsync(CancellationToken ct) => Task.WhenAll(
        CheckGroqAsync(ct),
        ProbeAsync("Resend", "https://api.resend.com/domains?limit=1", config["RESEND_API_KEY"], ct));

    private async Task<ServiceCheck> CheckGroqAsync(CancellationToken ct)
    {
        var url = (config["Groq:BaseUrl"] ?? "https://api.groq.com/openai/v1/").TrimEnd('/') + "/models";
        ServiceCheck result = new("Groq", "Unavailable", "No API key is configured.");
        foreach (var name in GroqClient.KeyNames)
        {
            if (string.IsNullOrWhiteSpace(config[name])) continue;
            result = await ProbeAsync("Groq", url, config[name], ct);
            if (result.Status != "Rate limited") break;
        }
        return result;
    }

    private async Task<ServiceCheck> ProbeAsync(string name, string url, string? key, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(key)) return new(name, "Unavailable", "No API key is configured.");
        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Get, url);
            request.Headers.Authorization = new("Bearer", key.Trim());
            using var response = await http.SendAsync(request, HttpCompletionOption.ResponseContentRead, ct);
            var code = (int)response.StatusCode;
            if (response.IsSuccessStatusCode && name == "Groq")
            {
                var body = await response.Content.ReadFromJsonAsync<JsonElement>(ct);
                var model = config["Groq:Model"];
                if (!body.TryGetProperty("data", out var models) || models.ValueKind != JsonValueKind.Array)
                    return new(name, "Unavailable", "Unexpected model-list response.");
                var available = models.EnumerateArray().Any(m => m.TryGetProperty("id", out var id) && id.GetString() == model);
                return available ? new(name, "Available", $"Planning model {model} is listed for this key.")
                    : new(name, "Unavailable", $"Configured planning model {model} is missing from this key’s model list.");
            }
            if (response.IsSuccessStatusCode)
                return new(name, "Available", $"HTTP {code} · Authenticated domain lookup succeeded.");
            return code switch
            {
                401 => new(name, "Unavailable", "HTTP 401 · Provider rejected the configured credential."),
                403 => new(name, "Permission denied", "HTTP 403 · Provider reachable. The key lacks access to this lookup."),
                429 => new(name, "Rate limited", "HTTP 429 · Provider rate limit reached."),
                _ => new(name, "Unavailable", $"HTTP {code} · Provider rejected the lookup or encountered an error.")
            };
        }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested)
        {
            return new(name, "Timed out", "Provider did not respond within five seconds.");
        }
        catch (JsonException)
        {
            return new(name, "Unavailable", "Provider returned invalid JSON.");
        }
        catch (HttpRequestException ex)
        {
            return new(name, "Unavailable", $"Connection failed · {ex.HttpRequestError}.");
        }
    }
}
