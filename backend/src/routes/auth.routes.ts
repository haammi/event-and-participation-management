import { Router } from "express";
import { register } from "../controllers/auth.controller";
import { authRateLimiter } from "../middleware/rateLimit";
import { validate } from "../middleware/validate";
import { registerSchema } from "../schemas/auth.schema";

export const authRouter = Router();

authRouter.post(
  "/register",
  authRateLimiter,
  validate({ body: registerSchema }),
  register
);
