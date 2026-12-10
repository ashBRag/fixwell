import { randomBytes } from "node:crypto";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createTestPrisma } from "./helpers/test-db";

/**
 * Proves the integrity rules live in PostgreSQL itself (not app code):
 * no overlapping slots, and at most one CONFIRMED booking per slot.
 */
const prisma = createTestPrisma();
const BASE = new Date("2032-01-05T04:30:00Z"); // far future, isolated window
const at = (minutesFromBase: number) => new Date(BASE.getTime() + minutesFromBase * 60_000);
const window = { gte: at(-60), lte: at(24 * 60) };

async function cleanup(): Promise<void> {
  await prisma.booking.deleteMany({ where: { appointment: { startsAt: window } } });
  await prisma.appointment.deleteMany({ where: { startsAt: window } });
}

function bookingFor(appointmentId: string) {
  return {
    appointmentId,
    serviceId: "phone-diagnosis",
    reference: `T-${randomBytes(6).toString("hex")}`,
    customerName: "Test Customer",
    customerEmail: "test.customer@example.test",
    feeInPaise: 29_900,
    durationMinutes: 30,
    tokenHash: randomBytes(32).toString("hex"),
  };
}

beforeAll(async () => {
  await cleanup();
  await prisma.service.upsert({
    where: { id: "phone-diagnosis" },
    create: {
      id: "phone-diagnosis",
      name: "Phone diagnosis",
      summary: "test",
      feeInPaise: 29_900,
      durationMinutes: 30,
    },
    update: {},
  });
});
afterEach(cleanup);
afterAll(() => prisma.$disconnect());

describe("appointment_no_overlap exclusion constraint", () => {
  it("rejects a slot that overlaps an existing slot", async () => {
    await prisma.appointment.create({ data: { startsAt: at(0), endsAt: at(30) } });
    await expect(
      prisma.appointment.create({ data: { startsAt: at(15), endsAt: at(45) } }),
    ).rejects.toThrow();
    expect(await prisma.appointment.count({ where: { startsAt: window } })).toBe(1);
  });

  it("allows back-to-back slots (half-open ranges)", async () => {
    await prisma.appointment.create({ data: { startsAt: at(0), endsAt: at(30) } });
    await expect(
      prisma.appointment.create({ data: { startsAt: at(30), endsAt: at(60) } }),
    ).resolves.toBeDefined();
  });

  it("rejects a slot that ends before it starts", async () => {
    await expect(
      prisma.appointment.create({ data: { startsAt: at(30), endsAt: at(0) } }),
    ).rejects.toThrow();
  });
});

describe("booking_one_confirmed_per_appointment partial unique index", () => {
  it("rejects a second CONFIRMED booking for the same slot with a unique violation", async () => {
    const slot = await prisma.appointment.create({ data: { startsAt: at(0), endsAt: at(30) } });
    await prisma.booking.create({ data: bookingFor(slot.id) });

    await expect(prisma.booking.create({ data: bookingFor(slot.id) })).rejects.toMatchObject({
      code: "P2002",
    });
    expect(
      await prisma.booking.count({ where: { appointmentId: slot.id, status: "CONFIRMED" } }),
    ).toBe(1);
  });

  it("frees the slot once the existing booking is cancelled", async () => {
    const slot = await prisma.appointment.create({ data: { startsAt: at(0), endsAt: at(30) } });
    const first = await prisma.booking.create({ data: bookingFor(slot.id) });
    await prisma.booking.update({
      where: { id: first.id },
      data: { status: "CANCELLED", cancelledAt: new Date() },
    });

    await expect(prisma.booking.create({ data: bookingFor(slot.id) })).resolves.toBeDefined();
    expect(await prisma.booking.count({ where: { appointmentId: slot.id } })).toBe(2);
  });

  it("rejects a cancelled booking without a cancellation time", async () => {
    const slot = await prisma.appointment.create({ data: { startsAt: at(0), endsAt: at(30) } });
    await expect(
      prisma.booking.create({ data: { ...bookingFor(slot.id), status: "CANCELLED" } }),
    ).rejects.toThrow();
  });
});
