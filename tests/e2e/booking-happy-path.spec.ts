import {
  bookButton,
  continueButton,
  chooseServiceAndTime,
  CUSTOMER,
  expect,
  fillDetails,
  test,
} from "./helpers/fixtures";

test("books a laptop diagnosis and reopens it from the private link", async ({ page, browser }) => {
  await page.goto("/");
  // Availability and fees are visible before any personal details are asked for.
  await expect(page.getByRole("radio", { name: "Laptop diagnosis ₹499" })).toBeVisible();
  await expect(page.getByText(/diagnostic fee only, not a repair quote/i)).toBeVisible();
  await expect(page.locator('input[name="appointment"]:not(:disabled)')).toHaveCount(6);
  await expect(page.getByLabel("Full name")).toHaveCount(0);

  const time = await chooseServiceAndTime(page);
  await fillDetails(page);
  await bookButton(page).click();

  await expect(page.getByRole("heading", { name: "Booking successful!" })).toBeVisible();
  const ticket = page.getByRole("article", { name: "Booking details" });
  await expect(ticket).toContainText("Laptop diagnosis");
  await expect(ticket).toContainText(time);
  await expect(ticket).toContainText("₹499");
  await expect(ticket).toContainText(CUSTOMER.name);
  await expect(ticket).toContainText(/FW-[2-9A-Z]{4}-[2-9A-Z]{4}/);

  const link = await page.getByLabel("Your private link").inputValue();
  expect(link).toMatch(/\/bookings\/[A-Za-z0-9_-]{43}$/);
  await expect(page).toHaveURL(link); // "?new=1" is dropped from the address bar

  // Reload: the saved booking is still there.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Booking successful!" })).toBeVisible();
  await expect(page.getByRole("article", { name: "Booking details" })).toContainText(time);

  // A fresh browser (no shared state) opens the same booking from the link alone.
  const other = await browser.newContext();
  const fresh = await other.newPage();
  const response = await fresh.goto(link);
  expect(response?.headers()["referrer-policy"]).toBe("no-referrer");
  await expect(fresh.getByRole("article", { name: "Booking details" })).toContainText(
    CUSTOMER.email,
  );
  await other.close();

  // The booked time now shows as unavailable to the next customer.
  await page.goto("/");
  await expect(page.locator('input[name="appointment"]:not(:disabled)')).toHaveCount(5);
});

test("an unknown or mangled private link shows a safe not-found page", async ({ page }) => {
  for (const path of ["/bookings/not-a-real-token", `/bookings/${"x".repeat(43)}`]) {
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole("heading", { name: "This booking link doesn't work" }),
    ).toBeVisible();
  }
});

test("asks for missing details with messages tied to each field", async ({ page }) => {
  await chooseServiceAndTime(page);
  await page.getByLabel("Email address").fill("asha@");
  await continueButton(page).click();
  const name = page.getByLabel("Full name");
  await expect(name).toBeFocused();
  await expect(name).toHaveAttribute("aria-invalid", "true");
  await expect(name).toHaveAccessibleDescription(/Enter your name\./);
  await expect(page.getByLabel("Email address")).toHaveAccessibleDescription(
    /Please enter a valid email address\./,
  );
});

test("Back keeps the chosen service and time", async ({ page }) => {
  const time = await chooseServiceAndTime(page, 2);
  await page.getByLabel("Full name").fill("Asha");
  await page.goBack();
  await expect(page.getByRole("radio", { name: "Laptop diagnosis ₹499" })).toBeChecked();
  await expect(page.getByRole("radio", { name: time })).toBeChecked();
  await page.goForward();
  await expect(page.getByLabel("Full name")).toHaveValue("Asha");
});
