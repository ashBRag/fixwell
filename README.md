# Fixwell: book a device diagnosis

A small repair-booking journey for a fictional shop with one technician. A customer picks a phone or
laptop diagnosis, sees the open times, books with only a name and email, and gets a clear
confirmation with a private link. They can reopen that link to see the booking or cancel it for free,
which frees the time for someone else.

- **Setup, seed, run and test commands, plus the API reference:** [README-SETUP.md](README-SETUP.md)
- **How the race and retry rules were tested:** [VERIFICATION.md](VERIFICATION.md)
- **Assignment brief:** [docs/Fullstack New Assignmnet.pdf](docs/Fullstack%20New%20Assignmnet.pdf)

```bash
nvm use && cp .env.example .env && pnpm install
pnpm db:up && pnpm db:generate && pnpm db:migrate && pnpm db:seed
pnpm dev   # http://localhost:3000
```

> [!IMPORTANT]
> ## **Demo recording**
>
> **[▶ Watch the Fixwell demo](https://drive.google.com/file/d/1vhUdIxnNElcdd4ZbjYcJKCdstsg4_9hp/view?usp=sharing)**
>
> **The recording demonstrates:**
> - **Mobile booking happy path**
> - **Slot conflict and error recovery**
> - **Booking persistence after reload**
> - **Private booking link and cancellation**



## The journey

1. **Service and time** (`/`). Two device cards show the fee and say it is a diagnostic fee, not a
   repair quote. Below them are day tabs and that day's open times. Nothing personal is asked yet.
2. **Your details.** Only a full name and an email address. A card repeats the chosen appointment.
3. **Confirm.** Everything is summarised in one place before anything is saved. "Confirm booking"
   makes the booking.
4. **Booking successful** (`/bookings/<private token>`). This shows a ticket with the service, date,
   time, name, email, reference and fee, then the private link with a copy button, "What happens
   next", and "Can't make it?".
5. **Cancel** (`/bookings/<token>/cancel`). A confirm screen with a warning, a red "Cancel booking"
   button and "Keep booking". Afterwards the booking page shows "Booking cancelled" and the time is
   open again.

On phones, a bottom bar keeps the price and the next action within reach of your thumb. On desktop
it becomes a sticky summary panel.

## Assumptions

- **Seeded times:** "The next three days" means the next three shop days starting tomorrow, so every
  seeded time is in the future when it is created. There are two fixed times a day, in Asia/Kolkata.
- **One time, one booking:** each appointment takes one booking for either service, because there is
  one technician. Both services last 30 minutes.
- **Cancelling:** a booking can be cancelled free until its start time. After that it can't be
  cancelled online.
- **Customer details:** the name and email are only for the shop to recognise the customer. Nothing
  is sent, since email/SMS is out of scope. Names may not contain digits, and emails must look like
  an email address. The same rules run in the browser and on the server.
- **The private link is shown on screen only.** The customer has to keep it, because there is no
  email delivery. The page says that anyone with the link can manage the booking.
- **The reference (`FW-XXXX-XXXX`) is for talking to the shop.** It never grants access to anything.
- **Times** are stored as UTC instants and always shown in Asia/Kolkata, whatever the device's time
  zone.
- **Fees** are stored as whole paise, so there is no floating-point money.

## Three key product and design decisions

1. **Show availability first, and keep a lost time recoverable.** The original form asked for contact
   details before showing times, and then lost them when a slot was gone. Here, details are asked for
   only once a real open time is chosen. If someone else books it first, the customer keeps their
   details, focus moves to a clear message, and **one tap books the nearest open time** ("Book
   Tomorrow, 3:30 pm instead"). This is the small interaction that removes the most effort: no
   retyping and no hunting for another time.
2. **Make the confirmation impossible to misread.** The confirmation is the saved booking itself, not
   a one-off success message. It shows "Booking successful!", a ticket with every detail, and the
   private link. Reloading or reopening the link shows the same page from the database, and a
   cancelled booking says "Booking cancelled" in its heading and on the ticket. A separate review
   step before booking means the customer has checked the details before anything is saved.
3. **Explain the money up front, in plain words.** The device cards, bottom bar, review and ticket all
   say the fee is a diagnostic fee, not a repair quote, and that it's paid at the shop. "What happens
   next" tells the customer that a repair quote comes after the diagnosis.

**Visual direction:** a warm off-white page, deep green for actions and a yellow price tag. The
booking looks like a paper ticket with a perforation. Copy is short and specific. Motion is limited
to small transitions, and `prefers-reduced-motion` turns it off.

## Effort in the original process

| Source of effort                                                                      | Who it costs       | What Fixwell does                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Typing contact details before knowing a time is free, and retyping them when it isn't | Customer           | **Implemented:** times come first. Details survive a conflict, and the nearest time is one tap away.                                                                                                                          |
| A vague confirmation, so customers phone to check whether they're booked or to cancel | Customer and staff | **Implemented:** an unambiguous confirmation page, a private link to reopen it, and self-service cancellation that frees the slot at once.                                                                                    |
| Two people promised the final slot, so staff have to call one of them to rebook       | Staff              | **Implemented:** PostgreSQL makes a double booking impossible, and the second customer is guided to another time.                                                                                                             |
| Staff opening each day's appointments by hand                                         | Staff              | **Proposed automation:** run the seed once a day with a scheduler (cron or a CI schedule). It is already safe to re-run: it adds only the next window's missing times and never touches bookings. Not scheduled in this repo. |

### How to measure the improvement

Counted in this build (by walking through it, not from user data):

- **Happy path:** 5 taps plus 2 typed fields, from landing to a confirmed booking (device, time,
  Continue, name, email, Continue, Confirm booking).
- **Losing a time to someone else:** 1 tap to book the nearest time, with 0 fields retyped.
- **Cancelling:** 2 taps from the booking page ("Cancel booking", then confirm), with no call to the
  shop.

Things to measure in a live trial:

- the conflict-to-rebooking rate (how many customers who lose a time book another within the same
  visit)
- abandonment at the details step
- how many calls the shop gets asking "am I booked?" or "please cancel"

**Hypotheses, not measured:**

- fewer abandoned bookings after a conflict
- close to zero confirmation-check calls
- staff no longer spending time resolving double bookings

## Architecture

One Next.js (App Router) app is both the UI and the backend, and it talks to PostgreSQL through
Prisma 7. It is a single deployable app with clear internal layers:

```text
src/app/                 pages and thin route handlers (validate → call a service → map to HTTP)
src/backend/domain/      pure rules: service catalog, shop time, booking rules, seed schedule
src/backend/services/    use cases: availability, create booking, get/cancel by token
src/backend/repositories persistence
src/backend/security/    private-link tokens, idempotency hashing/sealing
src/backend/validation/  Zod schemas for bodies, headers, route params and environment
src/backend/http/        stable error objects; unexpected errors become a generic 500
src/components/          UI; client components never import backend code
prisma/                  schema, migrations (with raw SQL constraints), seed
```

**Data model:**

- `service`: the server-owned fee and duration.
- `appointment`: a 30-minute slot with real `timestamptz` start and end times.
- `booking`: references a service and an appointment, and copies the fee and duration at booking
  time. It stores status, customer name and email, a reference, `token_hash` and `cancelled_at`.
- `booking_request`: one idempotency record per attempt. It holds the key hash, a request hash, the
  booking it produced, and the sealed private token.

**API boundaries:**

- `GET /api/services`
- `GET /api/appointments`: availability only, with no booking or customer data
- `POST /api/bookings`: no customer details in the response
- `GET /api/bookings/[token]`
- `POST /api/bookings/[token]/cancel`

Errors look like `{ error: { code, message, fields? } }`, and a slot conflict returns 409. See
[README-SETUP.md](README-SETUP.md#api).

**Concurrency control:**

- Each appointment can hold at most one `CONFIRMED` booking. A partial unique index in PostgreSQL
  enforces this, and an exclusion constraint stops any two slots from overlapping.
- Of two racing inserts, PostgreSQL commits exactly one. The other gets a unique violation, which
  becomes a `SLOT_TAKEN` 409. There is no check-then-insert. Evidence:
  [VERIFICATION.md](VERIFICATION.md#1-two-simultaneous-requests-for-one-slot-automated).
- Cancelling is a single conditional `UPDATE`.

**Retries:**

- Every booking attempt sends an `Idempotency-Key`.
- Same key and same request: the original booking and private link are replayed, with no second row.
- Same key and a different request: rejected.
- Failures are not stored, so retrying a failed attempt simply runs it again.
- Full rules: [README-SETUP.md](README-SETUP.md#retry-semantics-idempotency-key). Evidence:
  [VERIFICATION.md](VERIFICATION.md#2-retried-and-double-clicked-submissions-automated).

**Private-link access:**

- The token is 32 random bytes from the system's secure random generator, and only its SHA-256 hash
  is stored.
- Booking ids and references never grant access.
- Unknown, malformed and mismatched tokens all get the same 404.
- Booking pages send `Referrer-Policy: no-referrer`, `noindex` and `no-store`.

## Limitations

- **The private link is a bearer link.** Whoever has it can see the customer's name and email and
  cancel the booking. There's no account, so a lost link can't be recovered (no email delivery), and
  a shared link can't be revoked.
- **No rate limiting.** One client could fill every open time with fake bookings. Guessing a token is
  not practical, because it has 256 bits.
- **Fixed schedule.** The schedule is the seeded slots only. There's no admin view, and no way to add
  or edit times other than the seed.
- **Idempotency records are kept forever.** There is no expiry or clean-up job.
- **Minimal logging.** Unexpected errors are logged by type and code only, never with messages or
  request bodies, which may contain personal data. `LOG_LEVEL` is validated but there is no logging
  library yet.
- **Copying over plain http.** On a phone using the dev server over `http://<LAN IP>`, copying uses an
  older browser fallback. Production over https uses the normal Clipboard API.

## Assistance used

- **Claude Code** (Anthropic): used heavily to write code, tests and docs, under the author's
  direction and review.
- **ChatGPT image generation:** used for the phone mockups in [docs/mockups/mobile](docs/mockups/mobile).
  These are the author's own visual references; the brief supplied none.
- **Libraries:** Next.js, React, Tailwind CSS, Prisma, Zod, lucide-react (icons), Vitest, Testing
  Library and Playwright.

The author directed these decisions:

- the availability-first, three-step flow with a review step
- a compact phone layout with a bottom action bar
- icons and the ticket-style confirmation
- a separate cancel confirmation screen
- short copy, and validation wording
- keeping "diagnosis" wording where the mockups said "repair"

The rules that keep data correct came from the brief and were kept as written: database-enforced
no-double-booking, idempotent retries, and hash-only, unguessable private links.

## Proposed improvements (not implemented)

- **Email the private link,** plus a reminder the day before with a one-tap cancel link. This would
  fix the lost-link limitation and reduce no-shows.
- **Rate-limit** booking creation per client, and add bot protection.
- **Expire idempotency records** after a set time, and run the daily seed on a schedule.
- **Let customers reschedule** in one step (cancel and rebook atomically), rather than cancel and
  book again.
- **Measure in production:** conflict-to-rebooking rate, details-step abandonment, and shop calls
  about bookings.
