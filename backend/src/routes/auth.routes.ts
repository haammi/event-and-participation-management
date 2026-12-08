import { Router } from "express";
import { login, register } from "../controllers/auth.controller";
import { authRateLimiter, loginRateLimiter } from "../middleware/rateLimit";
import { validate } from "../middleware/validate";
import { loginSchema, registerSchema } from "../schemas/auth.schema";

export const authRouter = Router();

authRouter.post(
  "/register",
  authRateLimiter,
  validate({ body: registerSchema }),
  register
);

authRouter.post(
  "/login",
  loginRateLimiter,
  validate({ body: loginSchema }),
  login
);
