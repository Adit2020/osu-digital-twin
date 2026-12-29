import 'maplibre-gl/dist/maplibre-gl.css';
import './style.css';
import { describeHeight, matches, resolvePick, type Building, type Catalog } from './buildings';
import { loadSnapshot } from './snapshot';
import { createCampusMap, OPENING_BUILDINGS, type Mode } from './campus-map';
import { locateEvents, renderEventList } from './event-list';
import { eventPilot, events } from './event-source';

function element<T extends HTMLElement = HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error('Missing required page element ' + id);
  return node as T;
}

const reset = element<HTMLButtonElement>('reset');
const topDown = element<HTMLButtonElement>('top-down');
const search = element<HTMLInputElement>('search');
const list = element<HTMLUListElement>('building-list');
const eventList = element<HTMLUListElement>('event-list');
const buildingStatus = element('building-status');
const mapStatus = element('map-status');
const selectionHint = element('selection-hint');
const selectionTitle = element('selection-title');
const clearSelection = element<HTMLButtonElement>('clear-selection');
const showBuildings = element<HTMLButtonElement>('show-buildings');
const showEvents = element<HTMLButtonElement>('show-events');
const allEvents = element<HTMLButtonElement>('all-events');
const mapKey = element('map-key');
const mappedEventCount = element('mapped-event-count');
const showMappedEvents = element<HTMLButtonElement>('show-mapped-events');
const noMappedEvents = element('no-mapped-events');
const modeOptions = document.querySelectorAll<HTMLInputElement>('input[name="mode"]');
const eventTitle = eventPilot ? 'Club Events pilot' : 'Demo events';
const eventNoun = eventPilot ? 'event' : 'demo event';
const browseEvents = eventPilot ? 'browse Club Events' : 'browse demo events';

if (eventPilot) {
  element('event-source').textContent =
    `Local snapshot from ${eventPilot.capturedAt.slice(0, 10)} UTC. ` +
    `${eventPilot.windowStart} through ${eventPilot.windowEnd}, Eastern Time.`;
  selectionHint.textContent = 'Choose a building or ' + browseEvents + '.';
}

type Panel = 'buildings' | 'events' | 'building';
let panel: Panel = 'buildings';
let mode: Mode = 'overture';
let campusMap: Awaited<ReturnType<typeof createCampusMap>> | undefined;
let catalog: Catalog | undefined;
let locatedEvents = locateEvents(events);
let mappedCount = 0;
let selected: Building | undefined;
let verified = false;
let mapMessage = 'Loading campus map…';
let geometryMessage = '';
let backgroundMessage = '';
let registryMessage = '';
let pickMessage = '';

function updateStatus() {
  mapStatus.textContent = [mapMessage, geometryMessage, backgroundMessage, pickMessage].filter(Boolean).join(' ');
  mapStatus.hidden = !mapStatus.textContent;
  if (registryMessage) selectionHint.textContent = registryMessage;
  else if (selected) {
    const count = locatedEvents.byBuilding.get(selected.id)?.length ?? 0;
    selectionHint.textContent = count + ' ' + eventNoun + (count === 1 ? '' : 's');
  }
  else if (!campusMap || !verified) selectionHint.textContent = 'Find buildings by name or alias, or ' + browseEvents + '.';
  else selectionHint.textContent = mode === 'baseline'
    ? 'Comparison view. Switch to Overture for map selection.'
    : 'Choose a building or ' + browseEvents + '.';
  mapKey.hidden = !verified || !campusMap;
  const countLabel = mappedCount === 1 ? '1 mapped event' : mappedCount + ' mapped events';
  if (mappedEventCount.textContent !== countLabel) mappedEventCount.textContent = countLabel;
  showMappedEvents.hidden = mappedCount === 0;
  noMappedEvents.hidden = mappedCount > 0;
}

function field(title: string, value: string, code = false) {
  const term = document.createElement('dt');
  term.textContent = title;
  const description = document.createElement('dd');
  description.textContent = value;
  if (code) description.className = 'source-id';
  element('selection-fields').append(term, description);
}

function selectBuilding(building: Building, origin: 'map' | 'search' | 'event') {
  selected = building;
  pickMessage = '';
  selectionTitle.textContent = building.name;
  clearSelection.hidden = false;
  const details = element('selection-fields');
  details.replaceChildren();
  element<HTMLDetailsElement>('building-details').open = false;
  if (building.aliases.length) field('Also listed as', building.aliases.map(a => a.name).join(' · '));
  if (building.address) field('Address', building.address);
  if (building.decision === 'unavailable' && building.reason) field('Location unavailable', building.reason);
  for (const p of building.parts) {
    field(p.role === 'primary' ? 'Primary height' : 'Additional footprint height', describeHeight(p));
    field('Height notes', p.rationale);
    field('Source name', p.name ?? 'Unknown');
    field('Overture ' + p.source.release + ' · v' + p.version, p.upstreamId, true);
  }
  field('Building ID', building.id, true);
  details.dataset.buildingId = building.id;
  for (const button of list.querySelectorAll<HTMLButtonElement>('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.buildingId === building.id));
  }
  updateStatus();
  if (origin !== 'map' && mode === 'baseline') changeMode('overture');
  campusMap?.setSelection(building, origin !== 'map');
  if (origin !== 'event') setPanel('building');
  if (origin === 'search') selectionTitle.focus();
}

function renderList() {
  if (!catalog) return;
  const results = matches(catalog.data, search.value).sort((a, b) => a.name.localeCompare(b.name, 'en-US'));
  list.replaceChildren(...results.map(building => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.buildingId = building.id;
    button.setAttribute('aria-pressed', String(building.id === selected?.id));
    button.textContent = building.name;
    if (building.aliases.length) {
      const aliases = document.createElement('small');
      aliases.textContent = building.aliases.map(a => a.name).join(' · ');
      button.append(aliases);
    }
    button.addEventListener('click', () => selectBuilding(building, 'search'));
    item.append(button);
    return item;
  }));
  buildingStatus.textContent = results.length
    ? results.length + (results.length === 1 ? ' building' : ' buildings')
    : 'No matching buildings.';
}

function refreshEvents() {
  const scoped = panel === 'building' && selected;
  const rows = scoped ? locatedEvents.byBuilding.get(scoped.id) ?? [] : locatedEvents.rows;
  const empty = element('event-empty');
  empty.hidden = rows.length > 0;
  empty.textContent = scoped
    ? (eventPilot ? 'No pilot events at this building.' : 'No demo events at this building.')
    : 'No events in this snapshot window.';
  allEvents.hidden = !scoped;
  element('building-details').hidden = !scoped;
  renderEventList(eventList, rows, Boolean(registryMessage), scoped ? undefined : building => selectBuilding(building, 'event'));
}

function setPanel(next: Panel) {
  panel = next;
  element('buildings').hidden = panel !== 'buildings';
  element('events').hidden = panel === 'buildings';
  showBuildings.setAttribute('aria-pressed', String(panel === 'buildings'));
  showEvents.setAttribute('aria-pressed', String(panel !== 'buildings'));
  element('events-title').textContent = panel === 'building' ? 'Events at this building' : eventTitle;
  element('panel-content').scrollTop = 0;
  refreshEvents();
}

function changeMode(next: Mode) {
  mode = next;
  for (const option of modeOptions) option.checked = option.value === mode;
  campusMap?.setMode(mode);
  updateStatus();
}

for (const option of modeOptions) {
  option.addEventListener('change', () => changeMode(option.value === 'baseline' ? 'baseline' : 'overture'));
}
showBuildings.addEventListener('click', event => {
  setPanel('buildings');
  if (event.detail === 0 && !search.disabled) search.focus();
});
showEvents.addEventListener('click', () => setPanel('events'));
allEvents.addEventListener('click', () => {
  setPanel('events');
  element('events-title').focus();
});
clearSelection.addEventListener('click', () => {
  selected = undefined;
  campusMap?.setSelection(undefined, false);
  selectionTitle.textContent = 'Explore campus';
  clearSelection.hidden = true;
  const details = element('selection-fields');
  details.replaceChildren();
  delete details.dataset.buildingId;
  renderList();
  updateStatus();
  if (panel === 'building') setPanel('buildings');
  selectionTitle.focus();
});
reset.addEventListener('click', () => campusMap?.reset());
topDown.addEventListener('click', () => campusMap?.setTopDown());
showMappedEvents.addEventListener('click', () => {
  if (!campusMap || !verified || !mappedCount) return;
  if (mode !== 'overture') changeMode('overture');
  const panelTop = element('map').getBoundingClientRect().top;
  const overlays = [element('map-actions'), mapKey, mapStatus].filter(node => !node.hidden);
  const topInset = Math.max(...overlays.map(node => node.getBoundingClientRect().bottom)) - panelTop;
  campusMap.frameEvents(topInset);
});
search.addEventListener('input', renderList);
refreshEvents();

function pick(ids: string[]) {
  if (!catalog || !verified) return;
  const result = resolvePick(ids, catalog.owners);
  if (result === 'ambiguous') {
    pickMessage = 'Multiple buildings here. Choose one from the list.';
    search.value = '';
    renderList();
    updateStatus();
    return;
  }
  const building = result && catalog.byId.get(result);
  if (building) selectBuilding(building, 'map');
  else {
    pickMessage = '';
    updateStatus();
  }
}

const mapReady = createCampusMap(element('map'), pick, building => selectBuilding(building, 'map'), available => {
  for (const option of modeOptions) option.disabled = !available;
  if (available && new URLSearchParams(location.search).get('mode') === 'baseline') changeMode('baseline');
}, message => {
  mapMessage = message;
  updateStatus();
}).then(map => {
  campusMap = map;
  map.setMode(mode);
  if (selected) map.setSelection(selected, true);
  reset.disabled = topDown.disabled = false;
  updateStatus();
}).catch((error: unknown) => {
  console.warn('3D campus map unavailable', error);
  document.body.classList.add('list-only');
  mapMessage = '3D view unavailable. Use the building list.';
  updateStatus();
});

void loadSnapshot().then(snapshot => {
  catalog = snapshot.catalog;
  locatedEvents = locateEvents(events, catalog);
  search.disabled = false;
  renderList();
  refreshEvents();
  void snapshot.verified().then(async data => {
    await mapReady;
    campusMap?.setBuildings(data, true);
    if (campusMap) {
      const landmarks = [...snapshot.catalog.byId.values()].flatMap(building => {
        const eventCount = locatedEvents.byBuilding.get(building.id)?.length ?? 0;
        return building.anchor && (eventCount || OPENING_BUILDINGS.includes(building.name))
          ? [{ building, anchor: building.anchor, eventCount }]
          : [];
      });
      campusMap.setLandmarks(landmarks, eventNoun);
      mappedCount = landmarks.reduce((total, landmark) => total + landmark.eventCount, 0);
    }
    verified = true;
    updateStatus();
  }).catch((error: unknown) => {
    console.warn('Verified geometry unavailable', error);
    geometryMessage = 'Verified outlines unavailable. Choose a building from the list.';
    updateStatus();
  });
  void snapshot.background().then(async data => {
    await mapReady;
    campusMap?.setBuildings(data, false);
  }).catch((error: unknown) => {
    console.warn('Background geometry unavailable', error);
    backgroundMessage = 'Background outlines unavailable.';
    updateStatus();
  });
}).catch((error: unknown) => {
  console.warn('Invalid registry', error);
  registryMessage = 'Building registry unavailable. Search and map selection are disabled.';
  buildingStatus.textContent = registryMessage;
  if (panel === 'buildings') setPanel('events');
  else refreshEvents();
  updateStatus();
});
