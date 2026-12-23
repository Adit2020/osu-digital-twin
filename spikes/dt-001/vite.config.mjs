import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

// Freeze a single local selection for this dev session or production build.
const snapshot = readFileSync('data/local/current', 'utf8').trim();
if (!/^[a-f0-9]{64}$/.test(snapshot)) throw new Error('Invalid local snapshot');
const publicDir = 'data/local/snapshots/' + snapshot;
const hash = createHash('sha256').update(readFileSync(publicDir + '/manifest.json')).digest('hex');
export default {
  publicDir,
  define: { __MANIFEST_SHA256__: JSON.stringify(hash), __SNAPSHOT_ID__: JSON.stringify(snapshot) },
};
