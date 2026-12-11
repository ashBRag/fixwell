import { CalendarDays, Clock } from "lucide-react";
import type { ReactNode } from "react";
import type { AppointmentSlot, ServiceOffering } from "@/lib/api-types";
import {
  formatDayMonth,
  formatFee,
  formatRelativeDay,
  formatTime,
  formatWeekday,
} from "@/lib/format";
import { ServiceIcon } from "@/components/ui/service-icon";

/** What is about to be booked, shown above the details form: service, when, length and fee. */
export function AppointmentCard({
  service,
  slot,
  nowIso,
}: {
  service: ServiceOffering;
  slot: AppointmentSlot | null;
  nowIso: string;
}) {
  return (
    <div
      role="group"
      aria-label="Your appointment"
      className="bg-mat-wash flex items-center gap-3 rounded-xl p-4 sm:gap-4 sm:p-5"
    >
      <ul className="min-w-0 flex-1 space-y-2">
        <Row icon={<ServiceIcon serviceId={service.id} className="size-5 shrink-0" />}>
          <span className="font-bold">{service.name}</span>
        </Row>
        <Row icon={<CalendarDays aria-hidden="true" className="size-5 shrink-0" />}>
          {slot ? describeWhen(slot, nowIso) : <span className="text-muted">No time chosen</span>}
        </Row>
        <Row icon={<Clock aria-hidden="true" className="size-5 shrink-0" />}>
          {service.durationMinutes} minutes
        </Row>
      </ul>
      <div className="border-mat/20 shrink-0 border-l-2 pl-3 text-right sm:pl-4">
        <p className="tabular text-xl leading-tight font-extrabold sm:text-2xl">
          {formatFee(service.feeInPaise)}
        </p>
        <p className="text-muted text-xs">Diagnostic fee</p>
      </div>
    </div>
  );
}

function Row({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-2.5 text-sm sm:text-base">
      {icon}
      <span className="min-w-0">{children}</span>
    </li>
  );
}

/** "Tomorrow, 12 Dec" or "Sun, 13 Dec". */
export function describeShortDay(startsAt: string, nowIso: string): string {
  const relative = formatRelativeDay(startsAt, nowIso);
  const day = relative === "Today" || relative === "Tomorrow" ? relative : formatWeekday(startsAt);
  return `${day}, ${formatDayMonth(startsAt)}`;
}

/** "Tomorrow, 12 Dec at 10:00 am" or "Sun, 13 Dec at 2:00 pm". */
function describeWhen(slot: AppointmentSlot, nowIso: string): string {
  return `${describeShortDay(slot.startsAt, nowIso)} at ${formatTime(slot.startsAt)}`;
}
