import { internalErrorResponse, jsonResponse } from "@/backend/http/responses";
import { getServiceOfferings } from "@/backend/services/catalog-service";

export async function GET(): Promise<Response> {
  try {
    return jsonResponse({ services: await getServiceOfferings() });
  } catch (error) {
    return internalErrorResponse(error, "GET /api/services");
  }
}
