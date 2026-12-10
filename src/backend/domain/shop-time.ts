/**
 * Shop time rules. Timestamps are stored as UTC instants (timestamptz);
 * the shop operates and displays in Asia/Kolkata.
 *
 * Asia/Kolkata has a fixed UTC+05:30 offset with no daylight saving, so a
 * constant offset is exact for converting shop wall-clock times to instants.
 */
export const SHOP_TIME_ZONE = "Asia/Kolkata";
export const SHOP_UTC_OFFSET_MINUTES = 330;
export const APPOINTMENT_DURATION_MINUTES = 30;

const MINUTE_MS = 60_000;

export interface CalendarDate {
  readonly year: number;
  /** 1–12 */
  readonly month: number;
  readonly day: number;
}

/** The calendar date in the shop's time zone at the given instant. */
export function shopCalendarDate(instant: Date): CalendarDate {
  const shifted = new Date(instant.getTime() + SHOP_UTC_OFFSET_MINUTES * MINUTE_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
}

/** Converts a shop wall-clock time to a UTC instant. Day overflow rolls over. */
export function shopWallClockToInstant(
  date: CalendarDate,
  hour: number,
  minute: number,
  dayOffset = 0,
): Date {
  const utcMs = Date.UTC(date.year, date.month - 1, date.day + dayOffset, hour, minute);
  return new Date(utcMs - SHOP_UTC_OFFSET_MINUTES * MINUTE_MS);
}

export function addMinutes(instant: Date, minutes: number): Date {
  return new Date(instant.getTime() + minutes * MINUTE_MS);
}
