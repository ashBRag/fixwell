import "dotenv/config";
import { createPrismaClient } from "../src/backend/db/create-client";
import { seedDatabase } from "../src/backend/db/seed";
import { parseServerEnv } from "../src/backend/validation/env";

async function main(): Promise<void> {
  const env = parseServerEnv(process.env);
  const prisma = createPrismaClient(env.DATABASE_URL);
  try {
    const result = await seedDatabase(prisma, new Date());
    console.log(
      `Seed complete: ${result.servicesSynced} services synced, ${result.appointmentsCreated} new appointment slots.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("Seed failed:", error instanceof Error ? error.message : "unknown error");
  process.exitCode = 1;
});
