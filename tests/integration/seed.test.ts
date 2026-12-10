import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { seedDatabase } from "@/backend/db/seed";
import { buildSeedAppointmentSlots } from "@/backend/domain/seed-schedule";
import { SERVICE_CATALOG } from "@/backend/domain/service-catalog";
import { createTestPrisma } from "./helpers/test-db";

// Far-future fixed clock so these rows never collide with other tests' data.
const NOW = new Date("2031-05-10T06:00:00Z");
const prisma = createTestPrisma();
const slots = buildSeedAppointmentSlots(NOW);
const window = { gte: slots[0]!.startsAt, lte: slots[slots.length - 1]!.startsAt };

async function cleanup(): Promise<void> {
  await prisma.appointment.deleteMany({ where: { startsAt: window } });
}

beforeAll(cleanup);
afterAll(async () => {
  await cleanup();
  await prisma.$disconnect();
});

describe("seedDatabase", () => {
  it("is repeatable: a second run creates no duplicate services or appointments", async () => {
    const first = await seedDatabase(prisma, NOW);
    const second = await seedDatabase(prisma, NOW);

    expect(first.appointmentsCreated).toBe(6);
    expect(second.appointmentsCreated).toBe(0);
    expect(await prisma.appointment.count({ where: { startsAt: window } })).toBe(6);
    expect(
      await prisma.service.count({ where: { id: { in: SERVICE_CATALOG.map((s) => s.id) } } }),
    ).toBe(2);
  });

  it("stores the server-owned fee and duration for each service", async () => {
    const services = await prisma.service.findMany({ orderBy: { feeInPaise: "asc" } });
    expect(
      services.map(({ id, feeInPaise, durationMinutes }) => ({ id, feeInPaise, durationMinutes })),
    ).toEqual(
      expect.arrayContaining([
        { id: "phone-diagnosis", feeInPaise: 29_900, durationMinutes: 30 },
        { id: "laptop-diagnosis", feeInPaise: 49_900, durationMinutes: 30 },
      ]),
    );
  });

  it("persists the exact seeded instants", async () => {
    const stored = await prisma.appointment.findMany({
      where: { startsAt: window },
      orderBy: { startsAt: "asc" },
    });
    expect(stored.map((a) => a.startsAt.toISOString())).toEqual(
      slots.map((s) => s.startsAt.toISOString()),
    );
  });
});
