import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BookingFlow } from "@/components/booking/booking-flow";
import { bookingCreated, jsonResponse, NOW_ISO, SERVICES, SLOTS } from "./fixtures";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));

const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  window.history.replaceState(null, "", "/");
});
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  push.mockReset();
});

function renderFlow(slots = SLOTS) {
  const user = userEvent.setup();
  render(<BookingFlow services={SERVICES} initialSlots={slots} nowIso={NOW_ISO} />);
  return user;
}

async function chooseAndContinue(user: ReturnType<typeof userEvent.setup>, time = "10:00 am") {
  await user.click(screen.getByRole("radio", { name: /Laptop diagnosis/ }));
  await user.click(screen.getByRole("radio", { name: time }));
  await user.click(screen.getByRole("button", { name: /^Continue/ }));
  await screen.findByRole("heading", { name: "Your details" });
}

async function fillDetails(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Full name"), "Asha Fictional");
  await user.type(screen.getByLabelText("Email address"), "asha@example.test");
}

/** Details form → review step. */
async function continueToReview(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: /^Continue/ }));
  await screen.findByRole("heading", { name: "Confirm your booking" });
}

const bookButton = () => screen.getByRole("button", { name: /^Confirm booking/ });
const postedBodies = () =>
  fetchMock.mock.calls
    .filter(([, init]) => init?.method === "POST")
    .map(([, init]) => ({
      body: JSON.parse(String(init?.body)) as Record<string, string>,
      key: new Headers(init?.headers).get("idempotency-key"),
    }));

describe("choosing a service and time", () => {
  it("shows fees, duration and open times before asking for any personal details", () => {
    renderFlow();
    expect(screen.getByRole("radio", { name: "Phone diagnosis ₹299" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Laptop diagnosis ₹499" })).toBeInTheDocument();
    expect(screen.getByText(/diagnostic fee only, not a repair quote/i)).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "10:00 am" })).toBeEnabled();
    expect(screen.queryByLabelText("Full name")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Email address")).not.toBeInTheDocument();
  });

  it("shows one shop day at a time, with day tabs, and disables booked times", async () => {
    const user = renderFlow();
    // The first day with open times is shown; later days wait behind their tab.
    expect(screen.getByRole("group", { name: "Tomorrow" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Thursday, 3 January" })).not.toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Tomorrow.*2 slots/ })).toBeChecked();

    await user.click(screen.getByRole("radio", { name: /Thu.*1 slot/ }));
    const thursday = screen.getByRole("group", { name: "Thursday, 3 January" });
    expect(within(thursday).getByRole("radio", { name: /11:30 am/ })).toBeDisabled();
    expect(screen.queryByRole("group", { name: "Tomorrow" })).not.toBeInTheDocument();
  });

  it("clears the chosen time when another day is opened", async () => {
    const user = renderFlow();
    await user.click(screen.getByRole("radio", { name: "10:00 am" }));
    await user.click(screen.getByRole("radio", { name: /Thu/ }));
    await user.click(screen.getByRole("radio", { name: /Tomorrow/ }));
    expect(screen.getByRole("radio", { name: "10:00 am" })).not.toBeChecked();

    // Re-opening the same day keeps the choice.
    await user.click(screen.getByRole("radio", { name: "10:00 am" }));
    await user.click(screen.getByRole("radio", { name: /Tomorrow/ }));
    expect(screen.getByRole("radio", { name: "10:00 am" })).toBeChecked();
  });

  it("explains what is missing and focuses it when continuing too early", async () => {
    const user = renderFlow();
    await user.click(screen.getByRole("button", { name: /^Continue/ }));
    const serviceError = screen.getByText("Choose a phone or laptop diagnosis.");
    const timeError = screen.getByText("Choose a time to continue.");
    // Each message sits below its options.
    const lastService = screen.getByRole("radio", { name: "Laptop diagnosis ₹499" });
    const lastTime = screen.getByRole("radio", { name: "3:30 pm" });
    expect(lastService.compareDocumentPosition(serviceError)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(lastTime.compareDocumentPosition(timeError)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(screen.getByRole("radio", { name: "Phone diagnosis ₹299" })).toHaveFocus();
  });

  it("shows an empty state with a way to check again when nothing is open", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ appointments: [] }));
    const user = renderFlow(SLOTS.map((s) => ({ ...s, available: false })));
    expect(screen.getByRole("heading", { name: "No open times right now" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Check again" }));
    expect(fetchMock).toHaveBeenCalledWith("/api/appointments", expect.anything());
  });
});

describe("moving between steps", () => {
  it("moves focus to the details heading and keeps choices when going back", async () => {
    const user = renderFlow();
    await chooseAndContinue(user);
    expect(screen.getByRole("heading", { name: "Your details" })).toHaveFocus();
    const card = screen.getByRole("group", { name: "Your appointment" });
    expect(card).toHaveTextContent("Laptop diagnosis");
    expect(card).toHaveTextContent("Tomorrow, 2 Jan at 10:00 am");
    expect(card).toHaveTextContent("30 minutes");
    expect(card).toHaveTextContent("₹499");
    expect(card).toHaveTextContent("Diagnostic fee");
    expect(screen.getByLabelText("Full name")).toHaveAttribute("aria-required", "true");
    await user.type(screen.getByLabelText("Full name"), "Asha");

    await user.click(screen.getByRole("button", { name: "Change service or time" }));
    await screen.findByRole("radio", { name: "10:00 am" });
    expect(screen.getByRole("radio", { name: "Laptop diagnosis ₹499" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "10:00 am" })).toBeChecked();

    await user.click(screen.getByRole("button", { name: /^Continue/ }));
    expect(await screen.findByLabelText("Full name")).toHaveValue("Asha");
  });
});

describe("submitting details", () => {
  it("rejects a name with digits before anything is sent", async () => {
    const user = renderFlow();
    await chooseAndContinue(user);
    await user.type(screen.getByLabelText("Full name"), "Asha 2");
    await user.type(screen.getByLabelText("Email address"), "asha@example.test");
    await user.click(screen.getByRole("button", { name: /^Continue/ }));

    const name = screen.getByLabelText("Full name");
    expect(name).toHaveFocus();
    expect(name).toHaveAccessibleDescription("Please enter a valid name.");
    expect(fetchMock).not.toHaveBeenCalled();

    // Fixing it clears the message straight away.
    await user.clear(name);
    await user.type(name, "Asha");
    expect(name).not.toHaveAttribute("aria-invalid");
  });

  it("shows field errors linked to their inputs and focuses the first", async () => {
    const user = renderFlow();
    await chooseAndContinue(user);
    await user.type(screen.getByLabelText("Email address"), "not-an-email");
    await user.click(screen.getByRole("button", { name: /^Continue/ }));

    const name = screen.getByLabelText("Full name");
    expect(name).toHaveFocus();
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(name).toHaveAccessibleDescription(/Enter your name\./);
    expect(screen.getByLabelText("Email address")).toHaveAccessibleDescription(
      /Please enter a valid email address\./,
    );
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByRole("heading", { name: "Confirm your booking" })).not.toBeInTheDocument();
  });

  it("shows everything for a last check before booking, and Back keeps what was typed", async () => {
    const user = renderFlow();
    await chooseAndContinue(user);
    await fillDetails(user);
    await continueToReview(user);

    expect(screen.getByRole("heading", { name: "Confirm your booking" })).toHaveFocus();
    const review = screen.getByRole("group", { name: "Booking to confirm" });
    expect(review).toHaveTextContent("Laptop diagnosis");
    expect(review).toHaveTextContent("Tomorrow, 2 Jan");
    expect(review).toHaveTextContent("10:00 am (30-minute diagnosis)");
    expect(review).toHaveTextContent("Asha Fictional");
    expect(review).toHaveTextContent("asha@example.test");
    expect(review).toHaveTextContent("₹499");
    expect(fetchMock).not.toHaveBeenCalled(); // nothing is booked until Confirm

    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(await screen.findByLabelText("Full name")).toHaveValue("Asha Fictional");
    expect(screen.getByRole("heading", { name: "Your details" })).toHaveFocus();
  });

  it("books once with an idempotency key, even on a double click, then opens the private page", async () => {
    let resolve: (r: Response) => void = () => undefined;
    fetchMock.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    const user = renderFlow();
    await chooseAndContinue(user);
    await fillDetails(user);
    await continueToReview(user);

    await user.dblClick(bookButton());
    expect(screen.getByRole("button", { name: /Booking…/ })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await act(async () => resolve(bookingCreated("a".repeat(43))));

    expect(postedBodies()).toHaveLength(1);
    const [{ body, key }] = postedBodies() as [{ body: Record<string, string>; key: string }];
    expect(body).toEqual({
      serviceId: "laptop-diagnosis",
      appointmentId: SLOTS[0]!.id,
      name: "Asha Fictional",
      email: "asha@example.test",
    });
    expect(key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/bookings/${"a".repeat(43)}?new=1`));
  });

  it("retries a dropped request with the same key, so it cannot double-book", async () => {
    fetchMock
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(bookingCreated());
    const user = renderFlow();
    await chooseAndContinue(user);
    await fillDetails(user);
    await continueToReview(user);

    await user.click(bookButton());
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("won't be booked twice");
    expect(alert).toHaveFocus();

    await user.click(bookButton());
    await waitFor(() => expect(push).toHaveBeenCalled());
    const [first, second] = postedBodies();
    expect(second?.key).toBe(first?.key);
  });

  it("recovers from a taken slot: keeps details and books the nearest open time in one tap", async () => {
    const takenSlot = SLOTS[0]!;
    const refreshed = SLOTS.map((s) => (s.id === takenSlot.id ? { ...s, available: false } : s));
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: "SLOT_TAKEN", message: "Taken." } }, 409),
      )
      .mockResolvedValueOnce(jsonResponse({ appointments: refreshed }))
      .mockResolvedValueOnce(bookingCreated());
    const user = renderFlow();
    await chooseAndContinue(user);
    await fillDetails(user);
    await continueToReview(user);
    await user.click(bookButton());

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveFocus();
    expect(alert).toHaveTextContent("Someone has just booked tomorrow at 10:00 am");
    expect(alert).toHaveTextContent("Your details are saved");
    const review = screen.getByRole("group", { name: "Booking to confirm" });
    expect(review).toHaveTextContent("Asha Fictional");
    expect(review).toHaveTextContent("asha@example.test");
    // With no time held, the summary offers the time list rather than a dead "Confirm".
    expect(screen.queryByRole("button", { name: /^Confirm booking/ })).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "See all times" })).toHaveLength(2);

    await user.click(
      within(alert).getByRole("button", { name: "Book tomorrow at 3:30 pm instead" }),
    );
    await waitFor(() => expect(push).toHaveBeenCalled());
    const [first, second] = postedBodies();
    expect(second?.body).toMatchObject({ appointmentId: SLOTS[1]!.id, name: "Asha Fictional" });
    expect(second?.key).not.toBe(first?.key);
  });

  it("maps server field errors back onto the form", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          error: {
            code: "VALIDATION_FAILED",
            message: "Check",
            fields: { email: "Use a real email." },
          },
        },
        400,
      ),
    );
    const user = renderFlow();
    await chooseAndContinue(user);
    await fillDetails(user);
    await continueToReview(user);
    await user.click(bookButton());
    expect(await screen.findByText("Use a real email.")).toBeInTheDocument();
    expect(screen.getByLabelText("Email address")).toHaveFocus();
  });

  it("explains a server error without losing anything", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ error: { code: "INTERNAL_ERROR", message: "x" } }, 500),
    );
    const user = renderFlow();
    await chooseAndContinue(user);
    await fillDetails(user);
    await continueToReview(user);
    await user.click(bookButton());
    expect(await screen.findByRole("alert")).toHaveTextContent(/went wrong on our side/);
    expect(screen.getByRole("group", { name: "Booking to confirm" })).toHaveTextContent(
      "Asha Fictional",
    );
  });
});
