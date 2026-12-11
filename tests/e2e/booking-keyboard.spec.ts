import { CUSTOMER, expect, test } from "./helpers/fixtures";

test("the whole booking can be completed with the keyboard alone", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Book a diagnosis" })).toBeVisible();

  // Skip link first, so keyboard users can jump past the header.
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();

  // Service radios: Tab into the group, Space picks, Arrow moves the choice.
  await page.getByRole("link", { name: "Fixwell" }).focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("radio", { name: "Phone diagnosis ₹299" })).toBeFocused();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("radio", { name: "Laptop diagnosis ₹499" })).toBeChecked();

  // Day tabs are one Tab stop (arrow keys move between days), then the first open time.
  await page.keyboard.press("Tab");
  await expect(page.locator('input[name="day"]:checked')).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  await expect(page.locator('input[name="appointment"]:checked')).toHaveCount(1);

  // Then the summary's Continue button.
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Continue" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Your details" })).toBeFocused();

  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Full name")).toBeFocused();
  await page.keyboard.type(CUSTOMER.name);
  await page.keyboard.press("Tab");
  await page.keyboard.type(CUSTOMER.email);
  await page.keyboard.press("Enter");

  // Review step: focus lands on its heading, then Tab reaches "Confirm booking"
  // (on narrow screens "Back" comes first).
  await expect(page.getByRole("heading", { name: "Confirm your booking" })).toBeFocused();
  const confirm = page.getByRole("button", { name: /^Confirm booking/ });
  for (let i = 0; i < 3 && !(await confirm.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press("Tab");
  }
  await expect(confirm).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(page.getByRole("heading", { name: "Booking successful!" })).toBeVisible();
});
