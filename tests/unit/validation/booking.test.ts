import { describe, expect, it } from "vitest";
import {
  createBookingBodySchema,
  idempotencyKeySchema,
  managementTokenSchema,
} from "@/backend/validation/booking";

const valid = {
  serviceId: "laptop-diagnosis",
  appointmentId: "6f1c2b9e-3d4a-4f5b-8c7d-1e2f3a4b5c6d",
  name: "  Asha Fictional ",
  email: " asha@example.test ",
};

function fieldErrors(input: unknown): Record<string, string[] | undefined> {
  const result = createBookingBodySchema.safeParse(input);
  if (result.success) return {};
  const fields: Record<string, string[]> = {};
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? "body");
    (fields[key] ??= []).push(issue.message);
  }
  return fields;
}

describe("createBookingBodySchema", () => {
  it("accepts a valid request and trims name and email", () => {
    expect(createBookingBodySchema.parse(valid)).toEqual({
      ...valid,
      name: "Asha Fictional",
      email: "asha@example.test",
    });
  });

  it("strips client-supplied price and duration", () => {
    const parsed = createBookingBodySchema.parse({ ...valid, feeInPaise: 1, durationMinutes: 999 });
    expect(parsed).not.toHaveProperty("feeInPaise");
    expect(parsed).not.toHaveProperty("durationMinutes");
  });

  it("rejects an unknown service", () => {
    expect(fieldErrors({ ...valid, serviceId: "tablet-diagnosis" }).serviceId).toBeDefined();
  });

  it("rejects a malformed appointment id", () => {
    expect(fieldErrors({ ...valid, appointmentId: "42" }).appointmentId).toBeDefined();
  });

  it("rejects blank or overlong names with a customer-friendly message", () => {
    expect(fieldErrors({ ...valid, name: "   " }).name).toEqual(["Enter your name."]);
    expect(fieldErrors({ ...valid, name: "x".repeat(101) }).name).toBeDefined();
  });

  it("rejects names containing digits, in any script", () => {
    for (const name of ["Asha 2", "R2D2", "Priya ४"]) {
      expect(fieldErrors({ ...valid, name }).name).toEqual(["Please enter a valid name."]);
    }
    for (const name of ["Asha Fictional", "Ravi O'Neil-Kumar", "प्रिया शर्मा"]) {
      expect(fieldErrors({ ...valid, name }).name).toBeUndefined();
    }
  });

  it("rejects missing or invalid email addresses", () => {
    expect(fieldErrors({ ...valid, email: "" }).email).toEqual(["Enter your email address."]);
    expect(fieldErrors({ ...valid, email: "not-an-email" }).email).toEqual([
      "Please enter a valid email address.",
    ]);
  });

  it("reports every missing field for an empty or non-object body", () => {
    expect(Object.keys(fieldErrors({})).sort()).toEqual([
      "appointmentId",
      "email",
      "name",
      "serviceId",
    ]);
    expect(createBookingBodySchema.safeParse(null).success).toBe(false);
    expect(createBookingBodySchema.safeParse([valid]).success).toBe(false);
  });
});

describe("idempotencyKeySchema", () => {
  it("accepts a UUID v4 and rejects other values", () => {
    expect(idempotencyKeySchema.safeParse("6f1c2b9e-3d4a-4f5b-8c7d-1e2f3a4b5c6d").success).toBe(
      true,
    );
    expect(idempotencyKeySchema.safeParse("6f1c2b9e-3d4a-1f5b-8c7d-1e2f3a4b5c6d").success).toBe(
      false,
    );
    expect(idempotencyKeySchema.safeParse("retry-1").success).toBe(false);
    expect(idempotencyKeySchema.safeParse(null).success).toBe(false);
  });
});

describe("managementTokenSchema", () => {
  it("accepts only 43-character base64url tokens", () => {
    expect(managementTokenSchema.safeParse("a".repeat(43)).success).toBe(true);
    expect(managementTokenSchema.safeParse("a".repeat(42)).success).toBe(false);
    expect(managementTokenSchema.safeParse("a".repeat(42) + "/").success).toBe(false);
    expect(managementTokenSchema.safeParse("1").success).toBe(false);
  });
});
