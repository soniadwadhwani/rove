# .NET Version Upgrade Plan

## Overview

**Target**: Upgrade the Rove API from .NET 8 to .NET 11.
**Scope**: One small SDK-style ASP.NET Core project, about 581 lines of code.

### Selected Strategy
**All-At-Once** — All projects upgraded simultaneously in a single operation.
**Rationale**: 1 project, currently on .NET 8, with a clear dependency structure and no project dependencies.

**Project**: `api/Rove.Api.csproj`

## Upgrade Options

| Option | Selected | Why |
|--------|----------|-----|
| Upgrade Strategy | All-at-Once | One low-difficulty SDK-style ASP.NET Core project targets net8.0 and has no project dependencies. |
| Unsupported API Handling | Fix Inline | The assessment reports one binary-incompatible API in the project; resolve confirmed incompatibilities in the upgrade task. |
| Test Coverage | Skip | Coverage is recommended because APIs are flagged, but generating a baseline is opt-in. |

## Tasks

### 01-upgrade-api: Upgrade the Rove API to .NET 11

Upgrade `api/Rove.Api.csproj` from `net8.0` to `net11.0` and resolve any confirmed framework API incompatibilities in the same atomic task. The assessment reports no NuGet packages or project dependencies, one binary-incompatible `ConfigurationBinder.Get<T>` call in `api/Program.cs`, and eight behavioral-change notices across the API. Review the notices against the affected calls; they are advisory unless a concrete impact is confirmed.

Verify the installed SDK and any repository SDK pin before editing; no `global.json` is present at planning time. The existing worktree already contains a user edit in `api/Services.cs`, which must be preserved and excluded from the upgrade commit. No test project was found, and the confirmed Test Coverage option is Skip.

**Done when**: `api/Rove.Api.csproj` targets `net11.0`; restore and build complete without errors; the mandatory API incompatibility is resolved or shown to be a false positive; all eight behavioral notices have been reviewed; and the upgrade changes are committed in one commit without including the pre-existing `api/Services.cs` diff.
