import { AttributionControl, Map as MapLibre, NavigationControl, setWorkerUrl, type CameraOptions, type GeoJSONSource, type StyleSpecification } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import type { mapFootprints, Building } from './buildings';

export type Mode = 'overture' | 'baseline';

const BASE_STYLE_URL = 'https://tiles.openfreemap.org/styles/bright';
const BASE_SOURCE = 'openmaptiles';
const CONTEXT = 'local-context';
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
  onPick: (ids: string[]) => void,
  onBasemap: (available: boolean) => void,
  onStatus: (message: string) => void,
) {
  setWorkerUrl(workerUrl);
  const map = new MapLibre({
    ...CAMPUS_VIEW,
    container,
    style: plainStyle,
    hash: 'view',
    minZoom: 13,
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
  }

  // Add optional cartography around the local layers without replacing their sources or state.
  void loadBasemap().then(style => {
    if (!style) throw new Error('No context style');
    for (const [id, source] of Object.entries(style.sources)) map.addSource(id, source);
    if (style.glyphs) map.setGlyphs(style.glyphs);
    if (typeof style.sprite === 'string') map.setSprite(style.sprite);
    for (const layer of style.layers) {
      if (layer.type === 'background') continue;
      map.addLayer(layer, layer.type === 'symbol' ? undefined : CONTEXT);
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

  return {
    setBuildings(data: ReturnType<typeof mapFootprints>, verified: boolean) {
      map.getSource<GeoJSONSource>(verified ? LOCAL_LAYER : CONTEXT)?.setData(data);
      if (verified) highlight(highlighted);
    },
    setMode,
    setSelection(building: Building, center: boolean) {
      highlight(building.parts.map(p => p.renderId));
      if (center && building.anchor) map.jumpTo({ center: building.anchor });
    },
    reset() { map.jumpTo(CAMPUS_VIEW); },
    setTopDown() { map.jumpTo({ pitch: 0, bearing: 0 }); },
  };
}
