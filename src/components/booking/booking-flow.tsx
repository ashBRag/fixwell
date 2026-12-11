"use client";

import { ChevronLeft, CircleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type RefObject } from "react";
import type { AppointmentSlot, ServiceOffering } from "@/lib/api-types";
import { fetchAppointments, newIdempotencyKey, postBooking } from "@/lib/booking-client";
import { formatRelativeDay, formatTime } from "@/lib/format";
import { buttonClass } from "@/components/ui/button";
import { AppointmentCard } from "./appointment-card";
import { BookingReview } from "./booking-review";
import { BookingSummary } from "./booking-summary";
import {
  DetailsForm,
  validateDetails,
  type DetailsErrors,
  type DetailsField,
} from "./details-form";
import { ServicePicker } from "./service-picker";
import { StepProgress } from "./step-progress";
import { TimePicker } from "./time-picker";

type Step = "choose" | "details" | "review";

type Submission =
  | { readonly status: "idle" }
  | { readonly status: "submitting" }
  | {
      readonly status: "conflict";
      readonly takenLabel: string | null;
      readonly suggestion: AppointmentSlot | null;
    }
  | { readonly status: "error"; readonly message: string };

type FocusTarget =
  "details" | "review" | "notice" | "name" | "email" | "service" | "time" | "choose";

const DETAILS_HASH = "#your-details";
const REVIEW_HASH = "#confirm";
const RETRY_SAFE = "Try again: you won't be booked twice.";

interface Props {
  readonly services: readonly ServiceOffering[];
  readonly initialSlots: readonly AppointmentSlot[];
  /** Server render time, so "Today"/"Tomorrow" match between server and browser. */
  readonly nowIso: string;
}

export function BookingFlow({ services, initialSlots, nowIso }: Props) {
  const router = useRouter();
  const [slots, setSlots] = useState<readonly AppointmentSlot[]>(initialSlots);
  const [serviceId, setServiceId] = useState<string | null>(null);
  const [appointmentId, setAppointmentId] = useState<string | null>(null);
  const [step, setStep] = useState<Step>("choose");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [detailErrors, setDetailErrors] = useState<DetailsErrors>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [chooseErrors, setChooseErrors] = useState<{ service?: string; time?: string }>({});
  const [submission, setSubmission] = useState<Submission>({ status: "idle" });
  const [refreshing, setRefreshing] = useState(false);

  const inFlight = useRef(false);
  const attempt = useRef<{ fingerprint: string; key: string } | null>(null);
  const pendingFocus = useRef<FocusTarget | null>(null);
  const detailsHeadingRef = useRef<HTMLHeadingElement>(null);
  const reviewHeadingRef = useRef<HTMLHeadingElement>(null);
  /** Where focus goes when a history step lands (e.g. the field a server error is about). */
  const focusAfterPop = useRef<FocusTarget | null>(null);
  const noticeRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  const service = services.find((s) => s.id === serviceId) ?? null;
  const slot = slots.find((s) => s.id === appointmentId && s.available) ?? null;
  // Details and review need a service; review also needs valid details. Either
  // may lack a time: after a conflict the taken time is cleared, and the
  // customer recovers from right there.
  const detailsValid = (() => {
    const errors = validateDetails(name, email);
    return !errors.name && !errors.email;
  })();
  const currentStep: Step = !service
    ? "choose"
    : step === "review" && detailsValid
      ? "review"
      : step === "choose"
        ? "choose"
        : "details";

  // Move focus after the render that shows its target, so screen-reader and
  // keyboard users land on what changed.
  useEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    pendingFocus.current = null;
    const element =
      target === "details"
        ? detailsHeadingRef.current
        : target === "review"
          ? reviewHeadingRef.current
          : target === "notice"
            ? noticeRef.current
            : target === "name"
              ? nameRef.current
              : target === "email"
                ? emailRef.current
                : target === "service"
                  ? document.querySelector<HTMLInputElement>('input[name="service"]')
                  : target === "time"
                    ? document.querySelector<HTMLInputElement>(
                        'input[name="appointment"]:not(:disabled)',
                      )
                    : document.querySelector<HTMLInputElement>(
                        'input[name="appointment"]:checked, input[name="service"]:checked',
                      );
    element?.focus();
  });

  // Browser Back/Forward moves between the steps without losing anything.
  useEffect(() => {
    function onPopState() {
      const hash = window.location.hash;
      const next: Step =
        hash === REVIEW_HASH ? "review" : hash === DETAILS_HASH ? "details" : "choose";
      setStep(next);
      pendingFocus.current = focusAfterPop.current ?? next;
      focusAfterPop.current = null;
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  function chooseService(id: string) {
    setServiceId(id);
    setChooseErrors((errors) => ({ ...errors, service: undefined }));
  }

  function chooseTime(id: string) {
    setAppointmentId(id);
    setChooseErrors((errors) => ({ ...errors, time: undefined }));
    setSubmission({ status: "idle" });
  }

  function continueToDetails() {
    const errors = {
      service: service ? undefined : "Choose a phone or laptop diagnosis.",
      time: slot ? undefined : "Choose a time to continue.",
    };
    setChooseErrors(errors);
    if (errors.service || errors.time) {
      pendingFocus.current = errors.service ? "service" : "time";
      return;
    }
    setStep("details");
    pendingFocus.current = "details";
    window.history.pushState(null, "", DETAILS_HASH);
  }

  function backToChoose() {
    const hash = window.location.hash;
    if (hash === DETAILS_HASH || hash === REVIEW_HASH) {
      // The popstate handler switches the step.
      window.history.go(hash === REVIEW_HASH ? -2 : -1);
    } else {
      setStep("choose");
      pendingFocus.current = "choose";
    }
  }

  function backToDetails(focus: FocusTarget = "details") {
    if (window.location.hash === REVIEW_HASH) {
      focusAfterPop.current = focus;
      window.history.back(); // popstate handler switches the step
    } else {
      setStep("details");
      pendingFocus.current = focus;
    }
  }

  /** Details form submit: check the fields here, then show the review. */
  function continueToReview() {
    const errors = validateDetails(name, email);
    setSubmitAttempted(true);
    setDetailErrors(errors);
    if (errors.name || errors.email) {
      pendingFocus.current = errors.name ? "name" : "email";
      return;
    }
    setSubmission({ status: "idle" });
    setStep("review");
    pendingFocus.current = "review";
    window.history.pushState(null, "", REVIEW_HASH);
  }

  function goBack() {
    if (currentStep === "review") backToDetails();
    else backToChoose();
  }

  function changeDetail(field: DetailsField, value: string) {
    if (field === "name") setName(value);
    else setEmail(value);
    // After a failed submit, clear an error as soon as the field becomes valid.
    if (submitAttempted && detailErrors[field]) {
      const next = validateDetails(
        field === "name" ? value : name,
        field === "email" ? value : email,
      );
      if (!next[field]) setDetailErrors((errors) => ({ ...errors, [field]: undefined }));
    }
  }

  function blurDetail(field: DetailsField) {
    if (!submitAttempted) return;
    const next = validateDetails(name, email);
    setDetailErrors((errors) => ({ ...errors, [field]: next[field] }));
  }

  async function refreshSlots(): Promise<readonly AppointmentSlot[] | null> {
    setRefreshing(true);
    const result = await fetchAppointments();
    setRefreshing(false);
    if (!result.ok) return null;
    setSlots(result.data.appointments);
    return result.data.appointments;
  }

  async function recoverFromUnavailable(takenId: string) {
    const taken = slots.find((s) => s.id === takenId) ?? null;
    setAppointmentId(null);
    const fresh =
      (await refreshSlots()) ??
      slots.map((s) => (s.id === takenId ? { ...s, available: false } : s));
    setSlots(fresh);
    setSubmission({
      status: "conflict",
      takenLabel: taken ? describeSlot(taken, nowIso) : null,
      suggestion: nearestOpenSlot(fresh, taken),
    });
    pendingFocus.current = "notice";
  }

  async function submit(overrideAppointmentId?: string) {
    if (inFlight.current) return; // double-click guard (the server also dedupes)
    const errors = validateDetails(name, email);
    setSubmitAttempted(true);
    setDetailErrors(errors);
    if (errors.name || errors.email) {
      backToDetails(errors.name ? "name" : "email");
      return;
    }
    const chosenAppointment = overrideAppointmentId ?? appointmentId;
    if (!serviceId || !chosenAppointment) {
      setChooseErrors({ time: "Choose a time to continue." });
      backToChoose();
      return;
    }

    const body = {
      serviceId,
      appointmentId: chosenAppointment,
      name: name.trim(),
      email: email.trim(),
    };
    // Same request → same key, so a retry after a dropped connection can
    // never create a second booking. Any change → a fresh key.
    const fingerprint = JSON.stringify(body);
    if (attempt.current?.fingerprint !== fingerprint) {
      attempt.current = { fingerprint, key: newIdempotencyKey() };
    }

    inFlight.current = true;
    setAppointmentId(chosenAppointment);
    setSubmission({ status: "submitting" });
    const result = await postBooking(body, attempt.current.key);

    if (result.ok) {
      // Stay in the submitting state while the confirmation page loads.
      router.push(`/bookings/${result.data.managementToken}?new=1`);
      return;
    }
    inFlight.current = false;

    if (result.kind === "network") {
      setSubmission({
        status: "error",
        message: `We couldn't reach Fixwell, so we can't tell if the booking went through. ${RETRY_SAFE}`,
      });
      pendingFocus.current = "notice";
      return;
    }

    const { code, fields, message } = result.error;
    if (
      code === "SLOT_TAKEN" ||
      code === "APPOINTMENT_NOT_BOOKABLE" ||
      code === "APPOINTMENT_NOT_FOUND"
    ) {
      await recoverFromUnavailable(chosenAppointment);
      return;
    }
    if (code === "VALIDATION_FAILED" && fields) {
      if (fields["serviceId"] || fields["appointmentId"]) {
        setChooseErrors({ service: fields["serviceId"], time: fields["appointmentId"] });
        setSubmission({ status: "idle" });
        backToChoose();
        return;
      }
      setDetailErrors({ name: fields["name"], email: fields["email"] });
      setSubmission({ status: "idle" });
      backToDetails(fields["name"] ? "name" : "email");
      return;
    }
    setSubmission({
      status: "error",
      message:
        result.status >= 500
          ? `Something went wrong on our side and the booking wasn't confirmed. ${RETRY_SAFE}`
          : message,
    });
    pendingFocus.current = "notice";
  }

  const submitting = submission.status === "submitting";

  return (
    <main
      id="main"
      className="mx-auto w-full max-w-6xl px-5 pt-6 pb-[calc(7rem+env(safe-area-inset-bottom))] sm:px-8 sm:pt-10 lg:pt-16 lg:pb-24"
    >
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start lg:gap-16">
        <div className="min-w-0">
          <div className="max-w-[38rem]">
            <h1 className="text-[2rem] leading-[1.05] font-extrabold tracking-[-0.03em] sm:text-3xl sm:leading-[1.02] sm:tracking-[-0.035em]">
              Book a diagnosis
            </h1>
            <p className="text-muted mt-3 sm:mt-4 sm:text-lg">
              Find out what&apos;s wrong with your phone or laptop{" "}
              <span className="bg-mat-wash text-mat rounded-full px-2 py-0.5 font-bold whitespace-nowrap">
                in about 30 minutes
              </span>
              .
            </p>
            <div className="mt-6 sm:mt-8">
              <StepProgress
                current={currentStep === "choose" ? 0 : currentStep === "details" ? 1 : 2}
              />
            </div>
          </div>

          {currentStep === "review" && service ? (
            <section aria-labelledby="review-heading" className="mt-8 max-w-[38rem] sm:mt-10">
              {/* Phones and tablets get "Back" in the bottom bar instead. */}
              <div className="mb-4 hidden lg:block">
                <button
                  type="button"
                  onClick={() => backToDetails()}
                  className={buttonClass("quiet", "-ml-1")}
                >
                  <ChevronLeft aria-hidden="true" className="size-4" />
                  Edit your details
                </button>
              </div>
              <h2
                id="review-heading"
                ref={reviewHeadingRef}
                tabIndex={-1}
                // Focus lands here for screen readers; it isn't a control, so no ring.
                className="text-xl font-extrabold tracking-[-0.015em] outline-none"
              >
                Confirm your booking
              </h2>

              <Notice
                submission={submission}
                nowIso={nowIso}
                noticeRef={noticeRef}
                onBookSuggestion={(id) => void submit(id)}
                onChooseAnother={backToChoose}
              />

              <div className="mt-6">
                <BookingReview
                  service={service}
                  slot={slot}
                  name={name}
                  email={email}
                  nowIso={nowIso}
                />
              </div>
            </section>
          ) : currentStep === "choose" ? (
            <div className="mt-8 space-y-9 sm:mt-10 sm:space-y-12">
              <ServicePicker
                services={services}
                value={serviceId}
                onChange={chooseService}
                error={chooseErrors.service}
              />
              <TimePicker
                slots={slots}
                nowIso={nowIso}
                value={slot ? slot.id : null}
                onChange={chooseTime}
                onClearTime={() => setAppointmentId(null)}
                onRefresh={() => void refreshSlots()}
                refreshing={refreshing}
                error={chooseErrors.time}
              />
            </div>
          ) : (
            <section aria-labelledby="details-heading" className="mt-8 max-w-[38rem] sm:mt-10">
              {/* Phones and tablets get "Back" in the bottom bar instead. */}
              <div className="mb-4 hidden lg:block">
                <button
                  type="button"
                  onClick={backToChoose}
                  className={buttonClass("quiet", "-ml-1")}
                >
                  <ChevronLeft aria-hidden="true" className="size-4" />
                  Change service or time
                </button>
              </div>
              <h2
                id="details-heading"
                ref={detailsHeadingRef}
                tabIndex={-1}
                // Focus lands here for screen readers; it isn't a control, so no ring.
                className="text-xl font-extrabold tracking-[-0.015em] outline-none"
              >
                Your details
              </h2>

              <div className="mt-6">
                <DetailsForm
                  name={name}
                  email={email}
                  errors={detailErrors}
                  onChange={changeDetail}
                  onBlur={blurDetail}
                  onSubmit={continueToReview}
                  nameRef={nameRef}
                  emailRef={emailRef}
                />
              </div>
              {service ? (
                <div className="mt-8">
                  <AppointmentCard service={service} slot={slot} nowIso={nowIso} />
                </div>
              ) : null}
            </section>
          )}
        </div>

        <BookingSummary
          step={currentStep}
          service={service}
          slot={slot}
          submitting={submitting}
          onContinue={continueToDetails}
          onBack={goBack}
          onConfirm={() => void submit()}
          onChooseTime={backToChoose}
        />
      </div>
    </main>
  );
}

function Notice({
  submission,
  nowIso,
  noticeRef,
  onBookSuggestion,
  onChooseAnother,
}: {
  submission: Submission;
  nowIso: string;
  noticeRef: RefObject<HTMLDivElement | null>;
  onBookSuggestion: (appointmentId: string) => void;
  onChooseAnother: () => void;
}) {
  if (submission.status === "conflict") {
    const { takenLabel, suggestion } = submission;
    return (
      <div
        ref={noticeRef}
        tabIndex={-1}
        role="alert"
        className="border-ink bg-paper mt-6 rounded-[10px] border-2 p-5"
      >
        <h3 className="text-lg font-extrabold">
          {takenLabel
            ? `Someone has just booked ${takenLabel}`
            : "That time is no longer available"}
        </h3>
        <p className="text-muted mt-1">
          {suggestion
            ? `Your details are saved. The closest open time is ${describeSlot(suggestion, nowIso)}.`
            : "Your details are saved, but every time in the next three days is now booked. New times open each day."}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          {suggestion ? (
            <button
              type="button"
              onClick={() => onBookSuggestion(suggestion.id)}
              className={buttonClass("primary")}
            >
              Book {describeSlot(suggestion, nowIso)} instead
            </button>
          ) : null}
          <button type="button" onClick={onChooseAnother} className={buttonClass("secondary")}>
            {suggestion ? "See all times" : "Check times again"}
          </button>
        </div>
      </div>
    );
  }
  if (submission.status === "error") {
    return (
      <div
        ref={noticeRef}
        tabIndex={-1}
        role="alert"
        className="border-signal bg-signal-wash mt-6 rounded-[10px] border-l-[6px] p-5"
      >
        <h3 className="text-signal flex items-center gap-2 font-extrabold">
          <CircleAlert aria-hidden="true" className="size-5 shrink-0" />
          Your booking isn&apos;t confirmed yet
        </h3>
        <p className="mt-1">{submission.message}</p>
      </div>
    );
  }
  return null;
}

/** "tomorrow at 10:00 am" or "Friday, 11 December at 10:00 am". */
function describeSlot(slot: AppointmentSlot, nowIso: string): string {
  const day = formatRelativeDay(slot.startsAt, nowIso);
  const dayLabel = day === "Today" || day === "Tomorrow" ? day.toLowerCase() : day;
  return `${dayLabel} at ${formatTime(slot.startsAt)}`;
}

/** The open slot closest in time to the one that was lost (later wins ties). */
export function nearestOpenSlot(
  slots: readonly AppointmentSlot[],
  lost: AppointmentSlot | null,
): AppointmentSlot | null {
  const open = slots.filter((s) => s.available);
  if (!lost) return open[0] ?? null;
  const target = Date.parse(lost.startsAt);
  let best: AppointmentSlot | null = null;
  let bestDistance = Infinity;
  for (const candidate of open) {
    const distance = Math.abs(Date.parse(candidate.startsAt) - target);
    if (
      distance < bestDistance ||
      (distance === bestDistance && Date.parse(candidate.startsAt) > target)
    ) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
}
