import { z } from "zod";

// strictObject: unknown fields (id, role, createdAt...) are rejected with 400.
export const registerSchema = z.strictObject({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  name: z.string().trim().min(2).max(50),
  password: z.string().min(8).max(128),
});

export type RegisterInput = z.infer<typeof registerSchema>;
