import { z } from "zod";
import { SERVICE_IDS } from "@/backend/domain/service-catalog";
import { MANAGEMENT_TOKEN_PATTERN } from "@/backend/security/tokens";

/**
 * POST /api/bookings body. Unknown keys (e.g. a client-sent price or
 * duration) are stripped: the server always uses its own catalog values.
 * Messages are written for customers; the UI shows them next to the field.
 */
export const createBookingBodySchema = z.object({
  serviceId: z.enum(SERVICE_IDS, { error: "Choose a phone or laptop diagnosis." }),
  appointmentId: z.uuid({ error: "Choose an appointment time." }),
  name: z
    .string({ error: "Enter your name." })
    .trim()
    .min(1, "Enter your name.")
    .max(100, "Name must be 100 characters or fewer."),
  email: z
    .string({ error: "Enter your email address." })
    .trim()
    .min(1, "Enter your email address.")
    .max(254, "Email must be 254 characters or fewer.")
    .pipe(z.email("Enter an email address like name@example.com.")),
});

export type CreateBookingBody = z.infer<typeof createBookingBodySchema>;

/** Idempotency-Key header: a random UUID v4 the client creates per booking attempt. */
export const idempotencyKeySchema = z.uuidv4();

/** Private management token route param. */
export const managementTokenSchema = z.string().regex(MANAGEMENT_TOKEN_PATTERN);
