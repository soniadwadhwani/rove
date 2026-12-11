using System.Threading.RateLimiting;
using Rove.Api;

// Load keys from the nearest .env.local (the project root) into environment variables,
// BEFORE the app starts, so IConfiguration can read GROQ_API_KEY etc.
LoadEnvFile();

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddOutputCache();
builder.Services.AddHttpClient<ServiceHealth>(client => client.Timeout = TimeSpan.FromSeconds(5));
builder.Services.AddSingleton<DestinationStore>();
builder.Services.AddSingleton<TripPlanner>();
builder.Services.AddHttpClient<GroqClient>(c =>
    c.BaseAddress = new Uri(builder.Configuration["Groq:BaseUrl"] ?? "https://api.groq.com/openai/v1/"));
builder.Services.AddHttpClient<EmailSender>(c => c.Timeout = TimeSpan.FromSeconds(8));

// Only the Angular app may call this API from a browser.
var origins = builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? [];
builder.Services.AddCors(o => o.AddDefaultPolicy(p => p.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod()));

// FR-15: limit AI requests per IP per hour.
var perHour = builder.Configuration.GetValue("RateLimitPerHour", 10);
builder.Services.AddRateLimiter(o =>
{
    o.AddPolicy("ai", ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "local",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = perHour, Window = TimeSpan.FromHours(1) }));
    o.OnRejected = async (ctx, ct) =>
    {
        ctx.HttpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;
        await ctx.HttpContext.Response.WriteAsJsonAsync(
            new { error = "You've planned a lot of trips! Please try again a little later." }, ct);
    };
});

var app = builder.Build();
app.UseCors();
app.UseRateLimiter();

app.UseOutputCache();
app.MapGet("/health", (IWebHostEnvironment env) =>
    Results.File(Path.Combine(env.WebRootPath, "health.html"), "text/html; charset=utf-8"));
app.MapGet("/api/health", async (ServiceHealth health, CancellationToken ct) =>
    Results.Ok(new { checkedAt = DateTimeOffset.UtcNow, services = await health.CheckAsync(ct) }))
    .CacheOutput(policy => policy.Expire(TimeSpan.FromSeconds(15)));

// Autocomplete for "A specific place" (FR-02).
app.MapGet("/api/destinations", (string? q, DestinationStore store) =>
    q is { Length: >= 2 } ? store.Search(q) : []);

// 3 to 4 place suggestions that fit the budget.
app.MapPost("/api/suggestions", async (TripRequest body, TripPlanner planner, DestinationStore store, CancellationToken ct) =>
{
    var r = planner.Normalize(body);
    if (r.DestMode == "specific" && store.Find(r.DestinationId) is null)
        return Results.BadRequest(new { error = "Please choose a place from the list." });
    return Results.Ok(await planner.SuggestAsync(r, ct));
}).RequireRateLimiting("ai");

// Full itinerary for one chosen place.
app.MapPost("/api/itineraries", async (TripRequest body, TripPlanner planner, DestinationStore store, CancellationToken ct) =>
{
    var r = planner.Normalize(body);
    var d = store.Find(r.DestinationId);
    if (d is null) return Results.BadRequest(new { error = "Unknown destination." });
    if (r.Budget is int b && TripPlanner.Floor(d, r) > b)
        return Results.BadRequest(new { error = "That budget is too low for this trip." });
    return Results.Ok(await planner.BuildAsync(d, r, ct));
}).RequireRateLimiting("ai");

// Alternatives for one activity.
app.MapPost("/api/swap", async (SwapRequest body, TripPlanner planner, DestinationStore store, CancellationToken ct) =>
{
    var d = store.Find(body.DestinationId);
    return d is null ? Results.BadRequest(new { error = "Unknown destination." })
                     : Results.Ok(await planner.SwapAsync(body, d, ct));
}).RequireRateLimiting("ai");

// Contact and booking enquiries (same form, FR-12 / FR-13). Never a confirmed booking.
app.MapPost("/api/enquiries", async (EnquiryRequest body, EmailSender mail, IWebHostEnvironment env, ILogger<EmailSender> log) =>
{
    var problem = EnquiryRules.Validate(body);
    if (problem is not null) return Results.BadRequest(new { error = problem });
    if (await mail.SendAsync(body)) return Results.Ok(new { ok = true, delivery = "emailed" });

    var inbox = Path.Combine(env.ContentRootPath, "App_Data", "enquiries");
    try
    {
        if (OperatingSystem.IsWindows()) Directory.CreateDirectory(inbox);
        else Directory.CreateDirectory(inbox, UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.UserExecute);
        var id = Guid.NewGuid().ToString("N");
        var path = Path.Combine(inbox, id);
        try
        {
            await File.WriteAllTextAsync(path + ".tmp", System.Text.Json.JsonSerializer.Serialize(new
            {
                receivedAt = DateTimeOffset.UtcNow, enquiry = body
            }, Json.Web));
            File.Move(path + ".tmp", path + ".json");
        }
        finally { File.Delete(path + ".tmp"); }
        return Results.Ok(new { ok = true, delivery = "saved" });
    }
    catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
    {
        log.LogError(ex, "Enquiry inbox unavailable");
        return Results.Json(new { error = "We couldn't save your enquiry. Please try again." }, statusCode: 503);
    }
});

app.Run();

// Reads KEY=VALUE lines from .env.local, searching from the current folder upwards.
static void LoadEnvFile()
{
    for (var dir = new DirectoryInfo(Directory.GetCurrentDirectory()); dir is not null; dir = dir.Parent)
    {
        var file = Path.Combine(dir.FullName, ".env.local");
        if (!File.Exists(file)) continue;

        foreach (var line in File.ReadAllLines(file))
        {
            var parts = line.Split('=', 2);
            if (parts.Length == 2 && !line.TrimStart().StartsWith('#') && parts[1].Trim().Length > 0)
                Environment.SetEnvironmentVariable(parts[0].Trim(), parts[1].Trim());
        }
        return;
    }
}
