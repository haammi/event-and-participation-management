import { apiClient } from "./client";
import type {
  CreateEventPayload,
  EventItem,
  EventParticipantsResponse,
} from "./types";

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

// Sends strictly the 5 allowed fields; organizerId comes from the httpOnly cookie on the backend.
export async function createEvent(
  payload: CreateEventPayload
): Promise<EventItem> {
  const data = await apiClient.post<EventDetailResponse>("/events", {
    title: payload.title,
    description: payload.description,
    location: payload.location,
    startsAt: payload.startsAt,
    capacity: payload.capacity,
  });
  return data.event;
}

export async function deleteEvent(eventId: string): Promise<void> {
  await apiClient.delete(`/events/${encodeURIComponent(eventId)}`);
}

export async function getParticipants(
  eventId: string,
  signal?: AbortSignal
): Promise<EventParticipantsResponse> {
  return apiClient.get<EventParticipantsResponse>(
    `/events/${encodeURIComponent(eventId)}/participants`,
    signal
  );
}
