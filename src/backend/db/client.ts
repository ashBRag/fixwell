import "server-only";
import { getServerEnv } from "@/backend/validation/env";
import { createPrismaClient, type PrismaClient } from "./create-client";

// Reuse one client across dev hot reloads to avoid exhausting connections.
const globalForPrisma = globalThis as typeof globalThis & { fixwellPrisma?: PrismaClient };

export function getPrisma(): PrismaClient {
  globalForPrisma.fixwellPrisma ??= createPrismaClient(getServerEnv().DATABASE_URL);
  return globalForPrisma.fixwellPrisma;
}
