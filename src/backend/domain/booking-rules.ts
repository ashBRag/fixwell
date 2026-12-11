/**
 * Pure booking rules. The server alone decides these; the client only
 * displays the outcome.
 */
export type BookingStatus = "CONFIRMED" | "CANCELLED";

/** An appointment can be booked only before it starts. */
export function isAppointmentBookable(startsAt: Date, now: Date): boolean {
  return startsAt.getTime() > now.getTime();
}

/** A confirmed booking can be cancelled, free of charge, until its slot starts. */
export function canCancelBooking(
  booking: { readonly status: BookingStatus; readonly startsAt: Date },
  now: Date,
): boolean {
  return booking.status === "CONFIRMED" && booking.startsAt.getTime() > now.getTime();
}
