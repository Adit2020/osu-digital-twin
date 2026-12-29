import { sampleEvents } from './event-fixtures';

export type EventPreview = {
  id: string;
  title: string;
  organizationHandle: string;
  startDate: string;
  startTime: string | null;
  endDate: string | null;
  endTime: string | null;
  location: string | null;
};

type EventPilot = {
  capturedAt: string;
  windowStart: string;
  windowEnd: string;
  events: readonly EventPreview[];
  detailOrigin: string | null;
};

declare const __EVENT_PILOT__: EventPilot | null;

export const eventPilot = __EVENT_PILOT__;
export const events = eventPilot?.events ?? sampleEvents;

export function originalEventUrl(id: string) {
  if (!eventPilot?.detailOrigin || !id || id === '.' || id === '..') return null;
  return eventPilot.detailOrigin + '/events/' + encodeURIComponent(id);
}
