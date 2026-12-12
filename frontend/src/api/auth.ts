import { apiClient } from "./client";

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  createdAt?: string;
};

export type RegisterPayload = {
  email: string;
  name: string;
  password: string;
};

export type LoginPayload = {
  email: string;
  password: string;
};

type UserResponse = {
  user: AuthUser;
};

export async function register(payload: RegisterPayload): Promise<AuthUser> {
  const data = await apiClient.post<UserResponse>("/auth/register", payload);
  return data.user;
}

export async function login(payload: LoginPayload): Promise<AuthUser> {
  const data = await apiClient.post<UserResponse>("/auth/login", payload);
  return data.user;
}

export async function getMe(signal?: AbortSignal): Promise<AuthUser> {
  const data = await apiClient.get<UserResponse>("/auth/me", signal);
  return data.user;
}

export async function logout(): Promise<void> {
  await apiClient.post<void>("/auth/logout");
}
