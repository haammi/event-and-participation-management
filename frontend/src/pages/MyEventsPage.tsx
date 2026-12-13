import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ApiError } from "../api/client";
import { deleteEvent, listEvents } from "../api/events";
import type { EventItem } from "../api/types";
import { useAuth } from "../context/authContext";
import { getFriendlyErrorMessage } from "../lib/errors";
import { formatEventDateTime, isEventStarted } from "../lib/format";

type MyEventsState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; events: EventItem[] };

type FeedbackBanner = {
  tone: "success" | "info" | "error";
  message: string;
};

function getInitialSuccessMessage(state: unknown): string | null {
  if (
    typeof state === "object" &&
    state !== null &&
    "successMessage" in state &&
    typeof (state as { successMessage: unknown }).successMessage === "string"
  ) {
    return (state as { successMessage: string }).successMessage;
  }
  return null;
}

export function MyEventsPage() {
  const { user, refresh } = useAuth();
  const location = useLocation();
  const initialMessage = getInitialSuccessMessage(location.state);

  const [state, setState] = useState<MyEventsState>({ kind: "loading" });
  const [reloadCount, setReloadCount] = useState(0);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(
    null
  );
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(
    initialMessage ? { tone: "success", message: initialMessage } : null
  );

  useEffect(() => {
    const controller = new AbortController();

    listEvents(controller.signal)
      .then((allEvents) => {
        if (!controller.signal.aborted) {
          // Display-only filter: authorization for delete/participants is always enforced on the backend.
          const myEvents = user
            ? allEvents.filter((event) => event.organizerId === user.id)
            : [];
          setState({ kind: "ready", events: myEvents });
        }
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (err instanceof ApiError && err.status === 401) {
          void refresh();
          return;
        }
        if (!controller.signal.aborted) {
          setState({ kind: "error", message: getFriendlyErrorMessage(err) });
        }
      });

    return () => controller.abort();
  }, [reloadCount, refresh, user]);

  function handleRetry() {
    setState({ kind: "loading" });
    setReloadCount((count) => count + 1);
  }

  async function handleConfirmDelete(eventId: string) {
    setFeedback(null);
    setDeletingId(eventId);

    try {
      await deleteEvent(eventId);
      setConfirmingDeleteId(null);
      setFeedback({ tone: "info", message: "Event deleted." });
      setReloadCount((count) => count + 1);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        void refresh();
        return;
      }
      setConfirmingDeleteId(null);

      if (err instanceof ApiError && err.status === 404) {
        setFeedback({
          tone: "info",
          message: "This event has already been deleted.",
        });
        setReloadCount((count) => count + 1);
      } else {
        setFeedback({
          tone: "error",
          message: getFriendlyErrorMessage(err),
        });
      }
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section>
      <div className="page-header">
        <h1>My Events</h1>
        <Link to="/my-events/new" className="btn btn-primary">
          Create event
        </Link>
      </div>

      {feedback && (
        <div
          role={feedback.tone === "error" ? "alert" : "status"}
          className={
            feedback.tone === "error"
              ? "alert alert-error"
              : feedback.tone === "success"
                ? "alert alert-success"
                : "alert alert-info"
          }
        >
          {feedback.message}
        </div>
      )}

      {state.kind === "loading" && (
        <p className="status-text">Loading your events...</p>
      )}

      {state.kind === "error" && (
        <div role="alert" className="alert alert-error">
          <p className="alert-text">{state.message}</p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleRetry}
          >
            Try again
          </button>
        </div>
      )}

      {state.kind === "ready" && state.events.length === 0 && (
        <div className="empty-state">
          <p>You have no events yet.</p>
          <p>
            <Link to="/my-events/new" className="btn btn-primary">
              Create your first event
            </Link>
          </p>
        </div>
      )}

      {state.kind === "ready" && state.events.length > 0 && (
        <ul className="event-list">
          {state.events.map((event) => {
            const full = event.confirmedCount >= event.capacity;
            const started = isEventStarted(event.startsAt);
            const isDeleting = deletingId === event.id;
            const isConfirming = confirmingDeleteId === event.id;

            return (
              <li key={event.id} className="event-card event-card-body">
                <div className="event-card-top">
                  <h2 className="event-card-title">{event.title}</h2>
                  <div className="badge-row">
                    {started && (
                      <span className="badge badge-muted">Started</span>
                    )}
                    {!started && full && (
                      <span className="badge badge-warning">Full</span>
                    )}
                  </div>
                </div>

                <dl className="event-meta">
                  <div>
                    <dt>Date &amp; time</dt>
                    <dd>{formatEventDateTime(event.startsAt)}</dd>
                  </div>
                  <div>
                    <dt>Location</dt>
                    <dd>{event.location}</dd>
                  </div>
                </dl>

                <div className="event-stats">
                  <span>
                    Occupancy:{" "}
                    <strong>
                      {event.confirmedCount}/{event.capacity}
                    </strong>
                  </span>
                  <span>
                    Waitlist: <strong>{event.waitlistedCount}</strong>
                  </span>
                </div>

                <div className="card-actions">
                  <Link
                    to={`/my-events/${event.id}/participants`}
                    className="btn btn-secondary"
                  >
                    Participants
                  </Link>
                  <Link
                    to={`/events/${event.id}`}
                    className="btn btn-secondary"
                  >
                    View
                  </Link>
                  {!isConfirming && (
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => {
                        setFeedback(null);
                        setConfirmingDeleteId(event.id);
                      }}
                      disabled={deletingId !== null}
                    >
                      Delete
                    </button>
                  )}
                </div>

                {isConfirming && (
                  <div className="confirm-box confirm-box-spaced">
                    <p>
                      Are you sure you want to delete this event? All
                      registrations for it will also be removed.
                    </p>
                    <div className="confirm-actions">
                      <button
                        type="button"
                        className="btn btn-danger"
                        onClick={() => void handleConfirmDelete(event.id)}
                        disabled={isDeleting}
                      >
                        {isDeleting ? "Deleting..." : "Yes, delete event"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => setConfirmingDeleteId(null)}
                        disabled={isDeleting}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
