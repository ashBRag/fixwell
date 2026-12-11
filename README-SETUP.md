# Setup

For the project overview, decisions and limitations, see [README.md](README.md).

Requirements: Node.js 24 LTS (`nvm use` reads `.nvmrc`), pnpm 10 (pinned in `packageManager`; `corepack enable pnpm`), and Docker (for local PostgreSQL 17).
If you already run PostgreSQL locally, skip Docker and create the `fixwell` and `fixwell_test` databases yourself.

```bash
nvm use                  # Node 24
cp .env.example .env     # local-only credentials matching docker-compose.yml
pnpm install             # via corepack: `corepack enable pnpm`
pnpm db:up            # starts PostgreSQL; first start also creates fixwell_test
pnpm db:generate      # generates the Prisma client into src/generated/prisma (gitignored)
pnpm db:migrate       # applies migrations to DATABASE_URL
pnpm db:seed          # repeatable: 2 services + 6 slots over the next 3 days (Asia/Kolkata)
pnpm dev              # http://localhost:3000
```

To try the dev server on a phone, open `http://<this machine's LAN IP>:3000` and set
`ALLOWED_DEV_ORIGINS="<that IP>"` in `.env`, then restart `pnpm dev`. Without it, Next.js blocks
its dev scripts for that address: the page renders but taps do nothing.

pnpm only runs dependency build scripts listed in `pnpm.onlyBuiltDependencies` in `package.json`
(Prisma engines and esbuild are approved there).

## Tests

Latest results, and how races and retries were tested: [VERIFICATION.md](VERIFICATION.md).

```bash
pnpm typecheck && pnpm lint
pnpm test                 # unit tests (no database)
pnpm test:integration # applies migrations to TEST_DATABASE_URL, then runs against it
pnpm exec playwright install chromium   # once, for E2E
pnpm test:e2e         # desktop Chrome + Pixel 7 viewport, against TEST_DATABASE_URL
```

Integration tests refuse to run unless `TEST_DATABASE_URL` is set, differs from `DATABASE_URL`,
and names a database containing `test`.

E2E tests start their own `next dev` on port 3100 with `DATABASE_URL` set to `TEST_DATABASE_URL`, so
they never touch your dev data or a server on :3000. Before each test they wipe bookings and slots
from yesterday to a week ahead in the test database and reseed the six standard slots. They expect
the test database to be migrated already: `pnpm test:integration` does that, or run
`DATABASE_URL=$TEST_DATABASE_URL pnpm db:deploy`. Every E2E test also fails if the browser logs an
unexpected console error.

## Seed behaviour

The seed upserts the two services from `src/backend/domain/service-catalog.ts` and inserts six
30-minute slots (two per day, tomorrow through three days ahead, shop time). Re-running on the same
day changes nothing; re-running on a later day adds that window's missing slots and never touches
bookings. PostgreSQL rejects any slot that overlaps an existing one.

## Database integrity rules

Defined in `prisma/migrations/20261210000000_init/migration.sql` (Prisma's schema language cannot
express them):

- `appointment_no_overlap`: an `EXCLUDE USING gist` constraint on `tstzrange(starts_at, ends_at)`,
  so no two slots for the one technician overlap.
- `booking_one_confirmed_per_appointment`: a partial unique index, so each slot holds at most one
  `CONFIRMED` booking. Cancelling the booking frees the slot.
- `CHECK` constraints for positive fees/durations, `ends_at > starts_at`, and status/`cancelled_at`
  consistency.
- `booking_request_outcome_complete` (in `*_booking_idempotency`): an idempotency record's booking id
  and sealed token are set together.

## API

All responses are JSON with `Cache-Control: no-store`. Errors always have the shape
`{ "error": { "code": "SLOT_TAKEN", "message": "…", "fields"?: { "email": "…" } } }`; messages are
safe to show customers and never contain stack traces, SQL, tokens or internal exception text.

| Method & path                       | Success                                                                                                     | Expected failures                                                                                                                                                                                        |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/services`                 | 200 `{ services }`: fee in paise, `INR`, minutes                                                            | 500                                                                                                                                                                                                      |
| `GET /api/appointments`             | 200 `{ timeZone, appointments: [{ id, startsAt, endsAt, available }] }`: future slots only, no booking data | 500                                                                                                                                                                                                      |
| `POST /api/bookings`                | 201 `{ booking, managementToken }` (no customer PII)                                                        | 400 `VALIDATION_FAILED` / `INVALID_JSON` / `IDEMPOTENCY_KEY_INVALID`, 409 `SLOT_TAKEN`, 413, 422 `APPOINTMENT_NOT_BOOKABLE` / `APPOINTMENT_NOT_FOUND` / `SERVICE_UNAVAILABLE` / `IDEMPOTENCY_KEY_REUSED` |
| `GET /api/bookings/[token]`         | 200 `{ booking }` including customer name/email                                                             | 404 `BOOKING_NOT_FOUND`                                                                                                                                                                                  |
| `POST /api/bookings/[token]/cancel` | 200 `{ booking }` (status `CANCELLED`)                                                                      | 404 `BOOKING_NOT_FOUND`, 409 `BOOKING_NOT_CANCELLABLE`                                                                                                                                                   |

`POST /api/bookings` body: `{ serviceId, appointmentId, name, email }`. Any other field (e.g. a price)
is ignored; fee and duration always come from the server's catalog. Timestamps are UTC ISO strings;
display them in `Asia/Kolkata`.

### Retry semantics (`Idempotency-Key`)

`POST /api/bookings` requires an `Idempotency-Key` header holding a UUID v4 that the client creates
once per booking attempt (one set of details for one slot) and reuses for every retry of that attempt.

- **Same key, same body, after success** → 201 with the original booking and the same private link,
  plus `Idempotent-Replayed: true`. No new row is written.
- **Same key, same body, while the first request is still running** (double-click) → the second request
  waits on the key's primary key in PostgreSQL, then gets the replay above.
- **Same key, different body** → 422 `IDEMPOTENCY_KEY_REUSED`. After a `SLOT_TAKEN` conflict the client
  picks a new slot, so it must create a new key.
- **Failures are not remembered.** The key claim, booking insert and stored outcome share one
  transaction, so a failed attempt rolls back completely and retrying it simply runs again.

The database never holds the raw key: records are found by an HKDF-derived hash. The private token is
stored encrypted (AES-256-GCM) under another key derived from the idempotency key, so only a client that
still holds the key can get the link back on a replay.

### Private links

A management token is 32 bytes from the CSPRNG (43 base64url characters). Only its SHA-256 hash is
stored. Booking ids and `FW-XXXX-XXXX` references never grant access, and unknown, malformed and
mismatched tokens all receive the same 404. Anyone holding the link can view and cancel that booking;
there is no account system.

### Concurrency

The partial unique index `booking_one_confirmed_per_appointment` decides races: of concurrent inserts for
one slot, exactly one commits and the others get a unique violation on that index, which the service
maps to 409 `SLOT_TAKEN`. No check-then-insert is involved. Cancelling is a single conditional `UPDATE`
(`status = CONFIRMED AND starts_at > now`), so concurrent cancels apply once.
`tests/integration/booking-concurrency.test.ts` proves both rules against PostgreSQL over independent
connections.

## UI

- `/`: three steps on one page.
  1. **Service & time:** services and open times are rendered on the server, so they're visible on
     first paint, before any personal details are asked for.
  2. **Your details** (`#your-details`): full name and email.
  3. **Confirm** (`#confirm`): a review of everything. Only "Confirm booking" sends the request.

  Browser Back moves between the steps and keeps everything entered.

- `/bookings/[token]`: the private booking page. It doubles as the confirmation screen, so reloading
  or reopening the link always shows the saved state. It shows the ticket, the private link with a
  copy button, and the next steps.
- `/bookings/[token]/cancel`: a confirm screen. Opening it changes nothing; only its "Cancel booking"
  button sends the `POST`. A booking that is already cancelled or has started redirects back to the
  booking page, so it can't be cancelled twice.
- Both booking routes send `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex` and
  `Cache-Control: no-store`, so the token in the URL doesn't leak through the Referer header, search
  engines or caches.
- Every time is displayed in Asia/Kolkata, whatever the device's time zone.
- The client creates a new `Idempotency-Key` whenever the request changes (service, time, name or
  email) and reuses it when retrying the same request, so retrying after a dropped connection can't
  double-book.
- If someone takes the slot first, the customer's details are kept and they're offered the nearest
  open time as a one-tap "Book … instead".

See [README.md](README.md) for decisions, architecture and limitations, and
[VERIFICATION.md](VERIFICATION.md) for test evidence.
