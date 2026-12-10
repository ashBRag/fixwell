import { buildSeedAppointmentSlots } from "@/backend/domain/seed-schedule";
import { SERVICE_CATALOG } from "@/backend/domain/service-catalog";
import type { PrismaClient } from "./create-client";

export interface SeedResult {
  readonly servicesSynced: number;
  readonly appointmentsCreated: number;
}

/**
 * Repeatable seed. Services are upserted from the server-owned catalog.
 * Appointments are inserted with ON CONFLICT DO NOTHING (unique start time and
 * the no-overlap exclusion constraint), so re-running never duplicates rows.
 * Never touches bookings.
 */
export async function seedDatabase(prisma: PrismaClient, now: Date): Promise<SeedResult> {
  return prisma.$transaction(async (tx) => {
    for (const service of SERVICE_CATALOG) {
      const data = {
        name: service.name,
        summary: service.summary,
        feeInPaise: service.feeInPaise,
        durationMinutes: service.durationMinutes,
      };
      await tx.service.upsert({
        where: { id: service.id },
        create: { id: service.id, ...data },
        update: data,
      });
    }

    const { count } = await tx.appointment.createMany({
      data: buildSeedAppointmentSlots(now),
      skipDuplicates: true,
    });

    return { servicesSynced: SERVICE_CATALOG.length, appointmentsCreated: count };
  });
}
