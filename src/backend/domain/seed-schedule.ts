import {
  APPOINTMENT_DURATION_MINUTES,
  addMinutes,
  shopCalendarDate,
  shopWallClockToInstant,
} from "./shop-time";

export interface AppointmentSlot {
  readonly startsAt: Date;
  readonly endsAt: Date;
}

/**
 * Shop-local start times for the seeded slots: two per day on each of the
 * next three shop days (tomorrow onward), so every seeded slot is in the
 * future at seed time. Six slots, none overlapping.
 */
const SEED_TIMES: ReadonlyArray<{ dayOffset: number; hour: number; minute: number }> = [
  { dayOffset: 1, hour: 10, minute: 0 },
  { dayOffset: 1, hour: 15, minute: 30 },
  { dayOffset: 2, hour: 11, minute: 30 },
  { dayOffset: 2, hour: 16, minute: 0 },
  { dayOffset: 3, hour: 9, minute: 30 },
  { dayOffset: 3, hour: 14, minute: 0 },
];

/** Deterministic for a given `now`: same shop day ⇒ same slots. */
export function buildSeedAppointmentSlots(now: Date): AppointmentSlot[] {
  const today = shopCalendarDate(now);
  return SEED_TIMES.map(({ dayOffset, hour, minute }) => {
    const startsAt = shopWallClockToInstant(today, hour, minute, dayOffset);
    return { startsAt, endsAt: addMinutes(startsAt, APPOINTMENT_DURATION_MINUTES) };
  });
}
