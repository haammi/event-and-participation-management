import { afterAll, beforeAll, beforeEach } from "vitest";
import { prisma } from "../src/lib/prisma";
import { resetDatabase } from "./helpers";

// Opens the database connection once before the first test. A sleeping Neon
// database can take several seconds to answer the first query; without this
// the first test of a file could fail at random with a timeout.
beforeAll(async () => {
  await prisma.user.count();
});

// Every test starts with empty tables, so tests cannot affect each other.
beforeEach(resetDatabase);

afterAll(async () => {
  await prisma.$disconnect();
});
