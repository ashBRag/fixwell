import { z } from "zod";
import type { DbClient } from "@/backend/db/create-client";

/** The fields a private booking view needs; joined service and slot. */
const bookingSelect = {
  id: true,
  reference: true,
  status: true,
  customerName: true,
  customerEmail: true,
  feeInPaise: true,
  durationMinutes: true,
  createdAt: true,
  cancelledAt: true,
  service: { select: { id: true, name: true } },
  appointment: { select: { startsAt: true, endsAt: true } },
} as const;

export type BookingRecord = NonNullable<Awaited<ReturnType<typeof findBookingById>>>;

export interface NewBooking {
  readonly appointmentId: string;
  readonly serviceId: string;
  readonly reference: string;
  readonly customerName: string;
  readonly customerEmail: string;
  readonly feeInPaise: number;
  readonly durationMinutes: number;
  readonly tokenHash: string;
}

/**
 * Inserts a CONFIRMED booking. PostgreSQL's partial unique index
 * `booking_one_confirmed_per_appointment` makes this the race arbiter: of
 * concurrent inserts for one slot exactly one commits. Detect the loser with
 * {@link isSlotTakenError}.
 */
export function insertBooking(db: DbClient, data: NewBooking) {
  return db.booking.create({ data, select: bookingSelect });
}

export function findBookingById(db: DbClient, id: string) {
  return db.booking.findUnique({ where: { id }, select: bookingSelect });
}

export function findBookingByTokenHash(db: DbClient, tokenHash: string) {
  return db.booking.findUnique({ where: { tokenHash }, select: bookingSelect });
}

/**
 * Atomically cancels the booking if it is still CONFIRMED and its slot has
 * not started. Returns true when this call performed the cancellation.
 */
export async function cancelFutureConfirmedBooking(
  db: DbClient,
  tokenHash: string,
  now: Date,
): Promise<boolean> {
  const { count } = await db.booking.updateMany({
    where: { tokenHash, status: "CONFIRMED", appointment: { is: { startsAt: { gt: now } } } },
    data: { status: "CANCELLED", cancelledAt: now },
  });
  return count === 1;
}

// --- Idempotency records -----------------------------------------------------

/**
 * Claims an idempotency key with INSERT … ON CONFLICT DO NOTHING. If another
 * transaction holds the same key uncommitted, PostgreSQL blocks here until it
 * finishes, so concurrent duplicates serialise on the key. Returns false when
 * the key already exists.
 */
export async function claimIdempotencyKey(
  db: DbClient,
  keyHash: string,
  requestHash: string,
): Promise<boolean> {
  const { count } = await db.bookingRequest.createMany({
    data: [{ keyHash, requestHash }],
    skipDuplicates: true,
  });
  return count === 1;
}

export function findBookingRequest(db: DbClient, keyHash: string) {
  return db.bookingRequest.findUnique({
    where: { keyHash },
    select: { requestHash: true, bookingId: true, sealedToken: true },
  });
}

export async function completeBookingRequest(
  db: DbClient,
  keyHash: string,
  outcome: { bookingId: string; sealedToken: string },
): Promise<void> {
  await db.bookingRequest.update({ where: { keyHash }, data: outcome });
}

// --- Error classification ------------------------------------------------------

const SLOT_INDEX = "booking_one_confirmed_per_appointment";

const uniqueViolationSchema = z.object({
  code: z.literal("P2002"),
  meta: z.object({
    driverAdapterError: z.object({
      cause: z.object({ constraint: z.object({ index: z.string() }) }),
    }),
  }),
});

/** True only for a unique violation on the one-confirmed-booking-per-slot index. */
export function isSlotTakenError(error: unknown): boolean {
  const parsed = uniqueViolationSchema.safeParse(error);
  return (
    parsed.success && parsed.data.meta.driverAdapterError.cause.constraint.index === SLOT_INDEX
  );
}
