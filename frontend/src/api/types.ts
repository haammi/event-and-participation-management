export type RegistrationStatus = "CONFIRMED" | "WAITLISTED";

export type EventOrganizer = {
  id: string;
  name: string;
};

export type EventItem = {
  id: string;
  title: string;
  description: string;
  location: string;
  startsAt: string;
  capacity: number;
  confirmedCount: number;
  waitlistedCount: number;
  organizerId: string;
  createdAt: string;
  organizer: EventOrganizer;
};

export type RegistrationSummary = {
  id: string;
  eventId: string;
  status: RegistrationStatus;
  createdAt: string;
};

export type MyRegistrationEvent = {
  id: string;
  title: string;
  location: string;
  startsAt: string;
  capacity: number;
};

export type MyRegistration = {
  id: string;
  eventId: string;
  status: RegistrationStatus;
  createdAt: string;
  waitlistPosition: number | null;
  event: MyRegistrationEvent;
};
