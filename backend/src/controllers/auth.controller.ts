import type { Request, Response } from "express";
import { AUTH_COOKIE_NAME, authCookieOptions } from "../lib/authCookie";
import type { LoginInput, RegisterInput } from "../schemas/auth.schema";
import { loginUser, registerUser } from "../services/auth.service";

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
