import { test as base, expect, type Page } from "@playwright/test";
import { resetBookableWindow } from "./run-db";

/**
 * Auto-fixtures (not top-level hooks, which would register only for the first
 * spec file that imports this module): every test starts from the six seeded
 * open slots, and fails if the browser logs an unexpected error.
 */
export const test = base.extend<{ freshSlots: void; failOnConsoleErrors: void }>({
  freshSlots: [
    async ({}, use) => {
      resetBookableWindow();
      await use();
    },
    { auto: true },
  ],
  failOnConsoleErrors: [
    async ({ page }, use, testInfo) => {
      const errors: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      page.on("pageerror", (error) => errors.push(error.message));
      await use();
      // Expected 4xx responses (slot conflict, unknown link) are logged by the
      // browser as failed resources; anything else is a real error.
      const unexpected = errors.filter((text) => !/status of (404|409)/.test(text));
      expect(unexpected, `console errors in "${testInfo.title}"`).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export const CUSTOMER = { name: "Asha Fictional", email: "asha.fictional@example.test" };

/** Picks the laptop diagnosis and the n-th open time by clicking, as a customer would. */
export async function chooseServiceAndTime(page: Page, timeIndex = 0): Promise<string> {
  await page.goto("/");
  await page.getByText("Laptop", { exact: true }).click();
  const time = page.locator('input[name="appointment"]:not(:disabled)').nth(timeIndex);
  // Only one day's times are shown at a time: open that time's day tab first.
  const day = await time.locator("xpath=ancestor::*[@data-day][1]").getAttribute("data-day");
  await page.locator(`input[name="day"][value="${day}"]`).locator("xpath=..").click();
  const label = (await time.locator("xpath=..").innerText()).trim();
  await time.locator("xpath=..").click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Your details" })).toBeVisible();
  return label;
}

/** Fills the details form and continues to the review step. */
export async function fillDetails(page: Page, who = CUSTOMER): Promise<void> {
  await page.getByLabel("Full name").fill(who.name);
  await page.getByLabel("Email address").fill(who.email);
  await continueButton(page).click();
  await expect(page.getByRole("heading", { name: "Confirm your booking" })).toBeVisible();
}

export const continueButton = (page: Page) => page.getByRole("button", { name: "Continue" });

/** The review step's button that actually makes the booking. */
export const bookButton = (page: Page) => page.getByRole("button", { name: /^Confirm booking/ });
