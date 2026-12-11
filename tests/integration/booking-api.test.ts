import { createHash, randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { GET as getAppointments } from "@/app/api/appointments/route";
import { POST as cancelBooking } from "@/app/api/bookings/[token]/cancel/route";
import { GET as getBooking } from "@/app/api/bookings/[token]/route";
import { POST as postBooking } from "@/app/api/bookings/route";
import { GET as getServices } from "@/app/api/services/route";
import { getPrisma } from "@/backend/db/client";
import { generateManagementToken, hashManagementToken } from "@/backend/security/tokens";
import { cleanupWindow, createSlot, ensureServices, timeWindow } from "./helpers/fixtures";
import { createTestPrisma } from "./helpers/test-db";

/**
 * Exercises the real route handlers, services and PostgreSQL. Only the
 * Prisma singleton is redirected to the dedicated test database. Handlers use
 * the real clock, so "future" slots sit in 2034 and "past" ones in 2021.
 */
vi.mock("@/backend/db/client", async () => {
  const { createTestPrisma: create } = await import("./helpers/test-db");
  const client = create();
  return { getPrisma: () => client };
});

const prisma = getPrisma();
const future = timeWindow("2034-06-01T04:30:00Z");
const past = timeWindow("2021-06-01T04:30:00Z");

const ASHA = { name: "Asha Fictional", email: "asha.fictional@example.test" };
const RAVI = { name: "Ravi Fictional", email: "ravi.fictional@example.test" };

function post(body: unknown, key: string | null = randomUUID()): Promise<Response> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (key !== null) headers["idempotency-key"] = key;
  const payload = typeof body === "string" ? body : JSON.stringify(body);
  return postBooking(
    new Request("http://test.local/api/bookings", { method: "POST", headers, body: payload }),
  );
}

const ctx = (token: string) => ({ params: Promise.resolve({ token }) });
const view = (token: string) =>
  getBooking(new Request(`http://test.local/api/bookings/${token}`), ctx(token));
const cancel = (token: string) =>
  cancelBooking(
    new Request(`http://test.local/api/bookings/${token}/cancel`, { method: "POST" }),
    ctx(token),
  );

async function bookFutureSlot(minutes = 0, who = ASHA) {
  const slot = await createSlot(prisma, future.at(minutes));
  const response = await post({ serviceId: "laptop-diagnosis", appointmentId: slot.id, ...who });
  expect(response.status).toBe(201);
  const body = await response.json();
  return { slot, token: body.managementToken as string, body };
}

beforeAll(async () => {
  await ensureServices(prisma);
  await Promise.all([cleanupWindow(prisma, future.range), cleanupWindow(prisma, past.range)]);
});
afterEach(async () => {
  await Promise.all([cleanupWindow(prisma, future.range), cleanupWindow(prisma, past.range)]);
});
afterAll(() => prisma.$disconnect());

describe("GET /api/services", () => {
  it("returns the server-owned diagnostic fees and durations", async () => {
    const response = await getServices();
    expect(response.status).toBe(200);
    const { services } = await response.json();
    expect(services).toEqual([
      expect.objectContaining({
        id: "phone-diagnosis",
        feeInPaise: 29_900,
        currency: "INR",
        durationMinutes: 30,
      }),
      expect.objectContaining({
        id: "laptop-diagnosis",
        feeInPaise: 49_900,
        currency: "INR",
        durationMinutes: 30,
      }),
    ]);
  });
});

describe("POST /api/bookings", () => {
  it("books with server-owned price/duration and returns no customer PII", async () => {
    const slot = await createSlot(prisma, future.at(0));
    const response = await post({
      serviceId: "laptop-diagnosis",
      appointmentId: slot.id,
      ...ASHA,
      feeInPaise: 100,
      durationMinutes: 5,
    });

    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const text = await response.text();
    expect(text).not.toContain(ASHA.email);
    expect(text).not.toContain(ASHA.name);
    const body = JSON.parse(text);
    expect(body.booking).toMatchObject({
      status: "CONFIRMED",
      feeInPaise: 49_900,
      durationMinutes: 30,
      canCancel: true,
      service: { id: "laptop-diagnosis", name: "Laptop diagnosis" },
      appointment: { startsAt: slot.startsAt.toISOString(), endsAt: slot.endsAt.toISOString() },
    });
    expect(body.booking.reference).toMatch(/^FW-/);
    expect(body.managementToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(body.booking).not.toHaveProperty("id");
    expect(body.booking).not.toHaveProperty("tokenHash");
  });

  it("stores only the token hash, never the token itself", async () => {
    const { slot, token } = await bookFutureSlot();
    const row = await prisma.booking.findFirstOrThrow({ where: { appointmentId: slot.id } });
    expect(row.tokenHash).toBe(createHash("sha256").update(token).digest("hex"));
    expect(JSON.stringify(row)).not.toContain(token);
    const request = await prisma.bookingRequest.findFirstOrThrow({ where: { bookingId: row.id } });
    expect(JSON.stringify(request)).not.toContain(token);
  });

  it("returns 409 SLOT_TAKEN when the slot already holds a confirmed booking", async () => {
    const { slot } = await bookFutureSlot();
    const response = await post({ serviceId: "phone-diagnosis", appointmentId: slot.id, ...RAVI });
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      error: { code: "SLOT_TAKEN", message: expect.any(String) },
    });
  });

  it("replays an identical retry with the same key and header, without a second row", async () => {
    const slot = await createSlot(prisma, future.at(0));
    const key = randomUUID();
    const body = { serviceId: "phone-diagnosis", appointmentId: slot.id, ...ASHA };
    const first = await (await post(body, key)).json();
    const retry = await post(body, key);

    expect(retry.status).toBe(201);
    expect(retry.headers.get("idempotent-replayed")).toBe("true");
    const replayed = await retry.json();
    expect(replayed.managementToken).toBe(first.managementToken);
    expect(replayed.booking.reference).toBe(first.booking.reference);
    expect(await prisma.booking.count({ where: { appointmentId: slot.id } })).toBe(1);
  });

  it("rejects the same key with a different payload (422 IDEMPOTENCY_KEY_REUSED)", async () => {
    const slot = await createSlot(prisma, future.at(0));
    const key = randomUUID();
    await post({ serviceId: "phone-diagnosis", appointmentId: slot.id, ...ASHA }, key);
    const response = await post(
      { serviceId: "laptop-diagnosis", appointmentId: slot.id, ...ASHA },
      key,
    );
    expect(response.status).toBe(422);
    expect((await response.json()).error.code).toBe("IDEMPOTENCY_KEY_REUSED");
  });

  it("rejects a past appointment (422) and an unknown one (422)", async () => {
    const old = await createSlot(prisma, past.at(0));
    const pastResponse = await post({
      serviceId: "phone-diagnosis",
      appointmentId: old.id,
      ...ASHA,
    });
    expect(pastResponse.status).toBe(422);
    expect((await pastResponse.json()).error.code).toBe("APPOINTMENT_NOT_BOOKABLE");

    const unknown = await post({
      serviceId: "phone-diagnosis",
      appointmentId: randomUUID(),
      ...ASHA,
    });
    expect(unknown.status).toBe(422);
    expect((await unknown.json()).error.code).toBe("APPOINTMENT_NOT_FOUND");
    expect(await prisma.booking.count({ where: { appointmentId: old.id } })).toBe(0);
  });

  it("validates the body and reports field messages (400)", async () => {
    const response = await post({
      serviceId: "tablet",
      appointmentId: "1",
      name: " ",
      email: "nope",
    });
    expect(response.status).toBe(400);
    const { error } = await response.json();
    expect(error.code).toBe("VALIDATION_FAILED");
    expect(Object.keys(error.fields).sort()).toEqual([
      "appointmentId",
      "email",
      "name",
      "serviceId",
    ]);
  });

  it("rejects malformed JSON and a missing or invalid Idempotency-Key (400)", async () => {
    const malformed = await post("{not json");
    expect(malformed.status).toBe(400);
    expect((await malformed.json()).error.code).toBe("INVALID_JSON");

    for (const key of [null, "retry-1"]) {
      const response = await post({ serviceId: "phone-diagnosis" }, key);
      expect(response.status).toBe(400);
      expect((await response.json()).error.code).toBe("IDEMPOTENCY_KEY_INVALID");
    }
  });
});

describe("GET /api/appointments", () => {
  it("lists future slots with availability and no booking or customer data", async () => {
    const { slot, token } = await bookFutureSlot(0);
    const open = await createSlot(prisma, future.at(60));
    await createSlot(prisma, past.at(0));

    const response = await getAppointments();
    expect(response.status).toBe(200);
    const text = await response.text();
    for (const secret of [ASHA.name, ASHA.email, token, hashManagementToken(token), "FW-"]) {
      expect(text).not.toContain(secret);
    }
    const { timeZone, appointments } = JSON.parse(text);
    expect(timeZone).toBe("Asia/Kolkata");
    const ours = appointments.filter((a: { id: string }) => [slot.id, open.id].includes(a.id));
    expect(ours).toEqual([
      {
        id: slot.id,
        startsAt: slot.startsAt.toISOString(),
        endsAt: slot.endsAt.toISOString(),
        available: false,
      },
      {
        id: open.id,
        startsAt: open.startsAt.toISOString(),
        endsAt: open.endsAt.toISOString(),
        available: true,
      },
    ]);
    expect(appointments.every((a: { startsAt: string }) => new Date(a.startsAt) > new Date())).toBe(
      true,
    );
  });
});

describe("GET /api/bookings/[token]", () => {
  it("returns the private booking, including customer details, from a fresh connection", async () => {
    const { token, body } = await bookFutureSlot();
    const fresh = createTestPrisma();
    try {
      // Persistence: a brand-new client (as after a server restart) sees the row.
      expect(await fresh.booking.count({ where: { reference: body.booking.reference } })).toBe(1);
    } finally {
      await fresh.$disconnect();
    }

    const response = await view(token);
    expect(response.status).toBe(200);
    const { booking } = await response.json();
    expect(booking).toMatchObject({
      reference: body.booking.reference,
      status: "CONFIRMED",
      customer: ASHA,
      canCancel: true,
    });
  });

  it("grants nothing for a booking id, reference, unknown or malformed token (same 404)", async () => {
    const { slot, body } = await bookFutureSlot();
    const row = await prisma.booking.findFirstOrThrow({ where: { appointmentId: slot.id } });
    const attempts = [row.id, body.booking.reference, generateManagementToken(), "1", "../x"];

    const bodies = new Set<string>();
    for (const attempt of attempts) {
      for (const response of [await view(attempt), await cancel(attempt)]) {
        expect(response.status).toBe(404);
        bodies.add(await response.text());
      }
    }
    expect(bodies.size).toBe(1);
    expect([...bodies][0]).toContain("BOOKING_NOT_FOUND");
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: row.id } })).status).toBe(
      "CONFIRMED",
    );
  });

  it("a token only ever opens its own booking", async () => {
    const asha = await bookFutureSlot(0, ASHA);
    const ravi = await bookFutureSlot(60, RAVI);
    const ashaView = await (await view(asha.token)).json();
    const raviView = await (await view(ravi.token)).json();
    expect(ashaView.booking.customer).toEqual(ASHA);
    expect(raviView.booking.customer).toEqual(RAVI);
  });
});

describe("POST /api/bookings/[token]/cancel", () => {
  it("cancels immediately, releases the slot, and is safe to retry", async () => {
    const { slot, token } = await bookFutureSlot();

    const response = await cancel(token);
    expect(response.status).toBe(200);
    const { booking } = await response.json();
    expect(booking).toMatchObject({ status: "CANCELLED", canCancel: false });
    expect(booking.cancelledAt).toEqual(expect.any(String));

    const again = await cancel(token);
    expect(again.status).toBe(200);
    expect((await again.json()).booking.cancelledAt).toBe(booking.cancelledAt);

    const { appointments } = await (await getAppointments()).json();
    expect(appointments.find((a: { id: string }) => a.id === slot.id)?.available).toBe(true);

    const rebook = await post({ serviceId: "phone-diagnosis", appointmentId: slot.id, ...RAVI });
    expect(rebook.status).toBe(201);
    expect((await (await view(token)).json()).booking.status).toBe("CANCELLED");
  });

  it("refuses to cancel an appointment that has already passed (409)", async () => {
    const old = await createSlot(prisma, past.at(0));
    const token = generateManagementToken();
    await prisma.booking.create({
      data: {
        appointmentId: old.id,
        serviceId: "phone-diagnosis",
        reference: "FW-PAST-TEST",
        customerName: ASHA.name,
        customerEmail: ASHA.email,
        feeInPaise: 29_900,
        durationMinutes: 30,
        tokenHash: hashManagementToken(token),
      },
    });

    const response = await cancel(token);
    expect(response.status).toBe(409);
    expect((await response.json()).error.code).toBe("BOOKING_NOT_CANCELLABLE");
    expect((await (await view(token)).json()).booking).toMatchObject({
      status: "CONFIRMED",
      canCancel: false,
    });
  });
});
