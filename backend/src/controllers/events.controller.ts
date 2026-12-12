import type { Request, Response } from "express";
import { getUserId } from "../middleware/auth";
import type { CreateEventInput } from "../schemas/events.schema";
import {
  createEvent,
  deleteEvent,
  getEventById,
  getEventParticipants,
  listEvents,
} from "../services/events.service";

export async function list(_req: Request, res: Response): Promise<void> {
  const events = await listEvents();
  res.status(200).json({ events });
}

export async function getById(req: Request, res: Response): Promise<void> {
  const event = await getEventById(req.params.id as string);
  res.status(200).json({ event });
}

// req.body was already validated by the validate middleware.
// organizerId always comes from the verified token, never from req.body.
export async function create(req: Request, res: Response): Promise<void> {
  const event = await createEvent(getUserId(req), req.body as CreateEventInput);
  res.status(201).json({ event });
}

export async function remove(req: Request, res: Response): Promise<void> {
  await deleteEvent(req.params.id as string, getUserId(req));
  res.status(204).end();
}

export async function getParticipants(
  req: Request,
  res: Response
): Promise<void> {
  const result = await getEventParticipants(
    req.params.id as string,
    getUserId(req)
  );
  res.status(200).json(result);
}
