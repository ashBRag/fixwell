import { listServices } from "@/backend/repositories/catalog-repository";
import { defaultDeps, type ServiceDeps } from "./deps";

export interface ServiceOffering {
  readonly id: string;
  readonly name: string;
  readonly summary: string;
  /** Fixed diagnostic fee in paise (₹1 = 100 paise); not a repair quote. */
  readonly feeInPaise: number;
  readonly currency: "INR";
  readonly durationMinutes: number;
}

export async function getServiceOfferings(
  deps: ServiceDeps = defaultDeps(),
): Promise<ServiceOffering[]> {
  const services = await listServices(deps.prisma);
  return services.map((service) => ({ ...service, currency: "INR" }));
}
