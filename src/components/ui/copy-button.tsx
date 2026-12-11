"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";

/** How long the tick shows before the button goes back to its copy icon. */
export const COPIED_RESET_MS = 2000;

/**
 * Icon-only copy button. `label` names it for screen readers ("Copy reference");
 * the result is announced through `onResult`, or by the button's own name.
 */
export function CopyButton({
  text,
  label,
  className = "",
  onResult,
}: {
  text: string;
  label: string;
  className?: string;
  onResult?: (copied: boolean) => void;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_RESET_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onResult?.(true);
    } catch {
      // Clipboard blocked (permissions, insecure context): the caller can
      // fall back, e.g. by selecting the text.
      setCopied(false);
      onResult?.(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void copy()}
      aria-label={copied ? `${label}: copied` : label}
      className={`inline-flex size-10 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-black/5 ${className}`}
    >
      {copied ? (
        <Check aria-hidden="true" strokeWidth={3} className="size-5" />
      ) : (
        <Copy aria-hidden="true" className="size-5" />
      )}
    </button>
  );
}
