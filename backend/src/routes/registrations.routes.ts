import { Router } from "express";
import { cancel, listMine, register } from "../controllers/registrations.controller";
import { requireAuth } from "../middleware/auth";
import { validate } from "../middleware/validate";
import {
  emptyBodySchema,
  emptyQuerySchema,
  idParamSchema,
} from "../schemas/common.schema";

// Mounted at /api. requireAuth is added per route, not with router.use(),
// so unknown /api paths still get 404 instead of 401.
export const registrationsRouter = Router();

registrationsRouter.post(
  "/events/:id/register",
  requireAuth,
  validate({
    params: idParamSchema,
    body: emptyBodySchema,
    query: emptyQuerySchema,
  }),
  register
);

registrationsRouter.delete(
  "/events/:id/register",
  requireAuth,
  validate({
    params: idParamSchema,
    body: emptyBodySchema,
    query: emptyQuerySchema,
  }),
  cancel
);

registrationsRouter.get(
  "/registrations/me",
  requireAuth,
  validate({ query: emptyQuerySchema }),
  listMine
);
