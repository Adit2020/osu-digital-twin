import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matches, mapFootprints, resolvePick, searchKey, validateRegistry } from '../src/buildings.ts';

const ids = [1, 2].map(n => 'osu-columbus:bldg:00000000-0000-4000-8000-00000000000' + n);
const first = ids[0];
const source = { release: '2026-12-16.0', version: 1, upstreamId: 'a', contributors: [] };
const part = {
  source, canonicalId: first, role: 'primary', renderId: 'overture:a', upstreamId: 'a', version: 1,
  heightKind: 'display_only', rationale: 'No height', displayHeightM: 7, heightM: null,
  sourceHeightM: null, floorCount: null, name: null, anchor: [1, 1],
};
const registry = {
  snapshotId: 'fixture', source, aliasIndex: { 'a and b': ids, hall: [first], annex: [ids[1]] },
  buildings: [
    { id: first, status: 'active', decision: 'approve', name: 'Hall', aliases: [{ name: 'A & B' }], parts: [part], anchor: [1, 1] },
    { id: ids[1], status: 'active', decision: 'unavailable', reason: 'Under review', name: 'Annex',
      aliases: [{ name: 'A and B' }], parts: [], anchor: null },
  ],
};
const feature = {
  type: 'Feature', id: part.renderId, properties: part,
  geometry: { type: 'Polygon', coordinates: [[[0,0], [2,0], [2,2], [0,2], [0,0]]] },
};
const collection = { snapshotId: 'fixture', type: 'FeatureCollection', features: [feature] };

test('search preserves explicit choices on normalized alias collisions', () => {
  assert.equal(searchKey('  Ａ&—Ｂ!! '), 'a and b');
  assert.deepEqual(matches(registry, 'A& B').map(b => b.id), ids);
  assert.deepEqual(matches(registry, 'absent'), []);
});

test('ignore zero hits, collapse repeated and grouped hits, refuse distinct owners', () => {
  const owners = new Map([['a', first], ['b', first], ['c', ids[1]]]);
  assert.equal(resolvePick([], owners), undefined);
  assert.equal(resolvePick(['background'], owners), undefined);
  assert.equal(resolvePick(['a', 'b', 'a'], owners), first);
  assert.equal(resolvePick(['b', 'c'], owners), 'ambiguous');
});

test('registry rejects mismatches and invalid search, identity and height data', () => {
  assert.throws(() => validateRegistry(registry, 'other'));
  for (const breakData of [
    r => r.buildings.push(r.buildings[0]),
    r => r.aliasIndex.hall.push(ids[1]),
    r => r.buildings[0].parts[0].heightM = 7,
    r => r.buildings[0].parts[0].canonicalId = ids[1],
    r => r.buildings[1].anchor = [0, 1],
  ]) {
    const copy = structuredClone(registry);
    breakData(copy);
    assert.throws(() => validateRegistry(copy, 'fixture'));
  }
});

test('picks require exact verified coverage and valid geometry, independent of list', () => {
  const catalog = validateRegistry(registry, 'fixture');
  assert.equal(mapFootprints(collection, true, catalog).features.length, 1);
  for (const bad of [
    { snapshotId: 'other' }, { features: [] }, { features: [feature, feature] },
    { features: [{ ...feature, properties: { ...part, canonicalId: ids[1] } }] },
    { features: [{ ...feature, geometry: { type: 'Polygon', coordinates: [] } }] },
  ]) assert.throws(() => mapFootprints({ ...collection, ...bad }, true, catalog));
  assert.throws(() => mapFootprints(collection, false, catalog));
  assert.equal(catalog.byId.get(first).name, 'Hall');
});
