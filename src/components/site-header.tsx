import Link from "next/link";

/** Wordmark: a small tag shape (the brand's one object) beside the name. */
export function SiteHeader() {
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 pt-5 sm:px-8 sm:pt-7">
      <Link href="/" className="group inline-flex items-center gap-2.5 rounded-md">
        <svg aria-hidden="true" viewBox="0 0 28 20" className="text-mat h-5 w-7">
          <path
            d="M2 3a2 2 0 0 1 2-2h15.2a2 2 0 0 1 1.5.7l5.6 7.3a2 2 0 0 1 0 2.4l-5.6 7.3a2 2 0 0 1-1.5.7H4a2 2 0 0 1-2-2Z"
            fill="currentColor"
          />
          <circle cx="20.5" cy="10" r="2.2" fill="var(--color-bench)" />
        </svg>
        <span className="text-lg font-extrabold tracking-[-0.02em]">Fixwell</span>
      </Link>
      <p className="text-muted text-sm">Phone &amp; laptop diagnosis</p>
    </header>
  );
}
