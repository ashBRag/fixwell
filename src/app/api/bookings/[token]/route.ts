import {
  bookingNotFoundResponse,
  internalErrorResponse,
  jsonResponse,
} from "@/backend/http/responses";
import { getBookingByToken } from "@/backend/services/booking-service";
import { managementTokenSchema } from "@/backend/validation/booking";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
): Promise<Response> {
  try {
    const token = managementTokenSchema.safeParse((await params).token);
    // A malformed token is answered exactly like an unknown one.
    if (!token.success) return bookingNotFoundResponse();

    const outcome = await getBookingByToken(token.data);
    if (outcome.kind === "not_found") {
      return bookingNotFoundResponse();
    }
    return jsonResponse({ booking: outcome.booking });
  } catch (error) {
    return internalErrorResponse(error, "GET /api/bookings/[token]");
  }
}
