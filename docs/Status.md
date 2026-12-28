# Status and handoff

**2026-12-23 UTC.** DT-001 is complete. The owner approved [DT-002](tasks/DT-002.md) and the local [ADR-002](decisions/ADR-002.md) scope as a single implementation milestone. DT-002 passed local acceptance on `codex/dt-002-campus-building-registry` at `384dcfa` from `1d759d9`. The scope and workflow update passed `git diff --check`, local link validation and the DT-001 preservation check.

## DT-003 local handoff

The pure [event location resolver](tasks/DT-003.md) is implemented locally on `codex/dt-003-event-location-resolver` from `384dcfa` against a provisional fixture contract. The implementation session reported passing lint, typecheck, 31 tests including 14 synthetic event fixtures, and the production build. It also reported that all 23 reviewed labels resolved to their expected IDs in the pinned registry.

On 2026-12-26 UTC, the authorized source review confirmed nullable free-text locations and the server-side discovery interface in the Club Events checkout. Recommend a fixture-backed map event list locally, followed by an eventual same-site `/map` route. Real-event precision, coverage and deployed behavior remain unverified. [Source review](tasks/DT-003.md#osu-club-events-access) · [Integration options](tasks/DT-003.md#integration-options)

## DT-002 local handoff

[DT-002 results and captures](tasks/DT-002.md#implementation-evidence) · [Replay and rollback](../spikes/dt-001/README.md) · [Local preview](http://127.0.0.1:4174/)

All ten required buildings and four promoted additions passed map-to-list checks. The reproducible snapshot has 14 verified and 2,555 background outlines with no omissions. Lint, typecheck, 17 tests, production build and Chrome desktop, touch emulation and fallback checks passed. Additional spend was $0.

Architecture review independently reproduced the checks and offline snapshot and cross-checked the saved browser evidence. DT-002 is accepted for local use. The Vite size warning, optional basemap warnings, physical handset and screen-reader checks remain open for production readiness. [Acceptance evidence](tasks/DT-002.md#architecture-acceptance)

## Baseline evidence

- DT-001 verified selectable Overture exterior geometry and ten recognizable campus landmarks. The pinned extract has 10,290 raw and 2,569 drawable features. The raw, sidecar and normalized hashes were rechecked, and offline replay reproduced the normalized GeoJSON and coverage. [DT-001 evidence](tasks/DT-001.md#evidence-log) · [Architecture review evidence](reviews/DT-002-architecture-review.md#evidence-checked)
- DT-001 lint, typecheck, seven tests and production build passed. Prior Chrome desktop and phone-emulation runs demonstrated source selection and map fallbacks. The bundle-size advisory, physical handset and screen-reader checks remain open. [DT-001 verification](tasks/DT-001.md#automated-and-browser-verification)
