import { useEffect, useState } from "react";
import { ApiError, apiClient } from "../api/client";

type HealthResponse = {
  status: string;
};

type HealthState =
  | { kind: "loading" }
  | { kind: "ok"; status: string }
  | { kind: "error"; message: string };

export function HomePage() {
  // TODO: remove this temporary /health check once real pages are built (issues #14-#17).
  const [health, setHealth] = useState<HealthState>({ kind: "loading" });

  useEffect(() => {
    const controller = new AbortController();

    apiClient
      .get<HealthResponse>("/health", controller.signal)
      .then((data) => {
        setHealth({ kind: "ok", status: data.status });
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        const message =
          err instanceof ApiError
            ? `${err.status} (${err.code}): ${err.message}`
            : "Could not reach backend API";
        setHealth({ kind: "error", message });
      });

    return () => controller.abort();
  }, []);

  return (
    <section>
      <h1>Event &amp; Participation Management</h1>
      <p>Frontend setup is ready. Use the navigation links above to view placeholder pages.</p>

      {/* TODO: remove temporary API health check once real pages are built */}
      <div>
        <h2>Backend Health Check (Temporary)</h2>
        {health.kind === "loading" && <p>Checking backend connection...</p>}
        {health.kind === "ok" && <p>Backend status: {health.status}</p>}
        {health.kind === "error" && <p>Error: {health.message}</p>}
      </div>
    </section>
  );
}
