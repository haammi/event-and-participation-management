import rateLimit from "express-rate-limit";

// General rate limiter applied across the API to slow down abusive traffic.
export const generalRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      message: "Too many requests, please try again later.",
      code: "RATE_LIMIT_EXCEEDED",
    },
  },
});

// Login brute force protection: only FAILED attempts count, so a user who
// logs in successfully is not locked out.
export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      message: "Too many login attempts, please try again later.",
      code: "RATE_LIMIT_EXCEEDED",
    },
  },
});

// Strict limiter for register to slow down mass account creation.
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      message: "Too many attempts, please try again later.",
      code: "RATE_LIMIT_EXCEEDED",
    },
  },
});
