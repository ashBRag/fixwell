import Link from "next/link";
import { connection } from "next/server";
import { BookingFlow } from "@/components/booking/booking-flow";
import { getUpcomingAppointments } from "@/backend/services/availability-service";
import { getServiceOfferings } from "@/backend/services/catalog-service";
import { buttonClass } from "@/components/ui/button";

/** Services and open times render on the server, so they are visible on first paint. */
export default async function BookPage() {
  await connection(); // per-request: availability must never be prerendered
  const [services, slots] = await Promise.all([getServiceOfferings(), getUpcomingAppointments()]);

  if (services.length === 0) {
    return (
      <main id="main" className="mx-auto w-full max-w-2xl px-5 py-16 sm:px-8">
        <h1 className="text-2xl font-extrabold tracking-[-0.03em]">Booking is closed right now</h1>
        <p className="text-muted mt-3 text-lg">
          No services are set up yet. Please try again later.
        </p>
        <Link href="/" className={buttonClass("secondary", "mt-6")}>
          Try again
        </Link>
      </main>
    );
  }

  return (
    <BookingFlow
      services={services}
      initialSlots={slots.map((slot) => ({
        id: slot.id,
        startsAt: slot.startsAt.toISOString(),
        endsAt: slot.endsAt.toISOString(),
        available: slot.available,
      }))}
      nowIso={new Date().toISOString()}
    />
  );
}
