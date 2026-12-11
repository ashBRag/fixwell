import type { DbClient } from "@/backend/db/create-client";

const serviceSelect = {
  id: true,
  name: true,
  summary: true,
  feeInPaise: true,
  durationMinutes: true,
} as const;

export function listServices(db: DbClient) {
  return db.service.findMany({ select: serviceSelect, orderBy: { feeInPaise: "asc" } });
}

export function findServiceById(db: DbClient, id: string) {
  return db.service.findUnique({ where: { id }, select: serviceSelect });
}
