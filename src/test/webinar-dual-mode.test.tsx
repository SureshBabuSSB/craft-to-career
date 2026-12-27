import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  FreeWebinar,
  WebinarLanding,
  type FreeWebinarData,
} from "@/components/paid-webinar/PaidWebinar";
import { freeWebinarHead } from "@/components/webinar/FreeWebinarPage";
import type { PublicPaidSettings } from "@/lib/paid-webinar";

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
  sunday_followup_label: "Sunday, 11:00 AM IST",
  seats_left: 14,
  payments_ready: true,
};

function renderWithQuery(node: React.ReactNode) {
  const client = new QueryClient();
  return renderToStaticMarkup(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

describe("Dual-mode webinar layout", () => {
  it("renders free-day1 for Tamil and English with ZERO ₹99 pricing leaks and blurred Day 2 / locked resources", () => {
    for (const track of ["tamil", "english"] as const) {
      const html = renderWithQuery(<FreeWebinar track={track} free={sampleFree} />);
      expect(html).not.toContain("₹99");
      expect(html).not.toMatch(/₹\s*99|Reserve Seat •|9900/);
      expect(html).toContain("Reserve Free Seat");
      expect(html).toContain("INCLUDED FREE • DAY 1");
      expect(html).toContain("Locked Resource 02");
      expect(html).toContain("Locked Resource 03");
      expect(html).toContain("Day 2 — Sunday, 11:00 AM IST");
      expect(html).toContain("Day\u00a01, at\u00a0a\u00a0glance");

      const meta = freeWebinarHead(
        track === "tamil",
        track === "tamil" ? "/webinar/tamil" : "/webinar",
      );
      expect(JSON.stringify(meta)).not.toContain("99");
    }
  });

  it("renders paid-day2 with Day 1 COMPLETED, Day 2 YOUR NEXT STEP, all 3 resources unblurred, and ₹99 clarity", () => {
    const html = renderWithQuery(
      <WebinarLanding mode="paid-day2" track="tamil" paid={samplePaid} />,
    );
    expect(html).toContain("COMPLETED");
    expect(html).toContain("YOUR NEXT STEP");
    expect(html).toContain("Reserve Seat • ₹99");
    expect(html).toContain("Sun, Jan 3 • 11:00 am IST");
    expect(html).toContain("Included (Recap from Day 1)");
    expect(html).toContain("Unlocked in Day 2 • ₹99");
    expect(html).toContain("Missed Day 1? Join the free Saturday session first");
    expect(html).toContain("ATS-Ready UX Resume Draft (~10 Mins with AI)");
    expect(html).toContain("What if I missed Day 1?");
  });
});
