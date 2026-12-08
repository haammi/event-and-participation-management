import type { CookieOptions } from "express";
import { env } from "../config/env";

export const AUTH_COOKIE_NAME = "access_token";

// httpOnly: JavaScript in the browser cannot read the token (XSS cannot steal it).
// sameSite lax: the cookie is not sent on cross-site POST requests (CSRF protection).
// secure: only over HTTPS in production; local development runs on http.
export const authCookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: env.NODE_ENV === "production",
  path: "/",
  maxAge: env.JWT_EXPIRES_IN_MINUTES * 60 * 1000,
};
