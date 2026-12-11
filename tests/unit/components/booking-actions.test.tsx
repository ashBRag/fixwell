import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BookingActions } from "@/components/booking/booking-actions";
import { CancelConfirm } from "@/components/booking/cancel-confirm";
import { PrivateLink } from "@/components/booking/private-link";
import { jsonResponse } from "./fixtures";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace }) }));

const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => vi.stubGlobal("fetch", fetchMock));
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  replace.mockReset();
});

const TOKEN = "k".repeat(43);
const props = {
  token: TOKEN,
  status: "CONFIRMED" as const,
  canCancel: true,
  whenLabel: "10:00 am on Thursday",
};

describe("BookingActions", () => {
  it("links to the cancel screen and says cancelling is free", () => {
    render(<BookingActions {...props} />);
    expect(
      screen.getByText(/Cancel for free any time before 10:00 am on Thursday/),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Cancel booking" })).toHaveAttribute(
      "href",
      `/bookings/${TOKEN}/cancel`,
    );
  });

  it("announces a cancellation made on the cancel screen", () => {
    render(<BookingActions {...props} status="CANCELLED" canCancel={false} justCancelled />);
    expect(screen.getByRole("status")).toHaveTextContent("Booking cancelled.");
  });

  it("offers to book again once cancelled, and explains when it is too late to cancel", () => {
    const { rerender } = render(<BookingActions {...props} status="CANCELLED" canCancel={false} />);
    expect(screen.getByRole("link", { name: "Book another time" })).toHaveAttribute("href", "/");
    rerender(<BookingActions {...props} canCancel={false} />);
    expect(
      screen.getByRole("heading", { name: "This appointment has started" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Cancel booking" })).not.toBeInTheDocument();
  });
});

describe("CancelConfirm", () => {
  it("warns, cancels on one press, then returns to the booking page", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ booking: { status: "CANCELLED" } }));
    const user = userEvent.setup();
    render(<CancelConfirm token={TOKEN} />);
    expect(screen.getByText("Once cancelled, you'll lose this slot.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Keep booking" })).toHaveAttribute(
      "href",
      `/bookings/${TOKEN}`,
    );

    await user.click(screen.getByRole("button", { name: "Cancel booking" }));
    expect(fetchMock).toHaveBeenCalledWith(
      `/api/bookings/${TOKEN}/cancel`,
      expect.objectContaining({ method: "POST" }),
    );
    await waitFor(() => expect(replace).toHaveBeenCalledWith(`/bookings/${TOKEN}?cancelled=1`));
  });

  it("cancels only once on a double click", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ booking: { status: "CANCELLED" } }));
    const user = userEvent.setup();
    render(<CancelConfirm token={TOKEN} />);
    await user.dblClick(screen.getByRole("button", { name: "Cancel booking" }));
    await waitFor(() => expect(replace).toHaveBeenCalled());
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("says the booking is unchanged when the network fails", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("offline"));
    const user = userEvent.setup();
    render(<CancelConfirm token={TOKEN} />);
    await user.click(screen.getByRole("button", { name: "Cancel booking" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("your booking is unchanged");
    expect(alert).toHaveFocus();
    expect(replace).not.toHaveBeenCalled();
  });

  it("goes back to the booking page when it can no longer be cancelled", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ error: { code: "BOOKING_NOT_CANCELLABLE", message: "x" } }, 409),
    );
    const user = userEvent.setup();
    render(<CancelConfirm token={TOKEN} />);
    await user.click(screen.getByRole("button", { name: "Cancel booking" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith(`/bookings/${TOKEN}`));
  });
});

describe("PrivateLink", () => {
  it("shows the full private link and copies it", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
    render(<PrivateLink token={TOKEN} />);
    const field = screen.getByLabelText("Your private link");
    expect(field).toHaveValue(`${window.location.origin}/bookings/${TOKEN}`);
    expect(field).toHaveAccessibleDescription(/Anyone with this link can manage this booking\./);

    await user.click(screen.getByRole("button", { name: "Copy link" }));
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/bookings/${TOKEN}`);
    expect(screen.getByRole("status")).toHaveTextContent("Link copied.");
  });

  it("selects the link for manual copying when every copy route is blocked", async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("denied"));
    document.execCommand = vi.fn(() => false);
    render(<PrivateLink token={TOKEN} />);
    await user.click(screen.getByRole("button", { name: "Copy link" }));
    expect(screen.getByRole("status")).toHaveTextContent("The link is selected");
  });
});
