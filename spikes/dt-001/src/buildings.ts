import type { Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson';

type Contributor = {
  dataset: string;
  property?: string | null;
  record_id?: string | null;
  license?: string | null;
  update_time?: string | null;
  version?: string | null;
};

type BuildingProperties = {
  canonicalId: string | null;
  name: string | null;
  anchor: [number, number];
  sourceHeightM: number | null;
  floorCount: number | null;
  displayHeightM: number;
  heightSource: 'source' | 'floors_estimate' | 'default_estimate';
  source: {
    id: string;
    version: number | null;
    dataset: string;
    release: string;
    license: string;
    contributors: Contributor[];
  };
};

type Footprint = Polygon | MultiPolygon;
export type Building = Feature<Footprint, BuildingProperties> & { id: string };

export async function loadBuildings(): Promise<Building[]> {
  const response = await fetch(`${import.meta.env.BASE_URL}generated/buildings.geojson`, {
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Building dataset returned HTTP ${response.status}`);
  const collection: FeatureCollection<Footprint, BuildingProperties> = await response.json();
  if (collection.type !== 'FeatureCollection' || !Array.isArray(collection.features) || !collection.features.length) {
    throw new Error('Building dataset is empty or invalid');
  }
  return collection.features.map((feature) => {
    if (typeof feature.id !== 'string' || !feature.properties.source?.id) {
      throw new Error('Building dataset is missing a feature or upstream ID');
    }
    return { ...feature, id: feature.id };
  });
}

export function mapFootprints(buildings: Building[]): FeatureCollection<Footprint, { buildingId: string; height: number }> {
  return {
    type: 'FeatureCollection',
    features: buildings.map(({ id, geometry, properties }) => ({
      type: 'Feature', id, geometry, properties: { buildingId: id, height: properties.displayHeightM },
    })),
  };
}

export function describeHeight(properties: BuildingProperties): string {
  const meters = `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(properties.displayHeightM)} m`;
  switch (properties.heightSource) {
    case 'source': return `${meters} · supplied by the source`;
    case 'floors_estimate': return `${meters} · estimate from ${properties.floorCount} floors`;
    case 'default_estimate': return `Unknown · displayed at ${meters}`;
  }
}
