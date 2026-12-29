import { AttributionControl, LngLatBounds, Map as MapLibre, Marker, NavigationControl, setWorkerUrl, type CameraOptions, type ExpressionSpecification, type GeoJSONSource, type StyleSpecification } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import type { mapFootprints, Building } from './buildings';

export type Mode = 'overture' | 'baseline';

const BASE_STYLE_URL = 'https://tiles.openfreemap.org/styles/bright';
const BASE_SOURCE = 'openmaptiles';
const CONTEXT = 'local-context';
const LOCAL_LAYER = 'overture-buildings';
const BASE_LAYER = 'openfreemap-buildings';
export const OPENING_BUILDINGS = ['Thompson Library', 'Ohio Union'];
// Approximate cartographic label, separate from reviewed building and event anchors.
const OVAL_LABEL: [number, number] = [-83.01265, 39.99952];

function ovalView(width: number, height: number): CameraOptions {
  const compact = width < 620;
  const scale = Math.min(width / (compact ? 1240 : 1060), height / 700);
  return {
    center: compact ? [-83.01156, 39.99927] : [-83.01165, 39.99895],
    zoom: Math.max(13.5, Math.min(16.35, 16.35 + Math.log2(scale))),
    pitch: compact ? 36 : 48,
    bearing: compact ? -24 : -16,
  };
}

type Landmark = { building: Building; anchor: NonNullable<Building['anchor']>; eventCount: number };

const plainStyle: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#e8e9e2' } }],
};

async function loadBasemap() {
  try {
    const response = await fetch(BASE_STYLE_URL, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(`OpenFreeMap style returned HTTP ${response.status}`);
    const style: StyleSpecification = await response.json();
    if (style.sources[BASE_SOURCE]?.type !== 'vector') throw new Error('OpenFreeMap building source is unavailable');
    return {
      ...style,
      layers: style.layers.filter((layer) =>
        layer.type !== 'fill-extrusion' && !(('source-layer' in layer) && layer['source-layer'] === 'building'),
      ),
    };
  } catch (error) {
    console.warn('OpenFreeMap style unavailable. Using the local map background.', error);
    return null;
  }
}

export async function createCampusMap(
  container: HTMLElement,
  onPick: (ids: string[]) => void,
  onMarkerPick: (building: Building) => void,
  onBasemap: (available: boolean) => void,
  onStatus: (message: string) => void,
) {
  setWorkerUrl(workerUrl);
  const map = new MapLibre({
    ...ovalView(container.clientWidth, container.clientHeight),
    container,
    style: plainStyle,
    hash: 'view',
    minZoom: 12,
    maxZoom: 20,
    maxPitch: 65,
    attributionControl: false,
  });
  map.addControl(new NavigationControl({ visualizePitch: true }), 'bottom-right');
  map.addControl(new AttributionControl({ compact: true }), 'bottom-left');

  let basemapFailed = false;
  map.on('error', (event) => {
    console.warn('Campus map resource error', event.error);
    basemapFailed = true;
    onStatus('Some map resources are unavailable.');
  });
  map.on('webglcontextlost', () => onStatus('3D view interrupted. Use the building list.'));
  map.on('webglcontextrestored', () => onStatus(basemapFailed ? 'Basemap unavailable.' : ''));

  try {
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error('Map did not load within 20 seconds')), 20_000);
      map.once('load', () => {
        window.clearTimeout(timer);
        resolve();
      });
    });
  } catch (error) {
    map.remove();
    throw error;
  }
  let mode: Mode = 'overture';
  let highlighted: string[] = [];
  let selectedId: string | undefined;
  const markers: Marker[] = [];
  const eventMarkers = new Map<string, Marker>();
  const oval = document.createElement('span');
  oval.className = 'landmark-label oval-label';
  oval.textContent = 'The Oval';
  new Marker({ element: oval }).setLngLat(OVAL_LABEL).addTo(map);
  const buildingColor = '#a69e97';
  for (const id of [CONTEXT, LOCAL_LAYER]) {
    map.addSource(id, {
      type: 'geojson', data: { type: 'FeatureCollection', features: [] },
      promoteId: 'renderId', attribution: 'Overture Maps Buildings · ODbL 1.0',
    });
    map.addLayer({
      id, type: 'fill-extrusion', source: id,
      paint: {
        'fill-extrusion-color': id === CONTEXT ? buildingColor
          : ['case', ['boolean', ['feature-state', 'selected'], false], '#d31936', '#246879'],
        'fill-extrusion-height': ['get', 'height'],
      },
    });
  }
  function setMode(next: Mode) {
    mode = next;
    for (const layer of [CONTEXT, LOCAL_LAYER]) {
      map.setLayoutProperty(layer, 'visibility', mode === 'overture' ? 'visible' : 'none');
    }
    if (map.getLayer(BASE_LAYER)) map.setLayoutProperty(BASE_LAYER, 'visibility', mode === 'baseline' ? 'visible' : 'none');
    for (const marker of markers) marker.getElement().hidden = mode !== 'overture';
  }

  // Add optional cartography around the local layers without replacing their sources or state.
  void loadBasemap().then(style => {
    if (!style) throw new Error('No context style');
    for (const [id, source] of Object.entries(style.sources)) map.addSource(id, source);
    if (style.glyphs) map.setGlyphs(style.glyphs);
    if (typeof style.sprite === 'string') map.setSprite(style.sprite);
    for (const layer of style.layers) {
      if (layer.type === 'background') continue;
      if (layer.type === 'symbol' && layer['source-layer'] === 'poi') {
        // Local labels stay readable beside the basemap's other points of interest.
        const notLocalLabel: ExpressionSpecification = ['!', ['in',
          ['coalesce', ['get', 'name_en'], ['get', 'name'], ''],
          ['literal', ['The Oval', ...OPENING_BUILDINGS, 'Curl Hall']],
        ]];
        // OpenFreeMap Bright supplies expression filters for its POI layers.
        const poiFilter = layer.filter as ExpressionSpecification | boolean | undefined;
        map.addLayer({ ...layer, filter: ['all', poiFilter ?? true, notLocalLabel] });
      } else {
        map.addLayer(layer, layer.type === 'symbol' ? undefined : CONTEXT);
      }
    }
    map.addLayer({
      id: BASE_LAYER, type: 'fill-extrusion', source: BASE_SOURCE, 'source-layer': 'building',
      filter: ['!=', ['get', 'hide_3d'], true],
      layout: { visibility: 'none' },
      paint: {
        'fill-extrusion-color': buildingColor,
        'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 0],
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
      },
    }, CONTEXT);
    setMode(mode);
    onBasemap(true);
  }).catch(error => {
    console.warn('Optional context unavailable', error);
    basemapFailed = true;
    onBasemap(false);
    onStatus('Basemap unavailable.');
  });

  map.on('click', ({ point: { x, y } }) => {
    if (mode !== 'overture') return;
    const hits = map.queryRenderedFeatures([[x - 3, y - 3], [x + 3, y + 3]], { layers: [LOCAL_LAYER] });
    onPick(hits.flatMap(hit => typeof hit.id === 'string' ? hit.id : []));
  });
  map.on('mouseenter', LOCAL_LAYER, () => { map.getCanvas().style.cursor = 'pointer'; });
  map.on('mouseleave', LOCAL_LAYER, () => { map.getCanvas().style.cursor = ''; });
  onStatus('');

  function highlight(ids: string[]) {
    for (const id of highlighted) map.removeFeatureState({ source: LOCAL_LAYER, id }, 'selected');
    highlighted = ids;
    for (const id of ids) map.setFeatureState({ source: LOCAL_LAYER, id }, { selected: true });
  }

  function travel(camera: CameraOptions) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) map.jumpTo(camera);
    else map.easeTo({ ...camera, duration: 430 });
  }

  function frameEvents(topInset: number) {
    if (!eventMarkers.size) return;
    const bounds = new LngLatBounds();
    let markerWidth = 0;
    let markerHeight = 0;
    for (const marker of eventMarkers.values()) {
      bounds.extend(marker.getLngLat());
      markerWidth = Math.max(markerWidth, marker.getElement().offsetWidth);
      markerHeight = Math.max(markerHeight, marker.getElement().offsetHeight);
    }

    const margin = 12;
    const box = container.getBoundingClientRect();
    const attribution = container.querySelector('.maplibregl-ctrl-attrib')?.getBoundingClientRect();
    const navigation = container.querySelector('.maplibregl-ctrl-group')?.getBoundingClientRect();
    const bottomInset = attribution ? box.bottom - attribution.top : 0;
    const rightInset = navigation ? box.right - navigation.left : 0;
    // The anchor is at the bottom center of its label. Fit the label and controls within the viewport.
    const left = Math.min(markerWidth / 2 + margin, box.width / 2 - margin);
    const right = Math.min(left + rightInset, box.width - left - 2 * margin);
    const bottom = Math.min(bottomInset + margin, box.height / 2 - margin);
    const top = Math.min(topInset + markerHeight + margin, box.height - bottom - 2 * margin);
    const camera = map.cameraForBounds(bounds, {
      padding: { top, bottom, left, right },
      maxZoom: 17,
    });
    if (camera) travel({ ...camera, pitch: 0, roll: 0 });
  }

  return {
    setBuildings(data: ReturnType<typeof mapFootprints>, verified: boolean) {
      map.getSource<GeoJSONSource>(verified ? LOCAL_LAYER : CONTEXT)?.setData(data);
      if (verified) highlight(highlighted);
    },
    setLandmarks(landmarks: Landmark[], eventNoun: string) {
      for (const marker of markers) marker.remove();
      markers.length = 0;
      eventMarkers.clear();
      for (const { building, anchor, eventCount } of landmarks) {
        const label = document.createElement('span');
        label.textContent = building.name;
        let element: HTMLElement = label;
        label.className = 'landmark-label';
        if (eventCount) {
          const button = document.createElement('button');
          button.type = 'button';
          // The HTML event and building lists provide keyboard access to these same locations.
          button.tabIndex = -1;
          button.className = 'event-marker';
          button.dataset.buildingId = building.id;
          button.setAttribute('aria-label', building.name + ', ' + eventCount + ' ' + eventNoun + (eventCount === 1 ? '' : 's'));
          button.setAttribute('aria-pressed', String(building.id === selectedId));
          const count = document.createElement('span');
          count.className = 'event-count';
          count.textContent = String(eventCount);
          button.append(count, label);
          button.addEventListener('click', event => {
            event.stopPropagation();
            onMarkerPick(building);
          });
          element = button;
        }
        element.hidden = mode !== 'overture';
        const marker = new Marker({ element, anchor: 'bottom', offset: [0, -6] }).setLngLat(anchor).addTo(map);
        markers.push(marker);
        if (eventCount) eventMarkers.set(building.id, marker);
      }
    },
    setMode,
    setSelection(building: Building | undefined, center: boolean) {
      selectedId = building?.id;
      highlight(building?.parts.map(p => p.renderId) ?? []);
      for (const [id, marker] of eventMarkers) marker.getElement().setAttribute('aria-pressed', String(id === selectedId));
      if (center && building?.anchor) travel({ center: building.anchor, zoom: Math.max(16.5, map.getZoom()) });
    },
    frameEvents,
    reset() { travel(ovalView(container.clientWidth, container.clientHeight)); },
    setTopDown() { travel({ pitch: 0, bearing: 0 }); },
  };
}
