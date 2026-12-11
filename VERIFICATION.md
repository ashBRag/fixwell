# Verification note

This note covers how two simultaneous requests for one slot and retried submissions were tested.
Results below are from an actual run on **11 December 2026** (Node 24.24.0, pnpm 10.34.9, PostgreSQL 17
in Docker), against the dedicated test database `fixwell_test`. Anything not automated is labelled
**manual**.

## Commands and results

| Command                                                  | Result                                                                              |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `pnpm typecheck`                                         | passed                                                                              |
| `pnpm lint`                                              | passed                                                                              |
| `pnpm test` (unit and component tests, no database)      | 14 files, **83 passed**                                                             |
| `pnpm test:integration` (real PostgreSQL)                | 4 files, **30 passed**                                                              |
| `pnpm test:e2e` (Playwright, desktop Chrome and Pixel 7) | **Not run on the final UI**, see [What remains](#what-remains-manual-or-unverified) |

## 1. Two simultaneous requests for one slot (automated)

`tests/integration/booking-concurrency.test.ts`, test _"confirms exactly one and gives the other a
slot_taken conflict, every round"_:

- **Setup:** two separate Prisma clients, each with its own connection pool. This means two
  independent database sessions, not mocks and not sequential calls.
- **Each round:** create one open slot. Then start two different valid bookings for it at the same
  time with `Promise.all` (Asha for a phone diagnosis, Ravi for a laptop diagnosis), each with its own
  `Idempotency-Key`.
- **Repeated 20 times:** 40 competing requests in all.
- **Checks each round:**
  - the outcomes are exactly `created` and `slot_taken`
  - PostgreSQL holds exactly **1** confirmed booking overlapping the slot's time range
  - exactly **1** booking row exists for the slot
- **Check at the end:** exactly 20 idempotency records exist, one per winner. The losers left nothing
  behind.
- **Result:** passed. Over 20 rounds: **20 succeeded, 20 got the conflict, 0 double bookings.**

**Why it holds:** the partial unique index `booking_one_confirmed_per_appointment` allows only one
`CONFIRMED` booking per appointment. The losing insert fails with a unique violation, which the
service maps to `SLOT_TAKEN`, and the API returns 409. No availability check runs before the insert.

The same rule is also checked at other levels:

- **API:** `booking-api.test.ts` _"returns 409 SLOT_TAKEN when the slot already holds a confirmed
  booking"_.
- **Database directly:** `db-constraints.test.ts` _"rejects a second CONFIRMED booking for the same
  slot with a unique violation"_.
- **Browser** (`tests/e2e/booking-conflict.spec.ts`):
  - a rival browser books the time first
  - the customer sees a focused alert that their details are saved
  - one tap books the nearest open time

  This e2e test passed earlier in development, but it hasn't been re-run on the final UI.

## 2. Retried and double-clicked submissions (automated)

| Test                                                                                                         | What it proves                                                                                                                                                                         | Result |
| ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `booking-concurrency.test.ts`: _concurrent duplicates create one booking and both get the same private link_ | A double-click: the same key and body sent at the same time from two connections give `created` and `replayed`, with the same reference and the same private token. **1** booking row. | passed |
| `booking-concurrency.test.ts`: _a later retry from a fresh connection replays the original outcome_          | A retry after a dropped response, from a brand-new connection, returns the original booking and link. **1** booking row.                                                               | passed |
| `booking-api.test.ts`: _replays an identical retry with the same key and header, without a second row_       | The same through the real route handler: the retry gets **201** with `Idempotent-Replayed: true`, the same token and reference, and **1** row.                                         | passed |
| `booking-concurrency.test.ts` and `booking-api.test.ts`: _rejects reuse of a key for a different request_    | The same key with a different body gets **422** `IDEMPOTENCY_KEY_REUSED`, and nothing is written.                                                                                      | passed |
| `booking-concurrency.test.ts`: _does not remember failures_                                                  | A key that lost a race can succeed once the slot is free again, because failures are not stored.                                                                                       | passed |
| `booking-concurrency.test.ts`: _cancelling twice concurrently cancels once_                                  | Two simultaneous cancels change the row once and leave it consistent.                                                                                                                  | passed |

In the browser, the booking form makes a new key whenever the service, time, name or email changes,
and reuses it when retrying the same request. The Confirm button ignores further presses while a
request is in flight. The component tests in `tests/unit/components/booking-flow.test.tsx` cover
this.

## What remains manual or unverified

- **E2E suite on the final UI.** `pnpm test:e2e` starts its own `next dev`, and Next.js refuses to
  start a second dev server in a folder where one is already running. Stop `pnpm dev`, then run
  `pnpm test:e2e`. The specs were updated for the final screens (review step, cancel screen, new
  wording) but have not been run against them.
- **Manual checks in a browser,** done during development at 360–412px phone widths and at
  1280px desktop:
  - layout, wrapping and overlap
  - the cancel screen's redirects
  - the security headers on `/bookings/<token>` and `/bookings/<token>/cancel` (checked with
    `curl -I`)
- **Real phones:** only through the dev server over the local network. Copying there uses the http
  fallback, and was not verified on a specific phone model.
- **Screen readers:** not tested with a real screen reader. The accessibility behaviour (labels,
  error descriptions, focus moves, live announcements) is covered by role-based component tests
  and the keyboard-only e2e spec.
