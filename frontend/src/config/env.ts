const rawApiUrl: unknown = import.meta.env.VITE_API_URL;

if (typeof rawApiUrl !== "string" || rawApiUrl.trim().length === 0) {
  throw new Error(
    "Missing environment variable: VITE_API_URL. Copy frontend/.env.example to frontend/.env and set VITE_API_URL."
  );
}

// Strip trailing slashes so paths like "/health" join cleanly.
export const env = {
  apiUrl: rawApiUrl.trim().replace(/\/+$/, ""),
} as const;
