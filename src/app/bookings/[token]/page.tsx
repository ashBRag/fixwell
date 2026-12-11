import { Check } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BookingActions } from "@/components/booking/booking-actions";
import { BookingTicket } from "@/components/booking/booking-ticket";
import { PrivateLink } from "@/components/booking/private-link";
import { formatDay, formatTime } from "@/lib/format";
import { getBookingByToken } from "@/backend/services/booking-service";
import { managementTokenSchema } from "@/backend/validation/booking";
import { toBookingJson } from "./booking-json";

export const metadata: Metadata = {
  title: "Your booking",
  robots: { index: false, follow: false },
};

export default async function BookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ token }, query] = await Promise.all([params, searchParams]);
  const parsed = managementTokenSchema.safeParse(token);
  if (!parsed.success) notFound();
  const outcome = await getBookingByToken(parsed.data);
  if (outcome.kind === "not_found") notFound();

  const booking = toBookingJson(outcome.booking);
  const confirmed = booking.status === "CONFIRMED";
  const justBooked = confirmed && query["new"] === "1";
  const when = `${formatTime(booking.appointment.startsAt)} on ${formatDay(booking.appointment.startsAt)}`;

  const heading = confirmed ? "Booking successful!" : "Booking cancelled";
  const lead = confirmed ? "Your diagnosis appointment is confirmed." : null;

  return (
    <main id="main" className="mx-auto w-full max-w-6xl px-5 pt-6 pb-24 sm:px-8 sm:pt-10 lg:pt-16">
      <div className="flex max-w-[38rem] items-center gap-4">
        {confirmed ? (
          <span
            aria-hidden="true"
            className="bg-mat-wash text-mat flex size-12 shrink-0 items-center justify-center rounded-full sm:size-14"
          >
            <Check strokeWidth={3} className="size-6 sm:size-7" />
          </span>
        ) : null}
        <div className="min-w-0">
          <h1
            id="booking-heading"
            tabIndex={-1}
            // Focus lands here after cancelling; it isn't a control, so no ring.
            className="text-xl leading-tight font-extrabold tracking-[-0.02em] outline-none sm:text-3xl sm:leading-[1.05] sm:tracking-[-0.03em]"
          >
            {heading}
          </h1>
          {lead ? <p className="text-muted mt-1 sm:text-lg">{lead}</p> : null}
        </div>
      </div>

      <div className="mt-6 grid gap-6 sm:mt-8 lg:grid-cols-[minmax(0,36rem)_minmax(0,1fr)] lg:gap-16">
        <div className="space-y-5">
          <BookingTicket booking={booking} animate={justBooked} />
          {confirmed ? <PrivateLink token={parsed.data} /> : null}
        </div>

        <div className="space-y-6">
          {confirmed && booking.canCancel ? (
            <section aria-labelledby="next-heading">
              <h2 id="next-heading" className="text-lg font-extrabold">
                What happens next
              </h2>
              <ol className="mt-3 space-y-3">
                {[
                  `Bring your ${booking.service.id === "laptop-diagnosis" ? "laptop and its charger" : "phone"} to Fixwell at ${when}.`,
                  "A technician spends about 30 minutes finding the fault.",
                  "You get a repair quote. Nothing is repaired unless you agree.",
                ].map((text, index) => (
                  <li key={text} className="flex gap-3">
                    <span
                      aria-hidden="true"
                      className="bg-mat text-paper tabular mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                    >
                      {index + 1}
                    </span>
                    <span>{text}</span>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
          <BookingActions
            token={parsed.data}
            status={booking.status}
            canCancel={booking.canCancel}
            whenLabel={when}
            justCancelled={booking.status === "CANCELLED" && query["cancelled"] === "1"}
          />
        </div>
      </div>
    </main>
  );
}
