import { AppError, sendError } from "../lib/http-error.js";
import { env } from "../config/env.js";

export const errorHandler = (err, req, res, next) => {
  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.code, err.message, err.errors);
  }

  if (err.name === "CastError") {
    return sendError(
      res,
      400,
      "INVALID_REQUEST",
      "Invalid id or value provided.",
    );
  }

  if (err.name === "ValidationError" && err.errors) {
    const errors = Object.fromEntries(
      Object.entries(err.errors).map(([field, e]) => [field, e.message]),
    );
    return sendError(
      res,
      400,
      "VALIDATION_ERROR",
      "Validation failed.",
      errors,
    );
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || "value";
    return sendError(res, 409, "CONFLICT", `This ${field} already exists.`);
  }

  if (err.type === "entity.parse.failed") {
    return sendError(res, 400, "INVALID_REQUEST", "Malformed JSON body.");
  }

  if (typeof err.type === "string" && err.type.startsWith("Stripe")) {
    return sendError(
      res,
      502,
      "PAYMENT_GATEWAY_ERROR",
      "Payment service error. Please try again.",
    );
  }

  if (err.status === 429) {
    return sendError(
      res,
      429,
      "AI_QUOTA_EXCEEDED",
      "The AI assistant is busy right now. Please try again in a little while.",
    );
  }

  console.error(err);
  return sendError(
    res,
    500,
    "INTERNAL_ERROR",
    env.isProduction ? "Something went wrong on our side." : err.message,
  );
};
