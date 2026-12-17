import { Router } from "express";
import { login, logout, me, register } from "../controllers/auth.controller";
import { requireAuth } from "../middleware/auth";
import { authRateLimiter, loginRateLimiter } from "../middleware/rateLimit";
import { validate } from "../middleware/validate";
import { loginSchema, registerSchema } from "../schemas/auth.schema";
import { emptyBodySchema, emptyQuerySchema } from "../schemas/common.schema";

export const authRouter = Router();

authRouter.post(
  "/register",
  authRateLimiter,
  validate({ body: registerSchema, query: emptyQuerySchema }),
  register
);

authRouter.post(
  "/login",
  loginRateLimiter,
  validate({ body: loginSchema, query: emptyQuerySchema }),
  login
);

authRouter.get("/me", requireAuth, validate({ query: emptyQuerySchema }), me);

// No requireAuth: logging out must also work when the token has already expired.
authRouter.post(
  "/logout",
  validate({ body: emptyBodySchema, query: emptyQuerySchema }),
  logout
);
