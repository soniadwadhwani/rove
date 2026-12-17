# Rove project context

## 1. Executive summary

Rove helps Indian travellers answer two related questions before booking a holiday. Where can the group go within its budget, and what would each day there look like? The traveller supplies preferences through a guided web form. Rove searches a catalogue of 24 destinations, estimates costs in Indian rupees (INR) for the entire group, and builds an editable itinerary. A traveller can print the plan or send it to the Rove team with a request for follow-up.

The central design decision is visible in the division of work. Application code chooses affordable destinations and controls the arithmetic. An optional language model supplies descriptions and proposes activities. The planner can still produce a result when that service is unavailable.

**Evidence convention.** Verified descriptions below refer to implementation or configuration in this checkout. Inferred deployment details are labelled separately. Live service status, provider account settings and operational practices are unknown unless evidenced here.

## 2. Project objectives and scope

The planning problem combines preferences with a hard constraint. Two people travelling for six days incur a different base cost from one person travelling for three, even when their interests are identical. Rove first checks feasibility, then uses interests, pace and previous suggestions to personalise the choices. If the base cost alone exceeds the budget, it estimates the minimum required budget and an affordable duration.

The scope extends from destination discovery through a booking enquiry. Estimates cover accommodation, food, local transport and activities. Flights, live supplier prices, availability checks, payments and confirmed reservations fall outside the implemented workflow. The user's budget constrains the calculated estimate. Actual travel prices may differ.

## 3. Functional overview

| Module | Traveller interaction and result | Rules and dependencies |
|---|---|---|
| Discovery | Read the guide, browse featured destinations, or enter the builder from the landing page. | The Ladakh feature links to the builder. Kerala and Kyoto also preselect their destination. The guide opens in a dialog. |
| Trip builder | Enter party composition, interests, destination preference, dates, duration, group budget and pace. Review earlier steps or skip to defaults. | Date range and duration stay in sync. Specific-place mode requires a catalogue selection. Changing answers invalidates old results. |
| Destination matching | Search by place or country, ask for domestic or international choices, or select surprise mode. See pitches, highlights and estimates. | The planner filters on region and affordability, considers style overlap and previously shown IDs, and returns up to four choices. A specific place can proceed directly to a plan. |
| Itinerary | Choose a suggestion, review day cards and group total, regenerate, remove days or activities, request swaps, or print. | Pace sets two, three or four daily slots. Edits update the local estimate. Swaps request affordable replacements from the API. |
| History | Restore a previous search and its edited result, or clear history. | Up to eight snapshots per browser origin. Equal answers replace the previous entry. Restoration requires no API call. |
| Contact and booking enquiry | Enter name, email, optional notes and consent. Starting from a plan attaches its text summary. | The API validates the form, attempts email delivery, then tries a private local inbox if delivery fails. The UI distinguishes emailed and saved outcomes. |
| Service health | Open the health page to inspect provider checks. | A separate HTML page requests an API report. The server checks model access and email-provider domain lookup. These checks do not execute a trip or send a message. |

## 4. User roles and workflows

All visitors have the same application permissions. A traveller can plan anonymously and disclose contact details only when requesting follow-up. The Rove team is an external email recipient. There is no staff login, enquiry-management screen or application administrator role.

```mermaid
flowchart TD
  Enter[Open builder or select a featured place] --> Answers[Answer seven preference steps]
  Answers --> Match[Find affordable destinations]
  Match -->|None fit| Revise[Review minimum budget or shorter duration]
  Revise --> Answers
  Match -->|Multiple options| Pick[Choose a destination]
  Pick --> Plan[Build day-by-day plan]
  Match -->|Specific place fits| Plan
  Plan --> Edit[Review, remove or swap activities]
  Edit --> Print[Print itinerary]
  Edit --> Contact[Send booking enquiry with plan]
```

Returning visitors can also open a history entry directly at the results step. A general contact enquiry can start from the page without completing the builder.

## 5. Technology stack and components

| Technology | Version or evidence | Responsibility |
|---|---|---|
| Angular, Angular Material and CDK | Angular core and Material 22.3.3 in the npm lockfile | Standalone components, dependency injection, reactive forms, dialogs, date controls and progress indicators. Angular signals hold current UI state. |
| TypeScript and RxJS | 6.0.3 and 7.8.2 | Typed frontend contracts, autocomplete streams, HTTP requests, timeouts and fallback handling. |
| HTML, SCSS, Bootstrap grid and Manrope | Bootstrap 5.3.9, Manrope package declared at ^5.3.2 | Page structure, responsive layout, typography, component styling and print presentation. |
| Angular CLI and npm | CLI 22.3.1, npm 10.9.9 declared | Build and development server. Prettier is a development dependency. Angular Router is installed but navigation uses page anchors and component state. |
| C# and ASP.NET Core | Project targets net11.0 | Minimal API endpoints, HTTP clients, dependency injection, rate limiting, output caching and JSON serialisation. |
| JSON, Web Storage and server filesystem | File and browser APIs | Catalogue, optional browser history and fallback enquiry inbox. No database service is configured. |
| Groq and Resend | HTTPS APIs | Optional language-model generation and transactional email delivery. |
| Vercel configuration and Docker | Angular project config and .NET 11 multi-stage Dockerfile | Static frontend build, API forwarding and backend packaging. |
| Test configuration | npm test script and TypeScript spec config | The script invokes ng test, but angular.json has no test target. No tracked application test suite or .NET test project was identified. |

## 6. Overall system architecture

The application has two executable parts. Angular renders the interface and owns each traveller's working state. The ASP.NET Core API accepts self-contained requests, loads reference data and orchestrates provider calls. A request for an itinerary includes the trip answers because the backend does not maintain a server-side trip session.

```mermaid
flowchart LR
  UI[Angular components] --> Store[TripStore]
  Store --> History[Browser localStorage]
  Store --> Client[Angular Api service]
  UI -->|Enquiry dialog| Client
  Client -->|HTTP JSON| API[ASP.NET Core endpoints]
  Client -->|Selected failures| Local[Bundled catalogue planner]
  API --> Planner[TripPlanner]
  Planner --> Dest[DestinationStore]
  Dest --> Catalogue[destinations.json]
  Catalogue -. build-time import .-> Local
  Planner --> Groq[Groq]
  API --> Mail[EmailSender / Resend]
  API -->|Email unavailable| Inbox[Enquiry JSON files]
  API --> Health[ServiceHealth provider probes]
```

## 7. Frontend architecture

[main.ts](web/src/main.ts) bootstraps the root [App](web/src/app/app.ts). The root composes the header, hero, builder, destinations, contact call-to-action and footer. Angular prefetches the deferred builder on idle and renders it on viewport entry. Anchor links address sections such as `#journey`. Wizard steps, results and dialogs change within that page.

[Builder](web/src/app/builder/builder.ts) binds controls to [TripStore](web/src/app/core/trip.ts). Answer updates, step position, progress, busy states, errors, swap options and current results are signals. The displayed total is computed from the current itinerary. Shared option tiles, numeric fields, icons and scroll reveal behaviour live in [ui](web/src/app/ui). Global SCSS and component styles complement the Bootstrap grid. The desktop itinerary summary stacks with the day cards on narrow screens. Print styling isolates the itinerary.

[Api](web/src/app/core/api.ts) shapes planning requests and centralises HTTP calls for the Angular components. The results and itinerary components consume store state. The enquiry dialog owns its separate reactive form and preserves input after a failed submission. The standalone health HTML uses its own fetch call.

```mermaid
sequenceDiagram
  participant B as Builder or results
  participant T as TripStore
  participant A as Angular Api
  participant S as ASP.NET Core
  participant H as HistoryService
  B->>T: Find suggestions or pick a place
  T->>A: Send current answers
  A->>S: POST JSON
  alt API responds successfully
    S-->>A: Suggestions or itinerary
  else Eligible timeout or HTTP failure
    A->>A: Build result from bundled catalogue
  end
  A-->>T: Typed result
  T->>H: Save snapshot
  T-->>B: Signals update the view
```

## 8. Backend architecture

[Program.cs](api/Program.cs) registers services, sets middleware policies and maps endpoints directly to handlers. [Models.cs](api/Models.cs) defines request, response, reference-data and model-output records. JSON uses web-style camelCase property names.

[DestinationStore](api/Services.cs) deserialises the catalogue once per singleton instance and searches it in memory. [TripPlanner](api/TripPlanner.cs) normalises answers, filters destinations, computes cost limits, prepares prompts, checks generated content and builds template-based alternatives. HTTP clients isolate Groq and Resend requests from endpoint logic. Invalid selections and unaffordable plans return HTTP 400 with an error message. Rate-limited planning requests return 429. If both enquiry delivery paths fail with a handled filesystem error, the handler returns 503.

## 9. Database and storage architecture

Rove uses three independent stores. The diagram shows logical identifiers and nested records. It describes the application's data model without implying SQL tables or database-enforced relationships.

```mermaid
erDiagram
  DESTINATION ||--o{ ITINERARY : identifies
  HISTORY_ENTRY ||--|| ANSWERS : contains
  HISTORY_ENTRY ||--o| SUGGESTIONS_RESULT : retains
  SUGGESTIONS_RESULT ||--o{ SUGGESTION : contains
  DESTINATION ||--o{ SUGGESTION : identifies
  HISTORY_ENTRY ||--o| ITINERARY : retains
  ITINERARY ||--o{ DAY_PLAN : contains
  DAY_PLAN ||--o{ ACTIVITY : contains
  ENQUIRY_FILE ||--|| ENQUIRY : contains
```

| Store or record | Important fields and lifecycle |
|---|---|
| Catalogue | [destinations.json](api/Data/destinations.json) contains string ID, name, country and region, numeric latitude and longitude, string tags, integer INR daily base and activity allowances, and optional display content. Destination IDs connect requests, suggestions and itineraries by application convention. |
| Browser history | [HistoryService](web/src/app/core/history.ts) serialises snapshots under rove.history.v1. Each contains a key derived from serialised answers, numeric save timestamp, answers, and nullable suggestions and itinerary. Newest entries come first. Blocked or full storage allows in-memory use to continue. |
| Plan structure | An itinerary carries its destination ID, descriptive fields, group daily base, AI-generation flag and ordered days. Each day contains a number, title and ordered activities with slot, title, description and integer group cost. |
| Enquiry inbox | When email fails, the server stores a UTC receipt time and the enquiry object under api/App_Data/enquiries in a source-tree run. A generated GUID names the file. A temporary write followed by a rename avoids exposing partially written final JSON. An attached itinerary is a text snapshot. |

There are no SQL primary or foreign keys, secondary indexes, views, database functions, triggers, row-level security policies or migrations. Catalogue lookups are linear and record validation runs in application code. Clearing browser history affects only that browser. The API exposes no route to retrieve inbox files.

## 10. Authentication and security

```mermaid
flowchart LR
  Visitor[Anonymous visitor] --> Public[Public API endpoint]
  Public -->|Planning POST| Limit[Per-IP fixed-window limiter]
  Limit --> Planner[Planning handler]
  Public -->|Enquiry POST| Validate[Field and consent validation]
  Validate --> Sender[Email sender]
  Sender -->|Server bearer credential| Resend[Resend]
  Planner -->|Optional server bearer credential| Groq[Groq]
```

Registration, login, logout, passwords, user tokens, authenticated sessions and role checks are absent. Provider credentials authenticate the backend to external services. Browser history is origin-local and can be accessed by someone using the same browser profile.

The three planning POST routes share an AI rate-limit policy, configured by default for ten requests per remote IP per hour. Configured CORS origins control browser cross-origin access. They provide no caller identity. Planning requests carry group preferences, while the separate enquiry path handles name and email. The server searches parent directories for the nearest .env.local at startup and loads nonempty values into process environment variables. Credential values belong only in the server environment.

## 11. API and external integrations

| Method and route | Input | Output and behaviour |
|---|---|---|
| GET /api/destinations | q query string | Fewer than two characters returns an empty array. Otherwise returns up to six case-insensitive name or country matches. |
| POST /api/suggestions | TripRequest and optional previously seen IDs | Suggestion cards with estimate, pitch and highlights, or an empty list with minimum budget and maximum days. Rejects an unknown specific place. |
| POST /api/itineraries | TripRequest with chosen destination ID | Group daily base, summary, days, activities and generation flag. Rejects unknown or unaffordable destinations. |
| POST /api/swap | Destination, styles, pace, slot, current title, people and optional maximum cost | Replacement activity options. The browser applies the selected option locally. |
| POST /api/enquiries | Name, email, notes, consent and optional itinerary text | Success with delivery value emailed or saved. Validation and storage failures return actionable errors. |
| GET /health and GET /api/health | No user data | HTML dashboard and timestamped JSON provider checks respectively. The API configures a 15-second output cache for the JSON response. |

[GroqClient and EmailSender](api/Services.cs) use bearer-authenticated HTTPS. Groq receives planning prompts through the OpenAI-compatible chat/completions endpoint. The configured model is openai/gpt-oss-120b. The client requests JSON, deserialises message content and can try backup keys after provider rate limiting within a shared 20-second default timeout. Resend receives a plain-text enquiry addressed to the configured recipient with the traveller's reply-to address. Its client has an eight-second timeout and uses the provider's onboarding sender.

[ServiceHealth](api/ServiceHealth.cs) probes the Groq models list and Resend domains endpoint concurrently with five-second HTTP timeouts. The report distinguishes missing configuration, permission errors, rate limiting and provider failures. A successful domain lookup verifies a different permission from sending an email.

## 12. Deployment architecture and topology

```mermaid
flowchart LR
  Browser[Browser] --> Web[Vercel Angular frontend configuration]
  Web -->|Static files| Assets[dist/web/browser]
  Web -->|Rewrite /api/* via HTTPS| Host[rove-api-six.vercel.app]
  Host -. intended runtime .-> Net[Published ASP.NET Core API]
  Net --> Providers[Groq and Resend]
  Net -->|Fallback write if permitted| Disk[Runtime filesystem]
```

**Verified local configuration.** In api, dotnet run starts the service with a configured URL of http://localhost:5080. In web, npm start runs Angular's development server, normally at http://localhost:4200. The [development proxy](web/proxy.conf.json) forwards /api calls to port 5080. Both frontend and API builds need access to the shared catalogue.

**Verified deployment configuration.** [web/vercel.json](web/vercel.json) selects Angular, runs npm run build and serves dist/web/browser. It forwards /api requests to the HTTPS host shown above, maps /health to the static dashboard, and sends remaining paths to index.html. [Dockerfile.vercel](api/Dockerfile.vercel) publishes the API in a .NET 11 SDK stage, copies it into the ASP.NET runtime image, and runs Rove.Api.dll on port 80.

| Server settings | Purpose |
|---|---|
| GROQ_API_KEY and GROQ_API_KEY_BACKUP1 through GROQ_API_KEY_BACKUP3 | Primary and optional fallback credentials for model requests. |
| RESEND_API_KEY and ENQUIRY_TO_EMAIL | Email credential and recipient. |
| Groq:BaseUrl, Groq:Model, Groq:TimeoutSeconds | Provider endpoint, model selection and overall generation timeout. |
| Urls, Cors:Origins, RateLimitPerHour | Listener addresses, allowed browser origins and planning request quota. Defaults are in api/appsettings.json. |

**Inferred topology and unknown production details.** The rewrite and Dockerfile indicate separately deployable web and API services. The repository establishes the intended API hostname and HTTPS forwarding. It does not establish a live deployment, public frontend domain, DNS records, certificate provisioning, active image, persistent volume or provider credentials. No tracked CI/CD workflow defines a release trigger. The .github upgrade reports concern framework maintenance.

## 13. Repository structure

| Location | Where to start |
|---|---|
| web/src/main.ts, web/src/app/app.config.ts, web/src/app/app.ts | Browser bootstrap, HTTP provider registration and page composition. |
| web/src/app/sections and ui | Landing sections, dialogs and reusable controls. |
| web/src/app/builder and enquiry | Preference wizard, recommendation cards, itinerary editor and contact form. |
| web/src/app/core | Shared contracts, formatting, signal store, browser history, API adapter and catalogue fallback. |
| web/public and web/src/styles.scss | Static media, brand assets, health page and global presentation. |
| web/angular.json, package.json and package-lock.json | Build targets, npm scripts, declared and resolved dependency versions. |
| api/Program.cs, Models.cs, TripPlanner.cs and Services.cs | HTTP entry point, data contracts, planning rules, catalogue access and provider clients. |
| api/Data, wwwroot and ServiceHealth.cs | Catalogue source, API-hosted dashboard and live provider probes. |
| api/Rove.Api.csproj, appsettings.json and Dockerfile.vercel | Runtime target, defaults and deployment image recipe. |

## 14. Implementation details and worked traces

**Matching and pricing.** TripStore.find calls Api.suggest and sends previously shown destination IDs. TripPlanner.Normalize clamps people to 1–20, children to the group size and days to 1–30, filters styles and canonicalises the date. SuggestAsync filters by geography and base affordability. A style match receives priority, then less recently seen choices, overlap count and a partially random tie-break. Groq can supply card copy for the selected IDs. The catalogue controls destination identity and cost.

For example, consider illustrative rates of ₹2,000 base and ₹500 activities per person per day. Two people for three days have a base floor of ₹12,000 and a typical estimate of ₹15,000. With a ₹13,000 group budget, activities may total ₹1,000. At ₹11,000 the destination fails the base-cost check. This same floor governs the itinerary endpoint.

**Building and editing.** TripStore.pick calls Api.itinerary. BuildAsync asks for the requested number of days and slots. PlanIsValid checks the shape and titles. Accepted plans receive server-assigned slots and nonnegative activity estimates rounded to hundreds. EnforceCap replaces expensive activities with free alternatives until the total fits. An invalid or unavailable model result invokes a template planner with a remaining activity allowance. The browser calculates the current total as group daily base times remaining days plus remaining activity costs. Removing a day renumbers subsequent days. For a swap, openSwap calculates the budget left after excluding the old activity, and applySwap saves the edited snapshot.

**Fallback boundary.** When the API itself is unreachable, [catalogue-planner.ts](web/src/app/core/catalogue-planner.ts) can search the bundled JSON and generate self-guided plans with zero-cost activities. The Angular adapter activates this for timeouts, status 0, HTTP parsing errors reported as 200, 404, 405 and server errors. The autocomplete timeout is 12 seconds and the other catalogue-backed requests use 25 seconds. Validation errors and 429 responses propagate. Swaps and enquiries require a reachable API.

**Enquiry handling.** Itinerary.enquire formats the current plan and opens the same [dialog](web/src/app/enquiry/enquiry.ts) as general contact. EnquiryRules checks a 2–60 character name, email validity, a 500-character notes limit, consent and a 10,000-character itinerary limit. The endpoint first calls EmailSender.SendAsync. If it saves a file instead, the response signals local acceptance. No automated inbox processing or delivery retry is evident.

## 15. Limitations and future scope

| Current limitation | Possible future work |
|---|---|
| Catalogue rates are static and activities can be template-based. Generated text and costs do not verify opening hours or supplier availability. | Add dated price sources and availability checks where operational accuracy is required. |
| Planning is partially available without the API. Browser-only itineraries use free activities and swaps need the backend. | Add regression cases comparing both planners on affordability, pace and error handling. |
| History is limited to eight local snapshots with no cross-device recovery. | Introduce opt-in accounts and durable trip storage if cross-device access becomes a requirement. |
| Fallback enquiries contain personal information on the runtime filesystem. Persistence across restarts and staff follow-up are unknown. | Use durable restricted storage with retention, delivery tracking and a retry worker. |
| Rate limiting is process-local and the enquiry route has no equivalent limiter. Shared proxies and multiple instances can affect quota behaviour. | Verify client-IP handling in the hosting environment, add enquiry abuse controls and coordinate quotas across instances if needed. |
| Repository evidence establishes build intent but leaves production operation and automated test coverage unverified. | Add executable tests for budget boundaries, provider failures and enquiry persistence, plus deployment checks for each host. |

These enhancements are recommendations. The repository does not establish a committed delivery schedule for them.
