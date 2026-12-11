import { z } from "zod";
import { SERVICE_IDS } from "@/backend/domain/service-catalog";
import { MANAGEMENT_TOKEN_PATTERN } from "@/backend/security/tokens";
import {
  DETAIL_MESSAGES,
  EMAIL_MAX_LENGTH,
  NAME_MAX_LENGTH,
  nameHasDigit,
} from "@/lib/customer-details";

/**
 * POST /api/bookings body. Unknown keys (e.g. a client-sent price or
 * duration) are stripped: the server always uses its own catalog values.
 * Messages are written for customers; the UI shows them next to the field.
 */
export const createBookingBodySchema = z.object({
  serviceId: z.enum(SERVICE_IDS, { error: "Choose a phone or laptop diagnosis." }),
  appointmentId: z.uuid({ error: "Choose an appointment time." }),
  name: z
    .string({ error: DETAIL_MESSAGES.nameMissing })
    .trim()
    .min(1, DETAIL_MESSAGES.nameMissing)
    .max(NAME_MAX_LENGTH, DETAIL_MESSAGES.nameTooLong)
    .refine((name) => !nameHasDigit(name), DETAIL_MESSAGES.nameInvalid),
  email: z
    .string({ error: DETAIL_MESSAGES.emailMissing })
    .trim()
    .min(1, DETAIL_MESSAGES.emailMissing)
    .max(EMAIL_MAX_LENGTH, DETAIL_MESSAGES.emailTooLong)
    .pipe(z.email(DETAIL_MESSAGES.emailInvalid)),
});

export type CreateBookingBody = z.infer<typeof createBookingBodySchema>;

/** Idempotency-Key header: a random UUID v4 the client creates per booking attempt. */
export const idempotencyKeySchema = z.uuidv4();

/** Private management token route param. */
export const managementTokenSchema = z.string().regex(MANAGEMENT_TOKEN_PATTERN);
