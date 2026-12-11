import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BookingTicket } from "@/components/booking/booking-ticket";
import { CANCEL_HEADING_ID, CancelConfirm } from "@/components/booking/cancel-confirm";
import { formatDay, formatTime } from "@/lib/format";
import { getBookingByToken } from "@/backend/services/booking-service";
import { managementTokenSchema } from "@/backend/validation/booking";
import { toBookingJson } from "../booking-json";

export const metadata: Metadata = {
  title: "Cancel booking",
  robots: { index: false, follow: false },
};

/** Confirm-cancellation screen. Viewing it changes nothing; only its button cancels (POST). */
export default async function CancelBookingPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const parsed = managementTokenSchema.safeParse(token);
  if (!parsed.success) notFound();
  const outcome = await getBookingByToken(parsed.data);
  if (outcome.kind === "not_found") notFound();

  const booking = toBookingJson(outcome.booking);
  const bookingPath = `/bookings/${parsed.data}`;
  // Already cancelled or already started: the booking page explains the state.
  if (booking.status !== "CONFIRMED" || !booking.canCancel) redirect(bookingPath);

  const startsAt = booking.appointment.startsAt;

  return (
    <main id="main" className="mx-auto w-full max-w-xl px-5 pt-4 pb-16 sm:px-8 sm:pt-8">
      <div className="flex items-center gap-2">
        <Link
          href={bookingPath}
          aria-label="Back to your booking"
          className="-ml-2 flex size-10 items-center justify-center rounded-full hover:bg-black/5"
        >
          <ArrowLeft aria-hidden="true" className="size-5" />
        </Link>
        <p className="font-bold">Cancel booking</p>
      </div>

      <h1
        id={CANCEL_HEADING_ID}
        tabIndex={-1}
        // Focus lands here when the screen opens; it isn't a control, so no ring.
        className="mt-5 text-[2rem] leading-[1.05] font-extrabold tracking-[-0.03em] outline-none sm:text-3xl"
      >
        Cancel this booking?
      </h1>
      <p className="text-muted mt-2 sm:text-lg">
        You can cancel for free any time before {formatTime(startsAt)} on {formatDay(startsAt)}.
      </p>

      <div className="mt-6">
        <BookingTicket booking={booking} animate={false} plain />
      </div>

      <CancelConfirm token={parsed.data} />
    </main>
  );
}
