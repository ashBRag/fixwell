import {
  errorResponse,
  internalErrorResponse,
  jsonResponse,
  readJsonBody,
  validationErrorResponse,
} from "@/backend/http/responses";
import { createBooking } from "@/backend/services/booking-service";
import { createBookingBodySchema, idempotencyKeySchema } from "@/backend/validation/booking";

export async function POST(request: Request): Promise<Response> {
  try {
    const key = idempotencyKeySchema.safeParse(request.headers.get("idempotency-key"));
    if (!key.success) {
      return errorResponse(
        400,
        "IDEMPOTENCY_KEY_INVALID",
        "The Idempotency-Key header must be a UUID v4 created for this booking attempt.",
      );
    }

    const body = await readJsonBody(request);
    if (!body.ok) return body.response;
    const input = createBookingBodySchema.safeParse(body.value);
    if (!input.success) return validationErrorResponse(input.error);

    const outcome = await createBooking(input.data, key.data);
    switch (outcome.kind) {
      case "created":
      case "replayed":
        return jsonResponse(
          { booking: outcome.booking, managementToken: outcome.managementToken },
          201,
          outcome.kind === "replayed" ? { "Idempotent-Replayed": "true" } : {},
        );
      case "slot_taken":
        return errorResponse(
          409,
          "SLOT_TAKEN",
          "Someone has just booked this time. Please choose another; your details are kept.",
        );
      case "appointment_not_bookable":
        return errorResponse(
          422,
          "APPOINTMENT_NOT_BOOKABLE",
          "This time has already started or passed. Please choose a later time.",
        );
      case "appointment_not_found":
        return errorResponse(
          422,
          "APPOINTMENT_NOT_FOUND",
          "We couldn't find that appointment time. Please choose one from the list.",
        );
      case "service_unavailable":
        return errorResponse(
          422,
          "SERVICE_UNAVAILABLE",
          "That service isn't available right now. Please choose another.",
        );
      case "idempotency_key_reused":
        return errorResponse(
          422,
          "IDEMPOTENCY_KEY_REUSED",
          "This Idempotency-Key was already used for a different booking request.",
        );
    }
  } catch (error) {
    return internalErrorResponse(error, "POST /api/bookings");
  }
}
