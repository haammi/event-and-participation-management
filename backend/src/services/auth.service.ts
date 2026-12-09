import * as argon2 from "argon2";
import { Prisma } from "../generated/prisma/client";
import { prisma } from "../lib/prisma";
import { AppError } from "../middleware/errorHandler";
import { signAccessToken } from "../lib/jwt";
import type { LoginInput, RegisterInput } from "../schemas/auth.schema";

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

// Used when the email does not exist, so a failed login takes about the same
// time either way and response timing does not reveal which emails are registered.
const dummyHashPromise = argon2.hash("timing-equalizer-not-a-real-password");

export async function loginUser(input: LoginInput) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: { ...publicUserSelect, passwordHash: true },
  });

  const passwordOk = user
    ? await argon2.verify(user.passwordHash, input.password)
    : await argon2.verify(await dummyHashPromise, input.password).then(() => false);

  // Same status and message for "no such email" and "wrong password".
  if (!user || !passwordOk) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
  }

  // Copy only the public fields so passwordHash never leaves the service.
  const publicUser = {
    id: user.id,
    email: user.email,
    name: user.name,
    createdAt: user.createdAt,
  };
  return { user: publicUser, token: signAccessToken(user.id) };
}

export async function getCurrentUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: publicUserSelect,
  });

  // The token can outlive the account (e.g. user deleted): treat it as logged out.
  if (!user) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentication required");
  }
  return user;
}
