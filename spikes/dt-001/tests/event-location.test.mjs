import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateRegistry } from '../src/buildings.ts';
import { resolveEventLocation } from '../src/event-location.ts';

const union = 'osu-columbus:bldg:00000000-0000-4000-8000-000000000001';
const annex = 'osu-columbus:bldg:00000000-0000-4000-8000-000000000002';
const retired = 'osu-columbus:bldg:00000000-0000-4000-8000-000000000003';
const unavailable = { status: 'active', decision: 'unavailable', reason: 'Fixture', parts: [], anchor: null };
const snapshotId = 'event-location-fixture';
const registry = validateRegistry({
  snapshotId,
  source: { release: '2026-12-16.0' },
  buildings: [
    { ...unavailable, id: union, name: 'Ohio Union', aliases: [
      { name: 'Student Union', evidence: 'Fixture' },
      { name: 'Annex', evidence: 'Fixture collision' },
      { name: 'Arts & Events', evidence: 'Fixture collision' },
      { name: 'Ohio Union, Performance Hall', evidence: 'Fixture' },
    ] },
    { ...unavailable, id: annex, name: 'Annex', aliases: [
      { name: 'Arts and Events', evidence: 'Fixture collision' },
    ] },
    { id: retired, name: 'Former Hall', status: 'retired', decision: 'retire', aliases: [], parts: [], anchor: null },
  ],
  aliasIndex: {
    'ohio union': [union],
    'ohio union performance hall': [union],
    'student union': [union],
    annex: [union, annex],
    'arts and events': [union, annex],
  },
}, snapshotId).data;

const cases = [
  { label: 'exact canonical name', rawLocation: 'Ohio Union', status: 'matched', buildingId: union },
  { label: 'normalized exact alias', rawLocation: '  STUDENT   Union! ', status: 'matched', buildingId: union },
  { label: 'qualified Performance Hall alias', rawLocation: 'Ohio Union, Performance Hall',
    status: 'matched', buildingId: union },
  { label: 'qualified Performance Hall without punctuation', rawLocation: 'Ohio Union Performance Hall',
    status: 'matched', buildingId: union },
  { label: 'bare Performance Hall', rawLocation: 'Performance Hall', status: 'unmatched' },
  { label: 'Performance Hall with an appended address',
    rawLocation: 'Ohio Union, Performance Hall, 1739 N. High Street', status: 'unmatched' },
  { label: 'Ohio Union with an appended address', rawLocation: 'Ohio Union, 1739 N. High Street', status: 'unmatched' },
  { label: 'canonical name and alias collision', rawLocation: 'Annex', status: 'ambiguous' },
  { label: 'normalized alias collision across two buildings', rawLocation: 'Arts & Events', status: 'ambiguous' },
  { label: 'unknown venue', rawLocation: 'Example Community Center', status: 'unmatched' },
  { label: 'partial name', rawLocation: 'Union', status: 'unmatched' },
  { label: 'room-only string', rawLocation: 'Room 302', status: 'unmatched' },
  { label: 'building and room string', rawLocation: 'Ohio Union, Room 302', status: 'unmatched' },
  { label: 'retired building', rawLocation: 'Former Hall', status: 'unmatched' },
  { label: 'missing location', rawLocation: null, status: 'unmatched' },
  { label: 'blank location', rawLocation: '   ', status: 'unmatched' },
  { label: 'unclassified online text', rawLocation: 'Zoom', status: 'unmatched' },
  { label: 'explicit online event', rawLocation: 'Zoom', locationKind: 'online', status: 'online' },
  { label: 'explicit off-campus event with a campus namesake', rawLocation: 'Ohio Union',
    locationKind: 'off_campus', status: 'off_campus' },
];

for (const { label, status, buildingId = null, ...location } of cases) {
  test(`event location fixture: ${label}`, () => {
    const event = { eventId: 'fixture-event', ...location };
    assert.deepEqual(resolveEventLocation(event, registry), {
      eventId: event.eventId, rawLocation: event.rawLocation, snapshotId, status, buildingId,
    });
  });
}
