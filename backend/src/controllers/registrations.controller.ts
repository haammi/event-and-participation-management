import type { Request, Response } from "express";
import { getUserId } from "../middleware/auth";
import {
  cancelRegistration,
  listMyRegistrations,
  registerForEvent,
} from "../services/registrations.service";

// userId always comes from the verified token, never from the request.
export async function register(req: Request, res: Response): Promise<void> {
  const registration = await registerForEvent(
    req.params.id as string,
    getUserId(req)
  );
  res.status(201).json({ registration });
}

// Cancels only the logged-in user's own registration (userId from the token).
export async function cancel(req: Request, res: Response): Promise<void> {
  await cancelRegistration(req.params.id as string, getUserId(req));
  res.status(204).end();
}

export async function listMine(req: Request, res: Response): Promise<void> {
  const registrations = await listMyRegistrations(getUserId(req));
  res.status(200).json({ registrations });
}
