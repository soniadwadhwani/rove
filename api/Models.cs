using System.Text.Json;

namespace Rove.Api;

// One shared set of JSON options (camelCase) so the API and the Angular app agree on names.
public static class Json
{
    public static readonly JsonSerializerOptions Web = new(JsonSerializerDefaults.Web);
}

// ---- Static data -------------------------------------------------------------------------
// DailyBase     = stay + food + local transport per person per day (INR, mid-range, no flights).
// DailyActivity = typical spend on activities per person per day (INR).
public record Destination(string Id, string Name, string Country, string Region, double Lat, double Lon,
    string[] Tags, int DailyBase, int DailyActivity, string? Image, string? Pitch = null);

// ---- What the traveller sends (builder answers). Never contains a name or email. ------------
public record TripRequest(string Who, int People, int Kids, string[] Styles, string DestMode,
    string? DestinationId, int Days, int? Budget, string Pace, string? StartDate, string[]? Seen = null);

public record SwapRequest(string DestinationId, string[] Styles, string Pace, string Slot,
    string Current, int People, int? MaxCost);

public record EnquiryRequest(string Name, string Email, string? Notes, bool Consent, string? Itinerary);

// ---- What the API returns ----------------------------------------------------------------
public record Suggestion(string Id, string Name, string Country, double Lat, double Lon, string[] Tags,
    string? Image, string Pitch, string[] Highlights, int Estimate);

// MinBudget / MaxDays are only filled when nothing fits the budget.
public record SuggestionsResult(List<Suggestion> Suggestions, int? MinBudget, int? MaxDays);

public record Activity(string Slot, string Title, string Description, int Cost);
public record DayPlan(int Day, string Title, List<Activity> Activities);

// DailyBase here is for the whole group, so the app can recalculate if a day is removed.
public record Itinerary(string DestinationId, string Name, string Country, double Lat, double Lon,
    string Summary, int DailyBase, List<DayPlan> Days, bool AiGenerated);

public record ActivityOption(string Title, string Description, int Cost);

// ---- Shapes we ask Groq to return (all nullable: we never trust the model's output) --------
public record AiCopy(List<AiPick>? Suggestions);
public record AiPick(string? Id, string? Pitch, List<string>? Highlights);
public record AiPlan(string? Summary, List<AiDay>? Days);
public record AiDay(string? Title, List<AiActivity>? Activities);
public record AiActivity(string? Title, string? Description, double? Cost);
public record AiOptions(List<AiActivity>? Options);
