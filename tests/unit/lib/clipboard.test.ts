import { afterEach, describe, expect, it, vi } from "vitest";
import { copyText } from "@/lib/clipboard";

const originalClipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");
const originalExecCommand = document.execCommand;

function setClipboard(value: Partial<Clipboard> | undefined) {
  Object.defineProperty(navigator, "clipboard", { value, configurable: true });
}

afterEach(() => {
  if (originalClipboard) Object.defineProperty(navigator, "clipboard", originalClipboard);
  else Reflect.deleteProperty(navigator, "clipboard");
  document.execCommand = originalExecCommand;
});

describe("copyText", () => {
  it("uses the Clipboard API when the page has it", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    setClipboard({ writeText });
    await expect(copyText("FW-TEST-0001")).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith("FW-TEST-0001");
  });

  it("falls back to select-and-copy on an http page (no Clipboard API), e.g. a phone on the LAN", async () => {
    setClipboard(undefined);
    let copied = "";
    document.execCommand = vi.fn((command: string) => {
      copied = command === "copy" ? (document.querySelector("textarea")?.value ?? "") : "";
      return true;
    });
    await expect(copyText("FW-TEST-0001")).resolves.toBe(true);
    expect(copied).toBe("FW-TEST-0001");
    expect(document.querySelector("textarea")).toBeNull(); // cleaned up
  });

  it("falls back when the Clipboard API refuses, and reports failure if that fails too", async () => {
    setClipboard({ writeText: vi.fn(() => Promise.reject(new Error("denied"))) });
    document.execCommand = vi.fn(() => false);
    await expect(copyText("x")).resolves.toBe(false);
  });
});
