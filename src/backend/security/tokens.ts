import { createHash, randomBytes, randomInt } from "node:crypto";

/**
 * Private management tokens: 256 bits from the CSPRNG, base64url-encoded
 * (43 characters). Only the SHA-256 hash is stored. A plain hash (no salt or
 * slow KDF) is appropriate because the input is already high-entropy random.
 */
const MANAGEMENT_TOKEN_BYTES = 32;
export const MANAGEMENT_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export function generateManagementToken(): string {
  return randomBytes(MANAGEMENT_TOKEN_BYTES).toString("base64url");
}

export function hashManagementToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/**
 * Human-readable booking reference for conversations with staff, e.g.
 * "FW-7KQ2-M9XD". Random rather than sequential, and never grants access.
 * Alphabet omits look-alike characters (0/O, 1/I/L) and U.
 */
const REFERENCE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";

export function generateBookingReference(): string {
  let chars = "";
  for (let i = 0; i < 8; i += 1) {
    chars += REFERENCE_ALPHABET[randomInt(REFERENCE_ALPHABET.length)];
  }
  return `FW-${chars.slice(0, 4)}-${chars.slice(4)}`;
}
