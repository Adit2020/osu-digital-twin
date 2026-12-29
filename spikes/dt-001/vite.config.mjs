import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

// Freeze a single local selection for this dev session or production build.
const snapshot = readFileSync('data/local/current', 'utf8').trim();
if (!/^[a-f0-9]{64}$/.test(snapshot)) throw new Error('Invalid local snapshot');
const publicDir = 'data/local/snapshots/' + snapshot;
const hash = createHash('sha256').update(readFileSync(publicDir + '/manifest.json')).digest('hex');
const pilotEnabled = process.env.OSU_EVENT_PILOT === '1';
const pilot = pilotEnabled ? {
  ...JSON.parse(readFileSync('data/local/event-pilot.json', 'utf8')),
  detailOrigin: detailOrigin(process.env.OSU_EVENT_ORIGIN),
} : null;

function detailOrigin(value) {
  if (!value) return null;
  const url = new URL(value);
  if (!['https:', 'http:'].includes(url.protocol) ||
    (value !== url.origin && value !== url.origin + '/')) {
    throw new Error('OSU_EVENT_ORIGIN must be the Club Events homepage origin');
  }
  return url.origin;
}

export default {
  publicDir,
  ...(pilotEnabled && { build: { outDir: 'data/local/event-pilot-dist' } }),
  define: {
    __MANIFEST_SHA256__: JSON.stringify(hash),
    __SNAPSHOT_ID__: JSON.stringify(snapshot),
    __EVENT_PILOT__: JSON.stringify(pilot),
  },
};
