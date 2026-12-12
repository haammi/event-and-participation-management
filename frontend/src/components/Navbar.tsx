import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/authContext";

export function Navbar() {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
      navigate("/login", { replace: true });
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <header className="navbar">
      <nav className="navbar-inner">
        <div className="nav-links">
          <Link to="/" className="nav-brand">
            Events App
          </Link>
          {user && (
            <>
              <Link to="/events">Events</Link>
              <Link to="/my-events">My Events</Link>
              <Link to="/my-registrations">My Registrations</Link>
            </>
          )}
        </div>

        <div className="nav-auth">
          {!loading && user && (
            <>
              <span className="nav-user">{user.name}</span>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => void handleLogout()}
                disabled={loggingOut}
              >
                {loggingOut ? "Logging out..." : "Logout"}
              </button>
            </>
          )}

          {!loading && !user && (
            <>
              <Link to="/login">Login</Link>
              <Link to="/register" className="btn btn-primary">
                Register
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
