import { z } from "zod";

// Route params like /api/events/:id. Ids are UUIDs (see prisma/schema.prisma).
export const idParamSchema = z.strictObject({
  id: z.uuid(),
});
