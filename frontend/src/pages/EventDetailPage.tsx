import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ApiError } from "../api/client";
import { getEvent } from "../api/events";
import {
  cancelRegistration,
  getMyRegistrations,
  registerForEvent,
} from "../api/registrations";
import type { EventItem, MyRegistration } from "../api/types";
import { useAuth } from "../context/authContext";
import { getFriendlyErrorMessage } from "../lib/errors";
import { formatEventDateTime, isEventStarted } from "../lib/format";

type LoadState =
  | { kind: "loading" }
  | { kind: "not-found" }
  | { kind: "error"; message: string }
  | {
      kind: "ready";
      event: EventItem;
      myRegistration: MyRegistration | null;
    };

type FeedbackBanner = {
  tone: "success" | "info" | "error";
  message: string;
};

async function fetchEventAndRegistration(
  eventId: string,
  signal?: AbortSignal
): Promise<{ event: EventItem; myRegistration: MyRegistration | null }> {
  const [event, myRegistrations] = await Promise.all([
    getEvent(eventId, signal),
    getMyRegistrations(signal),
  ]);

  const myRegistration =
    myRegistrations.find((reg) => reg.eventId === eventId) ?? null;

  return { event, myRegistration };
}

function isNotFoundError(err: unknown): boolean {
  if (!(err instanceof ApiError)) {
    return false;
  }
  return (
    err.status === 404 ||
    (err.status === 400 && err.code === "VALIDATION_ERROR")
  );
}

type EventDetailContentProps = {
  eventId: string;
};

function EventDetailContent({ eventId }: EventDetailContentProps) {
  const { refresh } = useAuth();
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [actionLoading, setActionLoading] = useState(false);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    fetchEventAndRegistration(eventId, controller.signal)
      .then(({ event, myRegistration }) => {
        if (!controller.signal.aborted) {
          setState({ kind: "ready", event, myRegistration });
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

  const reloadFreshData = useCallback(async () => {
    try {
      const { event, myRegistration } =
        await fetchEventAndRegistration(eventId);
      setState({ kind: "ready", event, myRegistration });
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        void refresh();
        return;
      }
      if (isNotFoundError(err)) {
        setState({ kind: "not-found" });
      }
    }
  }, [eventId, refresh]);

  async function handleRegister() {
    setFeedback(null);
    setActionLoading(true);

    try {
      const registration = await registerForEvent(eventId);
      await reloadFreshData();

      if (registration.status === "CONFIRMED") {
        setFeedback({
          tone: "success",
          message: "Registration CONFIRMED. Your spot is reserved!",
        });
      } else {
        setFeedback({
          tone: "info",
          message:
            "This event is currently full. You have been added to the waitlist (WAITLISTED).",
        });
      }
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        void refresh();
        return;
      }
      setFeedback({
        tone: "error",
        message: getFriendlyErrorMessage(err),
      });
      if (
        err instanceof ApiError &&
        (err.status === 409 || err.status === 404)
      ) {
        await reloadFreshData();
      }
    } finally {
      setActionLoading(false);
    }
  }

  async function handleConfirmCancel() {
    if (state.kind !== "ready" || !state.myRegistration) {
      return;
    }

    const wasWaitlisted = state.myRegistration.status === "WAITLISTED";
    setFeedback(null);
    setActionLoading(true);

    try {
      await cancelRegistration(eventId);
      setConfirmingCancel(false);
      await reloadFreshData();

      setFeedback({
        tone: "info",
        message: wasWaitlisted
          ? "You have left the waitlist."
          : "Your registration has been canceled.",
      });
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        void refresh();
        return;
      }
      setConfirmingCancel(false);
      setFeedback({
        tone: "error",
        message: getFriendlyErrorMessage(err),
      });
      if (err instanceof ApiError && err.status === 404) {
        await reloadFreshData();
      }
    } finally {
      setActionLoading(false);
    }
  }

  function handleRetry() {
    setState({ kind: "loading" });
    setReloadCount((count) => count + 1);
  }

  if (state.kind === "loading") {
    return <p className="status-text">Loading event details...</p>;
  }

  if (state.kind === "not-found") {
    return (
      <section className="detail-card">
        <h1>Event not found</h1>
        <p>The event you are looking for does not exist or has been removed.</p>
        <p>
          <Link to="/events">Back to events</Link>
        </p>
      </section>
    );
  }

  if (state.kind === "error") {
    return (
      <section>
        <p className="back-link">
          <Link to="/events">&larr; Back to events</Link>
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

  const { event, myRegistration } = state;
  const full = event.confirmedCount >= event.capacity;
  const started = isEventStarted(event.startsAt);

  return (
    <section>
      <p className="back-link">
        <Link to="/events">&larr; Back to events</Link>
      </p>

      <article className="detail-card">
        <div className="event-card-top">
          <h1>{event.title}</h1>
          <div className="badge-row">
            {started && <span className="badge badge-muted">Started</span>}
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

        <div className="occupancy-box">
          <div>
            <span className="occupancy-label">Occupancy</span>
            <strong className="occupancy-value">
              {event.confirmedCount}/{event.capacity}
            </strong>
          </div>
          <div>
            <span className="occupancy-label">Waitlist</span>
            <strong className="occupancy-value">{event.waitlistedCount}</strong>
          </div>
        </div>

        {event.description.length > 0 && (
          <div className="event-description">
            <h2>About this event</h2>
            <p className="description-text">{event.description}</p>
          </div>
        )}

        <div className="registration-section">
          <h2>Registration</h2>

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

          {started && (
            <p className="status-text">
              This event has already started. Registration changes are closed.
            </p>
          )}

          {!myRegistration && (
            <div className="action-row">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void handleRegister()}
                disabled={started || actionLoading}
              >
                {actionLoading
                  ? "Submitting..."
                  : full
                    ? "Join waitlist"
                    : "Register"}
              </button>
            </div>
          )}

          {myRegistration && myRegistration.status === "CONFIRMED" && (
            <div className="registration-status-box">
              <p className="registration-status-line">
                <span className="badge badge-success">CONFIRMED</span>{" "}
                <strong>You are registered</strong> for this event.
              </p>

              {!confirmingCancel && (
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => {
                    setFeedback(null);
                    setConfirmingCancel(true);
                  }}
                  disabled={started || actionLoading}
                >
                  Cancel registration
                </button>
              )}

              {confirmingCancel && (
                <div className="confirm-box">
                  <p>
                    Are you sure you want to cancel your registration? Your spot
                    will be offered to the next person on the waitlist.
                  </p>
                  <div className="confirm-actions">
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => void handleConfirmCancel()}
                      disabled={actionLoading}
                    >
                      {actionLoading
                        ? "Canceling..."
                        : "Yes, cancel registration"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setConfirmingCancel(false)}
                      disabled={actionLoading}
                    >
                      Keep my spot
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {myRegistration && myRegistration.status === "WAITLISTED" && (
            <div className="registration-status-box">
              <p className="registration-status-line">
                <span className="badge badge-warning">WAITLISTED</span>{" "}
                <strong>You are on the waitlist</strong>
                {myRegistration.waitlistPosition !== null && (
                  <> (Position #{myRegistration.waitlistPosition})</>
                )}
                .
              </p>

              {!confirmingCancel && (
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => {
                    setFeedback(null);
                    setConfirmingCancel(true);
                  }}
                  disabled={started || actionLoading}
                >
                  Leave waitlist
                </button>
              )}

              {confirmingCancel && (
                <div className="confirm-box">
                  <p>
                    Are you sure you want to leave the waitlist? You will lose
                    your current position in line.
                  </p>
                  <div className="confirm-actions">
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => void handleConfirmCancel()}
                      disabled={actionLoading}
                    >
                      {actionLoading ? "Leaving..." : "Yes, leave waitlist"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setConfirmingCancel(false)}
                      disabled={actionLoading}
                    >
                      Stay on waitlist
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </article>
    </section>
  );
}

export function EventDetailPage() {
  const { id } = useParams();

  if (!id) {
    return (
      <section className="detail-card">
        <h1>Event not found</h1>
        <p>
          <Link to="/events">Back to events</Link>
        </p>
      </section>
    );
  }

  return <EventDetailContent key={id} eventId={id} />;
}
