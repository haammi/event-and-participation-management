import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app";
import { prisma } from "../src/lib/prisma";
import { createTestEvent, createTestUser } from "./helpers";

// Black-box tests for AGENTS.md 7A (issue #19): capacity, duplicates and
// waitlist promotion under simultaneous requests.
// The general rate limiter allows 100 requests per 15 min per test file, so
// waitlists are built directly in the database where the HTTP calls are not
// the point of the test.

type TestUser = Awaited<ReturnType<typeof createTestUser>>;
type Status = "CONFIRMED" | "WAITLISTED";

function register(user: TestUser, eventId: string) {
  return request(app).post(`/api/events/${eventId}/register`).set("Cookie", user.cookie);
}

function cancel(user: TestUser, eventId: string) {
  return request(app).delete(`/api/events/${eventId}/register`).set("Cookie", user.cookie);
}

async function createUsers(count: number): Promise<TestUser[]> {
  return Promise.all(Array.from({ length: count }, (_, i) => createTestUser(`User ${i + 1}`)));
}

// One minute after a fixed base time, so createdAt order is fully controlled.
function minutesAfterBase(minutes: number): Date {
  return new Date(Date.UTC(2026, 0, 1, 12, minutes));
}

// Writes a registration straight to the database (no HTTP request).
async function seedRegistration(
  eventId: string,
  userId: string,
  status: Status,
  createdAt: Date,
  id?: string
) {
  return prisma.registration.create({ data: { id, eventId, userId, status, createdAt } });
}

async function countByStatus(eventId: string) {
  const [confirmed, waitlisted] = await Promise.all([
    prisma.registration.count({ where: { eventId, status: "CONFIRMED" } }),
    prisma.registration.count({ where: { eventId, status: "WAITLISTED" } }),
  ]);
  return { confirmed, waitlisted };
}

async function statusOf(eventId: string, userId: string): Promise<Status | undefined> {
  const row = await prisma.registration.findUnique({
    where: { eventId_userId: { eventId, userId } },
  });
  return row?.status;
}

describe("POST /api/events/:id/register under concurrency", () => {
  it("never confirms more users than the capacity (30 users, capacity 5)", async () => {
    const organizer = await createTestUser("Organizer");
    const event = await createTestEvent(organizer.id, { capacity: 5 });
    const users = await createUsers(30);

    const responses = await Promise.all(users.map((user) => register(user, event.id)));

    expect(responses.map((res) => res.status)).toEqual(Array(30).fill(201));
    const responseStatuses = responses.map((res) => res.body.registration.status);
    expect(responseStatuses.filter((s) => s === "CONFIRMED")).toHaveLength(5);
    expect(responseStatuses.filter((s) => s === "WAITLISTED")).toHaveLength(25);

    // The database is the source of truth, not the responses.
    expect(await countByStatus(event.id)).toEqual({ confirmed: 5, waitlisted: 25 });
    expect(await prisma.registration.count()).toBe(30);
  });

  it("creates only one registration when one user sends 10 requests at once", async () => {
    const organizer = await createTestUser("Organizer");
    const event = await createTestEvent(organizer.id, { capacity: 5 });
    const user = await createTestUser("Impatient User");

    const responses = await Promise.all(
      Array.from({ length: 10 }, () => register(user, event.id))
    );

    // Sorted, so a failure message shows every status code that came back.
    const codes = responses.map((res) => res.status).sort();
    expect(codes).toEqual([201, ...Array(9).fill(409)]);
    for (const res of responses.filter((r) => r.status === 409)) {
      expect(res.body.error.code).toBe("ALREADY_REGISTERED");
    }

    expect(await prisma.registration.count({ where: { eventId: event.id, userId: user.id } })).toBe(1);
    expect(await statusOf(event.id, user.id)).toBe("CONFIRMED");
  });
});

describe("DELETE /api/events/:id/register and waitlist promotion", () => {
  it("promotes exactly one waitlisted user, the oldest one", async () => {
    const organizer = await createTestUser("Organizer");
    const event = await createTestEvent(organizer.id, { capacity: 2 });
    const [confirmedA, confirmedB, newest, oldest, middle] = await createUsers(5);

    await seedRegistration(event.id, confirmedA!.id, "CONFIRMED", minutesAfterBase(0));
    await seedRegistration(event.id, confirmedB!.id, "CONFIRMED", minutesAfterBase(1));
    // Inserted out of order on purpose: the row order must not decide.
    await seedRegistration(event.id, newest!.id, "WAITLISTED", minutesAfterBase(30));
    await seedRegistration(event.id, oldest!.id, "WAITLISTED", minutesAfterBase(10));
    await seedRegistration(event.id, middle!.id, "WAITLISTED", minutesAfterBase(20));

    const res = await cancel(confirmedA!, event.id);

    expect(res.status).toBe(204);
    expect(await statusOf(event.id, confirmedA!.id)).toBeUndefined();
    expect(await statusOf(event.id, oldest!.id)).toBe("CONFIRMED");
    expect(await statusOf(event.id, middle!.id)).toBe("WAITLISTED");
    expect(await statusOf(event.id, newest!.id)).toBe("WAITLISTED");
    expect(await countByStatus(event.id)).toEqual({ confirmed: 2, waitlisted: 2 });
  });

  it("promotes the two oldest waitlisted users when two confirmed users cancel at once", async () => {
    const organizer = await createTestUser("Organizer");
    const event = await createTestEvent(organizer.id, { capacity: 3 });
    const users = await createUsers(7);
    const [c1, c2, c3, w1, w2, w3, w4] = users as [
      TestUser, TestUser, TestUser, TestUser, TestUser, TestUser, TestUser,
    ];

    await seedRegistration(event.id, c1.id, "CONFIRMED", minutesAfterBase(0));
    await seedRegistration(event.id, c2.id, "CONFIRMED", minutesAfterBase(1));
    await seedRegistration(event.id, c3.id, "CONFIRMED", minutesAfterBase(2));
    await seedRegistration(event.id, w1.id, "WAITLISTED", minutesAfterBase(10));
    await seedRegistration(event.id, w2.id, "WAITLISTED", minutesAfterBase(11));
    await seedRegistration(event.id, w3.id, "WAITLISTED", minutesAfterBase(12));
    await seedRegistration(event.id, w4.id, "WAITLISTED", minutesAfterBase(13));

    const responses = await Promise.all([cancel(c1, event.id), cancel(c2, event.id)]);

    expect(responses.map((res) => res.status)).toEqual([204, 204]);
    // Exactly two promotions: w1 and w2. w3 and w4 keep waiting.
    expect(await statusOf(event.id, w1.id)).toBe("CONFIRMED");
    expect(await statusOf(event.id, w2.id)).toBe("CONFIRMED");
    expect(await statusOf(event.id, w3.id)).toBe("WAITLISTED");
    expect(await statusOf(event.id, w4.id)).toBe("WAITLISTED");
    expect(await statusOf(event.id, c3.id)).toBe("CONFIRMED");
    expect(await countByStatus(event.id)).toEqual({ confirmed: 3, waitlisted: 2 });
  });

  it("promotes nobody when a waitlisted user cancels", async () => {
    const organizer = await createTestUser("Organizer");
    const event = await createTestEvent(organizer.id, { capacity: 1 });
    const [confirmed, waitlistedFirst, waitlistedSecond] = await createUsers(3);

    await seedRegistration(event.id, confirmed!.id, "CONFIRMED", minutesAfterBase(0));
    await seedRegistration(event.id, waitlistedFirst!.id, "WAITLISTED", minutesAfterBase(10));
    await seedRegistration(event.id, waitlistedSecond!.id, "WAITLISTED", minutesAfterBase(20));

    const res = await cancel(waitlistedFirst!, event.id);

    expect(res.status).toBe(204);
    expect(await statusOf(event.id, waitlistedFirst!.id)).toBeUndefined();
    expect(await statusOf(event.id, confirmed!.id)).toBe("CONFIRMED");
    expect(await statusOf(event.id, waitlistedSecond!.id)).toBe("WAITLISTED");
    expect(await countByStatus(event.id)).toEqual({ confirmed: 1, waitlisted: 1 });
  });

  it("breaks a createdAt tie by the smaller id", async () => {
    const organizer = await createTestUser("Organizer");
    const event = await createTestEvent(organizer.id, { capacity: 1 });
    const [confirmed, laterId, earlierId] = await createUsers(3);
    const sameTime = minutesAfterBase(10);

    await seedRegistration(event.id, confirmed!.id, "CONFIRMED", minutesAfterBase(0));
    // Same createdAt; the larger id is inserted first so insert order cannot decide.
    await seedRegistration(
      event.id, laterId!.id, "WAITLISTED", sameTime, "ffffffff-ffff-4fff-bfff-ffffffffffff"
    );
    await seedRegistration(
      event.id, earlierId!.id, "WAITLISTED", sameTime, "00000000-0000-4000-8000-000000000000"
    );

    const res = await cancel(confirmed!, event.id);

    expect(res.status).toBe(204);
    expect(await statusOf(event.id, earlierId!.id)).toBe("CONFIRMED");
    expect(await statusOf(event.id, laterId!.id)).toBe("WAITLISTED");
  });

  it("keeps CONFIRMED within capacity during a mix of simultaneous registers and cancels", async () => {
    const organizer = await createTestUser("Organizer");
    const event = await createTestEvent(organizer.id, { capacity: 3 });
    const [c1, c2, c3, w1, w2] = await createUsers(5);
    const newcomers = await createUsers(6);

    await seedRegistration(event.id, c1!.id, "CONFIRMED", minutesAfterBase(0));
    await seedRegistration(event.id, c2!.id, "CONFIRMED", minutesAfterBase(1));
    await seedRegistration(event.id, c3!.id, "CONFIRMED", minutesAfterBase(2));
    await seedRegistration(event.id, w1!.id, "WAITLISTED", minutesAfterBase(10));
    await seedRegistration(event.id, w2!.id, "WAITLISTED", minutesAfterBase(11));

    const responses = await Promise.all([
      cancel(c1!, event.id),
      cancel(c2!, event.id),
      cancel(w2!, event.id),
      ...newcomers.map((user) => register(user, event.id)),
    ]);

    const [cancelC1, cancelC2, cancelW2, ...registers] = responses;
    expect([cancelC1!.status, cancelC2!.status, cancelW2!.status]).toEqual([204, 204, 204]);
    expect(registers.map((res) => res.status)).toEqual(Array(6).fill(201));

    // 5 seeded - 3 cancelled + 6 new = 8 registrations remain.
    // Capacity is full again, and the rest wait.
    expect(await countByStatus(event.id)).toEqual({ confirmed: 3, waitlisted: 5 });
    // w1 was waiting before every newcomer, so it must be among the confirmed.
    expect(await statusOf(event.id, w1!.id)).toBe("CONFIRMED");
    expect(await statusOf(event.id, c3!.id)).toBe("CONFIRMED");
  });
});

describe("register and cancel edge cases", () => {
  it("returns 404 when cancelling without a registration", async () => {
    const organizer = await createTestUser("Organizer");
    const event = await createTestEvent(organizer.id);
    const user = await createTestUser("Not Registered");

    const res = await cancel(user, event.id);

    expect(res.status).toBe(404);
    expect(res.body.error).toEqual(
      expect.objectContaining({ message: expect.any(String), code: expect.any(String) })
    );
  });

  it("returns 404 for an unknown event and 409 for an event that already started", async () => {
    const organizer = await createTestUser("Organizer");
    const user = await createTestUser("User");
    const started = await createTestEvent(organizer.id, {
      startsAt: new Date(Date.now() - 60 * 60 * 1000),
    });

    const unknown = await register(user, "00000000-0000-4000-8000-000000000000");
    const late = await register(user, started.id);

    expect(unknown.status).toBe(404);
    expect(late.status).toBe(409);
    expect(await prisma.registration.count()).toBe(0);
  });

  it("lets a user register again after cancelling, at the end of the waitlist", async () => {
    const organizer = await createTestUser("Organizer");
    const event = await createTestEvent(organizer.id, { capacity: 1 });
    const [confirmed, waiting, returning] = await createUsers(3);

    await seedRegistration(event.id, confirmed!.id, "CONFIRMED", minutesAfterBase(0));
    await seedRegistration(event.id, returning!.id, "WAITLISTED", minutesAfterBase(5));
    await seedRegistration(event.id, waiting!.id, "WAITLISTED", minutesAfterBase(10));

    expect((await cancel(returning!, event.id)).status).toBe(204);
    const again = await register(returning!, event.id);

    expect(again.status).toBe(201);
    expect(again.body.registration.status).toBe("WAITLISTED");
    // The returning user lost their old place: "waiting" is now first in line.
    expect((await cancel(confirmed!, event.id)).status).toBe(204);
    expect(await statusOf(event.id, waiting!.id)).toBe("CONFIRMED");
    expect(await statusOf(event.id, returning!.id)).toBe("WAITLISTED");
  });

  it("shows the registration status in GET /api/registrations/me", async () => {
    const organizer = await createTestUser("Organizer");
    const event = await createTestEvent(organizer.id, { capacity: 1 });
    const [confirmed, waiting] = await createUsers(2);

    await seedRegistration(event.id, confirmed!.id, "CONFIRMED", minutesAfterBase(0));
    await seedRegistration(event.id, waiting!.id, "WAITLISTED", minutesAfterBase(10));

    const res = await request(app).get("/api/registrations/me").set("Cookie", waiting!.cookie);

    expect(res.status).toBe(200);
    expect(res.body.registrations).toHaveLength(1);
    // waitlistPosition 1 = next in line (defined in PR #31 for issue #12).
    expect(res.body.registrations[0]).toMatchObject({
      eventId: event.id,
      status: "WAITLISTED",
      waitlistPosition: 1,
      event: { id: event.id },
    });
  });
});
