# Status and handoff
Last updated: 2026-12-22
Current phase: Phase 0 complete. Phase 1 awaits approval.
Completed task: [DT-001](tasks/DT-001.md)

## Verified
- Local Git baseline `da4747d` on `main`. Spike branch `dt-001-campus-feasibility` adds a [standalone app and replay commands](../spikes/dt-001/README.md), geodata tools, and fixture tests. Root ignore rules protect raw and generated data, dependencies, and verification artifacts.
- Overture `2026-12-16.0` yielded 10,290 raw features and 2,569 drawable footprints in the focus area. Supplied heights 88.52%, floor counts 18.02%, and names 13.51%. Repeat normalization produced the same SHA-256. See the task for bounds, licenses, and checksums.
- `npm ci`, lint, typecheck, seven unit tests, and production build passed. Chrome desktop and mobile emulation passed. Matched 10 visual landmarks and verified all ten GERS picks, shared-camera screenshots in both modes, keyboard selection, and local fallback with OpenFreeMap or WebGL unavailable.
- Prototype URL [http://127.0.0.1:4173/](http://127.0.0.1:4173/). The implementation used free public sources. No production access or changes, deployment, or remote push took place.

## Open decisions
- MapLibre is sufficient for the exterior footprint spike. Reviewed names and stronger landmark height provenance are needed for a building registry. Ohio Stadium is unnamed in the extract. It and RPAC use display-only heights.
- OpenFreeMap basemap warnings and Vite bundle-size advisory are recorded in DT-001. Real handset and screen-reader checks remain open. Confirm redistribution obligations before publishing a derivative dataset.
- Rights to official OSU GIS remain unconfirmed. Only the public campus map was referenced visually.
- What event location strings/fields really exist, and which venues are outside campus?
- Integration location and schema after read-only repo review.

## Next task
Review [ADR-001](decisions/ADR-001.md) and approve Phase 1 if the spike meets the goal. The proposed next task is a reviewed building registry with independent canonical IDs, a GERS crosswalk, evidence-backed names and aliases for the sampled venues, and validation on physical mobile hardware. Event integration remains a later phase.

## Handoff entry template
Date / task / branch / commit:
Changed files:
Checks and actual results:
Decisions and reasons:
Blockers / unknowns:
Next task + acceptance criteria:
