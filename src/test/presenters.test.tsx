import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Presenters } from "@/components/webinar/Presenters";

afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("Presenter rotation", () => {
  it("starts with Suresh Babu and advances to Nitya at 5000ms", () => {
    vi.useFakeTimers();
    render(<Presenters />);
    const suresh = screen.getByRole("article", { name: "1 of 2, Suresh Babu" });
    expect(suresh).toHaveAttribute("aria-hidden", "false");
    act(() => vi.advanceTimersByTime(4999));
    expect(suresh).toHaveAttribute("aria-hidden", "false");
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByRole("article", { name: "2 of 2, Nitya" })).toHaveAttribute("aria-hidden", "false");
  });

  it("pauses on hover and resumes on leave", () => {
    vi.useFakeTimers();
    render(<Presenters />);
    const carousel = screen.getByRole("region", { name: "Webinar presenters" });
    fireEvent.mouseEnter(carousel);
    act(() => vi.advanceTimersByTime(10000));
    expect(screen.getByRole("article", { name: "1 of 2, Suresh Babu" })).toHaveAttribute("aria-hidden", "false");
    fireEvent.mouseLeave(carousel);
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByRole("article", { name: "2 of 2, Nitya" })).toHaveAttribute("aria-hidden", "false");
  });
});
describe("Presenter dots", () => {
  it("stops rotating after a dot is chosen", () => {
    vi.useFakeTimers();
    render(<Presenters />);
    fireEvent.click(screen.getByRole("button", { name: "Show Nitya" }));
    act(() => vi.advanceTimersByTime(15000));
    expect(screen.getByRole("article", { name: "2 of 2, Nitya" })).toHaveAttribute("aria-hidden", "false");
    expect(screen.queryByRole("button", { name: "Next presenter" })).toBeNull();
  });
});
