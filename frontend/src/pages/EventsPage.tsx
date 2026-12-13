import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ApiError } from "../api/client";
import { listEvents } from "../api/events";
import type { EventItem } from "../api/types";
import { useAuth } from "../context/authContext";
import { getFriendlyErrorMessage } from "../lib/errors";
import { formatEventDateTime, isEventStarted } from "../lib/format";

type EventsState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; events: EventItem[] };

export function EventsPage() {
  const { refresh } = useAuth();
  const [state, setState] = useState<EventsState>({ kind: "loading" });
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    listEvents(controller.signal)
      .then((events) => {
        if (!controller.signal.aborted) {
          setState({ kind: "ready", events });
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
  }, [reloadCount, refresh]);

  function handleRetry() {
    setState({ kind: "loading" });
    setReloadCount((count) => count + 1);
  }

  return (
    <section>
      <div className="page-header">
        <h1>Events</h1>
      </div>

      {state.kind === "loading" && (
        <p className="status-text">Loading events...</p>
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
          <p>No events have been created yet.</p>
        </div>
      )}

      {state.kind === "ready" && state.events.length > 0 && (
        <ul className="event-list">
          {state.events.map((event) => {
            const full = event.confirmedCount >= event.capacity;
            const started = isEventStarted(event.startsAt);

            return (
              <li key={event.id} className="event-card">
                <Link to={`/events/${event.id}`} className="event-card-link">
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
                    <div>
                      <dt>Organizer</dt>
                      <dd>{event.organizer.name}</dd>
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
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
