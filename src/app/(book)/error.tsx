"use client";

import { buttonClass } from "@/components/ui/button";

export default function BookError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main id="main" className="mx-auto w-full max-w-2xl px-5 py-16 sm:px-8">
      <div role="alert">
        <h1 className="text-2xl font-extrabold tracking-[-0.03em]">
          We couldn&apos;t load open times
        </h1>
        <p className="text-muted mt-3 text-lg">
          Something went wrong on our side. Nothing has been booked. Try again in a moment.
        </p>
      </div>
      <button type="button" onClick={() => retry()} className={buttonClass("primary", "mt-6")}>
        Try again
      </button>
    </main>
  );
}
