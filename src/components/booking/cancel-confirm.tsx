"use client";

import { CircleAlert, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { postCancellation } from "@/lib/booking-client";
import { buttonClass } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

/** Id of the cancel screen's heading, which takes focus when the screen opens. */
export const CANCEL_HEADING_ID = "cancel-heading";

/**
 * The last step before cancelling: a warning and the two choices. On success
 * it returns to the booking page, which then shows the cancellation.
 */
export function CancelConfirm({ token }: { token: string }) {
  const router = useRouter();
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState("");
  const errorRef = useRef<HTMLParagraphElement>(null);
  const bookingPath = `/bookings/${token}`;

  // Land keyboard and screen-reader users on the question.
  useEffect(() => {
    document.getElementById(CANCEL_HEADING_ID)?.focus();
  }, []);

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  async function cancel() {
    if (cancelling) return;
    setCancelling(true);
    setError("");
    const result = await postCancellation(token);
    if (result.ok) {
      // Stay in the cancelling state while the booking page loads.
      router.replace(`${bookingPath}?cancelled=1`);
      return;
    }
    if (result.kind === "http" && result.error.code === "BOOKING_NOT_CANCELLABLE") {
      // Started, or already cancelled elsewhere: the booking page explains which.
      router.replace(bookingPath);
      return;
    }
    setCancelling(false);
    setError(
      result.kind === "network"
        ? "We couldn't reach Fixwell, so your booking is unchanged. Check your connection and try again."
        : "Something went wrong on our side, so your booking is unchanged. Please try again.",
    );
  }

  return (
    <>
      <div className="bg-signal-wash mt-5 rounded-xl p-4">
        {/* The icon sits on the first line, beside the warning itself. */}
        <p className="flex items-center gap-2 font-bold">
          <TriangleAlert aria-hidden="true" className="text-signal size-5 shrink-0" />
          Once cancelled, you&apos;ll lose this slot.
        </p>
        <p className="text-muted pl-7 text-sm">You can make a new booking anytime.</p>
      </div>

      {error ? (
        <p
          ref={errorRef}
          tabIndex={-1}
          role="alert"
          className="border-signal bg-signal-wash text-signal mt-4 flex items-start gap-2 rounded-lg border-l-[6px] p-3 font-bold"
        >
          <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
          {error}
        </p>
      ) : null}

      <div className="mt-6 flex flex-col gap-3">
        <button
          type="button"
          onClick={() => void cancel()}
          aria-disabled={cancelling}
          className={buttonClass("danger", "w-full")}
        >
          {cancelling ? (
            <>
              <Spinner />
              Cancelling…
            </>
          ) : (
            "Cancel booking"
          )}
        </button>
        <Link href={bookingPath} className={buttonClass("primaryOutline", "w-full")}>
          Keep booking
        </Link>
      </div>
    </>
  );
}
