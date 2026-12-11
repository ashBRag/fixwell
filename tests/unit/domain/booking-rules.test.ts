import { describe, expect, it } from "vitest";
import { canCancelBooking, isAppointmentBookable } from "@/backend/domain/booking-rules";

const NOW = new Date("2030-03-01T06:00:00Z");
const later = new Date("2030-03-01T06:00:01Z");
const earlier = new Date("2030-03-01T05:59:59Z");

describe("isAppointmentBookable", () => {
  it("allows only appointments that start after now", () => {
    expect(isAppointmentBookable(later, NOW)).toBe(true);
    expect(isAppointmentBookable(NOW, NOW)).toBe(false);
    expect(isAppointmentBookable(earlier, NOW)).toBe(false);
  });
});

describe("canCancelBooking", () => {
  it("allows cancelling a confirmed booking before it starts", () => {
    expect(canCancelBooking({ status: "CONFIRMED", startsAt: later }, NOW)).toBe(true);
  });

  it("refuses once the appointment has started or passed", () => {
    expect(canCancelBooking({ status: "CONFIRMED", startsAt: NOW }, NOW)).toBe(false);
    expect(canCancelBooking({ status: "CONFIRMED", startsAt: earlier }, NOW)).toBe(false);
  });

  it("refuses an already cancelled booking", () => {
    expect(canCancelBooking({ status: "CANCELLED", startsAt: later }, NOW)).toBe(false);
  });
});
