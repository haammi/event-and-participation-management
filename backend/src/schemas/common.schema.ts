import { z } from "zod";

// Route params like /api/events/:id. Ids are UUIDs (see prisma/schema.prisma).
export const idParamSchema = z.strictObject({
  id: z.uuid(),
});

// For endpoints that take no body (e.g. POST /api/events/:id/register).
// Any field sent (status, userId...) is rejected with 400.
export const emptyBodySchema = z.strictObject({}).optional();

// No endpoint reads a query string, so every route uses this schema.
// Any ?key=value is rejected with 400.
export const emptyQuerySchema = z.strictObject({});
