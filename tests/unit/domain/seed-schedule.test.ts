import { describe, expect, it } from "vitest";
import { buildSeedAppointmentSlots } from "@/backend/domain/seed-schedule";
import { APPOINTMENT_DURATION_MINUTES, shopCalendarDate } from "@/backend/domain/shop-time";

const NOW = new Date("2026-03-14T20:00:00Z"); // 2026-03-15 01:30 in Kolkata

describe("buildSeedAppointmentSlots", () => {
  const slots = buildSeedAppointmentSlots(NOW);

  it("creates exactly six slots", () => {
    expect(slots).toHaveLength(6);
  });

  it("places every slot in the future", () => {
    for (const slot of slots) expect(slot.startsAt.getTime()).toBeGreaterThan(NOW.getTime());
  });

  it("spreads slots across the next three shop days (tomorrow onward)", () => {
    const days = new Set(slots.map((s) => JSON.stringify(shopCalendarDate(s.startsAt))));
    expect([...days]).toEqual([
      JSON.stringify({ year: 2026, month: 3, day: 16 }),
      JSON.stringify({ year: 2026, month: 3, day: 17 }),
      JSON.stringify({ year: 2026, month: 3, day: 18 }),
    ]);
  });

  it("makes each slot last the fixed appointment duration", () => {
    for (const slot of slots) {
      expect(slot.endsAt.getTime() - slot.startsAt.getTime()).toBe(
        APPOINTMENT_DURATION_MINUTES * 60_000,
      );
    }
  });

  it("produces no overlapping slots", () => {
    const sorted = [...slots].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
    for (let i = 1; i < sorted.length; i++) {
      expect(sorted[i]!.startsAt.getTime()).toBeGreaterThanOrEqual(sorted[i - 1]!.endsAt.getTime());
    }
  });

  it("is deterministic within the same shop day", () => {
    const later = buildSeedAppointmentSlots(new Date("2026-03-15T10:00:00Z")); // same IST day
    expect(later).toEqual(slots);
  });
});
