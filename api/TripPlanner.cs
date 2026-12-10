namespace Rove.Api;

// All trip logic lives here: budget maths, Groq prompts, validation of Groq's answers, and the rules-only fallback.
//
// THE BUDGET RULE (hard cap):
//   floor    = days x people x DailyBase              -> stay, food, local transport (always spent)
//   estimate = min(typical trip cost, budget)         -> what we show on the suggestion card
//   cap      = estimate - floor                       -> the most all activities together may cost
// Every itinerary is checked against `cap` on the server, so the total can never pass the budget.
public class TripPlanner(DestinationStore store, GroqClient groq)
{
    static readonly string[] AllStyles = ["Adventure", "Nature", "Culture", "Food", "Beaches", "Nightlife", "Wellness", "Slow travel"];
    static readonly string[] Whos = ["Solo", "Couple", "Family", "Friends", "Group"];
    static readonly string[] Paces = ["Relaxed", "Balanced", "Packed"];
    static readonly string[] Modes = ["india", "abroad", "specific", "surprise"];

    const string System = "You are a travel planner for Rove, a travel company serving Indian travellers. " +
                          "All money is in Indian rupees (INR) for the whole travelling group. Reply with JSON only.";

    // ---- Input clean-up: only known values ever reach Groq (privacy + prompt safety) ----------
    public TripRequest Normalize(TripRequest r)
    {
        var people = Math.Clamp(r.People, 1, 20);
        return r with
        {
            Who = Whos.Contains(r.Who) ? r.Who : "Solo",
            People = people,
            Kids = Math.Clamp(r.Kids, 0, people),
            Styles = (r.Styles ?? []).Where(AllStyles.Contains).Distinct().ToArray(),
            DestMode = Modes.Contains(r.DestMode) ? r.DestMode : "surprise",
            Days = Math.Clamp(r.Days, 1, 30),
            Budget = r.Budget is > 0 ? r.Budget : null,
            Pace = Paces.Contains(r.Pace) ? r.Pace : "Balanced",
            StartDate = DateOnly.TryParse(r.StartDate, out var d) ? d.ToString("yyyy-MM-dd") : null
        };
    }

    // ---- Budget maths --------------------------------------------------------------------
    public static int Floor(Destination d, TripRequest r) => r.Days * r.People * d.DailyBase;

    public static int Estimate(Destination d, TripRequest r)
    {
        var typical = r.Days * r.People * (d.DailyBase + d.DailyActivity);
        return r.Budget is int budget ? Math.Min(typical, budget) : typical;
    }

    public static int ActivityCap(Destination d, TripRequest r) => Estimate(d, r) - Floor(d, r);

    static string[] Slots(string pace) => pace switch
    {
        "Relaxed" => ["Morning", "Evening"],
        "Packed" => ["Early morning", "Late morning", "Afternoon", "Evening"],
        _ => ["Morning", "Afternoon", "Evening"]
    };

    static int Round100(double value) => (int)(Math.Round(value / 100) * 100);

    // =========================================================================================
    // 1) SUGGESTIONS: 3 to 4 places that fit the budget, each with a short pitch and highlights
    // =========================================================================================
    public async Task<SuggestionsResult> SuggestAsync(TripRequest r, CancellationToken ct)
    {
        var pool = r.DestMode switch
        {
            "india" => store.All.Where(d => d.Region == "India"),
            "abroad" => store.All.Where(d => d.Region == "International"),
            "specific" => store.All.Where(d => d.Id == r.DestinationId),
            _ => store.All
        };
        var candidates = pool.ToList();

        // Only keep places whose basic cost (stay + food + transport) fits the budget.
        var fits = candidates.Where(d => r.Budget is not int b || Floor(d, r) <= b).ToList();
        if (fits.Count == 0)
        {
            // Tell the traveller what WOULD work instead of failing silently.
            var cheapest = candidates.Min(d => d.DailyBase);
            var maxDays = (int)((r.Budget ?? 0) / (r.People * cheapest));
            return new SuggestionsResult([], candidates.Min(d => Floor(d, r)), maxDays);
        }

        // Best style match first; ties are shuffled so "Surprise me" feels different each time.
        var picks = fits
            .OrderByDescending(d => d.Tags.Intersect(r.Styles).Any())
            .ThenBy(d => Array.LastIndexOf(r.Seen ?? [], d.Id))
            .ThenByDescending(d => d.Tags.Intersect(r.Styles).Count())
            .ThenByDescending(d => (d.Pitch is null ? 0 : 0.8) + Random.Shared.NextDouble())
            .ThenBy(_ => Random.Shared.Next())
            .Take(r.DestMode == "specific" ? 1 : 4)
            .ToList();

        var ai = await groq.AskAsync<AiCopy>(System, SuggestPrompt(r, picks), ct);

        var result = picks.Select(d =>
        {
            var copy = ai?.Suggestions?.FirstOrDefault(p => p.Id == d.Id);
            var aiOk = !string.IsNullOrWhiteSpace(copy?.Pitch) && copy!.Highlights is { Count: >= 3 };
            return new Suggestion(d.Id, d.Name, d.Country, d.Lat, d.Lon, d.Tags, d.Image,
                aiOk ? copy!.Pitch! : d.Pitch ?? FallbackPitch(d, r),
                aiOk ? copy!.Highlights!.Take(3).ToArray() : FallbackHighlights(d, r),
                Estimate(d, r));
        }).ToList();

        return new SuggestionsResult(result, null, null);
    }

    static string SuggestPrompt(TripRequest r, List<Destination> picks) =>
        $$"""
        A traveller group ({{r.Who}}, {{r.People}} people) wants a {{r.Days}}-day trip. Interests: {{StyleText(r)}}. Pace: {{r.Pace}}.
        For each place below, write a one-sentence pitch (max 25 words) and exactly 3 short highlight activities (max 8 words each).
        Places (id: tags): {{string.Join("; ", picks.Select(d => $"{d.Id}: {d.Name}, {d.Country} [{string.Join(", ", d.Tags)}]"))}}
        Return JSON: {"suggestions":[{"id":"<place id>","pitch":"...","highlights":["...","...","..."]}]}
        """;

    static string StyleText(TripRequest r) => r.Styles.Length > 0 ? string.Join(", ", r.Styles) : "a balanced mix";

    static string FallbackPitch(Destination d, TripRequest r)
    {
        var matched = d.Tags.Intersect(r.Styles).ToArray();
        var themes = string.Join(" and ", (matched.Length > 0 ? matched : d.Tags.Take(2)).Select(t => t.ToLower()));
        return $"{d.Name} is a strong match for {themes}, with plenty to fill {r.Days} days.";
    }

    // Always 3 highlights: one template per matching style first, then second templates.
    static string[] FallbackHighlights(Destination d, TripRequest r)
    {
        var pools = d.Tags.Intersect(r.Styles).Concat(d.Tags).Distinct().Select(Templates.For).ToList();
        return Enumerable.Range(0, 2)
            .SelectMany(i => pools.Where(p => p.Length > i).Select(p => p[i]))
            .Take(3).Select(t => string.Format(t.Title, d.Name)).ToArray();
    }

    // =========================================================================================
    // 2) ITINERARY: full day-by-day plan for the chosen place, always within the budget cap
    // =========================================================================================
    public async Task<Itinerary> BuildAsync(Destination d, TripRequest r, CancellationToken ct)
    {
        var slots = Slots(r.Pace);
        var cap = ActivityCap(d, r);

        var ai = await groq.AskAsync<AiPlan>(System, PlanPrompt(d, r, slots, cap), ct);
        if (!PlanIsValid(ai, r.Days, slots.Length)) return Fallback(d, r, slots, cap);

        // Rename slots ourselves (don't trust the model's labels) and round costs.
        var days = ai!.Days!.Select((day, i) => new DayPlan(i + 1, day.Title!.Trim(),
            day.Activities!.Select((a, j) => new Activity(slots[j], a.Title!.Trim(),
                a.Description?.Trim() ?? "", Round100(Math.Max(0, a.Cost ?? 0)))).ToList())).ToList();

        EnforceCap(days, cap, d);
        return new Itinerary(d.Id, d.Name, d.Country, d.Lat, d.Lon, ai.Summary!.Trim(),
            r.People * d.DailyBase, days, AiGenerated: true);
    }

    static string PlanPrompt(Destination d, TripRequest r, string[] slots, int cap) =>
        $$"""
        Plan {{r.Days}} days in {{d.Name}}, {{d.Country}} for {{r.Who}} ({{r.People}} people, {{r.Kids}} under 12).
        Interests: {{StyleText(r)}}. Pace: {{r.Pace}}. Travel start date: {{r.StartDate ?? "flexible"}}.
        Every day has exactly {{slots.Length}} activities, in this order: {{string.Join(", ", slots)}}.
        Each activity cost is an approximate INR price for the WHOLE group (use 0 if free).
        IMPORTANT: the sum of ALL activity costs must not exceed {{cap}}. Stay and food are already covered, so leave them out.
        Return JSON: {"summary":"two sentences on the feel of this trip","days":[{"title":"short day title","activities":[{"title":"...","description":"one sentence","cost":0}]}]}
        """;

    // FR-08: the output must have the right number of days and activities, with real text.
    static bool PlanIsValid(AiPlan? p, int days, int slotCount) =>
        p is not null && !string.IsNullOrWhiteSpace(p.Summary) && p.Days is not null && p.Days.Count == days &&
        p.Days.All(d => !string.IsNullOrWhiteSpace(d.Title) && d.Activities is not null &&
                        d.Activities.Count == slotCount &&
                        d.Activities.All(a => !string.IsNullOrWhiteSpace(a.Title)));

    // If the model overspent, swap its most expensive activities for free ones until the total fits.
    static void EnforceCap(List<DayPlan> days, int cap, Destination d)
    {
        var used = 0;
        while (days.Sum(x => x.Activities.Sum(a => a.Cost)) > cap)
        {
            var (day, index) = days.SelectMany(x => x.Activities.Select((a, i) => (x, i)))
                                   .MaxBy(p => p.x.Activities[p.i].Cost);
            var free = Templates.Free[used++ % Templates.Free.Length];
            day.Activities[index] = day.Activities[index] with
            {
                Title = string.Format(free.Title, d.Name), Description = free.Description, Cost = 0
            };
        }
    }

    // FR-09: simple itinerary built from template activities when Groq is unavailable.
    Itinerary Fallback(Destination d, TripRequest r, string[] slots, int cap)
    {
        var styles = r.Styles.Length > 0 ? r.Styles : d.Tags;
        var left = cap;
        var days = new List<DayPlan>();

        for (var day = 1; day <= r.Days; day++)
        {
            var activities = new List<Activity>();
            for (var i = 0; i < slots.Length; i++)
            {
                var pool = Templates.For(styles[(day + i) % styles.Length]);
                var t = pool[(day + i) % pool.Length];
                var cost = Round100(t.PerPerson * r.People);
                if (cost > left)                       // can't afford it: use a free activity instead
                {
                    t = Templates.Free[(day + i) % Templates.Free.Length];
                    cost = 0;
                }
                left -= cost;
                activities.Add(new Activity(slots[i], string.Format(t.Title, d.Name), t.Description, cost));
            }
            days.Add(new DayPlan(day, $"Day {day} in {d.Name}", activities));
        }

        return new Itinerary(d.Id, d.Name, d.Country, d.Lat, d.Lon,
            $"A {r.Pace.ToLower()} {r.Days}-day plan for {d.Name}, built from our standard activity themes.",
            r.People * d.DailyBase, days, AiGenerated: false);
    }

    // =========================================================================================
    // 3) SWAP: 2 to 3 alternatives for one activity, never above the allowed cost
    // =========================================================================================
    public async Task<List<ActivityOption>> SwapAsync(SwapRequest s, Destination d, CancellationToken ct)
    {
        var max = s.MaxCost ?? int.MaxValue;
        var current = Clean(s.Current);
        var styles = (s.Styles ?? []).Where(AllStyles.Contains).ToArray();
        var people = Math.Clamp(s.People, 1, 20);

        var prompt = $$"""
            Suggest 3 alternative activities for the "{{Clean(s.Slot)}}" slot in {{d.Name}}, {{d.Country}}.
            Interests: {{(styles.Length > 0 ? string.Join(", ", styles) : "a balanced mix")}}. Group size: {{people}}.
            They must differ from "{{current}}". Each cost is an approximate INR price for the whole group and must be at most {{max}} (0 if free).
            Return JSON: {"options":[{"title":"...","description":"one sentence","cost":0}]}
            """;

        var ai = await groq.AskAsync<AiOptions>(System, prompt, ct);
        var options = (ai?.Options ?? [])
            .Where(o => !string.IsNullOrWhiteSpace(o.Title) && o.Cost is >= 0 && Round100(o.Cost.Value) <= max)
            .Select(o => new ActivityOption(o.Title!.Trim(), o.Description?.Trim() ?? "", Round100(o.Cost!.Value)))
            .Take(3).ToList();

        // Top up from templates so there are always at least 2 choices that respect the cap.
        foreach (var t in styles.Concat(d.Tags).SelectMany(Templates.For).Concat(Templates.Free))
        {
            if (options.Count >= 3) break;
            var cost = Round100(t.PerPerson * people);
            var title = string.Format(t.Title, d.Name);
            if (cost <= max && title != current && options.All(o => o.Title != title))
                options.Add(new ActivityOption(title, t.Description, cost));
        }
        return options;
    }

    // Slot/title text goes into a prompt, so strip anything that isn't plain text.
    static string Clean(string? text) => new string((text ?? "").Where(c => char.IsLetterOrDigit(c) || c is ' ' or '-' or ',' or '\'').Take(120).ToArray());
}

// Generic activities used by the rules-only fallback. {0} becomes the destination name.
public static class Templates
{
    public record Template(string Title, string Description, int PerPerson);

    static readonly Dictionary<string, Template[]> ByStyle = new()
    {
        ["Adventure"] = [new("Guided outdoor adventure in {0}", "A half-day activity led by a local guide.", 2500), new("Scenic trek near {0}", "An easy to moderate trail with a local guide.", 1200)],
        ["Nature"] = [new("Sunrise nature walk around {0}", "Quiet trails and viewpoints at the best light.", 600), new("Day trip to a nearby natural spot", "Landscapes and wildlife away from the crowds.", 1500)],
        ["Culture"] = [new("Heritage walk through {0}", "Landmarks and stories with a local guide.", 800), new("Visit a local museum or monument", "Learn the history behind the place.", 500)],
        ["Food"] = [new("Street food trail in {0}", "Taste local favourites with a food guide.", 1200), new("Cooking class with a local host", "Cook a regional meal and eat it together.", 2000)],
        ["Beaches"] = [new("Beach morning with a local boat ride", "Swim, relax and see the coast from the water.", 1000), new("Sunset at the best beach in {0}", "Easy time by the sea.", 300)],
        ["Nightlife"] = [new("Evening out in {0}'s lively quarter", "Live music and local bars.", 1500), new("Rooftop sunset drinks", "A relaxed start to the night.", 1200)],
        ["Wellness"] = [new("Morning yoga and meditation", "A gentle class for all levels.", 700), new("Traditional spa treatment", "A local massage or therapy.", 2500)],
        ["Slow travel"] = [new("Long cafe afternoon in {0}", "Read, write or watch the town go by.", 400), new("Neighbourhood walk with no plan", "Follow your curiosity.", 0)]
    };

    // Zero-cost activities: used when budget is tight and as top-up options.
    public static readonly Template[] Free =
    [
        new("Wander {0} at your own pace", "Walk without a plan and stop where something catches your eye.", 0),
        new("Sunset at a local viewpoint", "Find a good spot and watch the light change.", 0),
        new("Browse a local market", "See what is made and sold here.", 0)
    ];

    public static Template[] For(string style) => ByStyle.GetValueOrDefault(style, Free);
}
