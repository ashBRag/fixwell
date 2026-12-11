"use client";

import { Check, Copy, Link2 } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { COPIED_RESET_MS } from "@/components/ui/copy-button";
import { copyText } from "@/lib/clipboard";

/**
 * The private link and a one-tap copy. The link is the only key to this
 * booking (we don't email it), so saving it is the most important next step
 * and it gets the most direct control.
 */
export function PrivateLink({ token }: { token: string }) {
  const path = `/bookings/${token}`;
  // The server doesn't know which host the visitor used; the browser does.
  const origin = useSyncExternalStore(
    noopSubscribe,
    () => window.location.origin,
    () => "",
  );
  const [copyState, setCopyState] = useState<"idle" | "copied" | "manual">("idle");
  const inputRef = useRef<HTMLInputElement>(null);

  // The tick is brief, so the button reads as "copy" again for the next tap.
  useEffect(() => {
    if (copyState !== "copied") return;
    const timer = setTimeout(() => setCopyState("idle"), COPIED_RESET_MS);
    return () => clearTimeout(timer);
  }, [copyState]);

  useEffect(() => {
    // Drop "?new=1" so a copied address bar shows the plain private link.
    if (window.location.search) window.history.replaceState(window.history.state, "", path);
  }, [path]);

  const url = `${origin}${path}`;

  async function copy() {
    if (await copyText(url)) {
      setCopyState("copied");
      return;
    }
    // Every copy route was blocked: select the link so it can be copied by hand.
    inputRef.current?.select();
    setCopyState("manual");
  }

  return (
    <section className="bg-mat-wash rounded-xl p-4 sm:p-5">
      <div className="flex gap-3">
        <Link2 aria-hidden="true" className="text-mat mt-0.5 size-6 shrink-0" />
        <div className="min-w-0">
          <label htmlFor="private-link" className="text-lg font-extrabold">
            Your private link
          </label>
          <p id="private-link-note" className="text-muted text-sm">
            Anyone with this link can manage this booking.
          </p>
        </div>
      </div>
      <div className="relative mt-3">
        <input
          ref={inputRef}
          id="private-link"
          readOnly
          value={url}
          aria-describedby="private-link-note copy-status"
          onFocus={(event) => event.currentTarget.select()}
          className="border-line bg-paper text-ink focus-visible:border-ink min-h-12 w-full min-w-0 truncate rounded-lg border-2 pr-12 pl-3 text-sm outline-none"
        />
        <button
          type="button"
          onClick={() => void copy()}
          aria-label="Copy link"
          className="text-mat hover:bg-mat-wash absolute top-1/2 right-1 flex size-10 -translate-y-1/2 items-center justify-center rounded-md transition-colors"
        >
          {copyState === "copied" ? (
            <Check aria-hidden="true" strokeWidth={3} className="size-5" />
          ) : (
            <Copy aria-hidden="true" className="size-5" />
          )}
        </button>
      </div>
      {/* Always in the DOM so screen readers announce changes. A successful copy
          shows only the tick on the button; only the fallback is shown as text. */}
      <p
        id="copy-status"
        role="status"
        className={copyState === "manual" ? "mt-2 text-sm font-bold" : "sr-only"}
      >
        {copyState === "copied"
          ? "Link copied."
          : copyState === "manual"
            ? "Couldn't copy automatically. The link is selected, so copy it from there."
            : ""}
      </p>
    </section>
  );
}

function noopSubscribe(): () => void {
  return () => undefined;
}
