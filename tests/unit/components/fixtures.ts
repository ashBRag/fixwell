import type { AppointmentSlot, ServiceOffering } from "@/lib/api-types";

export const NOW_ISO = "2030-01-01T04:00:00.000Z"; // 9:30 am IST, 1 Jan 2030

export const SERVICES: ServiceOffering[] = [
  {
    id: "phone-diagnosis",
    name: "Phone diagnosis",
    summary: "A technician inspects your phone.",
    feeInPaise: 29_900,
    currency: "INR",
    durationMinutes: 30,
  },
  {
    id: "laptop-diagnosis",
    name: "Laptop diagnosis",
    summary: "A technician inspects your laptop.",
    feeInPaise: 49_900,
    currency: "INR",
    durationMinutes: 30,
  },
];

const slot = (id: string, startsAt: string, available = true): AppointmentSlot => ({
  id,
  startsAt,
  endsAt: new Date(Date.parse(startsAt) + 30 * 60_000).toISOString(),
  available,
});

/** Tomorrow 10:00, 15:30 IST; the day after 11:30 (booked), 16:00 IST. */
export const SLOTS: AppointmentSlot[] = [
  slot("11111111-1111-4111-8111-111111111111", "2030-01-02T04:30:00.000Z"),
  slot("22222222-2222-4222-8222-222222222222", "2030-01-02T10:00:00.000Z"),
  slot("33333333-3333-4333-8333-333333333333", "2030-01-03T06:00:00.000Z", false),
  slot("44444444-4444-4444-8444-444444444444", "2030-01-03T10:30:00.000Z"),
];

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

export function bookingCreated(token = "t".repeat(43)) {
  return jsonResponse({ managementToken: token, booking: { reference: "FW-TEST-0001" } }, 201);
}
