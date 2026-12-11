import { Check } from "lucide-react";
import { Fragment } from "react";

const STEPS = ["Service & time", "Your details", "Confirm"] as const;

/** The flow really is a sequence, so the steps are numbered and joined by a line. */
export function StepProgress({ current }: { current: 0 | 1 | 2 }) {
  return (
    <nav aria-label="Booking progress">
      <ol className="flex items-start">
        {STEPS.map((label, index) => {
          const state = index < current ? "done" : index === current ? "current" : "todo";
          return (
            <Fragment key={label}>
              {index > 0 ? (
                <li
                  aria-hidden="true"
                  className={`mt-4 h-0.5 flex-1 rounded-full ${index <= current ? "bg-mat" : "bg-line"}`}
                />
              ) : null}
              <li
                aria-current={state === "current" ? "step" : undefined}
                className="flex w-24 shrink-0 flex-col items-center gap-1.5 text-center sm:w-32"
              >
                <span
                  aria-hidden="true"
                  className={`tabular flex size-8 items-center justify-center rounded-full text-sm font-bold ${
                    state === "todo"
                      ? "border-line-strong bg-paper text-muted border-2"
                      : "bg-mat text-paper"
                  }`}
                >
                  {state === "done" ? <Check strokeWidth={3} className="size-4" /> : index + 1}
                </span>
                <span
                  className={`text-xs sm:text-sm ${state === "current" ? "font-bold" : "text-muted"}`}
                >
                  {label}
                </span>
                {state === "done" ? <span className="sr-only">(done)</span> : null}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
