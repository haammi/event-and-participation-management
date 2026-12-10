import type { Request, Response } from "express";
import { getUserId } from "../middleware/auth";
import { registerForEvent } from "../services/registrations.service";

// userId always comes from the verified token, never from the request.
export async function register(req: Request, res: Response): Promise<void> {
  const registration = await registerForEvent(
    req.params.id as string,
    getUserId(req)
  );
  res.status(201).json({ registration });
}

