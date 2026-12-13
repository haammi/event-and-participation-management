import { apiClient } from "./client";
import type { MyRegistration, RegistrationSummary } from "./types";

type RegisterResponse = {
  registration: RegistrationSummary;
};

type MyRegistrationsResponse = {
  registrations: MyRegistration[];
};

// No body is sent: userId comes from the httpOnly cookie and status is decided by the server.
export async function registerForEvent(
  eventId: string
): Promise<RegistrationSummary> {
  const data = await apiClient.post<RegisterResponse>(
    `/events/${encodeURIComponent(eventId)}/register`
  );
  return data.registration;
}

// No body is sent: the server cancels only the logged-in user's own registration.
export async function cancelRegistration(eventId: string): Promise<void> {
  await apiClient.delete(`/events/${encodeURIComponent(eventId)}/register`);
}

export async function getMyRegistrations(
  signal?: AbortSignal
): Promise<MyRegistration[]> {
  const data = await apiClient.get<MyRegistrationsResponse>(
    "/registrations/me",
    signal
  );
  return data.registrations;
}
