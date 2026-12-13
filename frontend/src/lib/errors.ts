import { ApiError } from "../api/client";

export function getFriendlyErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 429) {
      return "Too many requests. Please wait a moment and try again.";
    }

    switch (err.code) {
      case "ALREADY_REGISTERED":
        return "You are already registered for this event.";
      case "EVENT_STARTED":
        return "This event has already started, so registration is closed.";
      case "NOT_FOUND":
        return "This event or registration could not be found.";
      case "SERVER_BUSY":
        return "The server is busy right now. Please try again in a moment.";
      case "UNAUTHENTICATED":
        return "Your session has expired. Please log in again.";
      default:
        break;
    }

    if (err.status >= 500) {
      return "Something went wrong on the server. Please try again later.";
    }

    return err.message;
  }

  if (err instanceof TypeError) {
    return "Could not reach the server. Please check your internet connection and try again.";
  }

  return "An unexpected error occurred. Please try again.";
}
