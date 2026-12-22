# DT-001 campus feasibility prototype

Run these from the repository root. Use a supported Node version accepted by `package.json`, npm, and `uv` with Python 3.13. `uv` can use an installed Python 3.13 or provision one in its own cache. This spike uses the public npm registry, Overture catalog, and OpenFreeMap service without credentials.

```sh
cd spikes/dt-001
npm ci
npm run data:download
npm run data:normalize
npm run build
npm run preview
```

Open [the local viewer](http://127.0.0.1:4173/). Use `npm run dev` in place of build and preview when editing. Both servers bind to the same loopback address and port, so run one at a time.

## Data and comparison

- `npm run data:download` uses Python 3.13 and Overture CLI `2.2.0` to query the public STAC catalog for the Buildings `building` type in release `2026-12-16.0`. The exact command and bounds are in [download.sh](scripts/download.sh). It keeps an existing raw extract and release sidecar. Archive both locally for replay because published releases expire.
- `npm run data:normalize` validates WGS84 footprints, keeps full geometries intersecting the smaller campus focus box, and writes `public/generated/buildings.geojson` plus `data/local/coverage.json`. The report contains the actual release, acquisition date, bounds, counts, supplier names, and checksums. The bounding boxes include neighboring buildings. A footprint count measures the extract, rather than university ownership or surveyed campus coverage.
- The normalized data preserves the Overture record ID, version, contributor records, and release. `overture:<GERS ID>` is the prototype feature ID. `canonicalId` is independently nullable for a later registry. The original height and floor count remain available separately from the extrusion height. Source heights are supplied upstream. The floor estimate is 3.5 m per floor and the display-only fallback is 7 m.
- Use **Overture** to click or tap local buildings. Search or use the keyboard in the building list to see the same record. **OpenFreeMap** compares tile-derived extrusions on the same basemap and camera. Use **Reset view** before both captures for a like-for-like comparison. **Top-down** removes pitch and rotation for footprint inspection.
- [Overture Buildings attribution](https://docs.overturemaps.org/attribution/#buildings) and [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) apply to the local extract. The source contributors in this extract include Esri Community Maps, Microsoft ML Building Footprints, OpenStreetMap, and USGS 3DEP LiDAR. The basemap carries OpenFreeMap, OpenMapTiles, and OpenStreetMap attribution. Raw and normalized geography, build outputs, dependencies, and test artifacts are Git-ignored.

## Verification

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

For a browser smoke test, run `npm run preview` and check the map and building list at desktop and phone sizes. Switch the source without moving the camera, select a footprint, select the same record from the list, and check zoom, rotation, pitch, and reset. Block OpenFreeMap to check local geometry and disable WebGL to check the keyboard-accessible list. See [DT-001](../../docs/tasks/DT-001.md) for the recorded runs, landmark review, and screenshot filenames.
