import type { NextFunction, Request, Response } from "express";
import type { z } from "zod";
import { AppError, type ErrorDetail } from "./errorHandler";

type RequestPart = "body" | "params" | "query";

// Request body schemas must be z.strictObject(...) so unknown fields
// (id, organizerId, userId, status, createdAt, role...) are rejected with 400.
export type RequestSchemas = Partial<Record<RequestPart, z.ZodType>>;

export function validate(schemas: RequestSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const details: ErrorDetail[] = [];

    for (const part of ["params", "query", "body"] as const) {
      const schema = schemas[part];
      if (!schema) continue;

      const result = schema.safeParse(req[part]);
      if (!result.success) {
        for (const issue of result.error.issues) {
          details.push({
            field: [part, ...issue.path.map(String)].join("."),
            message: issue.message,
          });
        }
        continue;
      }

      // Replace the raw input with the parsed (trimmed/coerced) value.
      // Express 5 exposes req.query as a getter, so it cannot be assigned directly.
      Object.defineProperty(req, part, {
        value: result.data,
        writable: true,
        enumerable: true,
        configurable: true,
      });
    }

    if (details.length > 0) {
      next(new AppError(400, "VALIDATION_ERROR", "Invalid request data", details));
      return;
    }

    next();
  };
}
