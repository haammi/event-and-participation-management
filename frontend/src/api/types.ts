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

export type CreateEventPayload = {
  title: string;
  description: string;
  location: string;
  startsAt: string;
  capacity: number;
};

export type ParticipantUser = {
  id: string;
  name: string;
};

export type ConfirmedParticipant = {
  registrationId: string;
  status: RegistrationStatus;
  registeredAt: string;
  user: ParticipantUser;
};

export type WaitlistedParticipant = {
  registrationId: string;
  status: RegistrationStatus;
  registeredAt: string;
  position: number;
  user: ParticipantUser;
};

export type EventParticipantsResponse = {
  event: {
    id: string;
    title: string;
    capacity: number;
  };
  confirmed: ConfirmedParticipant[];
  waitlisted: WaitlistedParticipant[];
  counts: {
    confirmed: number;
    waitlisted: number;
  };
};
