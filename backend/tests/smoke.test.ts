import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app";
import { prisma } from "../src/lib/prisma";
import { createTestUser } from "./helpers";

describe("test setup", () => {
  it("serves the app without starting a server", async () => {
    const res = await request(app).get("/api/health");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });

  it("starts every test with empty tables", async () => {
    await createTestUser();
    expect(await prisma.user.count()).toBe(1);
  });

  it("still has empty tables in the next test", async () => {
    expect(await prisma.user.count()).toBe(0);
  });

  it("gives createTestUser a working login cookie", async () => {
    const user = await createTestUser("Cookie User");

    const res = await request(app).get("/api/auth/me").set("Cookie", user.cookie);

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ id: user.id, name: "Cookie User" });
  });
});

describe("auth flow", () => {
  it("registers, logs in, reads /me and logs out", async () => {
    // The agent keeps cookies between requests, like a browser.
    const agent = request.agent(app);
    const credentials = { email: "smoke@example.test", password: "correct-horse-1" };

    const registered = await agent
      .post("/api/auth/register")
      .send({ ...credentials, name: "Smoke User" });
    expect(registered.status).toBe(201);
    expect(registered.body.user).not.toHaveProperty("passwordHash");

    const login = await agent.post("/api/auth/login").send(credentials);
    expect(login.status).toBe(200);
    expect(login.headers["set-cookie"]?.[0]).toMatch(/HttpOnly/i);

    const me = await agent.get("/api/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe(credentials.email);

    expect((await agent.post("/api/auth/logout")).status).toBe(204);
    expect((await agent.get("/api/auth/me")).status).toBe(401);
  });
});

describe("query string validation", () => {
  it("rejects unknown query parameters with 400 on every kind of route", async () => {
    const user = await createTestUser();
    const id = "00000000-0000-4000-8000-000000000000";
    const routes = [
      request(app).get("/api/auth/me?debug=1"),
      request(app).get("/api/events?organizerId=1"),
      request(app).get(`/api/events/${id}?x=1`),
      request(app).get(`/api/events/${id}/participants?x=1`),
      request(app).delete(`/api/events/${id}?x=1`),
      request(app).post(`/api/events/${id}/register?status=CONFIRMED`),
      request(app).get("/api/registrations/me?userId=1"),
    ];

    for (const route of routes) {
      const res = await route.set("Cookie", user.cookie);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    }
  });
});
