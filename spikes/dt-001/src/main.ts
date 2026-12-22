import 'maplibre-gl/dist/maplibre-gl.css';
import './style.css';
import { describeHeight, loadBuildings, type Building } from './buildings';
import { createCampusMap, type Mode } from './campus-map';

const PAGE_SIZE = 40;

function element<T extends HTMLElement = HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing required page element ${id}`);
  return node as T;
}

const reset = element<HTMLButtonElement>('reset');
const topDown = element<HTMLButtonElement>('top-down');
const search = element<HTMLInputElement>('search');
const list = element<HTMLUListElement>('building-list');
const showMore = element<HTMLButtonElement>('show-more');
const buildingStatus = element('building-status');
const mapStatus = element('map-status');
const selectionHint = element('selection-hint');
const modeOptions = document.querySelectorAll<HTMLInputElement>('input[name="mode"]');

let mode: Mode = new URLSearchParams(window.location.search).get('mode') === 'baseline' ? 'baseline' : 'overture';
let campusMap: Awaited<ReturnType<typeof createCampusMap>> | undefined;
let buildings: Building[] = [];
let byId = new Map<string, Building>();
let selected: Building | null = null;
let visibleCount = PAGE_SIZE;
let statusMessage = 'Loading campus map…';

function updateMapStatus() {
  mapStatus.textContent = statusMessage;
  mapStatus.hidden = !statusMessage;
}

function updateSelectionHint() {
  selectionHint.hidden = mode === 'overture' && selected !== null;
  selectionHint.textContent = mode === 'overture'
    ? 'Choose a footprint on the map or use the building list.'
    : 'Use the building list or switch to Overture for map selection.';
}

function selectBuilding(building: Building, center = false) {
  selected = building;
  const { properties } = building;
  element('selection-title').textContent = properties.name ?? 'Unknown building';
  updateSelectionHint();
  element('source-id').textContent = properties.source.id;
  element('selection-height').textContent = describeHeight(properties);
  element('selection-source').textContent = properties.source.release;
  element('selection-fields').hidden = false;
  for (const button of list.querySelectorAll('button[data-building-id]')) {
    button.setAttribute('aria-pressed', String(button.getAttribute('data-building-id') === building.id));
  }
  campusMap?.setSelection(building, center);
}

function renderList() {
  const term = search.value.trim().toLowerCase();
  const matches = buildings.filter(({ id, properties }) =>
    (properties.name ?? 'Unknown building').toLowerCase().includes(term)
    || id.toLowerCase().includes(term)
    || properties.canonicalId?.toLowerCase().includes(term),
  );
  const shown = matches.slice(0, visibleCount);
  list.replaceChildren(...shown.map((building) => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.buildingId = building.id;
    button.setAttribute('aria-pressed', String(building.id === selected?.id));
    button.textContent = building.properties.name ?? `Unknown building · ${building.properties.source.id.slice(0, 8)}`;
    button.addEventListener('click', () => selectBuilding(building, true));
    item.append(button);
    return item;
  }));
  showMore.hidden = matches.length <= shown.length;
  buildingStatus.textContent = matches.length
    ? `${shown.length.toLocaleString()} of ${matches.length.toLocaleString()} footprints`
    : 'No matching buildings.';
}

for (const option of modeOptions) {
  option.checked = option.value === mode;
  option.addEventListener('change', () => {
    mode = option.value === 'baseline' ? 'baseline' : 'overture';
    campusMap?.setMode(mode);
    updateSelectionHint();
  });
}

reset.addEventListener('click', () => campusMap?.reset());
topDown.addEventListener('click', () => campusMap?.setTopDown());
search.addEventListener('input', () => {
  visibleCount = PAGE_SIZE;
  renderList();
});
showMore.addEventListener('click', () => {
  const previousCount = visibleCount;
  visibleCount += PAGE_SIZE;
  renderList();
  list.querySelectorAll('button')[previousCount]?.focus();
});

updateSelectionHint();
void loadBuildings().then((data) => {
  const collator = new Intl.Collator('en-US');
  buildings = data.sort((a, b) => {
    const aName = a.properties.name;
    const bName = b.properties.name;
    return Number(!aName) - Number(!bName) || collator.compare(aName ?? a.id, bName ?? b.id);
  });
  byId = new Map(buildings.map((building) => [building.id, building]));
  campusMap?.setBuildings(buildings);
  search.disabled = false;
  renderList();
}).catch((error: unknown) => {
  console.warn('Local building data unavailable', error);
  buildingStatus.textContent = 'Building data unavailable. Run the download and normalization commands to create the local extract.';
});

void createCampusMap(element('map'), (id) => {
  const building = byId.get(id);
  if (building) selectBuilding(building);
}, (message) => {
  statusMessage = message;
  updateMapStatus();
}).then((map) => {
  campusMap = map;
  map.setBuildings(buildings);
  map.setMode(mode);
  map.setSelection(selected);
  reset.disabled = false;
  topDown.disabled = false;
}).catch((error: unknown) => {
  console.warn('3D campus map unavailable', error);
  statusMessage = '3D view unavailable. Search and select buildings in the list.';
  updateMapStatus();
});
