import type { NextFunction, Request, Response } from "express";

export type ErrorDetail = { field: string; message: string };

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: ErrorDetail[];

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: ErrorDetail[]
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    error: {
      message: "Not found",
      code: "NOT_FOUND",
    },
  });
}

function isBodyParserError(err: unknown): err is { status: number; type?: string } {
  return (
    typeof err === "object" &&
    err !== null &&
    "status" in err &&
    typeof (err as { status: unknown }).status === "number"
  );
}

// Central error handler: logs details on the server only and returns safe, generic messages.
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        message: err.message,
        code: err.code,
        ...(err.details && { details: err.details }),
      },
    });
    return;
  }

  if (isBodyParserError(err)) {
    if (err.status === 413 || err.type === "entity.too.large") {
      res.status(413).json({
        error: {
          message: "Request body is too large",
          code: "PAYLOAD_TOO_LARGE",
        },
      });
      return;
    }

    if (err.status === 400 && err.type === "entity.parse.failed") {
      res.status(400).json({
        error: {
          message: "Invalid JSON payload",
          code: "INVALID_JSON",
        },
      });
      return;
    }
  }

  console.error("Unhandled error:", err);

  res.status(500).json({
    error: {
      message: "Internal server error",
      code: "INTERNAL_ERROR",
    },
  });
}
