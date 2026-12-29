# Product scope — proposal
## Product vision

Build a polished, immersive, production-quality 3D explorer of Ohio State’s Columbus campus integrated with the existing OSU Club Events platform. Students should recognize campus landmarks, orient themselves as they move through the map, and discover where events are happening. OSU Club Events remains the source of event information. The explorer adds campus context and links back to event details.

The map is a destination people can open directly. Start with a recognizable campus view, let students explore buildings, and surface events where they happen. The event list also provides a way to find a building and a place to keep events with unresolved locations visible. [First map-first milestone](tasks/DT-004.md)

[DT-001](tasks/DT-001.md) is a feasibility prototype. The MVP establishes reliable building selection and event discovery. The [roadmap](Roadmap.md) carries higher visual fidelity and production readiness through separate acceptance gates. Keep additional spending at $0 and prefer free, open-source technology with appropriately licensed data and assets.

## Problem
Students want to see what events are happening near them/on campus and understand the venues without manually looking up every building.

## MVP
- Desktop and mobile-friendly campus map: pan, zoom, tilt, rotation and reset.
- Recognizable campus footprints with approximate or documented heights.
- Building selection/search, accessible list and a readable detail sheet.
- Upcoming events for a selected building; selecting an event flies to the matching building.
- Filters by date and club; clear unknown/unresolved locations in the list.
- Source attribution, data refresh timestamp, no invented locations.
- Link back to OSU Club Events rather than duplicating event extraction.

## Non-goals (MVP)
First-person game, photorealism, indoor floor plans, room coordinates, navigation, occupancy, new scraping or LLM API calls, paid mapping APIs, user authentication.

## Launch checks (proposed, set after spike)

- Test intended campus extent, 10 well-known buildings, building selection and event-to-building navigation.
- Hand-label a varied sample of at least 30 real event-location strings and report precision and coverage separately. Prevent false matches by design.
- Demonstrate empty, ambiguous, outdoor, online and off-campus states.
- Review saved views of representative landmarks for recognizability, visual consistency and orientation. Verify camera controls and building selection in the integrated experience.
- Set performance budgets before release review. Measure load and map interaction on the developer laptop and a physical handset, and verify the list with a keyboard and screen reader. Record devices, browsers and actual results.
- Confirm $0 additional spending, proper attribution, usable fallback UI and read-only production event access.
