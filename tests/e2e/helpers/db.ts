import "dotenv/config";
import { createPrismaClient, type PrismaClient } from "../../../src/backend/db/create-client";
import { seedDatabase } from "../../../src/backend/db/seed";
import { getTestDatabaseUrl } from "../../integration/helpers/test-db";

/**
 * E2E runs the app against the dedicated test database (never the dev one)
 * and resets the bookable window before each test: wipe bookings and slots
 * from yesterday through the next week, then reseed the standard six slots.
 * Integration tests use far-future windows, so they are unaffected.
 */
let client: PrismaClient | undefined;

function db(): PrismaClient {
  client ??= createPrismaClient(getTestDatabaseUrl());
  return client;
}

export async function resetBookableWindow(): Promise<void> {
  const now = Date.now();
  const range = { gte: new Date(now - 86_400_000), lt: new Date(now + 8 * 86_400_000) };
  const prisma = db();
  await prisma.bookingRequest.deleteMany({
    where: { booking: { appointment: { startsAt: range } } },
  });
  await prisma.booking.deleteMany({ where: { appointment: { startsAt: range } } });
  await prisma.appointment.deleteMany({ where: { startsAt: range } });
  await seedDatabase(prisma, new Date(now));
}

/** Books every open slot except `keep` directly in the database. */
export async function fillAllSlotsExcept(keep: number): Promise<void> {
  const prisma = db();
  const open = await prisma.appointment.findMany({
    where: { startsAt: { gt: new Date() }, bookings: { none: { status: "CONFIRMED" } } },
    orderBy: { startsAt: "asc" },
  });
  for (const [index, slot] of open.slice(keep).entries()) {
    await prisma.booking.create({
      data: {
        appointmentId: slot.id,
        serviceId: "phone-diagnosis",
        reference: `FW-E2E${index}-FILL`,
        customerName: "Filler Fictional",
        customerEmail: "filler@example.test",
        feeInPaise: 29_900,
        durationMinutes: 30,
        tokenHash: `e2e-filler-${slot.id}`,
      },
    });
  }
}

async function disconnect(): Promise<void> {
  await client?.$disconnect();
  client = undefined;
}

// CLI entry: Playwright loads specs as CommonJS and can't import the ESM-only
// generated Prisma client, so fixtures run this file through tsx instead.
//   tsx tests/e2e/helpers/db.ts reset
//   tsx tests/e2e/helpers/db.ts fill-except <openSlotsToKeep>
async function main(): Promise<void> {
  const [command, arg] = process.argv.slice(2);
  try {
    if (command === "reset") await resetBookableWindow();
    else if (command === "fill-except") await fillAllSlotsExcept(Number(arg ?? "0"));
    else throw new Error(`Unknown command: ${command ?? "(none)"}`);
  } finally {
    await disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("E2E database helper failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
