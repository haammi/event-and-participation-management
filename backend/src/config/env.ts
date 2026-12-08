import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  CLIENT_ORIGIN: z.string().url(),
  DATABASE_URL: z.string().url(),
  DIRECT_URL: z.string().url(),
  // Long random string used to sign JWTs. Never commit the real value.
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN_MINUTES: z.coerce.number().int().min(15).max(60).default(30),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // Log only the invalid variable names, never their values.
  const invalidKeys = Object.keys(parsed.error.flatten().fieldErrors);
  console.error(
    `Invalid or missing environment variables: ${invalidKeys.join(", ")}`
  );
  process.exit(1);
}

export const env = parsed.data;
