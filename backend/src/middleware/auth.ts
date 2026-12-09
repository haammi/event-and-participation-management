import type { NextFunction, Request, Response } from "express";
import { AUTH_COOKIE_NAME } from "../lib/authCookie";
import { verifyAccessToken } from "../lib/jwt";
import { AppError } from "./errorHandler";

// Protects a route: reads the JWT from the httpOnly cookie and sets req.user.
// The user id comes ONLY from this verified token, never from body, query or URL.
export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const token: unknown = req.cookies?.[AUTH_COOKIE_NAME];
  const userId = typeof token === "string" ? verifyAccessToken(token) : null;

  if (!userId) {
    next(new AppError(401, "UNAUTHENTICATED", "Authentication required"));
    return;
  }

  req.user = { id: userId };
  next();
}

// Use in controllers behind requireAuth to get the logged-in user's id.
export function getUserId(req: Request): string {
  if (!req.user) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentication required");
  }
  return req.user.id;
}
