import { searchKey, type Registry } from './buildings.ts';

type NonCampusKind = 'online' | 'off_campus';

export type EventLocation = {
  eventId: string;
  rawLocation: string | null;
  locationKind?: NonCampusKind;
};

export type EventLocationResolution = Pick<EventLocation, 'eventId' | 'rawLocation'> & {
  snapshotId: string;
} & (
  | { status: 'matched'; buildingId: string }
  | { status: 'ambiguous' | 'unmatched' | NonCampusKind; buildingId: null }
);

export function resolveEventLocation(
  event: EventLocation,
  registry: Pick<Registry, 'aliasIndex' | 'snapshotId'>,
): EventLocationResolution {
  const { eventId, rawLocation, locationKind } = event;
  const context = { eventId, rawLocation, snapshotId: registry.snapshotId };
  if (locationKind) {
    return { ...context, status: locationKind, buildingId: null };
  }

  const key = searchKey(rawLocation ?? '');
  const ids = key && Object.hasOwn(registry.aliasIndex, key) ? registry.aliasIndex[key] : undefined;
  if (ids?.length === 1 && ids[0] !== undefined) {
    return { ...context, status: 'matched', buildingId: ids[0] };
  }
  return { ...context, status: ids && ids.length > 1 ? 'ambiguous' : 'unmatched', buildingId: null };
}
