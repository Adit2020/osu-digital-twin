import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson';

type Position = [number, number];
type Part = {
  renderId: string;
  canonicalId: string;
  upstreamId: string;
  version: number;
  role: 'primary' | 'additional';
  name: string | null;
  anchor: Position;
  sourceHeightM: number | null;
  floorCount: number | null;
  heightKind: 'source' | 'floors_estimate' | 'display_only';
  heightM: number | null;
  displayHeightM: number;
  rationale: string;
  source: { release: string; upstreamId: string; version: number; contributors: { dataset: string; property: string }[] };
};

export type Building = {
  id: string;
  name: string;
  aliases: { name: string; evidence: string }[];
  address: string | null;
  status: 'active' | 'retired';
  decision: 'approve' | 'promote' | 'unavailable' | 'retire';
  reason?: string;
  anchor: Position | null;
  parts: Part[];
};

export type Registry = {
  snapshotId: string;
  buildings: Building[];
  aliasIndex: Record<string, string[]>;
  source: { release: string };
};

type Footprints = FeatureCollection<Polygon | MultiPolygon, Omit<Part, 'role' | 'renderId' | 'upstreamId' | 'version' | 'canonicalId'> & {
  canonicalId: string | null;
}> & { snapshotId: string };

export function searchKey(value: string) {
  return value.normalize('NFKC').toLocaleLowerCase('en-US').replaceAll('&', ' and ')
    .replace(/[\p{P}\s]+/gu, ' ').trim();
}

export function matches(registry: Registry, term: string) {
  const query = searchKey(term);
  const ids = new Set(Object.entries(registry.aliasIndex).flatMap(([key, ids]) => key.includes(query) ? ids : []));
  return registry.buildings.filter(b => b.status === 'active' && ids.has(b.id));
}

export function resolvePick(renderIds: string[], owners: Map<string, string>) {
  const ids = new Set(renderIds.flatMap(id => owners.get(id) ?? []));
  if (ids.size > 1) return 'ambiguous';
  return ids.values().next().value;
}

function check(ok: unknown): asserts ok {
  if (!ok) throw new Error('Invalid or inconsistent campus snapshot');
}

const idPattern = /^osu-columbus:bldg:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const isText = (v: unknown): v is string => typeof v === 'string' && !!v.trim();
const positive = (v: number | null) => v !== null && Number.isFinite(v) && v > 0;
function validPoint(p: number[]) {
  return Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)
    && Math.abs(p[0]!) <= 180 && Math.abs(p[1]!) <= 90;
}

export function validateRegistry(data: Registry, snapshot: string) {
  check(data.snapshotId === snapshot && data.source.release === '2026-12-16.0');
  check(Array.isArray(data.buildings) && data.buildings.length);
  const expected = new Map<string, Set<string>>();
  const byId = new Map<string, Building>();
  const owners = new Map<string, string>();
  const reserved = new Set<string>();
  for (const b of data.buildings) {
    check(idPattern.test(b.id) && !reserved.has(b.id) && isText(b.name));
    reserved.add(b.id);
    check(Array.isArray(b.parts) && Array.isArray(b.aliases));
    if (b.status === 'retired') {
      check(b.decision === 'retire' && !b.aliases.length && !b.parts.length && b.anchor === null);
      continue;
    }
    check(b.status === 'active');
    byId.set(b.id, b);
    for (const label of [b.name, ...b.aliases.map(a => a.name)]) {
      check(isText(label));
      const key = searchKey(label);
      check(key);
      if (!expected.has(key)) expected.set(key, new Set());
      expected.get(key)!.add(b.id);
    }
    if (b.decision === 'unavailable') {
      check(!b.parts.length && b.anchor === null && isText(b.reason));
      continue;
    }
    check(b.decision === 'approve' || b.decision === 'promote');
    const primary = b.parts.filter(p => p.role === 'primary');
    check(primary.length === 1 && b.anchor && validPoint(b.anchor) && String(primary[0]!.anchor) === String(b.anchor));
    for (const p of b.parts) {
      check((p.role === 'primary' || p.role === 'additional') && validPoint(p.anchor));
      check(p.canonicalId === b.id && isText(p.upstreamId) && p.renderId === 'overture:' + p.upstreamId);
      check(!owners.has(p.renderId) && p.source.upstreamId === p.upstreamId && p.source.version === p.version
        && p.source.release === data.source.release && Number.isInteger(p.version) && p.version > 0);
      check(Array.isArray(p.source.contributors) && p.source.contributors.every(c => isText(c.dataset)));
      check(isText(p.rationale) && (p.name === null || isText(p.name)) && positive(p.displayHeightM));
      check((p.sourceHeightM === null || positive(p.sourceHeightM))
        && (p.floorCount === null || (Number.isInteger(p.floorCount) && p.floorCount > 0)));
      if (p.heightKind === 'display_only') check(p.heightM === null && p.displayHeightM === 7);
      else {
        check(p.heightM === p.displayHeightM);
        if (p.heightKind === 'source') check(p.heightM === p.sourceHeightM);
        else check(p.heightKind === 'floors_estimate' && p.floorCount && p.heightM === p.floorCount * 3.5);
      }
      owners.set(p.renderId, b.id);
    }
  }
  check(byId.size && Object.keys(data.aliasIndex).length === expected.size);
  for (const [key, ids] of expected) {
    const actual = data.aliasIndex[key];
    check(Array.isArray(actual) && actual.length === ids.size && [...ids].every(id => actual.includes(id)));
  }
  return { data, byId, owners };
}

export type Catalog = ReturnType<typeof validateRegistry>;

export function mapFootprints(collection: Footprints, verified: boolean, catalog: Catalog) {
  check(collection.snapshotId === catalog.data.snapshotId && collection.type === 'FeatureCollection');
  const seen = new Set<string>();
  const features = collection.features.map(({ id, type, geometry, properties: p }) => {
    check(type === 'Feature' && typeof id === 'string' && !seen.has(id) && id === 'overture:' + p.source.upstreamId);
    seen.add(id);
    check(p.source.release === catalog.data.source.release && positive(p.displayHeightM));
    check(geometry.type === 'Polygon' || geometry.type === 'MultiPolygon');
    const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
    check(polygons.length && polygons.every(poly => poly.length && poly.every(ring =>
      ring.length >= 4 && ring.every(validPoint) && String(ring[0]) === String(ring.at(-1)))));
    const owner = catalog.owners.get(id);
    if (verified) {
      check(owner && p.canonicalId === owner);
      const part = catalog.byId.get(owner)?.parts.find(x => x.renderId === id);
      check(part && part.version === p.source.version && part.displayHeightM === p.displayHeightM
        && part.heightKind === p.heightKind && String(part.anchor) === String(p.anchor));
    } else check(!owner && p.canonicalId === null);
    return { type, id, geometry, properties: { renderId: id, height: p.displayHeightM } };
  });
  if (verified) check(seen.size === catalog.owners.size);
  return { type: 'FeatureCollection' as const, features };
}

export function describeHeight(p: Part) {
  const meters = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(p.displayHeightM) + ' m';
  switch (p.heightKind) {
    case 'source': {
      const credit = p.source.contributors.find(c => c.property === '/properties/height')
        ?? p.source.contributors.find(c => !c.property);
      return meters + ' · supplied by ' + (credit?.dataset ?? 'Overture Maps');
    }
    case 'floors_estimate': return meters + ' · estimated from ' + p.floorCount + ' floors';
    case 'display_only': return 'Unknown · ' + meters + ' for display only';
  }
}
