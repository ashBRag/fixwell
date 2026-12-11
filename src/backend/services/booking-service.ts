import { canCancelBooking, isAppointmentBookable } from "@/backend/domain/booking-rules";
import { findAppointmentById } from "@/backend/repositories/appointment-repository";
import {
  cancelFutureConfirmedBooking,
  claimIdempotencyKey,
  completeBookingRequest,
  findBookingById,
  findBookingByTokenHash,
  findBookingRequest,
  insertBooking,
  isSlotTakenError,
  type BookingRecord,
} from "@/backend/repositories/booking-repository";
import { findServiceById } from "@/backend/repositories/catalog-repository";
import { deriveIdempotencyMaterial } from "@/backend/security/idempotency";
import {
  generateBookingReference,
  generateManagementToken,
  hashManagementToken,
} from "@/backend/security/tokens";
import type { CreateBookingBody } from "@/backend/validation/booking";
import { defaultDeps, type ServiceDeps } from "./deps";

// --- Views ---------------------------------------------------------------------

/** Booking details without customer PII (returned on creation). */
export interface BookingSummary {
  readonly reference: string;
  readonly status: "CONFIRMED" | "CANCELLED";
  readonly service: { readonly id: string; readonly name: string };
  readonly feeInPaise: number;
  readonly currency: "INR";
  readonly durationMinutes: number;
  readonly appointment: { readonly startsAt: Date; readonly endsAt: Date };
  readonly createdAt: Date;
  readonly cancelledAt: Date | null;
  /** Server-decided: whether the holder of the private link may cancel now. */
  readonly canCancel: boolean;
}

/** Full view for the holder of the private link only. */
export interface PrivateBookingView extends BookingSummary {
  readonly customer: { readonly name: string; readonly email: string };
}

function toSummary(record: BookingRecord, now: Date): BookingSummary {
  return {
    reference: record.reference,
    status: record.status,
    service: record.service,
    feeInPaise: record.feeInPaise,
    currency: "INR",
    durationMinutes: record.durationMinutes,
    appointment: record.appointment,
    createdAt: record.createdAt,
    cancelledAt: record.cancelledAt,
    canCancel: canCancelBooking(
      { status: record.status, startsAt: record.appointment.startsAt },
      now,
    ),
  };
}

function toPrivateView(record: BookingRecord, now: Date): PrivateBookingView {
  return {
    ...toSummary(record, now),
    customer: { name: record.customerName, email: record.customerEmail },
  };
}

// --- Create --------------------------------------------------------------------

type CreateRejection =
  | "service_unavailable"
  | "appointment_not_found"
  | "appointment_not_bookable"
  | "slot_taken"
  | "idempotency_key_reused";

export type CreateBookingOutcome =
  | {
      readonly kind: "created" | "replayed";
      readonly booking: BookingSummary;
      readonly managementToken: string;
    }
  | { readonly kind: CreateRejection };

/** Thrown inside the transaction to roll back the idempotency claim. */
class RejectedAttempt extends Error {
  constructor(readonly kind: CreateRejection) {
    super(kind);
    this.name = "RejectedAttempt";
  }
}

/**
 * Books a slot exactly once per idempotency key.
 *
 * One transaction: claim key → validate service and slot → insert booking →
 * store the outcome. Any failure rolls the whole thing back, so only
 * successful bookings are remembered and a failed attempt can be retried.
 * - Same key, same request, already committed: replays the stored outcome
 *   (same booking, same private link) without writing.
 * - Same key, same request, still in flight: the claim blocks on the key's
 *   primary key until the first transaction ends, then replays.
 * - Same key, different request: rejected.
 * - Two different requests for one slot: the partial unique index lets
 *   exactly one commit; the other gets `slot_taken`.
 */
export async function createBooking(
  input: CreateBookingBody,
  idempotencyKey: string,
  deps: ServiceDeps = defaultDeps(),
): Promise<CreateBookingOutcome> {
  const now = deps.now();
  const material = deriveIdempotencyMaterial(idempotencyKey);
  const requestHash = material.requestHash(
    JSON.stringify([input.serviceId, input.appointmentId, input.name, input.email]),
  );

  try {
    return await deps.prisma.$transaction(async (tx): Promise<CreateBookingOutcome> => {
      if (!(await claimIdempotencyKey(tx, material.keyHash, requestHash))) {
        const existing = await findBookingRequest(tx, material.keyHash);
        if (!existing) throw new Error("Idempotency record missing after conflict");
        if (existing.requestHash !== requestHash) return { kind: "idempotency_key_reused" };
        if (!existing.bookingId || !existing.sealedToken) {
          throw new Error("Idempotency record committed without an outcome");
        }
        const booking = await findBookingById(tx, existing.bookingId);
        const managementToken = material.openToken(existing.sealedToken);
        if (!booking || !managementToken) throw new Error("Stored booking outcome is unreadable");
        return { kind: "replayed", booking: toSummary(booking, now), managementToken };
      }

      const service = await findServiceById(tx, input.serviceId);
      if (!service) throw new RejectedAttempt("service_unavailable");
      const appointment = await findAppointmentById(tx, input.appointmentId);
      if (!appointment) throw new RejectedAttempt("appointment_not_found");
      if (!isAppointmentBookable(appointment.startsAt, now)) {
        throw new RejectedAttempt("appointment_not_bookable");
      }

      const managementToken = generateManagementToken();
      const booking = await insertBooking(tx, {
        appointmentId: appointment.id,
        serviceId: service.id,
        reference: generateBookingReference(),
        customerName: input.name,
        customerEmail: input.email,
        // Server-owned values from the catalog, never from the request.
        feeInPaise: service.feeInPaise,
        durationMinutes: service.durationMinutes,
        tokenHash: hashManagementToken(managementToken),
      });
      await completeBookingRequest(tx, material.keyHash, {
        bookingId: booking.id,
        sealedToken: material.sealToken(managementToken),
      });
      return { kind: "created", booking: toSummary(booking, now), managementToken };
    });
  } catch (error) {
    if (error instanceof RejectedAttempt) return { kind: error.kind };
    if (isSlotTakenError(error)) return { kind: "slot_taken" };
    throw error;
  }
}

// --- Read and cancel by private token ------------------------------------------

export type GetBookingOutcome =
  { readonly kind: "found"; readonly booking: PrivateBookingView } | { readonly kind: "not_found" };

/** Looks up by token hash only; booking ids and references never grant access. */
export async function getBookingByToken(
  token: string,
  deps: ServiceDeps = defaultDeps(),
): Promise<GetBookingOutcome> {
  const record = await findBookingByTokenHash(deps.prisma, hashManagementToken(token));
  return record
    ? { kind: "found", booking: toPrivateView(record, deps.now()) }
    : { kind: "not_found" };
}

export type CancelBookingOutcome =
  | { readonly kind: "cancelled" | "already_cancelled"; readonly booking: PrivateBookingView }
  | { readonly kind: "not_cancellable"; readonly booking: PrivateBookingView }
  | { readonly kind: "not_found" };

/**
 * Cancels a future confirmed booking immediately and free of charge, which
 * releases the slot (the partial unique index only covers CONFIRMED rows).
 * Retrying a cancellation is safe and reports `already_cancelled`.
 */
export async function cancelBookingByToken(
  token: string,
  deps: ServiceDeps = defaultDeps(),
): Promise<CancelBookingOutcome> {
  const now = deps.now();
  const tokenHash = hashManagementToken(token);
  const cancelled = await cancelFutureConfirmedBooking(deps.prisma, tokenHash, now);
  const record = await findBookingByTokenHash(deps.prisma, tokenHash);
  if (!record) return { kind: "not_found" };

  const booking = toPrivateView(record, now);
  if (cancelled) return { kind: "cancelled", booking };
  if (record.status === "CANCELLED") return { kind: "already_cancelled", booking };
  return { kind: "not_cancellable", booking };
}
