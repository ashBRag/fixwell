import { bookButton, chooseServiceAndTime, expect, fillDetails, test } from "./helpers/fixtures";

test("cancels a future booking for free and releases the time", async ({ page }) => {
  const time = await chooseServiceAndTime(page);
  await fillDetails(page);
  await bookButton(page).click();
  await expect(page.getByRole("heading", { name: "Booking successful!" })).toBeVisible();

  // The confirm screen: "Keep booking" changes nothing.
  await page.getByRole("link", { name: "Cancel booking" }).click();
  await expect(page.getByRole("heading", { name: "Cancel this booking?" })).toBeFocused();
  await expect(page.getByText("Once cancelled, you'll lose this slot.")).toBeVisible();
  await page.getByRole("link", { name: "Keep booking" }).click();
  await expect(page.getByRole("heading", { name: "Booking successful!" })).toBeVisible();

  await page.getByRole("link", { name: "Cancel booking" }).click();
  await page.getByRole("button", { name: "Cancel booking" }).click();

  const heading = page.getByRole("heading", { name: "Booking cancelled" });
  await expect(heading).toBeVisible();
  await expect(heading).toBeFocused();
  await expect(page.getByRole("article", { name: "Booking details" })).toContainText("Cancelled");
  await expect(page.getByRole("link", { name: "Cancel booking" })).toHaveCount(0);

  // The status persists, and the time is open again for someone else.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Booking cancelled" })).toBeVisible();
  await page.getByRole("link", { name: "Book another time" }).click();
  await expect(page.getByRole("radio", { name: time })).toBeEnabled();
  await expect(page.locator('input[name="appointment"]:not(:disabled)')).toHaveCount(6);
});

test("the cancel screen of a cancelled booking goes back to the booking", async ({ page }) => {
  await chooseServiceAndTime(page);
  await fillDetails(page);
  await bookButton(page).click();
  await expect(page.getByRole("heading", { name: "Booking successful!" })).toBeVisible();
  const bookingUrl = page.url();

  await page.getByRole("link", { name: "Cancel booking" }).click();
  await page.getByRole("button", { name: "Cancel booking" }).click();
  await expect(page.getByRole("heading", { name: "Booking cancelled" })).toBeVisible();

  // Opening the cancel screen again (e.g. from history) can't cancel twice.
  await page.goto(`${bookingUrl}/cancel`);
  await expect(page).toHaveURL(bookingUrl);
  await expect(page.getByRole("heading", { name: "Booking cancelled" })).toBeVisible();
});
