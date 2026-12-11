import { listFutureAppointments } from "@/backend/repositories/appointment-repository";
import { defaultDeps, type ServiceDeps } from "./deps";

/** Public slot view: times and availability only, never booking details. */
export interface AppointmentSlotView {
  readonly id: string;
  readonly startsAt: Date;
  readonly endsAt: Date;
  readonly available: boolean;
}

/** Every future slot (booked ones flagged), so the UI can explain a full day. */
export function getUpcomingAppointments(
  deps: ServiceDeps = defaultDeps(),
): Promise<AppointmentSlotView[]> {
  return listFutureAppointments(deps.prisma, deps.now());
}
