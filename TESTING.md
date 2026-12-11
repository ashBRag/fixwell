# Fixwell Testing Guide

## Test layers

### Unit tests — Vitest (`tests/unit/`)
Cover pure domain logic without a database:
- Server-defined service prices/durations; reject client price/duration.
- Slot generation excludes past and overlapping active bookings.
- Asia/Kolkata formatting around midnight/date boundaries.
- Cancellation only for future confirmed bookings.
- Token generation and hash-only persistence behaviour.
- Zod validation for missing/invalid fields, service IDs, dates, and malformed payloads.
- Stable safe error mapping.

Inject/freeze the clock. Do not make tests depend on the machine's current time.

### Component tests — Vitest + Testing Library
- Service cards show correct diagnostic fee/duration.
- Availability is shown before customer details.
- Back navigation preserves valid selections.
- Labels, validation messages, loading/empty/error/conflict/success states are accessible.
- Conflict recovery refreshes slots without clearing name/email.
- Keyboard-only completion and sensible focus movement.

Prefer role/accessible-name queries. Avoid assertions against implementation details or CSS class names.

### Integration tests — real PostgreSQL (`tests/integration/`)
Use a dedicated test database, never a developer or production database. Run migrations first.
- Seed can run twice without duplicates.
- Booking persists across a fresh DB connection.
- Reject invalid service, past/unavailable slot, malformed request.
- Private token retrieves only its booking; sequential ID alone cannot retrieve/cancel.
- Cancellation releases the slot.
- Public responses contain no customer PII, private token, or token hash.
- Same idempotency key + same payload returns the original logical result and creates one row.
- Same idempotency key + different payload is rejected.

#### Critical concurrency test
This must use PostgreSQL and independent concurrent requests/connections, not mocked repositories or sequential calls:
1. Arrange one available slot.
2. Prepare two different valid booking requests for that exact slot.
3. Start both nearly simultaneously with `Promise.all`.
4. Assert exactly one succeeds and the other returns the documented conflict (normally HTTP 409).
5. Query PostgreSQL and assert exactly one active confirmed booking overlaps the interval.
6. Repeat in a controlled loop to expose races.
7. Separately replay the same request twice with the same idempotency key; assert one booking row and the same logical outcome.

A preflight availability SELECT followed by INSERT is not sufficient: both requests can pass the check before either inserts. The database/transaction strategy must enforce the invariant.

### E2E — Playwright (`tests/e2e/`)
Run against the app and a dedicated E2E PostgreSQL database:
- Happy path: choose service → view slots → enter fictional details → book → confirmation.
- Open private URL in a fresh browser context and view that booking.
- Cancel a future booking and verify slot is released.
- Invalid/unknown token produces safe failure.
- Slot conflict allows choosing another slot without re-entering customer details.
- Refresh and verify persistence.
- Check mobile viewport and keyboard-only booking.

Use deterministic fixtures. Do not depend on real email/SMS or public services.

## Suggested layout
```text
tests/
  unit/domain/
  unit/services/
  unit/components/
  integration/booking-concurrency.test.ts
  integration/booking-persistence.test.ts
  integration/booking-security.test.ts
  e2e/booking-happy-path.spec.ts
  e2e/booking-cancellation.spec.ts
  e2e/booking-conflict.spec.ts
```

## Commands
```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm test:watch
pnpm test:coverage
pnpm test:integration
pnpm exec playwright install
pnpm test:e2e
pnpm test:e2e:headed
pnpm test:e2e:ui
pnpm test:all
```

## Test hygiene
- Separate `DATABASE_URL` and `TEST_DATABASE_URL`; never run tests against production.
- Use fictional customer details and deterministic fixtures.
- Clean up only rows created by the test.
- Do not run destructive reset commands until the target DB is verified as the dedicated test DB.
- CI should run typecheck, lint, unit, integration, and E2E suites.
- Keep Playwright traces/screenshots on failure.

## Assignment verification note
The current note is [VERIFICATION.md](VERIFICATION.md).

Record exact commands, pass/fail, and what each verifies. For concurrency, record competing request count, successful/conflict counts, and the database assertion. For retries, record replay details and proof no duplicate row exists. Clearly label manual checks; never claim unrun tests passed.
