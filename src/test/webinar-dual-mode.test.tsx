import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  FreeWebinar,
  WebinarLanding,
  type FreeWebinarData,
} from "@/components/paid-webinar/PaidWebinar";
import { freeWebinarHead } from "@/components/webinar/FreeWebinarPage";
import type { PublicPaidSettings } from "@/lib/paid-webinar";

beforeAll(() => {
  if (!("IntersectionObserver" in globalThis)) {
    globalThis.IntersectionObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof IntersectionObserver;
  }
  if (!("ResizeObserver" in globalThis)) {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  }
  if (!window.matchMedia) {
    window.matchMedia = (() => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    })) as unknown as typeof window.matchMedia;
  }
});

afterEach(() => cleanup());

const sampleFree: FreeWebinarData = {
  dayLabel: "Saturday",
  dateLabel: "2 January",
  dateShort: "Sat, Jan 2",
  timeLabel: "6:30 PM IST",
  coreDuration: "45 Mins",
  qaLabel: "15 Mins Q&A",
  durationLabel: "45 Mins + 15 Mins Q&A",
  seatCap: 20,
  seatsLeft: 12,
  closed: false,
  loading: false,
  whatsappUrl: "https://chat.whatsapp.com/HjVC5iD1O7EBBb8Fe7yf4R",
  onApply: () => {},
};

const samplePaid: PublicPaidSettings = {
  track: "tamil",
  status: "open",
  ticket_price_paise: 9900,
  webinar_date_label: "Sun, Jan 3",
  language_badge_label: "Live in Tamil (with Industry English Terms)",
  session_start: "2027-01-03T05:30:00Z",
  core_duration_label: "90 Minutes",
  qa_label: "15 min Q&A",
  seat_capacity: 20,
  sunday_followup_label: "Sunday · 11:00 AM IST",
  seats_left: 14,
  payments_ready: true,
};

function renderWithQuery(node: React.ReactNode) {
  const client = new QueryClient();
  return renderToStaticMarkup(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

function renderClient(node: React.ReactNode) {
  const client = new QueryClient();
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

describe("Dual-mode webinar layout", () => {
  it("renders free-day1 for Tamil and English with ZERO ₹99 pricing leaks and interactive locked carousel", () => {
    for (const track of ["tamil", "english"] as const) {
      const html = renderWithQuery(<FreeWebinar track={track} free={sampleFree} />);
      expect(html).not.toContain("₹99");
      expect(html).not.toMatch(/₹\s*99|Reserve Seat •|9900/);
      expect(html).not.toMatch(/[—–]/);
      expect(html).toContain("Reserve Free Seat");
      expect(html).toContain("Included Free · Day 1");
      expect(html).toContain("Day 2 · Sunday, 11:00 AM IST");
      expect(html).toContain("Day\u00a01, at\u00a0a\u00a0glance");

      const meta = freeWebinarHead(
        track === "tamil",
        track === "tamil" ? "/webinar/tamil" : "/webinar",
      );
      expect(JSON.stringify(meta)).not.toContain("99");
      expect(JSON.stringify(meta)).not.toMatch(/[—–]/);
    }

    const view = renderClient(<FreeWebinar track="tamil" free={sampleFree} />);
    const nextBtn = view.getByRole("button", { name: "Next resource" });
    fireEvent.click(nextBtn);
    expect(view.getByText("Locked Resource 02")).toBeInTheDocument();
    expect(view.getByText("Unlock details shared live on Saturday")).toBeInTheDocument();
    fireEvent.click(nextBtn);
    expect(view.getByText("Locked Resource 03")).toBeInTheDocument();
  });

  it("renders paid-day2 with Day 2 YOUR NEXT STEP first, Day 1 It's Completed overlay, interactive 3-slide carousel, zero dashes, and zero Missed Day 1 links", () => {
    const html = renderWithQuery(
      <WebinarLanding mode="paid-day2" track="tamil" paid={samplePaid} />,
    );
    expect(html).toContain("It’s Completed");
    expect(html).toContain("YOUR NEXT STEP");
    expect(html.indexOf("Build it live with AI")).toBeLessThan(
      html.indexOf("Think before you design"),
    );
    expect(html).toContain("Reserve Seat • ₹99");
    expect(html).toContain("Sun, Jan 3 · 11:00 am IST");
    expect(html).toContain("Included (Recap from Day 1)");
    expect(html).toContain("Unlocked in Day 2 · ₹99");
    expect(html).toContain("Decision-Led Portfolio &amp; Case Study Structure");
    expect(html).toContain("ATS-Ready UX Resume Draft (~10 Mins with AI)");
    expect(html).toContain("Do I need to review Saturday’s session before joining Day 2?");
    expect(html).not.toContain("Missed Day 1");
    expect(html).not.toMatch(/[—–]/);

    const view = renderClient(<WebinarLanding mode="paid-day2" track="tamil" paid={samplePaid} />);
    const activeTitle = () =>
      view.container.querySelector('[data-active-slide="true"] h3')?.textContent;
    expect(activeTitle()).toBe("UI/UX + AI Designer Roadmap");
    fireEvent.click(view.getByRole("button", { name: "Next resource" }));
    expect(activeTitle()).toBe("ATS-Ready Resume Script");
    fireEvent.click(view.getByRole("button", { name: "Next resource" }));
    expect(activeTitle()).toBe("Decision-Led Portfolio & Case Study Structure");
    fireEvent.click(view.getByRole("button", { name: "Previous resource" }));
    expect(activeTitle()).toBe("ATS-Ready Resume Script");
  });
});
