import fs from "node:fs";
import { parse } from "dotenv";
import { defineConfig } from "vitest/config";

function readEnvFile(file: string): Record<string, string> {
  return fs.existsSync(file) ? parse(fs.readFileSync(file)) : {};
}

// "host/database" of a connection string, without user or password.
function databaseOf(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.hostname}${parsed.pathname}`;
  } catch {
    throw new Error("A database URL in .env or .env.test is not a valid URL.");
  }
}

// Tests delete all rows before each test, so they must NEVER run against the
// shared development database. .env.test must point to a separate database
// (e.g. a Neon branch); everything else (JWT_SECRET...) is taken from .env.
function loadTestEnv(): Record<string, string> {
  const devEnv = readEnvFile(".env");
  const testEnv = readEnvFile(".env.test");
  const dbKeys = ["DATABASE_URL", "DIRECT_URL"] as const;

  const devDatabases = new Set(
    dbKeys.filter((key) => devEnv[key]).map((key) => databaseOf(devEnv[key]!))
  );
  for (const key of dbKeys) {
    const value = testEnv[key];
    if (!value) {
      throw new Error(
        `.env.test must define ${key} for a separate test database (see .env.example).`
      );
    }
    if (devDatabases.has(databaseOf(value))) {
      throw new Error(
        `.env.test ${key} points to the development database. Use a separate test database.`
      );
    }
  }

  return { ...devEnv, ...testEnv, NODE_ENV: "test" };
}

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    env: loadTestEnv(),
    setupFiles: ["tests/setup.ts"],
    // All test files share one test database and every test empties it,
    // so files run one after another instead of in parallel.
    fileParallelism: false,
    // Each query travels to Neon and back; concurrency tests take seconds.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
