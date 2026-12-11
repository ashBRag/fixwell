/**
 * Display helpers. Every time is shown in the shop's time zone, whatever the
 * device's own zone is, so customers and staff always see the same clock time.
 */
export const SHOP_TIME_ZONE = "Asia/Kolkata";

const timeFormat = new Intl.DateTimeFormat("en-IN", {
  timeZone: SHOP_TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const dayFormat = new Intl.DateTimeFormat("en-IN", {
  timeZone: SHOP_TIME_ZONE,
  weekday: "long",
  day: "numeric",
  month: "long",
});

const shortDayFormat = new Intl.DateTimeFormat("en-IN", {
  timeZone: SHOP_TIME_ZONE,
  weekday: "short",
  day: "numeric",
  month: "short",
});

const weekdayFormat = new Intl.DateTimeFormat("en-IN", {
  timeZone: SHOP_TIME_ZONE,
  weekday: "short",
});

const dayMonthFormat = new Intl.DateTimeFormat("en-IN", {
  timeZone: SHOP_TIME_ZONE,
  day: "numeric",
  month: "short",
});

const dateKeyFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: SHOP_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** "₹299" — fees are whole rupees; paise are shown only if present. */
export function formatFee(feeInPaise: number): string {
  const rupees = feeInPaise / 100;
  return `₹${rupees.toLocaleString("en-IN", {
    minimumFractionDigits: Number.isInteger(rupees) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

/** "10:00 am" in shop time. */
export function formatTime(iso: string): string {
  return timeFormat
    .format(new Date(iso))
    .replace(/\s?([ap])\.?m\.?$/i, " $1m")
    .toLowerCase();
}

/** "Thursday, 11 December" in shop time. */
export function formatDay(iso: string): string {
  return dayFormat.format(new Date(iso));
}

/** "Thu, 11 Dec" in shop time. */
export function formatShortDay(iso: string): string {
  return shortDayFormat.format(new Date(iso));
}

/** "Thu" in shop time. */
export function formatWeekday(iso: string): string {
  return weekdayFormat.format(new Date(iso));
}

/** "11 Dec" in shop time. */
export function formatDayMonth(iso: string): string {
  return dayMonthFormat.format(new Date(iso));
}

/** Shop calendar date "2026-12-11", for grouping slots by day. */
export function shopDateKey(iso: string): string {
  return dateKeyFormat.format(new Date(iso));
}

/** "Today", "Tomorrow" or the weekday-and-date, relative to `nowIso` in shop time. */
export function formatRelativeDay(iso: string, nowIso: string): string {
  const day = shopDateKey(iso);
  const today = shopDateKey(nowIso);
  const tomorrow = shopDateKey(new Date(Date.parse(nowIso) + 86_400_000).toISOString());
  if (day === today) return "Today";
  if (day === tomorrow) return "Tomorrow";
  return formatDay(iso);
}

export interface DayGroup<T> {
  readonly key: string;
  readonly firstStartsAt: string;
  readonly slots: readonly T[];
}

/** Groups slots (already sorted by time) into shop-time calendar days. */
export function groupByShopDay<T extends { startsAt: string }>(slots: readonly T[]): DayGroup<T>[] {
  const groups = new Map<string, T[]>();
  for (const slot of slots) {
    const key = shopDateKey(slot.startsAt);
    const group = groups.get(key);
    if (group) group.push(slot);
    else groups.set(key, [slot]);
  }
  return [...groups].map(([key, items]) => ({
    key,
    firstStartsAt: items[0]?.startsAt ?? "",
    slots: items,
  }));
}
