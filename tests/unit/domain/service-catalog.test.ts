import { describe, expect, it } from "vitest";
import { SERVICE_CATALOG } from "@/backend/domain/service-catalog";

describe("SERVICE_CATALOG", () => {
  it("defines the two diagnostic services with server-owned fees and durations", () => {
    expect(
      SERVICE_CATALOG.map(({ id, feeInPaise, durationMinutes }) => ({
        id,
        feeInPaise,
        durationMinutes,
      })),
    ).toEqual([
      { id: "phone-diagnosis", feeInPaise: 29_900, durationMinutes: 30 },
      { id: "laptop-diagnosis", feeInPaise: 49_900, durationMinutes: 30 },
    ]);
  });
});
