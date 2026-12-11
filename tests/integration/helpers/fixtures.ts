import { SERVICE_CATALOG } from "@/backend/domain/service-catalog";
import type { PrismaClient } from "@/backend/db/create-client";

const MINUTE = 60_000;

/** An isolated time window so test files never touch each other's rows. */
export function timeWindow(start: string) {
  const base = new Date(start);
  const at = (minutes: number) => new Date(base.getTime() + minutes * MINUTE);
  return { at, range: { gte: base, lt: at(7 * 24 * 60) } };
}

export async function ensureServices(prisma: PrismaClient): Promise<void> {
  for (const { id, name, summary, feeInPaise, durationMinutes } of SERVICE_CATALOG) {
    await prisma.service.upsert({
      where: { id },
      create: { id, name, summary, feeInPaise, durationMinutes },
      update: { name, summary, feeInPaise, durationMinutes },
    });
  }
}

export function createSlot(prisma: PrismaClient, startsAt: Date) {
  return prisma.appointment.create({
    data: { startsAt, endsAt: new Date(startsAt.getTime() + 30 * MINUTE) },
  });
}

/** Removes idempotency records, bookings and slots whose slot starts in `range`. */
export async function cleanupWindow(
  prisma: PrismaClient,
  range: { gte: Date; lt: Date },
): Promise<void> {
  const inWindow = { appointment: { startsAt: range } };
  await prisma.bookingRequest.deleteMany({ where: { booking: inWindow } });
  await prisma.booking.deleteMany({ where: inWindow });
  await prisma.appointment.deleteMany({ where: { startsAt: range } });
}
