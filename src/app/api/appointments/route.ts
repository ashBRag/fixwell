import { SHOP_TIME_ZONE } from "@/backend/domain/shop-time";
import { internalErrorResponse, jsonResponse } from "@/backend/http/responses";
import { getUpcomingAppointments } from "@/backend/services/availability-service";

/** Public: slot times and availability only. No booking or customer data. */
export async function GET(): Promise<Response> {
  try {
    const appointments = await getUpcomingAppointments();
    return jsonResponse({ timeZone: SHOP_TIME_ZONE, appointments });
  } catch (error) {
    return internalErrorResponse(error, "GET /api/appointments");
  }
}
