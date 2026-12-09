import type { Request, Response } from "express";
import { AUTH_COOKIE_NAME, authCookieOptions } from "../lib/authCookie";
import { getUserId } from "../middleware/auth";
import type { LoginInput, RegisterInput } from "../schemas/auth.schema";
import {
  getCurrentUser,
  loginUser,
  registerUser,
} from "../services/auth.service";

// req.body was already validated by the validate middleware.
export async function register(req: Request, res: Response): Promise<void> {
  const user = await registerUser(req.body as RegisterInput);
  res.status(201).json({ user });
}

export async function login(req: Request, res: Response): Promise<void> {
  const { user, token } = await loginUser(req.body as LoginInput);
  // The token goes only into the httpOnly cookie, never into the JSON body.
  res.cookie(AUTH_COOKIE_NAME, token, authCookieOptions);
  res.status(200).json({ user });
}

export async function me(req: Request, res: Response): Promise<void> {
  const user = await getCurrentUser(getUserId(req));
  res.status(200).json({ user });
}

export function logout(_req: Request, res: Response): void {
  // Same options as when the cookie was set, otherwise the browser keeps it.
  res.clearCookie(AUTH_COOKIE_NAME, authCookieOptions);
  res.status(204).end();
}
