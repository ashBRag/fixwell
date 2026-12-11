import {
  bookingNotFoundResponse,
  errorResponse,
  internalErrorResponse,
  jsonResponse,
} from "@/backend/http/responses";
import { cancelBookingByToken } from "@/backend/services/booking-service";
import { managementTokenSchema } from "@/backend/validation/booking";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
): Promise<Response> {
  try {
    const token = managementTokenSchema.safeParse((await params).token);
    if (!token.success) return bookingNotFoundResponse();

    const outcome = await cancelBookingByToken(token.data);
    switch (outcome.kind) {
      case "not_found":
        return bookingNotFoundResponse();
      case "not_cancellable":
        return errorResponse(
          409,
          "BOOKING_NOT_CANCELLABLE",
          "This appointment has already started or passed, so it can no longer be cancelled online.",
        );
      case "cancelled":
      case "already_cancelled":
        return jsonResponse({ booking: outcome.booking });
    }
  } catch (error) {
    return internalErrorResponse(error, "POST /api/bookings/[token]/cancel");
  }
}
