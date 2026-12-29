# Ohio State Campus Explorer · local DT-002 viewer

Run from the repository root. The verified run used Node 25.2.1, npm 11.6.2, uv 0.11.14, Python 3.13.13 and the cached tools in [python.sh](scripts/python.sh). Use the installed dependencies or restore them from the lockfile with `npm ci --offline` if the npm cache is populated. The uv cache path below is the one on this machine.

```sh
cd spikes/dt-001
export UV_OFFLINE=1 UV_CACHE_DIR=/tmp/dt001-uv-cache
npm run data:compile
npm run lint
npm run typecheck
npm test
npm run build
npm run preview -- --port 4174
```

Open [the local production preview](http://127.0.0.1:4174/). Stop an existing preview first if reusing the port. For edits, use `npm run dev -- --port 4174`. The optional OpenFreeMap context and comparison need internet access. Offline, the plain map shows local outlines. Choose a teal building or search by name or venue alias and tab to a result. Red marks all selected parts. OpenFreeMap compares tile-derived buildings at the same camera. Switch back to Overture to pick local buildings.

## Local Club Events pilot

Run from `spikes/dt-001` with the owner-authorized SQLite file and the compiled building registry. The export includes today and the following 27 days in Eastern Time, including events already underway by calendar date. It records the UTC export time and keeps the original schedule fields and location text.

```sh
python3 scripts/export_events.py /Users/adityabhosale/Desktop/osu_event/osu_events.db
OSU_EVENT_PILOT=1 npm run build
OSU_EVENT_PILOT=1 npm run preview -- --port 4195
```

Set `OSU_EVENT_ORIGIN` to the owner-provided public homepage origin before building to enable links to `/events/<encoded id>`. The pilot snapshot and build live in ignored `data/local/` paths for local use. The standard build continues to serve the fictional DT-004 fixtures from `dist/`. [Pilot results](../../docs/Status.md#club-events-local-pilot)

## Inputs and archive

Keep the original ignored `data/raw/campus-buildings.geojson` and `.geojson.state` together on the project machine. The [DT-002 pin](../../docs/tasks/DT-002.md#offline-replay-and-rollback) includes the exact acquisition metadata. Preserve the sidecar bytes even when moving directories. Never substitute a fresh download. The original [DT-001 acquisition and normalization](../../docs/tasks/DT-001.md#source-and-coverage) remain available at `1d759d9`.

The compiler checks both files, replays the original normalizer in memory, and checks the normalized hash and any existing `public/generated/buildings.geojson`. It joins [authored reviews](registry/review.json) to whole outlines. Each link inherits the file's release key, reviewer and date. Geometry uses normalized WKB equality for duplicates. An unresolved positive-area intersection with a verified outline blocks compilation. Every active mapped ID needs exactly one primary. For corrections preserve the previous archive and record the previous owner in `correction.from`, previous `snapshotId` and review `reason` on the changed link. Never remint an identity for a rename.

Keep the crosswalk, snapshots, captures and derived builds local pending rights review. The archive is `data/local/snapshots/<id>/`. Each manifest has the original input hashes, a canonical review hash, script hashes, toolchain, credits, bounds, counts and file hashes. IDs hash the sorted manifest inputs and documents before adding IDs and payload hashes. Set-like arrays sort by key or canonical JSON, and geometry order stays intact. Compilation validates the staged files and identity continuity against the selected archive before atomically replacing `data/local/current`. Vite freezes that choice at startup and bundles the expected manifest digest. Rebuild after changing snapshots.

## Rollback

Stop the preview. From the spike directory with the same offline environment, set `prior` to a known complete archived snapshot for this schema. The example restores the verified DT-002 snapshot. The validation step reads all files before switching the selector. Keep both directories intact.

```sh
prior=a5f5ebbf825c2ded6fd062a279e4295d8c61aebe266044f37a6fd6de16facd19
PYTHONPATH=scripts sh scripts/python.sh - "$prior" <<'PY'
import sys
from snapshot import ARCHIVE, validate, atomic_write
prior = sys.argv[1]
validate(ARCHIVE / "snapshots" / prior, prior)
atomic_write(ARCHIVE / "current", (prior + "\n").encode())
PY
npm run build && npm run preview -- --port 4174
```

For a missing archive, use a separate worktree at the matching local revision with copies of the original raw pair, the cached dependencies and the replay commands above. Do not edit the pin or mix individual files between snapshots.

[Overture Buildings credits](https://docs.overturemaps.org/attribution/#buildings) · [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) · [Verification and limitations](../../docs/tasks/DT-002.md#implementation-evidence)
