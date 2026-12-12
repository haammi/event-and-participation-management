import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { EventDetailPage } from "./pages/EventDetailPage";
import { EventsPage } from "./pages/EventsPage";
import { HomePage } from "./pages/HomePage";
import { LoginPage } from "./pages/LoginPage";
import { MyEventsPage } from "./pages/MyEventsPage";
import { MyRegistrationsPage } from "./pages/MyRegistrationsPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { RegisterPage } from "./pages/RegisterPage";

export function App() {
  return (
    <BrowserRouter>
      <header>
        <nav style={{ display: "flex", gap: "1rem", padding: "1rem 0" }}>
          <Link to="/">Home</Link>
          <Link to="/events">Events</Link>
          <Link to="/my-events">My Events</Link>
          <Link to="/my-registrations">My Registrations</Link>
          <Link to="/login">Login</Link>
          <Link to="/register">Register</Link>
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/events" element={<EventsPage />} />
          <Route path="/events/:id" element={<EventDetailPage />} />
          <Route path="/my-events" element={<MyEventsPage />} />
          <Route path="/my-registrations" element={<MyRegistrationsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}
