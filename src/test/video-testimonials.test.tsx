import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { Testimonials } from "@/components/landing/Testimonials";
import { testimonials } from "@/data/course";

function setDesktopMatchMedia(isDesktop: boolean) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: isDesktop,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

beforeAll(() => {
  if (!("IntersectionObserver" in globalThis)) {
    globalThis.IntersectionObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof IntersectionObserver;
  }
});

afterEach(() => cleanup());

describe("Cohort Testimonials (Desktop Inline Fixed-Height + Mobile/Tablet Popup)", () => {
  it("renders centered Watch Testimonials play overlay for Naren/Sridevi and studio portrait only for Karthik", () => {
    setDesktopMatchMedia(true);
    const view = render(<Testimonials />);

    expect(view.getByRole("heading", { name: "Hear From Cohort Learners" })).toBeInTheDocument();
    expect(testimonials).toHaveLength(3);

    expect(view.getByRole("button", { name: "Watch Naren's video testimonial" })).toHaveTextContent("Watch Testimonials");

    fireEvent.click(view.getByRole("button", { name: "Next testimonial" }));
    expect(view.getByRole("button", { name: "Watch Sridevi's video testimonial" })).toHaveTextContent("Watch Testimonials");

    fireEvent.click(view.getByRole("button", { name: "Next testimonial" }));
    expect(view.getByText("Karthik")).toBeInTheDocument();
    expect(view.getByAltText("Karthik portrait")).toBeInTheDocument();
    expect(view.queryByRole("button", { name: /Watch .* video testimonial/i })).not.toBeInTheDocument();
  });

  it("plays inline on desktop (>=1024px) without opening a dialog", () => {
    setDesktopMatchMedia(true);
    const view = render(<Testimonials />);

    fireEvent.click(view.getByRole("button", { name: "Watch Naren's video testimonial" }));
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(document.querySelector("video")?.getAttribute("src")).toBe("/videos/naren-feedback.mp4");
    expect(document.querySelector('[aria-label="Learner testimonials"] img[src*="logo-dark"]')).not.toBeNull();
    expect(view.getByRole("button", { name: "Pause video" })).toBeInTheDocument();

    fireEvent.click(view.getByRole("button", { name: "Close Naren's video" }));
    expect(document.querySelector("video")).toBeNull();
  });

  it("opens full 9:16 popup modal on mobile and tablet (<1024px)", () => {
    setDesktopMatchMedia(false);
    const view = render(<Testimonials />);

    fireEvent.click(view.getByRole("button", { name: "Watch Naren's video testimonial" }));
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    expect(document.querySelector('[role="dialog"] video')?.getAttribute("src")).toBe("/videos/naren-feedback.mp4");
    expect(document.querySelector('[role="dialog"] img[alt="Craft to Career"]')).not.toBeNull();
    expect(view.getByRole("button", { name: /Mute modal video/i })).toBeInTheDocument();
  });
});
