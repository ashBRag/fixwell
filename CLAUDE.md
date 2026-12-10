# Fixwell — Claude Code Rules

## Product source of truth
Read the assignment PDF in the repository before changing product behaviour. It is the source of truth; do not silently reinterpret requirements.

Fixwell is a fictional device-repair booking flow:
- Explain service, diagnostic fee, and duration.
- Show availability before collecting personal details.
- Collect customer name/email only when booking.
- Show clear confirmation and a private management link.
- Allow the customer to reopen and cancel their future confirmed booking.
- Phone diagnosis: ₹299 / 30 minutes. Laptop diagnosis: ₹499 / 30 minutes.
- Fees are diagnostic fees, not final repair quotes.
- One shared technician. Seed six non-overlapping appointments across the next three days.
- Display times in Asia/Kolkata; store timestamps consistently.

## Stack
- Next.js App Router, React, strict TypeScript, Tailwind CSS.
- Next.js Route Handlers are the backend. Do not add Fastify or a second server.
- PostgreSQL + Prisma ORM 7 using the PostgreSQL driver adapter.
- Zod for request and environment validation.
- Vitest for unit/integration tests; Playwright for browser E2E tests.
- One repository and one deployable modular monolith.

## Folder boundaries
- `src/app/`: pages, layouts, and thin `route.ts` handlers.
- `src/backend/domain/`: pure business rules and domain types.
- `src/backend/services/`: use cases/orchestration.
- `src/backend/repositories/`: persistence abstractions and implementations.
- `src/backend/db/`: Prisma client and database helpers.
- `src/backend/security/`: token generation, hashing, authorization.
- `src/backend/validation/`: Zod schemas.
- `src/backend/http/`: response/error mapping.
- `src/components/`: reusable UI.
- `src/lib/`: frontend-safe shared utilities only.
- `prisma/`: schema, migrations, seed.
- `tests/unit/`, `tests/integration/`, `tests/e2e/`: tests by scope.

Route handlers validate input, call a service, and map outcomes to HTTP. Keep business logic and multi-step database workflows out of route handlers and React components. Never import database/backend modules into client components.

## Non-negotiable invariants
1. Server owns prices, durations, availability, booking status, and cancellation rules. Ignore client-supplied prices/durations.
2. Availability is visible before personal details are requested.
3. One technician cannot have overlapping active confirmed bookings.
4. Concurrent requests for the same slot must produce exactly one confirmed booking; the loser receives a recoverable conflict.
5. Prevent duplicate creation on retries/double-clicks with persisted idempotency keys, request hashes, and stored outcomes (or a documented equivalent).
6. Enforce no-overlap in PostgreSQL using an appropriate database constraint (e.g. exclusion constraint on active time ranges) or a transaction/locking strategy proven by concurrency tests. A pre-check SELECT then INSERT is not sufficient.
7. Private management URLs use cryptographically secure high-entropy random tokens. Store only a hash. Never authorize with a sequential booking ID.
8. A private token grants access to only its matching booking. Do not expose PII in public availability or booking responses.
9. Future confirmed bookings can be cancelled immediately and free of charge; cancellation releases the slot.
10. Seed scripts are repeatable and do not duplicate seed rows.
11. Data survives server restarts. Use real timestamps and format display in Asia/Kolkata.

## API capabilities
- `GET /api/services`
- `GET /api/appointments`
- `POST /api/bookings`
- `GET /api/bookings/[token]`
- `POST /api/bookings/[token]/cancel`

Use stable error objects with machine-readable codes and safe messages. Use `409 Conflict` for a slot conflict. Never return stack traces, SQL details, secrets, tokens, or internal exception messages.

## Engineering rules
- TypeScript strict; avoid `any` and unjustified type assertions.
- Validate request bodies, query params, route params, and environment variables with Zod.
- Keep secrets server-only; commit `.env.example`, never `.env`.
- Never log customer names/emails, private tokens/token hashes, PII request bodies, or credentials.
- Handle expected domain errors explicitly; no catch-and-ignore.
- Accessible labels, keyboard support, visible focus, clear validation, and loading/empty/error/success states are required.
- Explain in UI copy that prices are diagnostic fees, not final repair quotes.
- Avoid speculative abstractions and unnecessary dependencies.

## Claude workflow
Before coding: read the PDF and relevant files; inspect current tests; state a short plan, files to change, and assumptions. Work in the user's approved phase only; do not proceed to the next phase without approval.

During coding: make the smallest complete change; preserve working architecture; add/update tests with each behaviour change; run targeted tests and relevant full checks. Never claim tests passed unless actually run. Never weaken/delete tests just to get a green suite. Use fictional data only.

At completion report: files changed, decisions, exact commands run and actual results, known gaps, and required migration/env steps.

## Definition of done
Server validation and authorization; expected UI states; normal and failure-path tests; responsive/keyboard checks for UI work; no PII/secrets leakage; accurate setup documentation.
