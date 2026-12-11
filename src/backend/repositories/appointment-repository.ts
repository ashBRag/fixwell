import type { DbClient } from "@/backend/db/create-client";

/**
 * Future appointments, each with whether it currently holds a confirmed
 * booking. Selects only the booking id, so no customer data is read.
 */
export async function listFutureAppointments(db: DbClient, now: Date) {
  const rows = await db.appointment.findMany({
    where: { startsAt: { gt: now } },
    orderBy: { startsAt: "asc" },
    select: {
      id: true,
      startsAt: true,
      endsAt: true,
      bookings: { where: { status: "CONFIRMED" }, select: { id: true }, take: 1 },
    },
  });
  return rows.map(({ bookings, ...slot }) => ({ ...slot, available: bookings.length === 0 }));
}

export function findAppointmentById(db: DbClient, id: string) {
  return db.appointment.findUnique({
    where: { id },
    select: { id: true, startsAt: true, endsAt: true },
  });
}
