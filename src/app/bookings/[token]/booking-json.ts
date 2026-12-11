import "server-only";
import type { PrivateBookingView } from "@/backend/services/booking-service";
import type { PrivateBooking } from "@/lib/api-types";

/** The private booking as client components see it: timestamps as ISO strings. */
export function toBookingJson(view: PrivateBookingView): PrivateBooking {
  return {
    ...view,
    appointment: {
      startsAt: view.appointment.startsAt.toISOString(),
      endsAt: view.appointment.endsAt.toISOString(),
    },
    createdAt: view.createdAt.toISOString(),
    cancelledAt: view.cancelledAt?.toISOString() ?? null,
  };
}
