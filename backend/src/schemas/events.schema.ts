import { z } from "zod";

// strictObject: unknown fields (id, organizerId, createdAt...) are rejected with 400.
export const createEventSchema = z.strictObject({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000),
  location: z.string().trim().min(1).max(200),
  startsAt: z
    .string()
    .trim()
    .min(1)
    .refine((value) => !Number.isNaN(Date.parse(value)), {
      message: "Invalid date format",
    })
    .transform((value) => new Date(value))
    .refine((date) => date.getTime() > Date.now(), {
      message: "Event start time must be in the future",
    }),
  capacity: z.number().int().min(1).max(10000),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
