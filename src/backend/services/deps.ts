import { getPrisma } from "@/backend/db/client";
import type { PrismaClient } from "@/backend/db/create-client";

/** Injected so tests can supply a test database client and a frozen clock. */
export interface ServiceDeps {
  readonly prisma: PrismaClient;
  readonly now: () => Date;
}

export function defaultDeps(): ServiceDeps {
  return { prisma: getPrisma(), now: () => new Date() };
}
