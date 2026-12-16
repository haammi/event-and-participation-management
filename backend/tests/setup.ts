import { afterAll, beforeEach } from "vitest";
import { prisma } from "../src/lib/prisma";
import { resetDatabase } from "./helpers";

// Every test starts with empty tables, so tests cannot affect each other.
beforeEach(resetDatabase);

afterAll(async () => {
  await prisma.$disconnect();
});
