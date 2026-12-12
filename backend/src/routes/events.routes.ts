import { Router } from "express";
import {
  create,
  getById,
  getParticipants,
  list,
  remove,
} from "../controllers/events.controller";
import { requireAuth } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { idParamSchema } from "../schemas/common.schema";
import { createEventSchema } from "../schemas/events.schema";

export const eventsRouter = Router();

// Every event endpoint requires a valid logged-in session.
eventsRouter.use(requireAuth);

eventsRouter.get("/", list);
eventsRouter.get(
  "/:id/participants",
  validate({ params: idParamSchema }),
  getParticipants
);
eventsRouter.get("/:id", validate({ params: idParamSchema }), getById);
eventsRouter.post("/", validate({ body: createEventSchema }), create);
eventsRouter.delete("/:id", validate({ params: idParamSchema }), remove);
