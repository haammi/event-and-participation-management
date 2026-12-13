import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ApiError } from "../api/client";
import { createEvent } from "../api/events";
import { useAuth } from "../context/authContext";
import { getFriendlyErrorMessage } from "../lib/errors";

type FieldErrors = {
  title?: string;
  description?: string;
  location?: string;
  startsAt?: string;
  capacity?: string;
};

function validateEventForm(values: {
  title: string;
  description: string;
  location: string;
  startsAt: string;
  capacity: string;
}): FieldErrors {
  const errors: FieldErrors = {};

  const trimmedTitle = values.title.trim();
  if (trimmedTitle.length < 1 || trimmedTitle.length > 120) {
    errors.title = "Title must be between 1 and 120 characters.";
  }

  if (values.description.trim().length > 2000) {
    errors.description = "Description can be at most 2000 characters.";
  }

  const trimmedLocation = values.location.trim();
  if (trimmedLocation.length < 1 || trimmedLocation.length > 200) {
    errors.location = "Location must be between 1 and 200 characters.";
  }

  if (!values.startsAt) {
    errors.startsAt = "Please choose a date and time.";
  } else {
    const parsedDate = new Date(values.startsAt);
    if (Number.isNaN(parsedDate.getTime())) {
      errors.startsAt = "Please enter a valid date and time.";
    } else if (parsedDate.getTime() <= Date.now()) {
      errors.startsAt = "Event start time must be in the future.";
    }
  }

  const trimmedCapacity = values.capacity.trim();
  const parsedCapacity = Number(trimmedCapacity);
  if (
    trimmedCapacity.length === 0 ||
    !Number.isInteger(parsedCapacity) ||
    parsedCapacity < 1 ||
    parsedCapacity > 10000
  ) {
    errors.capacity = "Capacity must be a whole number between 1 and 10000.";
  }

  return errors;
}

export function CreateEventPage() {
  const { refresh } = useAuth();
  const navigate = useNavigate();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [capacity, setCapacity] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    // Client-side checks are for convenience only; the backend validates strictly.
    const clientErrors = validateEventForm({
      title,
      description,
      location,
      startsAt,
      capacity,
    });
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      await createEvent({
        title: title.trim(),
        description: description.trim(),
        location: location.trim(),
        startsAt: new Date(startsAt).toISOString(),
        capacity: Number(capacity.trim()),
      });

      navigate("/my-events", {
        replace: true,
        state: {
          successMessage: "Event created successfully!",
        },
      });
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          void refresh();
          return;
        }

        if (err.details && err.details.length > 0) {
          const nextFieldErrors: FieldErrors = {};
          for (const detail of err.details) {
            if (detail.field === "body.title" && !nextFieldErrors.title) {
              nextFieldErrors.title = detail.message;
            } else if (
              detail.field === "body.description" &&
              !nextFieldErrors.description
            ) {
              nextFieldErrors.description = detail.message;
            } else if (
              detail.field === "body.location" &&
              !nextFieldErrors.location
            ) {
              nextFieldErrors.location = detail.message;
            } else if (
              detail.field === "body.startsAt" &&
              !nextFieldErrors.startsAt
            ) {
              nextFieldErrors.startsAt = detail.message;
            } else if (
              detail.field === "body.capacity" &&
              !nextFieldErrors.capacity
            ) {
              nextFieldErrors.capacity = detail.message;
            }
          }
          setFieldErrors(nextFieldErrors);
          if (Object.keys(nextFieldErrors).length === 0) {
            setFormError(getFriendlyErrorMessage(err));
          }
          return;
        }
      }

      setFormError(getFriendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section>
      <p className="back-link">
        <Link to="/my-events">&larr; Back to my events</Link>
      </p>

      <div className="form-card">
        <h1>Create event</h1>

        {formError && (
          <div role="alert" className="alert alert-error">
            {formError}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="form">
          <div className="form-field">
            <label htmlFor="event-title">Title</label>
            <input
              id="event-title"
              name="title"
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={submitting}
            />
            {fieldErrors.title && (
              <p className="field-error">{fieldErrors.title}</p>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="event-description">Description</label>
            <textarea
              id="event-description"
              name="description"
              rows={4}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={submitting}
            />
            {fieldErrors.description && (
              <p className="field-error">{fieldErrors.description}</p>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="event-location">Location</label>
            <input
              id="event-location"
              name="location"
              type="text"
              required
              maxLength={200}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              disabled={submitting}
            />
            {fieldErrors.location && (
              <p className="field-error">{fieldErrors.location}</p>
            )}
          </div>

          <div className="form-row">
            <div className="form-field">
              <label htmlFor="event-starts-at">Date &amp; time</label>
              <input
                id="event-starts-at"
                name="startsAt"
                type="datetime-local"
                required
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                disabled={submitting}
              />
              {fieldErrors.startsAt && (
                <p className="field-error">{fieldErrors.startsAt}</p>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="event-capacity">Capacity</label>
              <input
                id="event-capacity"
                name="capacity"
                type="number"
                inputMode="numeric"
                required
                min={1}
                max={10000}
                step={1}
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                disabled={submitting}
              />
              {fieldErrors.capacity && (
                <p className="field-error">{fieldErrors.capacity}</p>
              )}
            </div>
          </div>

          <div className="action-row">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? "Creating event..." : "Create event"}
            </button>
            <Link to="/my-events" className="btn btn-secondary">
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </section>
  );
}
