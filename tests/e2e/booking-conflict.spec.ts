import { fillAllSlotsExcept } from "./helpers/run-db";
import {
  bookButton,
  chooseServiceAndTime,
  CUSTOMER,
  expect,
  fillDetails,
  test,
} from "./helpers/fixtures";

test("losing a race for a time keeps your details and offers the nearest time", async ({
  page,
  browser,
}) => {
  // Two customers have the same time open and their details filled in.
  const rivalContext = await browser.newContext();
  const rival = await rivalContext.newPage();
  await chooseServiceAndTime(rival, 0);
  await fillDetails(rival, { name: "Ravi Fictional", email: "ravi.fictional@example.test" });
  await chooseServiceAndTime(page, 0);
  await fillDetails(page);

  // The rival books first.
  await bookButton(rival).click();
  await expect(rival.getByRole("heading", { name: "Booking successful!" })).toBeVisible();
  await rivalContext.close();

  await bookButton(page).click();
  // Scoped to <main>: Next.js adds its own role="alert" route announcer.
  const alert = page.getByRole("main").getByRole("alert");
  await expect(alert).toContainText("Someone has just booked");
  await expect(alert).toContainText("Your details are saved");
  await expect(alert).toBeFocused();
  await expect(page.getByRole("group", { name: "Booking to confirm" })).toContainText(
    CUSTOMER.name,
  );

  // One tap books the suggested time, with no retyping.
  await alert.getByRole("button", { name: /instead$/ }).click();
  await expect(page.getByRole("heading", { name: "Booking successful!" })).toBeVisible();
  await expect(page.getByRole("article", { name: "Booking details" })).toContainText(CUSTOMER.name);
});

test("shows a clear empty state when every time is booked", async ({ page }) => {
  fillAllSlotsExcept(0);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "No open times right now" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Check again" })).toBeVisible();
});
