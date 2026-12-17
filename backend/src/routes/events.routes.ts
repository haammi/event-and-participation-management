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
import {
  emptyBodySchema,
  emptyQuerySchema,
  idParamSchema,
} from "../schemas/common.schema";
import { createEventSchema } from "../schemas/events.schema";

export const eventsRouter = Router();

// Every event endpoint requires a valid logged-in session.
eventsRouter.use(requireAuth);

eventsRouter.get("/", validate({ query: emptyQuerySchema }), list);
eventsRouter.get(
  "/:id/participants",
  validate({ params: idParamSchema, query: emptyQuerySchema }),
  getParticipants
);
eventsRouter.get(
  "/:id",
  validate({ params: idParamSchema, query: emptyQuerySchema }),
  getById
);
eventsRouter.post(
  "/",
  validate({ body: createEventSchema, query: emptyQuerySchema }),
  create
);
eventsRouter.delete(
  "/:id",
  validate({
    params: idParamSchema,
    body: emptyBodySchema,
    query: emptyQuerySchema,
  }),
  remove
);
