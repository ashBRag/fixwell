# Setup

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

pnpm only runs dependency build scripts listed in `pnpm.onlyBuiltDependencies` in `package.json`
(Prisma engines and esbuild are approved there).

## Tests

```bash
pnpm typecheck && pnpm lint
pnpm test                 # unit tests (no database)
pnpm test:integration # applies migrations to TEST_DATABASE_URL, then runs against it
pnpm exec playwright install   # once, for E2E
pnpm test:e2e
```

Integration tests refuse to run unless `TEST_DATABASE_URL` is set, differs from `DATABASE_URL`,
and names a database containing `test`.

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
