import { randomUUID } from "node:crypto";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app";
import { RegistrationStatus } from "../src/generated/prisma/client";
import { AUTH_COOKIE_NAME } from "../src/lib/authCookie";
import { prisma } from "../src/lib/prisma";
import { createTestEvent, createTestUser } from "./helpers";

function validEventPayload() {
  return {
    title: "Authorized Event",
    description: "Created during authorization tests",
    location: "Room 101",
    startsAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    capacity: 10,
  };
}

describe("authorization: ownership and cross-user isolation", () => {
  it("prevents user B from deleting user A's event (404) and keeps the event in DB", async () => {
    const userA = await createTestUser("Alice Organizer");
    const userB = await createTestUser("Bob Intruder");
    const event = await createTestEvent(userA.id);

    const res = await request(app)
      .delete(`/api/events/${event.id}`)
      .set("Cookie", userB.cookie);

    expect(res.status).toBe(404);
    expect(res.body.error?.code).toBe("NOT_FOUND");

    const stillExists = await prisma.event.findUnique({
      where: { id: event.id },
    });
    expect(stillExists).not.toBeNull();
    expect(stillExists?.organizerId).toBe(userA.id);
  });

  it("blocks non-organizers (unregistered B and registered C) from reading participants (404) while allowing organizer A (200)", async () => {
    const userA = await createTestUser("Alice Organizer");
    const userB = await createTestUser("Bob Outsider");
    const userC = await createTestUser("Charlie Attendee");
    const event = await createTestEvent(userA.id);

    await prisma.registration.create({
      data: {
        eventId: event.id,
        userId: userC.id,
        status: RegistrationStatus.CONFIRMED,
      },
    });

    const outsiderRes = await request(app)
      .get(`/api/events/${event.id}/participants`)
      .set("Cookie", userB.cookie);

    expect(outsiderRes.status).toBe(404);
    expect(outsiderRes.body.error?.code).toBe("NOT_FOUND");
    expect(outsiderRes.body).not.toHaveProperty("confirmed");
    expect(outsiderRes.body).not.toHaveProperty("waitlisted");
    expect(outsiderRes.body).not.toHaveProperty("event");

    const attendeeRes = await request(app)
      .get(`/api/events/${event.id}/participants`)
      .set("Cookie", userC.cookie);

    expect(attendeeRes.status).toBe(404);
    expect(attendeeRes.body.error?.code).toBe("NOT_FOUND");
    expect(attendeeRes.body).not.toHaveProperty("confirmed");
    expect(attendeeRes.body).not.toHaveProperty("waitlisted");

    const organizerRes = await request(app)
      .get(`/api/events/${event.id}/participants`)
      .set("Cookie", userA.cookie);

    expect(organizerRes.status).toBe(200);
    expect(organizerRes.body.event).toMatchObject({
      id: event.id,
      title: event.title,
      capacity: event.capacity,
    });
    expect(organizerRes.body.counts).toEqual({ confirmed: 1, waitlisted: 0 });
    expect(organizerRes.body.confirmed).toHaveLength(1);
    expect(organizerRes.body.confirmed[0].user).toEqual({
      id: userC.id,
      name: userC.name,
    });
  });

  it("returns 404 when unregistered user B tries to cancel on an event where A is registered, leaving A untouched", async () => {
    const organizer = await createTestUser("Event Organizer");
    const userA = await createTestUser("Alice Registered");
    const userB = await createTestUser("Bob Unregistered");
    const event = await createTestEvent(organizer.id);

    const regA = await prisma.registration.create({
      data: {
        eventId: event.id,
        userId: userA.id,
        status: RegistrationStatus.CONFIRMED,
      },
    });

    const res = await request(app)
      .delete(`/api/events/${event.id}/register`)
      .set("Cookie", userB.cookie);

    expect(res.status).toBe(404);
    expect(res.body.error?.code).toBe("NOT_FOUND");

    const regAAfter = await prisma.registration.findUnique({
      where: { id: regA.id },
    });
    expect(regAAfter).not.toBeNull();
    expect(regAAfter?.status).toBe(RegistrationStatus.CONFIRMED);
  });

  it("cancels only user B's own registration when both A and B are registered, leaving A's registration unchanged", async () => {
    const organizer = await createTestUser("Event Organizer");
    const userA = await createTestUser("Alice Registered");
    const userB = await createTestUser("Bob Registered");
    const event = await createTestEvent(organizer.id, { capacity: 5 });

    const regA = await prisma.registration.create({
      data: {
        eventId: event.id,
        userId: userA.id,
        status: RegistrationStatus.CONFIRMED,
      },
    });
    const regB = await prisma.registration.create({
      data: {
        eventId: event.id,
        userId: userB.id,
        status: RegistrationStatus.CONFIRMED,
      },
    });

    const res = await request(app)
      .delete(`/api/events/${event.id}/register`)
      .set("Cookie", userB.cookie);

    expect(res.status).toBe(204);

    const regBAfter = await prisma.registration.findUnique({
      where: { id: regB.id },
    });
    expect(regBAfter).toBeNull();

    const regAAfter = await prisma.registration.findUnique({
      where: { id: regA.id },
    });
    expect(regAAfter).not.toBeNull();
    expect(regAAfter?.status).toBe(RegistrationStatus.CONFIRMED);
  });
});

describe("authorization: authentication required on protected endpoints", () => {
  const sampleEventId = randomUUID();

  const protectedEndpoints: Array<{
    name: string;
    send: () => request.Test;
  }> = [
    {
      name: "GET /api/events",
      send: () => request(app).get("/api/events"),
    },
    {
      name: "GET /api/events/:id",
      send: () => request(app).get(`/api/events/${sampleEventId}`),
    },
    {
      name: "POST /api/events",
      send: () => request(app).post("/api/events").send(validEventPayload()),
    },
    {
      name: "DELETE /api/events/:id",
      send: () => request(app).delete(`/api/events/${sampleEventId}`),
    },
    {
      name: "GET /api/events/:id/participants",
      send: () => request(app).get(`/api/events/${sampleEventId}/participants`),
    },
    {
      name: "POST /api/events/:id/register",
      send: () => request(app).post(`/api/events/${sampleEventId}/register`),
    },
    {
      name: "DELETE /api/events/:id/register",
      send: () => request(app).delete(`/api/events/${sampleEventId}/register`),
    },
    {
      name: "GET /api/registrations/me",
      send: () => request(app).get("/api/registrations/me"),
    },
    {
      name: "GET /api/auth/me",
      send: () => request(app).get("/api/auth/me"),
    },
  ];

  for (const endpoint of protectedEndpoints) {
    it(`returns 401 without a cookie for ${endpoint.name}`, async () => {
      const res = await endpoint.send();

      expect(res.status).toBe(401);
      expect(res.body.error?.code).toBe("UNAUTHENTICATED");
    });
  }

  it("returns 401 for an invalid token cookie", async () => {
    const res = await request(app)
      .get("/api/auth/me")
      .set("Cookie", `${AUTH_COOKIE_NAME}=not-a-valid-jwt`);

    expect(res.status).toBe(401);
    expect(res.body.error?.code).toBe("UNAUTHENTICATED");
  });

  it("returns 401 for a tampered JWT signature", async () => {
    const user = await createTestUser("Tamper Target");
    // Flip the last character of the JWT signature so the token is well-formed but invalid.
    const lastChar = user.cookie.slice(-1);
    const flippedChar = lastChar === "a" ? "b" : "a";
    const tamperedCookie = `${user.cookie.slice(0, -1)}${flippedChar}`;

    const res = await request(app)
      .get("/api/events")
      .set("Cookie", tamperedCookie);

    expect(res.status).toBe(401);
    expect(res.body.error?.code).toBe("UNAUTHENTICATED");
  });
});

describe("authorization: mass assignment protection (strict schemas)", () => {
  it("rejects POST /api/events with an extra organizerId field (400) and creates no event", async () => {
    const userA = await createTestUser("Alice");
    const userB = await createTestUser("Bob");

    const res = await request(app)
      .post("/api/events")
      .set("Cookie", userB.cookie)
      .send({ ...validEventPayload(), organizerId: userA.id });

    expect(res.status).toBe(400);
    expect(res.body.error?.code).toBe("VALIDATION_ERROR");
    expect(await prisma.event.count()).toBe(0);
  });

  it("rejects POST /api/events with an extra id field (400) and creates no event", async () => {
    const user = await createTestUser("Alice");

    const res = await request(app)
      .post("/api/events")
      .set("Cookie", user.cookie)
      .send({ ...validEventPayload(), id: randomUUID() });

    expect(res.status).toBe(400);
    expect(res.body.error?.code).toBe("VALIDATION_ERROR");
    expect(await prisma.event.count()).toBe(0);
  });

  it("rejects POST /api/events/:id/register with status in body (400) and creates no registration", async () => {
    const organizer = await createTestUser("Organizer");
    const attendee = await createTestUser("Attendee");
    const event = await createTestEvent(organizer.id);

    const res = await request(app)
      .post(`/api/events/${event.id}/register`)
      .set("Cookie", attendee.cookie)
      .send({ status: "CONFIRMED" });

    expect(res.status).toBe(400);
    expect(res.body.error?.code).toBe("VALIDATION_ERROR");
    expect(await prisma.registration.count()).toBe(0);
  });

  it("rejects POST /api/events/:id/register with status and userId in body (400) and creates no registration", async () => {
    const organizer = await createTestUser("Organizer");
    const victim = await createTestUser("Victim");
    const attacker = await createTestUser("Attacker");
    const event = await createTestEvent(organizer.id);

    const res = await request(app)
      .post(`/api/events/${event.id}/register`)
      .set("Cookie", attacker.cookie)
      .send({ status: "CONFIRMED", userId: victim.id });

    expect(res.status).toBe(400);
    expect(res.body.error?.code).toBe("VALIDATION_ERROR");
    expect(await prisma.registration.count()).toBe(0);
  });
});

describe("authorization: no information leaks on forbidden responses", () => {
  it("does not leak A's email, passwordHash, or event details in B's 404 responses", async () => {
    const userA = await createTestUser("SecretAliceName");
    const userB = await createTestUser("Bob");
    const event = await prisma.event.create({
      data: {
        title: "TopSecretEventTitle",
        description: "TopSecretEventDescription",
        location: "TopSecretRoom42",
        startsAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        capacity: 3,
        organizerId: userA.id,
      },
    });
    await prisma.registration.create({
      data: {
        eventId: event.id,
        userId: userA.id,
        status: RegistrationStatus.CONFIRMED,
      },
    });

    const responses = [
      await request(app)
        .delete(`/api/events/${event.id}`)
        .set("Cookie", userB.cookie),
      await request(app)
        .get(`/api/events/${event.id}/participants`)
        .set("Cookie", userB.cookie),
      await request(app)
        .delete(`/api/events/${event.id}/register`)
        .set("Cookie", userB.cookie),
    ];

    for (const res of responses) {
      expect(res.status).toBe(404);
      const serialized = JSON.stringify(res.body);
      expect(serialized).not.toContain(userA.email);
      expect(serialized).not.toContain(userA.name);
      expect(serialized).not.toContain("passwordHash");
      expect(serialized).not.toContain("not-a-real-hash");
      expect(serialized).not.toContain(event.title);
      expect(serialized).not.toContain(event.description);
      expect(serialized).not.toContain(event.location);
      expect(serialized).not.toContain(event.id);
    }
  });
});
