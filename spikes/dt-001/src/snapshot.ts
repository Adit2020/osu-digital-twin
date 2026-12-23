import { mapFootprints, validateRegistry } from './buildings';

declare const __SNAPSHOT_ID__: string;
declare const __MANIFEST_SHA256__: string;

async function read(name: string, expected: string) {
  const response = await fetch(import.meta.env.BASE_URL + name, { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(name + ' unavailable');
  const bytes = await response.arrayBuffer();
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  if (Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('') !== expected) {
    throw new Error('Snapshot digest mismatch for ' + name);
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}

export async function loadSnapshot() {
  const manifest = await read('manifest.json', __MANIFEST_SHA256__);
  if (manifest.schema !== 1 || manifest.snapshotId !== __SNAPSHOT_ID__) throw new Error('Mixed snapshots');
  const payload = (name: string) => read(name, manifest.sha256[name]);
  const catalog = validateRegistry(await payload('registry.json'), manifest.snapshotId);
  return {
    catalog,
    verified: async () => mapFootprints(await payload('verified.geojson'), true, catalog),
    background: async () => mapFootprints(await payload('background.geojson'), false, catalog),
  };
}
