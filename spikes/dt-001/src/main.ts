import 'maplibre-gl/dist/maplibre-gl.css';
import './style.css';
import { describeHeight, matches, resolvePick, type Building, type Catalog } from './buildings';
import { loadSnapshot } from './snapshot';
import { createCampusMap, type Mode } from './campus-map';

function element<T extends HTMLElement = HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error('Missing required page element ' + id);
  return node as T;
}

const reset = element<HTMLButtonElement>('reset');
const topDown = element<HTMLButtonElement>('top-down');
const search = element<HTMLInputElement>('search');
const list = element<HTMLUListElement>('building-list');
const buildingStatus = element('building-status');
const mapStatus = element('map-status');
const selectionHint = element('selection-hint');
const modeOptions = document.querySelectorAll<HTMLInputElement>('input[name="mode"]');

let mode: Mode = 'overture';
let campusMap: Awaited<ReturnType<typeof createCampusMap>> | undefined;
let catalog: Catalog | undefined;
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
  selectionHint.hidden = !!selected && mode === 'overture';
  if (registryMessage) selectionHint.textContent = registryMessage;
  else if (!campusMap || !verified) selectionHint.textContent = 'Use the building list to search by name or alias.';
  else selectionHint.textContent = mode === 'baseline'
    ? 'Comparison view. Switch to Overture for map selection.'
    : 'Choose a teal building on the map or search the list.';
}

function field(title: string, value: string, code = false) {
  const term = document.createElement('dt');
  term.textContent = title;
  const description = document.createElement('dd');
  description.textContent = value;
  if (code) description.className = 'source-id';
  element('selection-fields').append(term, description);
}

function selectBuilding(building: Building, fromList: boolean) {
  selected = building;
  pickMessage = '';
  element('selection-title').textContent = building.name;
  const details = element('selection-fields');
  details.replaceChildren();
  details.hidden = false;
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
  if (!fromList && search.value) {
    search.value = '';
    renderList();
  }
  for (const button of list.querySelectorAll<HTMLButtonElement>('button')) {
    const active = button.dataset.buildingId === building.id;
    button.setAttribute('aria-pressed', String(active));
    if (active && !fromList) list.scrollTop = button.offsetTop - list.offsetTop;
  }
  if (!fromList) element('sidebar').scrollTop = 0;
  updateStatus();
  campusMap?.setSelection(building, fromList);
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
    button.addEventListener('click', () => selectBuilding(building, true));
    item.append(button);
    return item;
  }));
  buildingStatus.textContent = results.length
    ? results.length + (results.length === 1 ? ' building' : ' buildings')
    : 'No matching buildings.';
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
reset.addEventListener('click', () => campusMap?.reset());
topDown.addEventListener('click', () => campusMap?.setTopDown());
search.addEventListener('input', renderList);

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
  if (building) selectBuilding(building, false);
  else {
    pickMessage = '';
    updateStatus();
  }
}

const mapReady = createCampusMap(element('map'), pick, available => {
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
  search.disabled = false;
  renderList();
  void snapshot.verified().then(async data => {
    await mapReady;
    campusMap?.setBuildings(data, true);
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
  updateStatus();
});
