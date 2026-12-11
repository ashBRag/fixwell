/**
 * JSON shapes returned by the Fixwell API (timestamps as ISO strings).
 * Frontend-safe: mirrors the route handlers without importing backend code.
 */
export interface ServiceOffering {
  readonly id: string;
  readonly name: string;
  readonly summary: string;
  readonly feeInPaise: number;
  readonly currency: "INR";
  readonly durationMinutes: number;
}

export interface AppointmentSlot {
  readonly id: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly available: boolean;
}

export type BookingStatus = "CONFIRMED" | "CANCELLED";

export interface BookingSummary {
  readonly reference: string;
  readonly status: BookingStatus;
  readonly service: { readonly id: string; readonly name: string };
  readonly feeInPaise: number;
  readonly currency: "INR";
  readonly durationMinutes: number;
  readonly appointment: { readonly startsAt: string; readonly endsAt: string };
  readonly createdAt: string;
  readonly cancelledAt: string | null;
  readonly canCancel: boolean;
}

export interface PrivateBooking extends BookingSummary {
  readonly customer: { readonly name: string; readonly email: string };
}

export interface ApiError {
  readonly code: string;
  readonly message: string;
  readonly fields?: Readonly<Record<string, string>>;
}
