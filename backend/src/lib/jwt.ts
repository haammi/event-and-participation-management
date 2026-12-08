import jwt from "jsonwebtoken";
import { env } from "../config/env";

// The token only carries the user id (sub). Expiry is set by JWT_EXPIRES_IN_MINUTES.
export function signAccessToken(userId: string): string {
  return jwt.sign({}, env.JWT_SECRET, {
    subject: userId,
    algorithm: "HS256",
    expiresIn: env.JWT_EXPIRES_IN_MINUTES * 60,
  });
}
