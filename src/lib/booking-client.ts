import type { AppointmentSlot, ApiError, BookingSummary, PrivateBooking } from "./api-types";

/** A random UUID v4. Uses getRandomValues so it also works outside secure contexts. */
export function newIdempotencyKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** A request that reached the server (status + parsed error) or never did. */
export type ApiFailure =
  | { readonly kind: "http"; readonly status: number; readonly error: ApiError }
  | { readonly kind: "network" };

export type ApiResult<T> =
  { readonly ok: true; readonly data: T } | ({ readonly ok: false } & ApiFailure);

function isApiErrorBody(value: unknown): value is { error: ApiError } {
  if (typeof value !== "object" || value === null || !("error" in value)) return false;
  const error = value.error;
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string" &&
    "message" in error &&
    typeof error.message === "string"
  );
}

async function request<T>(url: string, init?: RequestInit): Promise<ApiResult<T>> {
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store", ...init });
  } catch {
    return { ok: false, kind: "network" };
  }
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    // Non-JSON body (e.g. a proxy error page): handled as a generic failure below.
  }
  if (response.ok) return { ok: true, data: body as T };
  const error: ApiError = isApiErrorBody(body)
    ? body.error
    : { code: "UNKNOWN", message: "Something went wrong. Please try again." };
  return { ok: false, kind: "http", status: response.status, error };
}

export function fetchAppointments(): Promise<ApiResult<{ appointments: AppointmentSlot[] }>> {
  return request("/api/appointments");
}

export interface BookingRequest {
  readonly serviceId: string;
  readonly appointmentId: string;
  readonly name: string;
  readonly email: string;
}

export function postBooking(
  body: BookingRequest,
  idempotencyKey: string,
): Promise<ApiResult<{ booking: BookingSummary; managementToken: string }>> {
  return request("/api/bookings", {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": idempotencyKey },
    body: JSON.stringify(body),
  });
}

export function postCancellation(token: string): Promise<ApiResult<{ booking: PrivateBooking }>> {
  return request(`/api/bookings/${encodeURIComponent(token)}/cancel`, { method: "POST" });
}
