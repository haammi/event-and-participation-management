// Adds req.user to Express requests. It is set only by the requireAuth middleware.
declare global {
  namespace Express {
    interface Request {
      user?: { id: string };
    }
  }
}

export {};
