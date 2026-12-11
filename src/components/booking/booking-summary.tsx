import { ArrowLeft, ArrowRight, Check, Info } from "lucide-react";
import type { AppointmentSlot, ServiceOffering } from "@/lib/api-types";
import { formatDay, formatFee, formatTime } from "@/lib/format";
import { buttonClass } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { DETAILS_FORM_ID } from "./details-form";

interface Props {
  readonly step: "choose" | "details" | "review";
  readonly service: ServiceOffering | null;
  readonly slot: AppointmentSlot | null;
  readonly submitting: boolean;
  /** Choose step: go on to the details form. */
  readonly onContinue: () => void;
  /** Details and review: one step back. */
  readonly onBack: () => void;
  /** Review: make the booking. */
  readonly onConfirm: () => void;
  readonly onChooseTime: () => void;
}

/**
 * The running summary. One element for both layouts: a sticky bottom bar on
 * phones (always within thumb reach), a sticky side panel on wide screens.
 * It answers "what am I about to book, and what will it cost?" at every step.
 */
export function BookingSummary({
  step,
  service,
  slot,
  submitting,
  onContinue,
  onBack,
  onConfirm,
  onChooseTime,
}: Props) {
  return (
    <aside
      aria-label="Your booking"
      className="border-line bg-paper/95 lg:bg-paper fixed inset-x-0 bottom-0 z-20 flex items-center gap-4 border-t-2 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:sticky lg:inset-x-auto lg:top-8 lg:bottom-auto lg:block lg:rounded-[14px] lg:border-2 lg:p-6 lg:backdrop-blur-none"
    >
      <h2 className="hidden text-lg font-extrabold lg:block">Your booking</h2>

      {/* Phones and tablets. Choosing: price on the left, Continue on the
          right. Details and review: Back on the left (the card in the page
          shows the price), the next action on the right. */}
      {step === "choose" ? (
        <div className="min-w-0 flex-1 lg:hidden">
          <p className="flex items-center gap-2">
            <span className="tabular text-2xl leading-tight font-extrabold">
              {service ? formatFee(service.feeInPaise) : "—"}
            </span>
          </p>
          {/* Allowed to wrap: on phones the Continue button takes most of the bar. */}
          <p className="text-muted tabular text-xs leading-snug">
            {service ? (
              <>
                <>
                  <Info aria-hidden="true" className="ml-1 inline size-3.5 align-[-0.2em]" />
                  Diagnostic Fee Only
                </>
                {/* <>Time Taken (≈&nbsp;{service.durationMinutes}&nbsp;min)</> */}
              </>
            ) : (
              "Choose a device"
            )}
          </p>
        </div>
      ) : slot || submitting ? (
        <button
          type="button"
          onClick={onBack}
          disabled={submitting}
          className={buttonClass("secondary", "shrink-0 lg:hidden")}
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back
        </button>
      ) : null}

      {/* Full breakdown for wide screens. */}
      <dl className="border-line mt-4 hidden space-y-3 border-b-2 border-dashed pb-5 lg:block">
        <SummaryRow label="Service" value={service?.name} empty="Not chosen yet" />
        <SummaryRow
          label="When"
          value={slot ? `${formatDay(slot.startsAt)} at ${formatTime(slot.startsAt)}` : undefined}
          empty="Not chosen yet"
        />
        <SummaryRow
          label="Length"
          value={service ? `${service.durationMinutes} minutes` : undefined}
          empty="30 minutes"
        />
        <div className="flex items-baseline justify-between gap-4 pt-1">
          <dt className="font-bold">Diagnostic fee</dt>
          <dd className="tabular text-2xl font-extrabold">
            {service ? formatFee(service.feeInPaise) : "—"}
          </dd>
        </div>
      </dl>
      <p className="text-muted mt-3 hidden gap-1.5 text-sm lg:flex">
        <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        Repairs are quoted after the diagnosis. Nothing is charged online.
      </p>

      <div
        className={`lg:mt-5 ${step === "choose" ? "border-line shrink-0 border-l-2 pl-4 lg:border-0 lg:pl-0" : "min-w-0 flex-1"}`}
      >
        {/* Distinct keys: React must not reuse the Continue <button> as the
            submit button, or the Enter that pressed Continue also submits. */}
        {step === "choose" ? (
          <button
            key="continue"
            type="button"
            onClick={onContinue}
            className={buttonClass("primary", "px-3.5 text-[0.9375rem] lg:w-full lg:px-5")}
          >
            {/* Narrow phones show "Continue"; the full name is always announced. */}
            <span>
              Continue<span className="max-[379px]:sr-only"> to your details</span>
            </span>
            <ArrowRight aria-hidden="true" className="size-4" />
          </button>
        ) : !slot && !submitting ? (
          // After losing a time to someone else there is nothing to book yet.
          <button
            key="see-times"
            type="button"
            onClick={onChooseTime}
            className={buttonClass("primary", "w-full")}
          >
            See all times
          </button>
        ) : step === "details" ? (
          // Submits the details form, which checks the fields and opens the review.
          <button
            key="to-review"
            type="submit"
            form={DETAILS_FORM_ID}
            className={buttonClass("primary", "w-full")}
          >
            Continue
            <ArrowRight aria-hidden="true" className="size-4" />
          </button>
        ) : (
          <button
            key="confirm"
            type="button"
            onClick={onConfirm}
            aria-disabled={submitting}
            className={buttonClass("primary", "w-full")}
          >
            {submitting ? (
              <>
                <Spinner />
                Booking…
              </>
            ) : (
              <>
                Confirm booking
                <Check aria-hidden="true" strokeWidth={3} className="size-4" />
              </>
            )}
          </button>
        )}
      </div>
    </aside>
  );
}

function SummaryRow({
  label,
  value,
  empty,
}: {
  label: string;
  value: string | undefined;
  empty: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-muted text-sm">{label}</dt>
      <dd className={`text-right ${value ? "font-bold" : "text-muted"}`}>{value ?? empty}</dd>
    </div>
  );
}
