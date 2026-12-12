import { Link } from "react-router-dom";
import { useAuth } from "../context/authContext";

export function HomePage() {
  const { user, loading } = useAuth();

  return (
    <section>
      <h1>Event &amp; Participation Management</h1>
      <p>
        Create events, register for spots, and manage waitlists with automatic
        promotion.
      </p>

      {!loading && user && (
        <p>
          Welcome back, <strong>{user.name}</strong>.{" "}
          <Link to="/events">Browse events</Link>.
        </p>
      )}

      {!loading && !user && (
        <p>
          <Link to="/login">Log in</Link> or{" "}
          <Link to="/register">create an account</Link> to get started.
        </p>
      )}
    </section>
  );
}
