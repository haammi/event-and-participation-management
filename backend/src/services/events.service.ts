import { Prisma, RegistrationStatus } from "../generated/prisma/client";
import { prisma } from "../lib/prisma";
import { AppError } from "../middleware/errorHandler";
import type { CreateEventInput } from "../schemas/events.schema";

// Explicit select ensures user email and passwordHash are never returned.
const eventSelect = {
  id: true,
  title: true,
  description: true,
  location: true,
  startsAt: true,
  capacity: true,
  organizerId: true,
  createdAt: true,
  organizer: {
    select: {
      id: true,
      name: true,
    },
  },
} as const;

export async function listEvents() {
  return prisma.event.findMany({
    select: eventSelect,
    orderBy: { startsAt: "desc" },
  });
}

export async function getEventById(eventId: string) {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: eventSelect,
  });

  if (!event) {
    throw new AppError(404, "NOT_FOUND", "Event not found");
  }

  return event;
}

export async function createEvent(
  organizerId: string,
  input: CreateEventInput
) {
  try {
    return await prisma.event.create({
      data: {
        title: input.title,
        description: input.description,
        location: input.location,
        startsAt: input.startsAt,
        capacity: input.capacity,
        organizerId,
      },
      select: eventSelect,
    });
  } catch (err) {
    // If the token outlived the user account, the organizerId foreign key fails.
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2003"
    ) {
      throw new AppError(401, "UNAUTHENTICATED", "Authentication required");
    }
    throw err;
  }
}

export async function deleteEvent(eventId: string, organizerId: string) {
  // Filter by both id and organizerId so non-owners get 404 and cannot tell if the event exists.
  const result = await prisma.event.deleteMany({
    where: {
      id: eventId,
      organizerId,
    },
  });

  if (result.count === 0) {
    throw new AppError(404, "NOT_FOUND", "Event not found");
  }
}

// Explicit select ensures participant email and passwordHash are never exposed.
const participantSelect = {
  id: true,
  status: true,
  createdAt: true,
  user: {
    select: {
      id: true,
      name: true,
    },
  },
} as const;

export async function getEventParticipants(
  eventId: string,
  organizerId: string
) {
  // Filter by both id and organizerId so non-owners get 404 and cannot tell if the event exists.
  const event = await prisma.event.findFirst({
    where: {
      id: eventId,
      organizerId,
    },
    select: {
      id: true,
      title: true,
      capacity: true,
    },
  });

  if (!event) {
    throw new AppError(404, "NOT_FOUND", "Event not found");
  }

  const registrations = await prisma.registration.findMany({
    where: { eventId: event.id },
    select: participantSelect,
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });

  const confirmed: Array<{
    registrationId: string;
    status: RegistrationStatus;
    registeredAt: Date;
    user: { id: string; name: string };
  }> = [];

  const waitlisted: Array<{
    registrationId: string;
    status: RegistrationStatus;
    registeredAt: Date;
    position: number;
    user: { id: string; name: string };
  }> = [];

  for (const reg of registrations) {
    if (reg.status === RegistrationStatus.CONFIRMED) {
      confirmed.push({
        registrationId: reg.id,
        status: reg.status,
        registeredAt: reg.createdAt,
        user: reg.user,
      });
    } else {
      waitlisted.push({
        registrationId: reg.id,
        status: reg.status,
        registeredAt: reg.createdAt,
        position: waitlisted.length + 1,
        user: reg.user,
      });
    }
  }

  return {
    event,
    confirmed,
    waitlisted,
    counts: {
      confirmed: confirmed.length,
      waitlisted: waitlisted.length,
    },
  };
}
