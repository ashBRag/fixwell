"use client";

import { CalendarPlus, CalendarX, X } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import type { BookingStatus } from "@/lib/api-types";
import { buttonClass } from "@/components/ui/button";

interface Props {
  readonly token: string;
  readonly status: BookingStatus;
  readonly canCancel: boolean;
  /** "10:00 am on Friday, 11 December" */
  readonly whenLabel: string;
  /** Arrived straight from the cancel screen: announce it and focus the page heading. */
  readonly justCancelled?: boolean;
}

/**
 * What the customer can do next with this booking. Cancelling happens on its
 * own confirm screen (/bookings/[token]/cancel), which returns here afterwards.
 */
export function BookingActions({
  token,
  status,
  canCancel,
  whenLabel,
  justCancelled = false,
}: Props) {
  useEffect(() => {
    if (justCancelled && status === "CANCELLED") {
      document.getElementById("booking-heading")?.focus();
    }
  }, [justCancelled, status]);

  if (status === "CANCELLED") {
    return (
      <section
        aria-labelledby="after-cancel-heading"
        className="border-line bg-paper rounded-xl border-2 p-4 sm:p-5"
      >
        <p role="status" className="sr-only">
          {justCancelled ? "Booking cancelled." : ""}
        </p>
        <h2 id="after-cancel-heading" className="text-lg font-extrabold">
          Need a diagnosis after all?
        </h2>
        <Link href="/" className={buttonClass("primary", "mt-3 w-full sm:w-auto")}>
          <CalendarPlus aria-hidden="true" className="size-4" />
          Book another time
        </Link>
      </section>
    );
  }

  if (!canCancel) {
    return (
      <section className="border-line bg-paper rounded-xl border-2 p-4 sm:p-5">
        <h2 className="text-lg font-extrabold">This appointment has started</h2>
        <p className="text-muted mt-1">
          It can no longer be cancelled online. If something has changed, quote your reference at
          the shop.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="cancel-card-heading"
      className="border-line bg-paper rounded-xl border-2 p-4 sm:p-5"
    >
      {/* The link sits beside the text when there's room, else below it. */}
      <div className="flex flex-wrap items-center gap-3">
        <CalendarX aria-hidden="true" className="size-7 shrink-0 self-start" />
        <div className="min-w-[11rem] flex-1">
          <h2 id="cancel-card-heading" className="text-lg font-extrabold">
            Can&apos;t make it?
          </h2>
          <p className="text-muted text-sm">Cancel for free any time before {whenLabel}.</p>
        </div>
        <Link
          href={`/bookings/${token}/cancel`}
          className={buttonClass("dangerOutline", "w-full sm:w-auto")}
        >
          <X aria-hidden="true" className="size-4" />
          Cancel booking
        </Link>
      </div>
    </section>
  );
}
