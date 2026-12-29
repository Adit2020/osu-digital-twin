import type { Building, Catalog } from './buildings';
import { resolveEventLocation, type EventLocationResolution } from './event-location';
import { originalEventUrl, type EventPreview } from './event-source';

const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });

function scheduleTime(date: string, time: string | null) {
  const label = document.createElement('time');
  label.dateTime = time === null ? date : date + 'T' + time;
  const calendarDate = dateFormat.format(new Date(date + 'T00:00:00Z'));
  label.textContent = time === null ? calendarDate : calendarDate + ' at ' + time;
  return label;
}

type LocatedEvent = {
  event: EventPreview;
  building?: Building;
  resolution?: EventLocationResolution;
};

export function locateEvents(events: readonly EventPreview[], catalog?: Catalog) {
  const byBuilding = new Map<string, LocatedEvent[]>();
  const rows: LocatedEvent[] = events.map(event => {
    const resolution = catalog && resolveEventLocation({
      eventId: event.id,
      rawLocation: event.location,
    }, catalog.data);
    const building = resolution?.status === 'matched' ? catalog?.byId.get(resolution.buildingId) : undefined;
    const row = { event, building, resolution };
    if (building) {
      const group = byBuilding.get(building.id) ?? [];
      group.push(row);
      byBuilding.set(building.id, group);
    }
    return row;
  });
  return { rows, byBuilding };
}

export function renderEventList(
  list: HTMLUListElement,
  rows: readonly LocatedEvent[],
  registryUnavailable: boolean,
  selectBuilding?: (building: Building) => void,
) {
  list.replaceChildren(...rows.map(({ event, building, resolution }) => {
    const item = document.createElement('li');
    const title = document.createElement('h3');
    title.textContent = event.title;
    const organization = document.createElement('p');
    organization.textContent = event.organizationHandle;
    const schedule = document.createElement('p');
    schedule.append(scheduleTime(event.startDate, event.startTime));
    if (event.startTime === null) schedule.append(' · Start time unknown');
    if (event.endDate !== null || event.endTime !== null) {
      schedule.append(' – ', scheduleTime(event.endDate ?? event.startDate, event.endTime));
      if (event.endTime === null) schedule.append(' · End time unknown');
    }
    const location = document.createElement('p');
    location.className = 'event-location';
    location.textContent = event.location ?? 'Location unknown';
    item.append(title, organization, schedule, location);

    const url = originalEventUrl(event.id);
    if (url) {
      const detail = document.createElement('a');
      detail.href = url;
      detail.referrerPolicy = 'no-referrer';
      detail.textContent = 'Original event details';
      detail.setAttribute('aria-label', 'Original event details for ' + event.title);
      const details = document.createElement('p');
      details.append(detail);
      item.append(details);
    }

    if (building?.anchor && selectBuilding) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.buildingId = building.id;
      button.textContent = 'Select ' + building.name;
      button.addEventListener('click', () => selectBuilding(building));
      item.append(button);
    } else if (event.location !== null && !building?.anchor) {
      const status = document.createElement('p');
      status.textContent = building ? 'Building anchor unavailable'
        : resolution?.status === 'ambiguous' ? 'Multiple building matches'
        : resolution ? 'No reviewed building match'
        : registryUnavailable ? 'Building registry unavailable'
        : 'Checking building location…';
      item.append(status);
    }
    return item;
  }));
}
