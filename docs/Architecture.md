# Architecture — proposal
## Design
DT-001 established the feasibility of the local interactive map. DT-002 extended that viewer with a reviewed building registry. The [local Club Events integration](Status.md#integrated-local-club-events-pilot) uses a small server-side event projection and existing detail routes. The `/map` route supports fictional fixtures and an opt-in, read-only SQLite preview for a 28-day Eastern Time window. It consumes the Digital Twin's pinned registry and geometry from a local snapshot directory. Event ingestion and storage stay in Club Events. Production event access and deployment require separate authorization.

Keep the registry and event resolver independent of rendering so the campus view can gain better landmark geometry, styling and camera interactions while preserving building references and the accessible list. Evaluate visual improvements against the [product launch checks](Product.md#launch-checks-proposed-set-after-spike) and $0 spending constraint.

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
  C --> H
```

## Boundaries
- Validate whole WGS84 GeoJSON Polygon and MultiPolygon features in longitude, latitude order. Preserve holes, source metadata and the distinction between roofprint and ground footprint. Assign canonical IDs through reviewed links.
- Use MapLibre fill-extrusion and a keyed selection layer for the current approach. Keep camera state and map interaction in the renderer. Prevent overlapping default/custom building layers. Load the map client-side if the integration uses a server-rendered website.
- Treat illustrative exterior detail as a rendering layer associated with a reviewed building ID. Keep the reviewed footprint, height provenance and event anchor in the registry snapshot. Replace the corresponding extrusion only after the detail loads and preserve canonical picking and the extrusion fallback. [Thompson proof](Status.md#thompson-library-exterior)
- Keep the future location resolver pure and deterministic. Normalize strings, match reviewed names, aliases and addresses, extract room text only if supported, refuse ambiguous matches and audit results.
- The future events adapter uses the verified Club Events source shape with event ID, title, organization, calendar dates, nullable times, nullable location text and the event detail path. Preserve the application's New York calendar semantics. Use fixtures for local work and keep production reads separately authorized.
- Share canonical selection between map and keyboard-accessible list. Handle loading, errors and empty results in HTML.
- The integrated map verifies snapshot bytes in the browser with Web Crypto. Device test setup must serve the fixture route in a secure context. Keep HTML event links usable when interactive map verification cannot complete. [Origin check](Status.md#map-usability)

## Registry contracts

[DT-002](tasks/DT-002.md) implements [ADR-002](decisions/ADR-002.md) in the existing interactive viewer. The local snapshot and map-to-list flow passed acceptance at `384dcfa`.

| Record | Responsibility |
| --- | --- |
| Canonical identity | A stored `osu-columbus:bldg:<uuidv4>` identifies one physical building through renames and source changes. Keep display name, reviewed aliases, optional address, evidence and active or retired status. Retire only by review, preserve history and any explicit successor, and reject dropped, reused or reactivated IDs. Retired records have no active search, aliases, links, anchors or picks. |
| Reviewed link | In a snapshot each `(dataset, theme, type, release, upstreamId)` links at most once to an active `canonicalId`. Keep source version, primary or additional role and review evidence. Same-release corrections create a new snapshot with an audited change. |
| Normalized footprint | Keep the source geometry, key, version, contributors, nullable name, interior point, height provenance and unique render ID `overture:<GERS ID>`. Only verified geometry joins to canonical selection. Background serves as context. |
| Active building view | A mapped building has exactly one primary link and zero or more additional links. Its anchor is the primary footprint's checked interior point. Select all linked render IDs together. An unavailable building retains searchable details and a reason with null anchor, zero current links and zero render IDs. |
| Local snapshot | An immutable registry with alias index, verified and background collections and a digest manifest share a snapshot ID. Validate and switch or roll back the whole directory. Search requires a valid registry. Map picks also require a complete verified join. The list works without the map, and local picks work without basemap or background. |

## Height policy

Review each footprint independently. Preserve nullable `sourceHeightM` and `floorCount`, contributors and rationale. Set `heightKind` to `source` for an applicable supplied value or `floors_estimate` for justified floors × 3.5 m. Both use `displayHeightM = heightM`. Otherwise use `display_only` with null `heightM` and 7 m for display. Measurement and building-part work remain outside DT-002. Later consider ground-normalized LiDAR roof samples joined to polygons, excluding vegetation and validating against landmarks.

## Future event resolution

The illustrative resolution record contains eventId, rawLocation, buildingId (canonical ID or null), status (matched, ambiguous, unmatched, off_campus, online or outdoor), method, evidence and nullable reviewedAt. Use separately versioned datasets. Place a resolved event only at an available building anchor. Never infer room coordinates. Review licensing before any redistribution.

## Testing

The [DT-002 milestone](tasks/DT-002.md#acceptance) covers one real Overture `2026-12-16.0` snapshot at $0. Verify the reviewed mappings, deterministic offline build, focused invalid-data and selection cases, and the integrated map and list on the local production build. Use synthetic fixtures for edge cases that the pin does not contain.

Later integration tests should cover adapter contracts, event and date filtering including time zones, event selection and unknown locations. Run lint, typecheck, tests and build with fixtures and no production credentials.
