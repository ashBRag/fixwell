Loaded Prisma config from prisma.config.ts.

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('CONFIRMED', 'CANCELLED');

-- CreateTable
CREATE TABLE "service" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "fee_in_paise" INTEGER NOT NULL,
    "duration_minutes" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "service_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "appointment" (
    "id" UUID NOT NULL,
    "starts_at" TIMESTAMPTZ(3) NOT NULL,
    "ends_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "appointment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "booking" (
    "id" UUID NOT NULL,
    "reference" TEXT NOT NULL,
    "appointment_id" UUID NOT NULL,
    "service_id" TEXT NOT NULL,
    "status" "BookingStatus" NOT NULL DEFAULT 'CONFIRMED',
    "customer_name" TEXT NOT NULL,
    "customer_email" TEXT NOT NULL,
    "fee_in_paise" INTEGER NOT NULL,
    "duration_minutes" INTEGER NOT NULL,
    "token_hash" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cancelled_at" TIMESTAMPTZ(3),

    CONSTRAINT "booking_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "appointment_starts_at_key" ON "appointment"("starts_at");

-- CreateIndex
CREATE UNIQUE INDEX "booking_reference_key" ON "booking"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "booking_token_hash_key" ON "booking"("token_hash");

-- CreateIndex
CREATE INDEX "booking_appointment_id_idx" ON "booking"("appointment_id");

-- AddForeignKey
ALTER TABLE "booking" ADD CONSTRAINT "booking_appointment_id_fkey" FOREIGN KEY ("appointment_id") REFERENCES "appointment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking" ADD CONSTRAINT "booking_service_id_fkey" FOREIGN KEY ("service_id") REFERENCES "service"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Hand-written integrity rules (Prisma schema cannot express these).
-- ---------------------------------------------------------------------------

-- Data sanity.
ALTER TABLE "service"
  ADD CONSTRAINT "service_fee_positive" CHECK ("fee_in_paise" > 0),
  ADD CONSTRAINT "service_duration_positive" CHECK ("duration_minutes" > 0);

ALTER TABLE "appointment"
  ADD CONSTRAINT "appointment_ends_after_start" CHECK ("ends_at" > "starts_at");

ALTER TABLE "booking"
  ADD CONSTRAINT "booking_fee_positive" CHECK ("fee_in_paise" > 0),
  ADD CONSTRAINT "booking_duration_positive" CHECK ("duration_minutes" > 0),
  ADD CONSTRAINT "booking_cancelled_at_matches_status" CHECK (
    ("status" = 'CANCELLED' AND "cancelled_at" IS NOT NULL)
    OR ("status" = 'CONFIRMED' AND "cancelled_at" IS NULL)
  );

-- One shared technician: appointment slots may never overlap in time.
-- Half-open ranges [start, end) so back-to-back slots are allowed.
ALTER TABLE "appointment"
  ADD CONSTRAINT "appointment_no_overlap"
  EXCLUDE USING gist (tstzrange("starts_at", "ends_at", '[)') WITH &&);

-- A slot holds at most one CONFIRMED booking. Concurrent inserts for the same
-- slot: exactly one commits, the other fails with unique_violation (23505),
-- which the service maps to 409 Conflict. Cancelled rows do not block the slot.
CREATE UNIQUE INDEX "booking_one_confirmed_per_appointment"
  ON "booking" ("appointment_id")
  WHERE "status" = 'CONFIRMED';
