import { CalendarDays, Clock, Mail, User } from "lucide-react";
import type { PrivateBooking } from "@/lib/api-types";
import { formatDay, formatFee, formatTime } from "@/lib/format";
import { CopyButton } from "@/components/ui/copy-button";
import { ServiceIcon } from "@/components/ui/service-icon";

/**
 * The repair tag: the one loud object in Fixwell. Like the paper tag a shop
 * ties to your device, it carries the appointment above the perforation and
 * the reference and fee below it.
 */
export function BookingTicket({
  booking,
  animate,
  plain = false,
}: {
  booking: PrivateBooking;
  animate: boolean;
  /** Just the facts, no copy button or fee note (e.g. on the cancel screen). */
  plain?: boolean;
}) {
  const cancelled = booking.status === "CANCELLED";
  const { startsAt, endsAt } = booking.appointment;

  return (
    <article
      aria-labelledby="ticket-title"
      className={`relative rounded-2xl ${animate ? "animate-handover" : ""} ${
        cancelled
          ? "border-line-strong bg-paper text-muted border-2 border-dashed"
          : "bg-tag text-ink shadow-[0_22px_40px_-26px_rgba(23,38,43,0.6)]"
      }`}
    >
      <h2 id="ticket-title" className="sr-only">
        Booking details
      </h2>

      <div className="space-y-2.5 px-5 pt-5 pb-5 sm:px-7 sm:pt-6">
        {cancelled ? (
          <p className="inline-flex items-center gap-2 font-bold">
            <span aria-hidden="true" className="bg-signal size-2.5 rounded-full" />
            <span className="text-signal">Cancelled</span>
          </p>
        ) : null}
        <p className="flex items-center gap-3 text-lg font-bold">
          <ServiceIcon serviceId={booking.service.id} className="size-6 shrink-0" />
          {booking.service.name}
        </p>
        <p className="flex items-center gap-3 text-lg font-bold">
          <CalendarDays aria-hidden="true" className="size-6 shrink-0" />
          {formatDay(startsAt)}
        </p>
        <p className="tabular flex items-center gap-3 text-xl font-extrabold tracking-[-0.02em] whitespace-nowrap sm:text-2xl">
          <Clock aria-hidden="true" className="size-6 shrink-0" />
          <span>
            {formatTime(startsAt)} – {formatTime(endsAt)}
          </span>
        </p>

        {/* Who it's for, so the customer can see it's theirs. */}
        <div className="border-ink/20 mt-4 space-y-2 border-t-2 pt-4">
          <p className="flex items-center gap-3 text-lg font-bold">
            <User aria-hidden="true" className="size-6 shrink-0" />
            <span className="min-w-0 break-words">{booking.customer.name}</span>
          </p>
          <p className="flex items-center gap-3">
            <Mail aria-hidden="true" className="size-6 shrink-0" />
            <span className="min-w-0 break-all">{booking.customer.email}</span>
          </p>
        </div>
      </div>

      {/* Perforation with side notches. */}
      <div aria-hidden="true" className="border-ink/30 relative mx-4 h-0 border-t-2 border-dotted">
        <span className="bg-bench absolute -top-3 -left-7 size-6 rounded-full" />
        <span className="bg-bench absolute -top-3 -right-7 size-6 rounded-full" />
      </div>

      <dl className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] px-5 pt-4 pb-5 sm:px-7">
        <div className="border-ink/20 border-r-2 pr-3">
          <dt className="text-sm opacity-80">Reference</dt>
          <dd className="mt-0.5">
            <span className="flex items-center gap-0.5">
              <span className="font-mono text-base font-bold whitespace-nowrap sm:text-lg">
                {booking.reference}
              </span>
              {plain ? null : (
                <CopyButton
                  text={booking.reference}
                  label="Copy reference"
                  className="size-8 [&_svg]:size-4"
                />
              )}
            </span>
          </dd>
        </div>
        <div className="pl-4">
          <dt className="text-sm opacity-80">Diagnostic fee</dt>
          <dd className="mt-0.5">
            <span className="tabular block text-2xl leading-tight font-extrabold">
              {formatFee(booking.feeInPaise)}
            </span>
            {plain ? null : (
              <span className="block text-xs opacity-80 sm:text-sm">
                {cancelled ? "Nothing to pay." : "Paid at the shop. Not a repair quote."}
              </span>
            )}
          </dd>
        </div>
      </dl>
    </article>
  );
}
