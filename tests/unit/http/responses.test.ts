import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  errorResponse,
  internalErrorResponse,
  readJsonBody,
  validationErrorResponse,
} from "@/backend/http/responses";

afterEach(() => vi.restoreAllMocks());

describe("errorResponse", () => {
  it("returns the stable error shape and is never cached", async () => {
    const response = errorResponse(409, "SLOT_TAKEN", "Taken.");
    expect(response.status).toBe(409);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ error: { code: "SLOT_TAKEN", message: "Taken." } });
  });
});

describe("validationErrorResponse", () => {
  it("maps the first message per field", async () => {
    const result = z
      .object({ name: z.string().min(1, "Enter your name."), email: z.email("Bad email.") })
      .safeParse({ name: "", email: "x" });
    if (result.success) throw new Error("expected failure");
    const body = await validationErrorResponse(result.error).json();
    expect(body.error.code).toBe("VALIDATION_FAILED");
    expect(body.error.fields).toEqual({ name: "Enter your name.", email: "Bad email." });
  });
});

describe("internalErrorResponse", () => {
  it("hides the internal message from both the response and the log", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const secret = 'duplicate key (customer_email)=(asha@example.test) SELECT * FROM "booking"';
    const response = internalErrorResponse(
      Object.assign(new Error(secret), { code: "P2002" }),
      "test",
    );

    expect(response.status).toBe(500);
    const text = await response.text();
    expect(text).not.toContain("asha@example.test");
    expect(text).not.toContain("SELECT");
    expect(JSON.parse(text).error.code).toBe("INTERNAL_ERROR");
    expect(JSON.stringify(log.mock.calls)).not.toContain("asha@example.test");
    expect(log.mock.calls[0]?.[1]).toEqual({ route: "test", name: "Error", code: "P2002" });
  });
});

describe("readJsonBody", () => {
  const post = (body: string) => new Request("http://test.local", { method: "POST", body });

  it("parses valid JSON", async () => {
    expect(await readJsonBody(post('{"a":1}'))).toEqual({ ok: true, value: { a: 1 } });
  });

  it("rejects malformed JSON with INVALID_JSON", async () => {
    const result = await readJsonBody(post("{nope"));
    expect(result.ok).toBe(false);
    if (!result.ok) expect((await result.response.json()).error.code).toBe("INVALID_JSON");
  });

  it("rejects oversized bodies with 413", async () => {
    const result = await readJsonBody(post(JSON.stringify({ a: "x".repeat(20_000) })));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).toBe(413);
  });
});
