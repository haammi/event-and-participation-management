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

// Returns the user id if the token is valid, otherwise null.
// Rejects expired tokens, wrong signatures and any algorithm other than HS256 (e.g. "none").
export function verifyAccessToken(token: string): string | null {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] });
    if (typeof payload === "object" && typeof payload.sub === "string") {
      return payload.sub;
    }
    return null;
  } catch {
    return null;
  }
}
