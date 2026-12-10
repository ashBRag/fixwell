import { describe, expect, it } from "vitest";
import { addMinutes, shopCalendarDate, shopWallClockToInstant } from "@/backend/domain/shop-time";

describe("shopCalendarDate", () => {
  it("uses the Asia/Kolkata date, not the UTC date, just after IST midnight", () => {
    // 2026-03-14T18:30:00Z is 2026-03-15 00:00 in Kolkata.
    expect(shopCalendarDate(new Date("2026-03-14T18:30:00Z"))).toEqual({
      year: 2026,
      month: 3,
      day: 15,
    });
  });

  it("is still the previous IST day one millisecond before IST midnight", () => {
    expect(shopCalendarDate(new Date("2026-03-14T18:29:59.999Z"))).toEqual({
      year: 2026,
      month: 3,
      day: 14,
    });
  });

  it("rolls over year boundaries", () => {
    expect(shopCalendarDate(new Date("2026-12-31T19:00:00Z"))).toEqual({
      year: 2027,
      month: 1,
      day: 1,
    });
  });
});

describe("shopWallClockToInstant", () => {
  it("converts Kolkata wall-clock time to the correct UTC instant", () => {
    const instant = shopWallClockToInstant({ year: 2026, month: 3, day: 15 }, 10, 0);
    expect(instant.toISOString()).toBe("2026-03-15T04:30:00.000Z");
  });

  it("applies day offsets across month ends", () => {
    const instant = shopWallClockToInstant({ year: 2026, month: 1, day: 31 }, 9, 30, 1);
    expect(instant.toISOString()).toBe("2026-02-01T04:00:00.000Z");
  });

  it("round-trips through shopCalendarDate for early-morning shop times", () => {
    const instant = shopWallClockToInstant({ year: 2026, month: 6, day: 1 }, 2, 0);
    expect(instant.toISOString()).toBe("2026-05-31T20:30:00.000Z");
    expect(shopCalendarDate(instant)).toEqual({ year: 2026, month: 6, day: 1 });
  });
});

describe("addMinutes", () => {
  it("adds minutes without mutating the input", () => {
    const start = new Date("2026-03-15T04:30:00Z");
    expect(addMinutes(start, 30).toISOString()).toBe("2026-03-15T05:00:00.000Z");
    expect(start.toISOString()).toBe("2026-03-15T04:30:00.000Z");
  });
});
