import { describe, expect, it } from "vitest";
import { parseServerEnv } from "@/backend/validation/env";

const VALID_URL = "postgresql://user:s3cret-value@localhost:5432/fixwell";

describe("parseServerEnv", () => {
  it("accepts a postgres URL and applies defaults", () => {
    expect(parseServerEnv({ DATABASE_URL: VALID_URL })).toEqual({
      DATABASE_URL: VALID_URL,
      NODE_ENV: "development",
      LOG_LEVEL: "info",
    });
  });

  it("rejects a missing DATABASE_URL", () => {
    expect(() => parseServerEnv({})).toThrow(/DATABASE_URL/);
  });

  it("rejects non-postgres URLs", () => {
    expect(() => parseServerEnv({ DATABASE_URL: "mysql://localhost/db" })).toThrow(/DATABASE_URL/);
  });

  it("rejects unknown log levels", () => {
    expect(() => parseServerEnv({ DATABASE_URL: VALID_URL, LOG_LEVEL: "loud" })).toThrow(
      /LOG_LEVEL/,
    );
  });

  it("never includes variable values in the error message", () => {
    const secretLooking = "mysql://user:s3cret-value@localhost/db";
    expect(() => parseServerEnv({ DATABASE_URL: secretLooking })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining("s3cret-value") }),
    );
  });
});
