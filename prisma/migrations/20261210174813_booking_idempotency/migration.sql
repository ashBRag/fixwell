-- CreateTable
CREATE TABLE "booking_request" (
    "key_hash" TEXT NOT NULL,
    "request_hash" TEXT NOT NULL,
    "booking_id" UUID,
    "sealed_token" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "booking_request_pkey" PRIMARY KEY ("key_hash")
);

-- CreateIndex
CREATE UNIQUE INDEX "booking_request_booking_id_key" ON "booking_request"("booking_id");

-- AddForeignKey
ALTER TABLE "booking_request" ADD CONSTRAINT "booking_request_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Hand-written integrity rules.
-- ---------------------------------------------------------------------------

-- The outcome is written as a pair. (Both are NULL only between the claim
-- INSERT and the completing UPDATE inside one transaction; a failed attempt
-- rolls back, so committed rows always carry an outcome.)
ALTER TABLE "booking_request"
  ADD CONSTRAINT "booking_request_outcome_complete" CHECK (
    ("booking_id" IS NULL) = ("sealed_token" IS NULL)
  );
