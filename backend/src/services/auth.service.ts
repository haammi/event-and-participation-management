import * as argon2 from "argon2";
import { Prisma } from "../generated/prisma/client";
import { prisma } from "../lib/prisma";
import { AppError } from "../middleware/errorHandler";
import type { RegisterInput } from "../schemas/auth.schema";

// Fields that are safe to send to the client. passwordHash is never included.
export const publicUserSelect = {
  id: true,
  email: true,
  name: true,
  createdAt: true,
} as const;

export async function registerUser(input: RegisterInput) {
  // argon2id with a random salt; the plain password is never stored or logged.
  const passwordHash = await argon2.hash(input.password);

  try {
    return await prisma.user.create({
      data: { email: input.email, name: input.name, passwordHash },
      select: publicUserSelect,
    });
  } catch (err) {
    // The database enforces unique emails; P2002 means the email is already taken.
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      throw new AppError(409, "EMAIL_TAKEN", "Email is already registered");
    }
    throw err;
  }
}
