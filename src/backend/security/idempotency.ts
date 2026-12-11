import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from "node:crypto";

/**
 * Key material derived from a client-supplied Idempotency-Key (a random UUID
 * v4, ~122 bits). Every stored value depends on the raw key, which the server
 * never stores:
 *   - keyHash      locates the record;
 *   - requestHash  binds the key to one normalised request;
 *   - seal/open    encrypt the private management token so an identical retry
 *                  can receive the same link, while the database alone (without
 *                  the raw key) cannot recover it.
 * Independent sub-keys come from HKDF-SHA256 with distinct `info` labels.
 */
export interface IdempotencyMaterial {
  readonly keyHash: string;
  requestHash(canonicalRequest: string): string;
  sealToken(token: string): string;
  /** Returns null if the sealed value is malformed or fails authentication. */
  openToken(sealed: string): string | null;
}

const SEAL_VERSION = "v1";
const IV_BYTES = 12;

function subKey(rawKey: string, label: string): Buffer {
  return Buffer.from(
    hkdfSync("sha256", Buffer.from(rawKey, "utf8"), Buffer.alloc(0), `fixwell/${label}`, 32),
  );
}

export function deriveIdempotencyMaterial(rawKey: string): IdempotencyMaterial {
  const keyHash = subKey(rawKey, "idempotency/lookup").toString("hex");
  const requestKey = subKey(rawKey, "idempotency/request");
  const sealKey = subKey(rawKey, "idempotency/seal");
  const aad = Buffer.from(keyHash, "utf8");

  return {
    keyHash,
    requestHash(canonicalRequest) {
      return createHmac("sha256", requestKey).update(canonicalRequest, "utf8").digest("hex");
    },
    sealToken(token) {
      const iv = randomBytes(IV_BYTES);
      const cipher = createCipheriv("aes-256-gcm", sealKey, iv).setAAD(aad);
      const ciphertext = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
      const tag = cipher.getAuthTag();
      const encoded = [iv, tag, ciphertext].map((part) => part.toString("base64url"));
      return [SEAL_VERSION, ...encoded].join(".");
    },
    openToken(sealed) {
      const [version, iv, tag, ciphertext, ...rest] = sealed.split(".");
      if (version !== SEAL_VERSION || !iv || !tag || ciphertext === undefined || rest.length > 0) {
        return null;
      }
      try {
        const decipher = createDecipheriv("aes-256-gcm", sealKey, Buffer.from(iv, "base64url"))
          .setAAD(aad)
          .setAuthTag(Buffer.from(tag, "base64url"));
        return Buffer.concat([
          decipher.update(Buffer.from(ciphertext, "base64url")),
          decipher.final(),
        ]).toString("utf8");
      } catch {
        // Authentication failure: wrong key or tampered data. Callers treat
        // null as an internal error, so this is not silently ignored.
        return null;
      }
    },
  };
}
