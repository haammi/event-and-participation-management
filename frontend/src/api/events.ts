import { apiClient } from "./client";
import type { EventItem } from "./types";

type EventsListResponse = {
  events: EventItem[];
};

type EventDetailResponse = {
  event: EventItem;
};

export async function listEvents(signal?: AbortSignal): Promise<EventItem[]> {
  const data = await apiClient.get<EventsListResponse>("/events", signal);
  return data.events;
}

export async function getEvent(
  eventId: string,
  signal?: AbortSignal
): Promise<EventItem> {
  const data = await apiClient.get<EventDetailResponse>(
    `/events/${encodeURIComponent(eventId)}`,
    signal
  );
  return data.event;
}
