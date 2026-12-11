import Link from "next/link";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main id="main" className="mx-auto w-full max-w-2xl px-5 py-16 sm:px-8">
      <h1 className="text-2xl font-extrabold tracking-[-0.03em]">There&apos;s nothing here</h1>
      <p className="text-muted mt-3 text-lg">The page you asked for doesn&apos;t exist.</p>
      <Link href="/" className={buttonClass("secondary", "mt-6")}>
        Book a diagnosis
      </Link>
    </main>
  );
}
