import { CalendarX, Check, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { AppointmentSlot } from "@/lib/api-types";
import {
  formatDayMonth,
  formatRelativeDay,
  formatTime,
  formatWeekday,
  groupByShopDay,
  shopDateKey,
  type DayGroup,
} from "@/lib/format";
import { buttonClass } from "@/components/ui/button";
import { FieldError } from "./service-picker";

interface Props {
  readonly slots: readonly AppointmentSlot[];
  readonly nowIso: string;
  readonly value: string | null;
  readonly onChange: (appointmentId: string) => void;
  readonly onRefresh: () => void;
  readonly refreshing: boolean;
  readonly error?: string | undefined;
}

/**
 * Day tabs, then that day's times. Every day's times stay in the DOM (others
 * `hidden`), so the chosen time survives switching days.
 */
export function TimePicker({
  slots,
  nowIso,
  value,
  onChange,
  onRefresh,
  refreshing,
  error,
}: Props) {
  const [chosenDay, setChosenDay] = useState<string | null>(null);
  const anyOpen = slots.some((slot) => slot.available);
  const days = groupByShopDay(slots);
  const valueSlot = slots.find((slot) => slot.id === value);
  const activeKey =
    days.find((day) => day.key === chosenDay)?.key ??
    (valueSlot ? shopDateKey(valueSlot.startsAt) : undefined) ??
    days.find((day) => day.slots.some((slot) => slot.available))?.key ??
    days[0]?.key;
  const activeIndex = days.findIndex((day) => day.key === activeKey);

  return (
    <fieldset
      aria-describedby={error ? "time-error time-note" : "time-note"}
      aria-busy={refreshing}
    >
      <legend className="mb-1 text-xl font-extrabold tracking-[-0.015em]">Pick a time</legend>
      <p
        id="time-note"
        className="text-muted mb-3 flex max-w-[60ch] items-center gap-1.5 text-sm sm:mb-4"
      >
        <Clock aria-hidden="true" className="size-4 shrink-0" />
        Times in IST.
      </p>
      {error ? <FieldError id="time-error">{error}</FieldError> : null}

      {!anyOpen ? (
        <div className="border-line-strong bg-paper/60 rounded-xl border-2 border-dashed p-6">
          <CalendarX aria-hidden="true" className="text-muted mb-2 size-7" />
          <h3 className="text-lg font-bold">No open times right now</h3>
          <p className="text-muted mt-1 max-w-[52ch]">
            {slots.length === 0
              ? "There are no appointments in the next three days yet. New times open each day."
              : "Every time in the next three days is booked. Someone may cancel, and new times open each day."}
          </p>
          <button
            type="button"
            onClick={onRefresh}
            aria-disabled={refreshing}
            className={buttonClass("secondary", "mt-4")}
          >
            {refreshing ? "Checking…" : "Check again"}
          </button>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Pointer shortcuts only: keyboard users move between days with
                the arrow keys inside the day radio group. */}
            <DayStep
              label="Previous day"
              disabled={activeIndex <= 0}
              onClick={() => setChosenDay(days[activeIndex - 1]?.key ?? null)}
            >
              <ChevronLeft className="size-5" />
            </DayStep>
            <div
              role="radiogroup"
              aria-label="Day"
              className="grid flex-1 [grid-auto-columns:minmax(0,1fr)] grid-flow-col gap-1.5 sm:gap-2"
            >
              {days.map((day) => (
                <DayTab
                  key={day.key}
                  day={day}
                  nowIso={nowIso}
                  checked={day.key === activeKey}
                  onSelect={() => setChosenDay(day.key)}
                />
              ))}
            </div>
            <DayStep
              label="Next day"
              disabled={activeIndex >= days.length - 1}
              onClick={() => setChosenDay(days[activeIndex + 1]?.key ?? null)}
            >
              <ChevronRight className="size-5" />
            </DayStep>
          </div>

          {days.map((day) => (
            <div
              key={day.key}
              role="group"
              aria-labelledby={`day-${day.key}`}
              data-day={day.key}
              hidden={day.key !== activeKey}
              className="mt-4"
            >
              <h3 id={`day-${day.key}`} className="sr-only">
                {formatRelativeDay(day.firstStartsAt, nowIso)}
              </h3>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {day.slots.map((slot) => (
                  <TimeOption
                    key={slot.id}
                    slot={slot}
                    checked={value === slot.id}
                    onChange={onChange}
                  />
                ))}
              </div>
            </div>
          ))}
        </>
      )}
    </fieldset>
  );
}

function DayStep({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="border-line bg-paper text-ink hover:border-line-strong flex size-9 shrink-0 items-center justify-center rounded-full border-2 transition-colors disabled:opacity-35"
    >
      {children}
    </button>
  );
}

function DayTab({
  day,
  nowIso,
  checked,
  onSelect,
}: {
  day: DayGroup<AppointmentSlot>;
  nowIso: string;
  checked: boolean;
  onSelect: () => void;
}) {
  const relative = formatRelativeDay(day.firstStartsAt, nowIso);
  const name =
    relative === "Today" || relative === "Tomorrow" ? relative : formatWeekday(day.firstStartsAt);
  const open = day.slots.filter((slot) => slot.available).length;
  const availability = open === 0 ? "Full" : `${open} ${open === 1 ? "slot" : "slots"}`;

  return (
    <label className="border-line bg-paper hover:border-line-strong has-[:checked]:border-mat has-[:checked]:bg-mat has-[:checked]:text-paper has-[:focus-visible]:outline-ink flex cursor-pointer flex-col items-center rounded-xl border-2 px-1 py-2 text-center leading-tight transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-3">
      <input
        type="radio"
        name="day"
        value={day.key}
        checked={checked}
        onChange={onSelect}
        className="sr-only"
      />
      <span className="text-sm font-bold">{name}</span>
      <span className="tabular text-sm">{formatDayMonth(day.firstStartsAt)}</span>
      <span className={`mt-0.5 text-xs ${checked ? "" : "text-muted"}`}>{availability}</span>
    </label>
  );
}

function TimeOption({
  slot,
  checked,
  onChange,
}: {
  slot: AppointmentSlot;
  checked: boolean;
  onChange: (id: string) => void;
}) {
  const time = formatTime(slot.startsAt);
  if (!slot.available) {
    return (
      <label className="border-line text-muted flex min-h-12 cursor-not-allowed items-center justify-center gap-2 rounded-xl border-2 border-dashed px-3">
        <input type="radio" name="appointment" value={slot.id} disabled className="sr-only" />
        <span className="tabular font-bold line-through decoration-1">{time}</span>
        <span className="text-xs">Booked</span>
      </label>
    );
  }
  return (
    <label className="group border-line bg-paper hover:border-line-strong has-[:checked]:border-mat has-[:checked]:bg-mat-wash has-[:focus-visible]:outline-ink relative flex min-h-12 cursor-pointer items-center justify-center rounded-xl border-2 px-3 transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-3">
      <input
        type="radio"
        name="appointment"
        value={slot.id}
        checked={checked}
        onChange={() => onChange(slot.id)}
        className="sr-only"
      />
      <span className="tabular font-bold">{time}</span>
      <span
        aria-hidden="true"
        className="bg-mat text-paper absolute right-3 hidden size-5 items-center justify-center rounded-full group-has-[:checked]:flex"
      >
        <Check strokeWidth={3} className="size-3" />
      </span>
    </label>
  );
}
