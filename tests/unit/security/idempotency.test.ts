import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { deriveIdempotencyMaterial } from "@/backend/security/idempotency";
import { generateManagementToken } from "@/backend/security/tokens";

describe("deriveIdempotencyMaterial", () => {
  it("derives a stable lookup hash that does not reveal the raw key", () => {
    const key = randomUUID();
    const material = deriveIdempotencyMaterial(key);
    expect(material.keyHash).toMatch(/^[0-9a-f]{64}$/);
    expect(deriveIdempotencyMaterial(key).keyHash).toBe(material.keyHash);
    expect(deriveIdempotencyMaterial(randomUUID()).keyHash).not.toBe(material.keyHash);
    expect(material.keyHash).not.toContain(key.replaceAll("-", ""));
  });

  it("binds the request hash to both the key and the request", () => {
    const key = randomUUID();
    const a = deriveIdempotencyMaterial(key);
    expect(a.requestHash("req")).toBe(deriveIdempotencyMaterial(key).requestHash("req"));
    expect(a.requestHash("req")).not.toBe(a.requestHash("other"));
    expect(a.requestHash("req")).not.toBe(
      deriveIdempotencyMaterial(randomUUID()).requestHash("req"),
    );
  });

  it("round-trips a sealed token with the same key, without storing it in clear", () => {
    const key = randomUUID();
    const token = generateManagementToken();
    const sealed = deriveIdempotencyMaterial(key).sealToken(token);
    expect(sealed).not.toContain(token);
    expect(deriveIdempotencyMaterial(key).openToken(sealed)).toBe(token);
  });

  it("refuses to open a sealed token with a different key", () => {
    const sealed = deriveIdempotencyMaterial(randomUUID()).sealToken(generateManagementToken());
    expect(deriveIdempotencyMaterial(randomUUID()).openToken(sealed)).toBeNull();
  });

  it("rejects tampered or malformed sealed values", () => {
    const material = deriveIdempotencyMaterial(randomUUID());
    const sealed = material.sealToken(generateManagementToken());
    const parts = sealed.split(".");
    const last = parts[3] ?? "";
    const flipped = (last[0] === "A" ? "B" : "A") + last.slice(1);
    expect(material.openToken([...parts.slice(0, 3), flipped].join("."))).toBeNull();
    expect(material.openToken("v2." + parts.slice(1).join("."))).toBeNull();
    expect(material.openToken("garbage")).toBeNull();
  });
});
