import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createBooking, cancelBookingByToken } from "@/backend/services/booking-service";
import type { ServiceDeps } from "@/backend/services/deps";
import type { CreateBookingBody } from "@/backend/validation/booking";
import { cleanupWindow, createSlot, ensureServices, timeWindow } from "./helpers/fixtures";
import { createTestPrisma } from "./helpers/test-db";

/**
 * The critical invariant, exercised against real PostgreSQL through separate
 * Prisma clients (independent connection pools), never mocks:
 * concurrent requests for one slot yield exactly one confirmed booking.
 */
const clientA = createTestPrisma();
const clientB = createTestPrisma();
const { at, range } = timeWindow("2033-02-01T03:30:00Z");
const NOW = at(-24 * 60); // frozen clock one day before the window
const depsA: ServiceDeps = { prisma: clientA, now: () => NOW };
const depsB: ServiceDeps = { prisma: clientB, now: () => NOW };

function request(appointmentId: string, who: string): CreateBookingBody {
  return {
    serviceId: who === "Ravi" ? "laptop-diagnosis" : "phone-diagnosis",
    appointmentId,
    name: `${who} Fictional`,
    email: `${who.toLowerCase()}@example.test`,
  };
}

async function confirmedOverlapping(startsAt: Date, endsAt: Date): Promise<number> {
  return clientA.booking.count({
    where: {
      status: "CONFIRMED",
      appointment: { startsAt: { lt: endsAt }, endsAt: { gt: startsAt } },
    },
  });
}

beforeAll(async () => {
  await ensureServices(clientA);
  await cleanupWindow(clientA, range);
});
afterEach(() => cleanupWindow(clientA, range));
afterAll(async () => {
  await Promise.all([clientA.$disconnect(), clientB.$disconnect()]);
});

describe("two customers racing for the same final slot", () => {
  it("confirms exactly one and gives the other a slot_taken conflict, every round", async () => {
    const ROUNDS = 20;
    for (let round = 0; round < ROUNDS; round += 1) {
      const slot = await createSlot(clientA, at(round * 30));
      const [first, second] = await Promise.all([
        createBooking(request(slot.id, "Asha"), randomUUID(), depsA),
        createBooking(request(slot.id, "Ravi"), randomUUID(), depsB),
      ]);

      expect([first.kind, second.kind].sort()).toEqual(["created", "slot_taken"]);
      expect(await confirmedOverlapping(slot.startsAt, slot.endsAt)).toBe(1);
      expect(await clientA.booking.count({ where: { appointmentId: slot.id } })).toBe(1);
    }
    // The losers left no idempotency record behind.
    expect(
      await clientA.bookingRequest.count({
        where: { booking: { appointment: { startsAt: range } } },
      }),
    ).toBe(ROUNDS);
  });
});

describe("retried and double-clicked submissions (same Idempotency-Key)", () => {
  it("concurrent duplicates create one booking and both get the same private link", async () => {
    const slot = await createSlot(clientA, at(0));
    const key = randomUUID();
    const body = request(slot.id, "Asha");

    const [first, second] = await Promise.all([
      createBooking(body, key, depsA),
      createBooking(body, key, depsB),
    ]);

    expect([first.kind, second.kind].sort()).toEqual(["created", "replayed"]);
    if (!("booking" in first) || !("booking" in second)) throw new Error("expected bookings");
    expect(second.booking.reference).toBe(first.booking.reference);
    expect(second.managementToken).toBe(first.managementToken);
    expect(await clientA.booking.count({ where: { appointmentId: slot.id } })).toBe(1);
  });

  it("a later retry from a fresh connection replays the original outcome", async () => {
    const slot = await createSlot(clientA, at(0));
    const key = randomUUID();
    const body = request(slot.id, "Asha");
    const original = await createBooking(body, key, depsA);

    const fresh = createTestPrisma();
    try {
      const retry = await createBooking(body, key, { prisma: fresh, now: () => NOW });
      expect(retry.kind).toBe("replayed");
      if (!("booking" in original) || !("booking" in retry)) throw new Error("expected bookings");
      expect(retry.booking.reference).toBe(original.booking.reference);
      expect(retry.managementToken).toBe(original.managementToken);
    } finally {
      await fresh.$disconnect();
    }
    expect(await clientA.booking.count({ where: { appointmentId: slot.id } })).toBe(1);
  });

  it("rejects reuse of a key for a different request and writes nothing", async () => {
    const slotA = await createSlot(clientA, at(0));
    const slotB = await createSlot(clientA, at(60));
    const key = randomUUID();
    await createBooking(request(slotA.id, "Asha"), key, depsA);

    const reused = await createBooking(request(slotB.id, "Asha"), key, depsA);
    expect(reused.kind).toBe("idempotency_key_reused");
    expect(await clientA.booking.count({ where: { appointmentId: slotB.id } })).toBe(0);
  });

  it("does not remember failures: a losing key can succeed once the slot is free", async () => {
    const slot = await createSlot(clientA, at(0));
    const winner = await createBooking(request(slot.id, "Asha"), randomUUID(), depsA);
    const loserKey = randomUUID();
    const loserBody = request(slot.id, "Ravi");
    expect((await createBooking(loserBody, loserKey, depsB)).kind).toBe("slot_taken");

    if (!("managementToken" in winner)) throw new Error("expected a booking");
    expect((await cancelBookingByToken(winner.managementToken, depsA)).kind).toBe("cancelled");
    expect((await createBooking(loserBody, loserKey, depsB)).kind).toBe("created");
    expect(await confirmedOverlapping(slot.startsAt, slot.endsAt)).toBe(1);
  });
});

describe("cancellation racing a new booking", () => {
  it("cancelling twice concurrently cancels once and keeps the row consistent", async () => {
    const slot = await createSlot(clientA, at(0));
    const created = await createBooking(request(slot.id, "Asha"), randomUUID(), depsA);
    if (!("managementToken" in created)) throw new Error("expected a booking");

    const outcomes = await Promise.all([
      cancelBookingByToken(created.managementToken, depsA),
      cancelBookingByToken(created.managementToken, depsB),
    ]);
    expect(outcomes.map((o) => o.kind).sort()).toEqual(["already_cancelled", "cancelled"]);
    expect(await confirmedOverlapping(slot.startsAt, slot.endsAt)).toBe(0);
  });
});
