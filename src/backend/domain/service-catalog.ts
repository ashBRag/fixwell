/**
 * Server-owned service definitions. These are diagnostic fees, not repair
 * quotes. Client-supplied prices or durations are never trusted; the seed
 * syncs these values into the `service` table.
 */
export const SERVICE_IDS = ["phone-diagnosis", "laptop-diagnosis"] as const;
export type ServiceId = (typeof SERVICE_IDS)[number];

export interface ServiceDefinition {
  readonly id: ServiceId;
  readonly name: string;
  readonly summary: string;
  /** Fee in paise (₹1 = 100 paise) to avoid floating-point money. */
  readonly feeInPaise: number;
  readonly durationMinutes: number;
}

export const SERVICE_CATALOG: readonly ServiceDefinition[] = [
  {
    id: "phone-diagnosis",
    name: "Phone diagnosis",
    summary: "A technician inspects your phone and explains what is wrong before any repair.",
    feeInPaise: 29_900,
    durationMinutes: 30,
  },
  {
    id: "laptop-diagnosis",
    name: "Laptop diagnosis",
    summary: "A technician inspects your laptop and explains what is wrong before any repair.",
    feeInPaise: 49_900,
    durationMinutes: 30,
  },
];
