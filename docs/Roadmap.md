# Roadmap
Estimates are rough focused sessions, not guarantees. Each phase must have evidence before progression.

| Phase | Outcome | Gate |
| --- | --- | --- |
| 0 | DT-001 feasibility spike | Map renders, 10 landmark checks, source report, cost/rights known |
| 1 | Reviewed priority buildings selectable in the existing interactive map | Deliver approved [DT-002](tasks/DT-002.md) as one milestone. Verify the pin, reviewed assignments, canonical map and list behavior, and fallbacks in the local production build. |
| 2 | Event adapter and resolver | Use fixtures for local resolver work. Verify the adapter contract only against the owner-identified and authorized source. Measure precision and coverage on an authorized labeled sample. |
| 3 | Map-first discovery, then OSU Club Events integration | Deliver [DT-004](tasks/DT-004.md) as a local product demo. Verify both building-to-event and event-to-building selection. Apply the proven flow in the separately approved Club Events integration. |
| 3 follow-up | A recognizable Oval in the integrated campus explorer | [Accepted locally](Status.md#oval-landmark-scene). Desktop and phone captures show the opening scenery, and the Chrome replay verified zero-event landmark access, event navigation and fallbacks. |
| 3 follow-up | One recognizable 3D landmark at Thompson Library | [Accepted locally](Status.md#thompson-library-exterior). Same-camera comparisons, selection, extrusion fallback and event navigation were verified on desktop and phone-sized Chrome. |
| 3 follow-up | A recognizable Ohio Union with event discovery in the same visit | [Local evidence](Status.md#ohio-union-exterior). The two landmark examples establish the approach for selected orientation points. |
| 3 follow-up | A coherent campus area from Thompson Library through the Oval and South Oval to High Street | [Local district evidence](Status.md#campus-district). The app replays a pinned street, path, and green-space import and applies consistent building styles across the area. |
| 4 follow-up | A lighter first visit on mobile | [Accepted locally](Status.md#mobile-load). All five candidate loads met the 1.5 MB budget under the agreed emulation profile with the pinned geometry and fallback behavior preserved. |
| 4 follow-up | Real events in the integrated local map | [Accepted locally](Status.md#integrated-local-club-events-pilot). The real and synthetic event round trips, unmapped list and fixture path passed. Local flyer availability remains open. |
| 4 follow-up | Find and explore reviewed campus buildings | [Accepted locally](Status.md#building-search). The fixture replay verified reviewed name and alias search, selection, event links and degraded map behavior. |
| 4 next | Connect all 14 reviewed campus destinations with map context | [Coverage and transfer passed](Status.md#expanded-campus-context). Restore the landmark-to-selected-event keyboard path and keep the improved narrow-screen view. |
| 4 | Production readiness | Verify automated checks in CI, agreed performance budgets, fallback behavior and publication rights. [Physical handset and spoken screen-reader checks](Status.md#map-usability) are deferred and remain open. Preview deployment requires approval. |
| 5 | Polished, immersive 3D campus experience | Compare representative landmark views and interactions against the baseline. Review recognizable forms, coherent styling and camera behavior. Add detail selectively using documented, appropriately licensed sources, then recheck accessibility and performance before any approved release. |

Do not begin a broad refactor, indoor navigation, photogrammetry or realtime infrastructure just because it sounds impressive.
