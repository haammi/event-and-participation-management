import { Prisma, RegistrationStatus } from "../generated/prisma/client";
import { prisma } from "../lib/prisma";
import { AppError } from "../middleware/errorHandler";

const registrationSelect = {
  id: true,
  eventId: true,
  status: true,
  createdAt: true,
} as const;

// Many users may register for the same event at once. They wait in line for
// the event row lock (and for a free database connection), and every query
// travels to Neon and back. Prisma's defaults (2s to start, 5s in total) are
// too short for that, so a crowd of requests would fail instead of waiting.
const transactionOptions = {
  maxWait: 30_000,
  timeout: 20_000,
};

type LockedEvent = { capacity: number; startsAt: Date };

// Locks the event row until the transaction ends (SELECT ... FOR UPDATE).
// Another transaction that wants the same row waits until this one finishes.
// Prisma's query API cannot lock rows, so this is the one raw query; the
// tagged $queryRaw sends eventId as a parameter, never as SQL text.
async function lockEvent(
  tx: Prisma.TransactionClient,
  eventId: string
): Promise<LockedEvent> {
  const rows = await tx.$queryRaw<LockedEvent[]>`
    SELECT "capacity", "startsAt" FROM "Event" WHERE "id" = ${eventId} FOR UPDATE
  `;
  const event = rows[0];
  if (!event) {
    throw new AppError(404, "NOT_FOUND", "Event not found");
  }
  return event;
}

// P2028: even the longer wait above ran out (extreme load). The transaction
// was rolled back and nothing was saved, so the client can safely try again.
function toBusyErrorIfTimedOut(err: unknown): unknown {
  if (
    err instanceof Prisma.PrismaClientKnownRequestError &&
    err.code === "P2028"
  ) {
    return new AppError(503, "SERVER_BUSY", "Server is busy, please try again");
  }
  return err;
}

export async function registerForEvent(eventId: string, userId: string) {
  try {
    return await prisma.$transaction(async (tx) => {
      // Every registration change for this event waits in line here, so the
      // count below cannot change before the registration is created.
      const event = await lockEvent(tx, eventId);

      if (event.startsAt.getTime() <= Date.now()) {
        throw new AppError(409, "EVENT_STARTED", "Event has already started");
      }

      const confirmedCount = await tx.registration.count({
        where: { eventId, status: RegistrationStatus.CONFIRMED },
      });

      // The server decides the status, never the client.
      const status =
        confirmedCount < event.capacity
          ? RegistrationStatus.CONFIRMED
          : RegistrationStatus.WAITLISTED;

      return tx.registration.create({
        data: { eventId, userId, status },
        select: registrationSelect,
      });
    }, transactionOptions);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      // @@unique([eventId, userId]): this user is already registered.
      if (err.code === "P2002") {
        throw new AppError(409, "ALREADY_REGISTERED", "Already registered");
      }
      // The token outlived the user account, so the userId foreign key fails.
      if (err.code === "P2003") {
        throw new AppError(401, "UNAUTHENTICATED", "Authentication required");
      }
    }
    throw toBusyErrorIfTimedOut(err);
  }
}

