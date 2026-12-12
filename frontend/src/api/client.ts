import { env } from "../config/env";

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

type BackendErrorShape = {
  error?: {
    message?: unknown;
    code?: unknown;
  };
};

type ApiRequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
};

function isBackendErrorShape(value: unknown): value is BackendErrorShape {
  return typeof value === "object" && value !== null && "error" in value;
}

async function parseJsonSafely(response: Response): Promise<unknown> {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    return null;
  }

  try {
    return (await response.json()) as unknown;
  } catch {
    return null;
  }
}

function buildUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${env.apiUrl}${normalizedPath}`;
}

// Shared fetch wrapper: always sends cookies via credentials: "include".
// Auth tokens live only in httpOnly cookies (never localStorage or sessionStorage).
export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { method = "GET", body, signal } = options;

  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(buildUrl(path), {
    method,
    headers,
    credentials: "include",
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const data = await parseJsonSafely(response);

  if (!response.ok) {
    let code = "HTTP_ERROR";
    let message = response.statusText || "Request failed";

    if (isBackendErrorShape(data) && data.error) {
      if (typeof data.error.code === "string" && data.error.code.length > 0) {
        code = data.error.code;
      }
      if (
        typeof data.error.message === "string" &&
        data.error.message.length > 0
      ) {
        message = data.error.message;
      }
    }

    throw new ApiError(response.status, code, message);
  }

  return data as T;
}

export const apiClient = {
  get: <T>(path: string, signal?: AbortSignal) =>
    apiRequest<T>(path, { method: "GET", signal }),
  post: <T>(path: string, body?: unknown, signal?: AbortSignal) =>
    apiRequest<T>(path, { method: "POST", body, signal }),
  patch: <T>(path: string, body?: unknown, signal?: AbortSignal) =>
    apiRequest<T>(path, { method: "PATCH", body, signal }),
  delete: <T = void>(path: string, signal?: AbortSignal) =>
    apiRequest<T>(path, { method: "DELETE", signal }),
};
