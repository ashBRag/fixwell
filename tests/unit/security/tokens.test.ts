import { describe, expect, it } from "vitest";
import {
  MANAGEMENT_TOKEN_PATTERN,
  generateBookingReference,
  generateManagementToken,
  hashManagementToken,
} from "@/backend/security/tokens";

describe("management tokens", () => {
  it("are 256-bit base64url strings that match the accepted pattern", () => {
    const token = generateManagementToken();
    expect(token).toMatch(MANAGEMENT_TOKEN_PATTERN);
    expect(Buffer.from(token, "base64url")).toHaveLength(32);
  });

  it("are unique across many generations", () => {
    const tokens = new Set(Array.from({ length: 1000 }, generateManagementToken));
    expect(tokens.size).toBe(1000);
  });

  it("hash deterministically to SHA-256 hex that does not contain the token", () => {
    const token = generateManagementToken();
    const hash = hashManagementToken(token);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashManagementToken(token)).toBe(hash);
    expect(hash).not.toContain(token);
    expect(hashManagementToken(generateManagementToken())).not.toBe(hash);
  });
});

describe("booking references", () => {
  it("use the FW-XXXX-XXXX format without look-alike characters", () => {
    for (let i = 0; i < 200; i += 1) {
      expect(generateBookingReference()).toMatch(
        /^FW-[2-9A-HJKMNP-TV-Z]{4}-[2-9A-HJKMNP-TV-Z]{4}$/,
      );
    }
  });
});
