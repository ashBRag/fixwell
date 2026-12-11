import type { z } from "zod";

/**
 * Stable API error shape: { error: { code, message, fields? } }.
 * `code` is machine-readable and stable; `message` is safe to show customers.
 * Never includes stack traces, SQL, tokens or internal exception messages.
 */
export type ApiErrorCode =
  | "INVALID_JSON"
  | "PAYLOAD_TOO_LARGE"
  | "VALIDATION_FAILED"
  | "IDEMPOTENCY_KEY_INVALID"
  | "IDEMPOTENCY_KEY_REUSED"
  | "SERVICE_UNAVAILABLE"
  | "APPOINTMENT_NOT_FOUND"
  | "APPOINTMENT_NOT_BOOKABLE"
  | "SLOT_TAKEN"
  | "BOOKING_NOT_FOUND"
  | "BOOKING_NOT_CANCELLABLE"
  | "INTERNAL_ERROR";

export interface ApiErrorBody {
  readonly error: {
    readonly code: ApiErrorCode;
    readonly message: string;
    readonly fields?: Readonly<Record<string, string>>;
  };
}

/** All API responses are dynamic and some carry private data: never cache. */
const NO_STORE = { "Cache-Control": "no-store" } as const;

export function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return Response.json(body, { status, headers: { ...NO_STORE, ...headers } });
}

export function errorResponse(
  status: number,
  code: ApiErrorCode,
  message: string,
  fields?: Record<string, string>,
): Response {
  const body: ApiErrorBody = { error: fields ? { code, message, fields } : { code, message } };
  return jsonResponse(body, status);
}

/** Maps a Zod error to field messages (first message per top-level field). */
export function validationErrorResponse(error: z.ZodError): Response {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = issue.path.length > 0 ? String(issue.path[0]) : "body";
    fields[field] ??= issue.message;
  }
  return errorResponse(400, "VALIDATION_FAILED", "Please check the highlighted details.", fields);
}

/**
 * Logs an unexpected failure without its message (which may embed SQL,
 * values or PII) and returns a generic 500.
 */
export function internalErrorResponse(error: unknown, route: string): Response {
  const name = error instanceof Error ? error.name : typeof error;
  const code =
    typeof error === "object" && error !== null && "code" in error && typeof error.code === "string"
      ? error.code
      : undefined;
  console.error("[fixwell] unexpected error", { route, name, code });
  return errorResponse(
    500,
    "INTERNAL_ERROR",
    "Something went wrong on our side. Your booking was not changed. Please try again.",
  );
}

const MAX_BODY_BYTES = 10_000;

export type JsonBodyResult = { ok: true; value: unknown } | { ok: false; response: Response };

/** Reads a small JSON body, rejecting oversized or malformed input. */
export async function readJsonBody(request: Request): Promise<JsonBodyResult> {
  const text = await request.text();
  if (Buffer.byteLength(text, "utf8") > MAX_BODY_BYTES) {
    return {
      ok: false,
      response: errorResponse(413, "PAYLOAD_TOO_LARGE", "The request is too large."),
    };
  }
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return {
      ok: false,
      response: errorResponse(400, "INVALID_JSON", "The request body must be valid JSON."),
    };
  }
}

/** Unknown, malformed and non-matching tokens all get this same answer. */
export function bookingNotFoundResponse(): Response {
  return errorResponse(
    404,
    "BOOKING_NOT_FOUND",
    "We couldn't find a booking for this link. Check that you copied the whole link.",
  );
}
