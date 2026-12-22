# Architecture — proposal
## Design
Prefer a separate, disposable map prototype initially. If validated, add an isolated /map route to the existing Next.js website (subject to repository inspection) and reuse its public event data access. No duplicate scraping or database by default.

```mermaid
flowchart TD
  A[Open geographic data] --> B[Repeatable local import]
  B --> C[Versioned building dataset and alias index]
  D[Existing event ingestion and storage] --> E[Read-only event adapter]
  C --> F[Location resolution]
  E --> F
  C --> G[MapLibre renderer]
  F --> G
  F --> H[Accessible event and building list]
  G --> H
```

## Boundaries
- Geodata: static normalized WGS84 GeoJSON features (longitude, latitude); validated Polygon/MultiPolygon, canonical ID, name, source metadata, height and height provenance. Do not confuse roofprint/ground footprint or CRS.
- Renderer: MapLibre fill-extrusion and a keyed selection layer; camera state and map interaction only. Prevent overlapping default/custom building layers. Load a map only client-side in Next.js.
- Location resolver: normalizes strings, matches reviewed names/aliases/addresses, extracts room text only if supported, refuses ambiguous matches. Pure deterministic function and audited results.
- Events adapter: approved read-only public projection or fixture; existing event ID, title, club, startsAt timezone-aware, location text and event URL. Contract is provisional until repo inspection.
- UI: map selection and list share canonical building ID; keyboard navigable list; loading/error/empty states and 2D or list fallback.

## Proposed contracts (illustrative, not existing schema)
Building: id, name, aliases[], geometry, anchor, heightM, heightSource = measured | source | floors_estimate | default_estimate | unknown, sourceDataset, sourceId.
Resolution: eventId, rawLocation, buildingId|null, status = matched | ambiguous | unmatched | off_campus | online | outdoor, method, evidence, reviewedAt|null.
Use separately versioned datasets. Record map source license and avoid redistributing a mixed database until rights are checked. Do not infer actual room coordinates; place an event at a building-level representative point.

## Height policy
Prefer valid supplied height, then documented floor-count estimate (e.g., initial 3.5m/floor assumption), otherwise clearly marked display-only height. No false measured-height claims. Later use ground-normalized LiDAR roof samples joined to polygons, excluding vegetation, validating against landmarks.

## Testing
Unit: aliases, whitespace/punctuation, collisions, ambiguity, coordinates, valid height fallbacks. Integration: dataset mapping, adapter contract, event/date filtering including timezone. Browser: select building, click event, unknown location, mobile, WebGL failure. CI: lint, typecheck, tests, build. Use fixture data; no production credentials.
