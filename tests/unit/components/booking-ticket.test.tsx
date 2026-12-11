import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BookingTicket } from "@/components/booking/booking-ticket";
import type { PrivateBooking } from "@/lib/api-types";
import { COPIED_RESET_MS } from "@/components/ui/copy-button";

const BOOKING: PrivateBooking = {
  reference: "FW-TEST-0001",
  status: "CONFIRMED",
  service: { id: "phone-diagnosis", name: "Phone diagnosis" },
  feeInPaise: 29_900,
  currency: "INR",
  durationMinutes: 30,
  // 4:00–4:30 pm IST on Wednesday 2 January 2030.
  appointment: { startsAt: "2030-01-02T10:30:00.000Z", endsAt: "2030-01-02T11:00:00.000Z" },
  createdAt: "2030-01-01T04:00:00.000Z",
  cancelledAt: null,
  canCancel: true,
  customer: { name: "Asha Fictional", email: "asha@example.test" },
};

afterEach(() => vi.restoreAllMocks());

describe("BookingTicket", () => {
  it("shows the appointment, reference, fee and who it is for", () => {
    render(<BookingTicket booking={BOOKING} animate={false} />);
    const ticket = screen.getByRole("article", { name: "Booking details" });
    expect(ticket).toHaveTextContent("Phone diagnosis");
    expect(ticket).toHaveTextContent("Wednesday, 2 January");
    expect(ticket).toHaveTextContent("4:00 pm – 4:30 pm");
    expect(ticket).toHaveTextContent("FW-TEST-0001");
    expect(ticket).toHaveTextContent("₹299");
    expect(ticket).toHaveTextContent("Paid at the shop. Not a repair quote.");
    expect(ticket).toHaveTextContent("Asha Fictional");
    expect(ticket).toHaveTextContent("asha@example.test");
    expect(ticket).not.toHaveTextContent("Cancelled");
  });

  it("copies the reference", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
    render(<BookingTicket booking={BOOKING} animate={false} />);
    await user.click(screen.getByRole("button", { name: "Copy reference" }));
    expect(writeText).toHaveBeenCalledWith("FW-TEST-0001");
    expect(screen.getByRole("button", { name: "Copy reference: copied" })).toBeInTheDocument();
  });

  it("shows the tick briefly, then offers to copy again", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
    render(<BookingTicket booking={BOOKING} animate={false} />);

    await user.click(screen.getByRole("button", { name: "Copy reference" }));
    expect(screen.getByRole("button", { name: "Copy reference: copied" })).toBeInTheDocument();
    // Async advance: React sets the timer in an effect, which itself runs on a timer tick.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(COPIED_RESET_MS + 50);
    });
    expect(screen.getByRole("button", { name: "Copy reference" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Copy reference" }));
    expect(writeText).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it("marks a cancelled booking and drops the fee", () => {
    render(
      <BookingTicket
        booking={{ ...BOOKING, status: "CANCELLED", canCancel: false }}
        animate={false}
      />,
    );
    const ticket = screen.getByRole("article", { name: "Booking details" });
    expect(ticket).toHaveTextContent("Cancelled");
    expect(ticket).toHaveTextContent("Nothing to pay.");
  });
});
