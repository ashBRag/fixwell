import { describe, expect, it } from "vitest";
import { nearestOpenSlot } from "@/components/booking/booking-flow";
import {
  formatDay,
  formatDayMonth,
  formatFee,
  formatRelativeDay,
  formatTime,
  formatWeekday,
  groupByShopDay,
} from "@/lib/format";

describe("shop-time formatting (Asia/Kolkata, regardless of the device's zone)", () => {
  it("formats fees in rupees", () => {
    expect(formatFee(29_900)).toBe("₹299");
    expect(formatFee(49_900)).toBe("₹499");
    expect(formatFee(150)).toBe("₹1.50");
  });

  it("formats times and days in IST", () => {
    expect(formatTime("2030-01-02T04:30:00Z")).toBe("10:00 am");
    expect(formatTime("2030-01-02T10:00:00Z")).toBe("3:30 pm");
    expect(formatDay("2030-01-02T04:30:00Z")).toBe("Wednesday, 2 January");
    expect(formatWeekday("2030-01-02T04:30:00Z")).toBe("Wed");
    expect(formatDayMonth("2030-01-02T04:30:00Z")).toBe("2 Jan");
  });

  it("puts a slot just after IST midnight on the next shop day", () => {
    // 18:40 UTC on 1 Jan is 00:10 IST on 2 Jan.
    expect(formatDay("2030-01-01T18:40:00Z")).toBe("Wednesday, 2 January");
    expect(formatRelativeDay("2030-01-01T18:40:00Z", "2030-01-01T18:35:00Z")).toBe("Today");
    expect(formatRelativeDay("2030-01-01T18:40:00Z", "2030-01-01T18:20:00Z")).toBe("Tomorrow");
    const groups = groupByShopDay([
      { startsAt: "2030-01-01T18:20:00Z" },
      { startsAt: "2030-01-01T18:40:00Z" },
    ]);
    expect(groups.map((g) => g.key)).toEqual(["2030-01-01", "2030-01-02"]);
  });
});

describe("nearestOpenSlot", () => {
  const s = (id: string, startsAt: string, available = true) => ({
    id,
    startsAt,
    endsAt: startsAt,
    available,
  });
  const lost = s("lost", "2030-01-02T06:00:00Z", false);

  it("picks the open time closest to the lost one, preferring later on ties", () => {
    const slots = [
      s("a", "2030-01-02T05:00:00Z"),
      s("b", "2030-01-02T07:00:00Z"),
      s("c", "2030-01-03T06:00:00Z"),
    ];
    expect(nearestOpenSlot(slots, lost)?.id).toBe("b");
  });

  it("ignores booked times and returns null when nothing is open", () => {
    expect(nearestOpenSlot([s("a", "2030-01-02T06:30:00Z", false)], lost)).toBeNull();
  });
});
