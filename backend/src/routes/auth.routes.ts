import { Router } from "express";
import { login, logout, me, register } from "../controllers/auth.controller";
import { requireAuth } from "../middleware/auth";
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

authRouter.get("/me", requireAuth, me);

// No requireAuth: logging out must also work when the token has already expired.
authRouter.post("/logout", logout);
