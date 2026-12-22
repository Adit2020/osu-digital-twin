# Research and data sources
Research reviewed 2026-12-22. Documentation was reviewed; no campus dataset has been downloaded or benchmarked. Verify exact versions, availability and rights in DT-001.

## Rendering
- [MapLibre 3D buildings example](https://maplibre.org/maplibre-gl-js/docs/examples/display-buildings-in-3d/) demonstrates native extrusion from OpenFreeMap data.
- [MapLibre with Three.js models](https://maplibre.org/maplibre-gl-js/docs/examples/add-3d-tiles-3d-objects-and-models-using-threejs/) permits a later landmark model layer.
- [OpenFreeMap](https://openfreemap.org/) currently offers a public no-key, no-charge map service. No reliability guarantee; preserve attribution. Consider [PMTiles](https://github.com/protomaps/pmtiles) for self-hosted regional data if needed; check HTTP ranges, CORS, and hosting quotas.
- [CesiumJS](https://cesium.com/platform/cesiumjs/) free open-source renderer, separate from optional [Cesium ion quotas and pricing](https://cesium.com/platform/cesium-ion/pricing/). Avoid quota-bound photorealistic tiles.
- References, not code/assets to copy: [Campus-Nav](https://github.com/ShaiShillo/Campus-Nav), [FUO campus tour](https://github.com/dfran6/3dCampusVirtualTour), [campus-nav-3d](https://github.com/mico-v/campus-nav-3d). Check licenses before using any code/assets.

## Data source priorities
1. [Overture quickstart](https://docs.overturemaps.org/getting-data/), [building schema](https://docs.overturemaps.org/schema/reference/buildings/building/). Bounded building downloads, optional height/floor information, geometry and IDs; check campus coverage.
2. [Overture attribution](https://docs.overturemaps.org/attribution/): buildings theme currently ODbL, plus source-specific attribution. Keep source manifests and comply with license/share-alike requirements; separate map data and independently created event data pending review.
3. [OSU FITS GIS guide](https://fits.osu.edu/kb/how-guide-gis-maps), [public building layer](https://gissvc.osu.edu/arcgis/rest/services/Apps/Campusmap_Buildings_POI/MapServer/1). The ArcGIS polygon layer advertises GeoJSON query format; fields BLDG_NUM, BLDG_NAME, Address. It is copyrighted; ask FITS whether public export, incorporation and redistribution are permitted. Do not use secure layers. [3D Campus Explorer guide](https://fits.osu.edu/kb/how-guide-3d-campus-explorer) and [announcement](https://fits.osu.edu/news/2025/10/22/discover-campus-3d-register-training) indicate public/restricted access varies. No assumption that university BIM models are reusable.
4. [OpenStreetMap tile policy](https://operations.osmfoundation.org/policies/tiles/): open data ≠ unrestricted public tile infrastructure. Avoid scraping tiles; use OpenFreeMap or a properly hosted extract.
5. [USGS 3DEP data](https://www.usgs.gov/3dep-product-news), [National Map download](https://www.usgs.gov/the-national-map-data-delivery/gis-data-download). Free elevation/LiDAR; exact local coverage/classification/date remains to be inspected. Avoid requester-pays AWS methods.

## Download experiment (not yet run)
Install Overture Python client in a local venv, then:
```sh
overturemaps download --bbox=-83.035,39.990,-82.995,40.025 -f geojson --type=building -o campus-buildings.geojson
```
This is a deliberately rough candidate extent including more than central campus; verify/crop. Check tool help/version, source licensing and data release. Do not assume height coverage. Record counts/height completeness, name completeness, source, checksum, bytes, and ambiguous duplicates. Never issue large repetitive queries.

## Cost
- [Obsidian license](https://obsidian.md/license) permits free local use; [storage](https://obsidian.md/help/data-storage) is local Markdown; optional Sync/Publish unnecessary.
- [Codex usage](https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan) is included with Plus within allowance. Use ChatGPT sign-in, avoid API-key billing/extra credits.
- [Vercel Hobby](https://vercel.com/docs/plans/hobby) is free for personal/noncommercial use within limits; [terms](https://vercel.com/legal/terms). Existing hosting might suffice; verify actual account.
- [Supabase pricing](https://supabase.com/pricing) free tier limits and pausing apply; verify current project's usage before applying any schema change. Start with fixture/snapshot, then reuse authorized existing public projection. No requirement for a new project or service.
- [Harness engineering](https://openai.com/index/harness-engineering/) and [AGENTS.md guidance](https://learn.chatgpt.com/docs/agent-configuration/agents-md) support a small instruction file and structured project documentation.
