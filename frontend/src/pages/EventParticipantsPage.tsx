import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ApiError } from "../api/client";
import { getParticipants } from "../api/events";
import type { EventParticipantsResponse } from "../api/types";
import { useAuth } from "../context/authContext";
import { getFriendlyErrorMessage } from "../lib/errors";
import { formatEventDateTime } from "../lib/format";

type ParticipantsState =
  | { kind: "loading" }
  | { kind: "not-found" }
  | { kind: "error"; message: string }
  | { kind: "ready"; data: EventParticipantsResponse };

function isNotFoundError(err: unknown): boolean {
  if (!(err instanceof ApiError)) {
    return false;
  }
  return (
    err.status === 404 ||
    (err.status === 400 && err.code === "VALIDATION_ERROR")
  );
}

type EventParticipantsContentProps = {
  eventId: string;
};

function EventParticipantsContent({ eventId }: EventParticipantsContentProps) {
  const { refresh } = useAuth();
  const [state, setState] = useState<ParticipantsState>({ kind: "loading" });
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    getParticipants(eventId, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setState({ kind: "ready", data });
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
        if (isNotFoundError(err)) {
          if (!controller.signal.aborted) {
            setState({ kind: "not-found" });
          }
          return;
        }
        if (!controller.signal.aborted) {
          setState({ kind: "error", message: getFriendlyErrorMessage(err) });
        }
      });

    return () => controller.abort();
  }, [eventId, reloadCount, refresh]);

  function handleRetry() {
    setState({ kind: "loading" });
    setReloadCount((count) => count + 1);
  }

  if (state.kind === "loading") {
    return <p className="status-text">Loading participants...</p>;
  }

  if (state.kind === "not-found") {
    return (
      <section className="detail-card">
        <h1>Event not found</h1>
        <p>
          This event does not exist, or you are not its organizer.
        </p>
        <p>
          <Link to="/my-events">&larr; Back to my events</Link>
        </p>
      </section>
    );
  }

  if (state.kind === "error") {
    return (
      <section>
        <p className="back-link">
          <Link to="/my-events">&larr; Back to my events</Link>
        </p>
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
      </section>
    );
  }

  const { event, confirmed, waitlisted, counts } = state.data;

  return (
    <section>
      <p className="back-link">
        <Link to="/my-events">&larr; Back to my events</Link>
      </p>

      <div className="detail-card">
        <div className="page-header">
          <div>
            <h1>{event.title}</h1>
            <p className="status-text">Participant list</p>
          </div>
          <Link to={`/events/${event.id}`} className="btn btn-secondary">
            View event
          </Link>
        </div>

        <div className="occupancy-box">
          <div>
            <span className="occupancy-label">Confirmed</span>
            <strong className="occupancy-value">
              {counts.confirmed}/{event.capacity}
            </strong>
          </div>
          <div>
            <span className="occupancy-label">Waitlisted</span>
            <strong className="occupancy-value">{counts.waitlisted}</strong>
          </div>
        </div>

        <div className="participants-section">
          <h2>
            Confirmed <span className="badge badge-success">{counts.confirmed}</span>
          </h2>

          {confirmed.length === 0 ? (
            <p className="status-text">No confirmed participants yet.</p>
          ) : (
            <table className="participants-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Registered at</th>
                </tr>
              </thead>
              <tbody>
                {confirmed.map((item) => (
                  <tr key={item.registrationId}>
                    <td>{item.user.name}</td>
                    <td>{formatEventDateTime(item.registeredAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="participants-section">
          <h2>
            Waitlist <span className="badge badge-warning">{counts.waitlisted}</span>
          </h2>

          {waitlisted.length === 0 ? (
            <p className="status-text">No one is on the waitlist.</p>
          ) : (
            <table className="participants-table">
              <thead>
                <tr>
                  <th>Queue #</th>
                  <th>Name</th>
                  <th>Registered at</th>
                </tr>
              </thead>
              <tbody>
                {waitlisted.map((item) => (
                  <tr key={item.registrationId}>
                    <td>#{item.position}</td>
                    <td>{item.user.name}</td>
                    <td>{formatEventDateTime(item.registeredAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </section>
  );
}

export function EventParticipantsPage() {
  const { id } = useParams();

  if (!id) {
    return (
      <section className="detail-card">
        <h1>Event not found</h1>
        <p>
          <Link to="/my-events">&larr; Back to my events</Link>
        </p>
      </section>
    );
  }

  return <EventParticipantsContent key={id} eventId={id} />;
}
