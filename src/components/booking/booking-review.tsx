import { CalendarDays, Clock, Info, Mail, User } from "lucide-react";
import type { ReactNode } from "react";
import type { AppointmentSlot, ServiceOffering } from "@/lib/api-types";
import { formatFee, formatTime } from "@/lib/format";
import { ServiceIcon } from "@/components/ui/service-icon";
import { describeShortDay } from "./appointment-card";

/** Everything that is about to be booked, for one last check before confirming. */
export function BookingReview({
  service,
  slot,
  name,
  email,
  nowIso,
}: {
  service: ServiceOffering;
  slot: AppointmentSlot | null;
  name: string;
  email: string;
  nowIso: string;
}) {
  return (
    <>
      <div
        role="group"
        aria-label="Booking to confirm"
        className="bg-mat-wash rounded-xl p-4 sm:p-5"
      >
        <ul className="space-y-3">
          <Row icon={<ServiceIcon serviceId={service.id} className="size-5 shrink-0" />}>
            <span className="font-bold">{service.name}</span>
          </Row>
          <Row icon={<CalendarDays aria-hidden="true" className="size-5 shrink-0" />}>
            {slot ? (
              describeShortDay(slot.startsAt, nowIso)
            ) : (
              <span className="text-muted">No time chosen</span>
            )}
          </Row>
          {slot ? (
            <Row icon={<Clock aria-hidden="true" className="size-5 shrink-0" />}>
              {formatTime(slot.startsAt)} ({service.durationMinutes}-minute diagnosis)
            </Row>
          ) : null}
          <Row icon={<User aria-hidden="true" className="size-5 shrink-0" />}>
            <span className="break-words">{name.trim()}</span>
          </Row>
          <Row icon={<Mail aria-hidden="true" className="size-5 shrink-0" />}>
            <span className="break-all">{email.trim()}</span>
          </Row>
        </ul>
        <div className="border-mat/20 mt-4 flex items-baseline justify-between gap-4 border-t-2 pt-4">
          <p className="font-bold">Diagnostic fee</p>
          <p className="tabular text-2xl font-extrabold">{formatFee(service.feeInPaise)}</p>
        </div>
      </div>
      <p className="text-muted mt-4 flex gap-2 text-sm">
        <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        You pay the diagnostic fee at the shop. If you want to go ahead, you get a repair quote
        after the diagnosis.
      </p>
    </>
  );
}

function Row({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3">
      {icon}
      <span className="min-w-0">{children}</span>
    </li>
  );
}
