import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ApiError } from "../api/client";
import { useAuth } from "../context/authContext";

type LoginLocationState = {
  from?: {
    pathname?: unknown;
    search?: unknown;
    hash?: unknown;
  };
  successMessage?: unknown;
};

function getRedirectPath(state: unknown): string {
  if (typeof state !== "object" || state === null || !("from" in state)) {
    return "/events";
  }

  const from = (state as LoginLocationState).from;
  if (
    typeof from !== "object" ||
    from === null ||
    typeof from.pathname !== "string"
  ) {
    return "/events";
  }

  // Only allow internal paths starting with a single "/" to prevent open redirects.
  if (!from.pathname.startsWith("/") || from.pathname.startsWith("//")) {
    return "/events";
  }

  const search = typeof from.search === "string" ? from.search : "";
  const hash = typeof from.hash === "string" ? from.hash : "";
  return `${from.pathname}${search}${hash}`;
}

function getSuccessMessage(state: unknown): string | null {
  if (
    typeof state === "object" &&
    state !== null &&
    "successMessage" in state &&
    typeof (state as LoginLocationState).successMessage === "string"
  ) {
    return (state as LoginLocationState).successMessage as string;
  }
  return null;
}

export function LoginPage() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const successMessage = getSuccessMessage(location.state);
  const redirectTarget = getRedirectPath(location.state);

  if (loading) {
    return <p className="status-text">Checking session...</p>;
  }

  if (user) {
    return <Navigate to="/events" replace />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setFormError("Please enter both email and password.");
      return;
    }

    setSubmitting(true);

    try {
      await login({
        email: trimmedEmail,
        password,
      });
      navigate(redirectTarget, { replace: true });
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.status === 429) {
          setFormError(
            "Too many login attempts. Please wait a few minutes and try again."
          );
          return;
        }
        if (err.status >= 500) {
          setFormError("Server error. Please try again later.");
          return;
        }
        // Show the backend message as-is (intentionally generic for invalid credentials).
        setFormError(err.message);
      } else if (err instanceof TypeError) {
        setFormError(
          "Could not reach the server. Please check your connection and try again."
        );
      } else {
        setFormError("An unexpected error occurred. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-card">
      <h1>Login</h1>

      {successMessage && (
        <div role="status" className="alert alert-success">
          {successMessage}
        </div>
      )}

      {formError && (
        <div role="alert" className="alert alert-error">
          {formError}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="form">
        <div className="form-field">
          <label htmlFor="login-email">Email</label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={submitting}
          />
        </div>

        <div className="form-field">
          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={submitting}
          />
        </div>

        <button
          type="submit"
          className="btn btn-primary"
          disabled={submitting}
        >
          {submitting ? "Logging in..." : "Log in"}
        </button>
      </form>

      <p className="auth-footer">
        Don&apos;t have an account? <Link to="/register">Register</Link>
      </p>
    </section>
  );
}
