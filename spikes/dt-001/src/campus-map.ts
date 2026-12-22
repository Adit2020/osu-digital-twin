import { AttributionControl, Map as MapLibre, NavigationControl, setWorkerUrl, type CameraOptions, type GeoJSONSource, type StyleSpecification } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { mapFootprints, type Building } from './buildings';

export type Mode = 'overture' | 'baseline';

const BASE_STYLE_URL = 'https://tiles.openfreemap.org/styles/bright';
const BASE_SOURCE = 'openmaptiles';
const LOCAL_LAYER = 'overture-buildings';
const BASE_LAYER = 'openfreemap-buildings';
const CAMPUS_VIEW: CameraOptions = {
  center: [-83.0175, 40.0008], zoom: 15.25, pitch: 48, bearing: -16,
};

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
  onSelect: (id: string) => void,
  onStatus: (message: string) => void,
) {
  const basemap = await loadBasemap();
  setWorkerUrl(workerUrl);
  const map = new MapLibre({
    ...CAMPUS_VIEW,
    container,
    style: basemap ?? plainStyle,
    hash: 'view',
    minZoom: 13,
    maxZoom: 20,
    maxPitch: 65,
    attributionControl: false,
  });
  map.addControl(new NavigationControl({ visualizePitch: true }), 'bottom-right');
  map.addControl(new AttributionControl({ compact: true }), 'bottom-left');

  let basemapFailed = !basemap;
  map.on('error', (event) => {
    console.warn('Campus map resource error', event.error);
    basemapFailed = true;
    onStatus('Basemap unavailable. Local buildings and the list can still be used.');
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
  const beforeLabel = map.getStyle().layers.find((layer) => layer.type === 'symbol')?.id;
  const buildingColor = '#9c9691';
  map.addSource('campus', {
    type: 'geojson',
    data: mapFootprints([]),
    promoteId: 'buildingId',
    attribution: 'Overture Maps Buildings · ODbL 1.0',
  });
  map.addLayer({
    id: LOCAL_LAYER,
    type: 'fill-extrusion',
    source: 'campus',
    paint: {
      'fill-extrusion-color': ['case', ['boolean', ['feature-state', 'selected'], false], '#b42339', buildingColor],
      'fill-extrusion-height': ['get', 'height'],
    },
  }, beforeLabel);
  if (basemap) {
    map.addLayer({
      id: BASE_LAYER,
      type: 'fill-extrusion',
      source: BASE_SOURCE,
      'source-layer': 'building',
      filter: ['!=', ['get', 'hide_3d'], true],
      layout: { visibility: 'none' },
      paint: {
        'fill-extrusion-color': buildingColor,
        'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 0],
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
      },
    }, beforeLabel);
  }

  let mode: Mode = 'overture';
  let selected: string | null = null;
  map.on('click', LOCAL_LAYER, (event) => {
    const id = event.features?.[0]?.id;
    if (mode === 'overture' && typeof id === 'string') onSelect(id);
  });
  map.on('mouseenter', LOCAL_LAYER, () => { map.getCanvas().style.cursor = 'pointer'; });
  map.on('mouseleave', LOCAL_LAYER, () => { map.getCanvas().style.cursor = ''; });
  onStatus(basemapFailed ? 'Basemap unavailable. Local buildings and the list can still be used.' : '');

  return {
    setBuildings(buildings: Building[]) {
      map.getSource<GeoJSONSource>('campus')?.setData(mapFootprints(buildings));
    },
    setMode(nextMode: Mode) {
      mode = nextMode;
      map.setLayoutProperty(LOCAL_LAYER, 'visibility', mode === 'overture' ? 'visible' : 'none');
      if (basemap) map.setLayoutProperty(BASE_LAYER, 'visibility', mode === 'baseline' ? 'visible' : 'none');
    },
    setSelection(building: Building | null, center = false) {
      if (selected !== null) map.removeFeatureState({ source: 'campus', id: selected }, 'selected');
      selected = building?.id ?? null;
      if (building) {
        map.setFeatureState({ source: 'campus', id: building.id }, { selected: true });
        if (center) map.jumpTo({ center: building.properties.anchor });
      }
    },
    reset() { map.jumpTo(CAMPUS_VIEW); },
    setTopDown() { map.jumpTo({ pitch: 0, bearing: 0 }); },
  };
}
