# Product scope — proposal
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
- Benchmark on the developer laptop and one mobile viewport; record browser, device and actual metrics.
- Confirm zero paid dependencies, proper attributions, usable fallback UI, and no production writes.
