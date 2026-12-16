import { randomUUID } from "node:crypto";
import { AUTH_COOKIE_NAME } from "../src/lib/authCookie";
import { signAccessToken } from "../src/lib/jwt";
import { prisma } from "../src/lib/prisma";

// Deletes every row. Children first, so no foreign key blocks the delete.
// No transaction needed: nothing else uses the test database at the same
// time, and a transaction would add Prisma's short default time limits.
export async function resetDatabase(): Promise<void> {
  await prisma.registration.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
}

// Creates a user directly in the database and returns a ready login cookie.
// Going through /api/auth/register + login would hit their rate limits
// (10 per 15 min) as soon as a test needs many users, and argon2 is slow.
// The real register/login flow is tested in tests/smoke.test.ts.
export async function createTestUser(name = "Test User") {
  const user = await prisma.user.create({
    data: {
      email: `${randomUUID()}@example.test`,
      name,
      passwordHash: "not-a-real-hash",
    },
    select: { id: true, email: true, name: true },
  });
  return { ...user, cookie: `${AUTH_COOKIE_NAME}=${signAccessToken(user.id)}` };
}

export async function createTestEvent(
  organizerId: string,
  options: { capacity?: number; startsAt?: Date } = {}
) {
  return prisma.event.create({
    data: {
      title: "Test Event",
      description: "Created by a test",
      location: "Test Location",
      startsAt: options.startsAt ?? new Date(Date.now() + 24 * 60 * 60 * 1000),
      capacity: options.capacity ?? 5,
      organizerId,
    },
  });
}
