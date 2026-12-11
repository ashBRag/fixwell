import Link from "next/link";
import { buttonClass } from "@/components/ui/button";

/** Same answer for unknown, malformed and mistyped links; reveals nothing. */
export default function BookingNotFound() {
  return (
    <main id="main" className="mx-auto w-full max-w-2xl px-5 py-16 sm:px-8">
      <h1 className="text-2xl font-extrabold tracking-[-0.03em]">
        This booking link doesn&apos;t work
      </h1>
      <p className="text-muted mt-3 text-lg">
        Check that you copied the whole link: it&apos;s long, and easy to cut short when pasting. If
        you have your booking reference, the shop can find it for you.
      </p>
      <Link href="/" className={buttonClass("secondary", "mt-6")}>
        Book a diagnosis
      </Link>
    </main>
  );
}
