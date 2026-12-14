import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ApiError } from "../api/client";
import {
  cancelRegistration,
  getMyRegistrations,
} from "../api/registrations";
import type { MyRegistration } from "../api/types";
import { useAuth } from "../context/authContext";
import { getFriendlyErrorMessage } from "../lib/errors";
import { formatEventDateTime, isEventStarted } from "../lib/format";

type RegistrationsState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; registrations: MyRegistration[] };

type FeedbackBanner = {
  tone: "success" | "info" | "error";
  message: string;
};

export function MyRegistrationsPage() {
  const { refresh } = useAuth();
  const [state, setState] = useState<RegistrationsState>({ kind: "loading" });
  const [reloadCount, setReloadCount] = useState(0);
  const [confirmingEventId, setConfirmingEventId] = useState<string | null>(
    null
  );
  const [cancelingEventId, setCancelingEventId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    getMyRegistrations(controller.signal)
      .then((registrations) => {
        if (!controller.signal.aborted) {
          setState({ kind: "ready", registrations });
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

  async function handleConfirmCancel(registration: MyRegistration) {
    const wasWaitlisted = registration.status === "WAITLISTED";
    setFeedback(null);
    setCancelingEventId(registration.eventId);

    try {
      await cancelRegistration(registration.eventId);
      setConfirmingEventId(null);
      setFeedback({
        tone: "success",
        message: wasWaitlisted
          ? "You have left the waitlist."
          : "Your registration has been canceled.",
      });
      // Always reload from the backend so counts/positions stay fresh.
      setReloadCount((count) => count + 1);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        void refresh();
        return;
      }
      setConfirmingEventId(null);

      if (err instanceof ApiError && err.status === 404) {
        setFeedback({
          tone: "info",
          message: "This registration was already removed.",
        });
        setReloadCount((count) => count + 1);
      } else {
        setFeedback({
          tone: "error",
          message: getFriendlyErrorMessage(err),
        });
      }
    } finally {
      setCancelingEventId(null);
    }
  }

  function renderRegistrationCard(
    registration: MyRegistration,
    allowCancel: boolean
  ) {
    const isWaitlisted = registration.status === "WAITLISTED";
    const isConfirming = confirmingEventId === registration.eventId;
    const isCanceling = cancelingEventId === registration.eventId;

    return (
      <li key={registration.id} className="event-card event-card-body">
        <div className="event-card-top">
          <h3 className="event-card-title">
            <Link to={`/events/${registration.eventId}`}>
              {registration.event.title}
            </Link>
          </h3>
          <div className="badge-row">
            {isWaitlisted ? (
              <span className="badge badge-warning">
                Waitlist
                {registration.waitlistPosition !== null
                  ? ` · position ${registration.waitlistPosition}`
                  : ""}
              </span>
            ) : (
              <span className="badge badge-success">Confirmed</span>
            )}
          </div>
        </div>

        <dl className="event-meta">
          <div>
            <dt>Event date &amp; time</dt>
            <dd>{formatEventDateTime(registration.event.startsAt)}</dd>
          </div>
          <div>
            <dt>Location</dt>
            <dd>{registration.event.location}</dd>
          </div>
          <div>
            <dt>Registered at</dt>
            <dd>{formatEventDateTime(registration.createdAt)}</dd>
          </div>
        </dl>

        {allowCancel && (
          <div className="card-actions">
            <Link
              to={`/events/${registration.eventId}`}
              className="btn btn-secondary"
            >
              View event
            </Link>
            {!isConfirming && (
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  setFeedback(null);
                  setConfirmingEventId(registration.eventId);
                }}
                disabled={cancelingEventId !== null}
              >
                {isWaitlisted ? "Leave waitlist" : "Cancel registration"}
              </button>
            )}
          </div>
        )}

        {allowCancel && isConfirming && (
          <div className="confirm-box confirm-box-spaced">
            <p>
              {isWaitlisted
                ? "Are you sure you want to leave the waitlist? You will lose your current position in line."
                : "Are you sure you want to cancel your registration? Your spot will be offered to the next person on the waitlist."}
            </p>
            <div className="confirm-actions">
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => void handleConfirmCancel(registration)}
                disabled={isCanceling}
              >
                {isCanceling
                  ? isWaitlisted
                    ? "Leaving..."
                    : "Canceling..."
                  : isWaitlisted
                    ? "Yes, leave waitlist"
                    : "Yes, cancel registration"}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setConfirmingEventId(null)}
                disabled={isCanceling}
              >
                {isWaitlisted ? "Stay on waitlist" : "Keep my spot"}
              </button>
            </div>
          </div>
        )}
      </li>
    );
  }

  const upcoming: MyRegistration[] = [];
  const past: MyRegistration[] = [];

  if (state.kind === "ready") {
    for (const registration of state.registrations) {
      if (isEventStarted(registration.event.startsAt)) {
        past.push(registration);
      } else {
        upcoming.push(registration);
      }
    }
  }

  return (
    <section>
      <div className="page-header">
        <h1>My Registrations</h1>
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
        <p className="status-text">Loading your registrations...</p>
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

      {state.kind === "ready" && state.registrations.length === 0 && (
        <div className="empty-state">
          <p>You have no registrations yet.</p>
          <p>
            <Link to="/events" className="btn btn-primary">
              Browse events
            </Link>
          </p>
        </div>
      )}

      {state.kind === "ready" && state.registrations.length > 0 && (
        <>
          <div className="registrations-section">
            <h2>Upcoming ({upcoming.length})</h2>
            {upcoming.length === 0 ? (
              <p className="status-text">No upcoming registrations.</p>
            ) : (
              <ul className="event-list">
                {upcoming.map((reg) => renderRegistrationCard(reg, true))}
              </ul>
            )}
          </div>

          <div className="registrations-section">
            <h2>Past ({past.length})</h2>
            {past.length === 0 ? (
              <p className="status-text">No past registrations.</p>
            ) : (
              <ul className="event-list">
                {past.map((reg) => renderRegistrationCard(reg, false))}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  );
}
