import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { generalRateLimiter } from "./middleware/rateLimit";
import { authRouter } from "./routes/auth.routes";
import { eventsRouter } from "./routes/events.routes";
import { registrationsRouter } from "./routes/registrations.routes";

const app = express();

// Security headers
app.use(helmet());

// Restrict CORS strictly to the configured frontend origin with cookies allowed
app.use(
  cors({
    origin: env.CLIENT_ORIGIN,
    credentials: true,
  })
);

// General rate limiter for the API
app.use(generalRateLimiter);

// Parse JSON bodies with a strict size limit
app.use(express.json({ limit: "10kb" }));

// Parse cookies (used for httpOnly JWT auth in upcoming tasks)
app.use(cookieParser());

// Health check endpoint
app.get("/api/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

app.use("/api/auth", authRouter);
app.use("/api/events", eventsRouter);
app.use("/api", registrationsRouter);

// Fallback for unknown routes and central error handler
app.use(notFoundHandler);
app.use(errorHandler);

export { app };
