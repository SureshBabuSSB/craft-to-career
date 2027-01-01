import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { Testimonials } from "@/components/landing/Testimonials";
import { videoTestimonials } from "@/data/course";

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

describe("Cohort Testimonials (ZEEN 5-Card Hover Fan + Written Stories)", () => {
  it("renders centered heading, 5-card fan with zero arrows/dots, Naren centered first, Sridevi beside him, and quotes below", () => {
    const view = render(<Testimonials />);
    const html = view.container.innerHTML;

    // Centered header
    expect(view.getByRole("heading", { name: "Hear From Cohort Learners" })).toBeInTheDocument();

    // Zero carousel arrows or dot buttons
    expect(view.queryByRole("button", { name: /Previous/i })).not.toBeInTheDocument();
    expect(view.queryByRole("button", { name: /Next/i })).not.toBeInTheDocument();

    // Exact 5 cards in arc with Naren centered (slot 0), Sridevi beside him (slot 1), and 3 Upcoming Story slots
    expect(videoTestimonials).toHaveLength(5);
    const naren = view.container.querySelector('[data-video-card="naren"]');
    const sridevi = view.container.querySelector('[data-video-card="sridevi"]');
    expect(naren?.getAttribute("data-slot")).toBe("0");
    expect(sridevi?.getAttribute("data-slot")).toBe("1");
    expect(view.getAllByText("Upcoming Story")).toHaveLength(3);

    // Video fan renders BEFORE written quote cards
    const fanPos = html.indexOf('aria-label="Learner video stories"');
    const quotePos = html.indexOf("<blockquote");
    expect(fanPos).toBeGreaterThan(-1);
    expect(quotePos).toBeGreaterThan(fanPos);
  });

  it("opens Naren video dialog with full-bleed MP4 player, Craft to Career logo, and learner overlay", () => {
    const view = render(<Testimonials />);
    fireEvent.click(view.getByRole("button", { name: "Watch Naren's video story" }));
    expect(view.getByText("Naren · Cohort Story")).toBeInTheDocument();
    const video = document.querySelector("video");
    expect(video).not.toBeNull();
    expect(video?.getAttribute("src")).toBe("/videos/naren-feedback.mp4");
    expect(document.querySelector('[role="dialog"] img[alt="Craft to Career"]')).not.toBeNull();
    expect(view.getByRole("button", { name: /Mute video/i })).toBeInTheDocument();
  });

  it("opens Sridevi video dialog with her real MP4 video player and top-left Craft to Career logo", () => {
    const view = render(<Testimonials />);
    const srideviWrap = view.container.querySelector('[data-video-card="sridevi"]')!;

    fireEvent.mouseEnter(srideviWrap);
    expect(srideviWrap.getAttribute("data-hovered")).toBe("true");
    expect(srideviWrap.className).toContain("z-50");

    fireEvent.click(view.getByRole("button", { name: "Watch Sridevi's video story" }));
    expect(view.getByText("Sridevi · Cohort Story")).toBeInTheDocument();
    const video = document.querySelector("video");
    expect(video).not.toBeNull();
    expect(video?.getAttribute("src")).toBe("/videos/sridevi-feedback.mp4");
    expect(document.querySelector('[role="dialog"] img[alt="Craft to Career"]')).not.toBeNull();
  });
});
