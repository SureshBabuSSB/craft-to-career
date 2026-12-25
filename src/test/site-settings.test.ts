import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/site.functions", () => ({ getSiteSettings: vi.fn() }));
import { reservationTerms, siteSettingsQuery, termsFor, webinarDateParts, webinarTime } from "@/lib/site";
import { checkoutSummary } from "@/data/course";

const settings = { webinar: null, banner: null, pricing: { uiux: { value: 15999, fee: 9999, reservation: 2000, balance_due_days: 5, accepts_coupons: true } } };

describe("admin-published settings", () => {
  it("uses the published UI/UX fee at checkout", () => expect(termsFor(settings, "uiux").fee).toBe(9999));
  it("still applies a ₹1,000 webinar code to the published fee", () => expect(checkoutSummary(termsFor(settings, "uiux"), 1000)).toMatchObject({ total: 8999, payToday: 2000, balance: 6999 }));
  it("shows 22 November 2026 as Sunday", () => expect(webinarDateParts("2026-11-22")).toMatchObject({ label: "22 November", day: "Sunday" }));
  it("shows start times in India time", () => expect(webinarTime("18:30:00")).toBe("6:30 PM IST"));
  it("reflects the saved UI/UX fee of ₹9,999 in reservation terms and checkout", () => {
    expect(reservationTerms(settings, "uiux")).toEqual({ fee: 9999, reservation: 2000, balanceDueDays: 5 });
    expect(checkoutSummary(termsFor(settings, "uiux")).total).toBe(9999);
  });
  it("reflects the saved Career Communication fee of ₹14,999", () => {
    const saved = { ...settings, pricing: { comm: { value: 24999, fee: 14999, reservation: 2500, balance_due_days: 7, accepts_coupons: true } } };
    expect(termsFor(saved, "comm").fee).toBe(14999);
    expect(checkoutSummary(termsFor(saved, "comm"))).toMatchObject({ total: 14999, payToday: 2500, balance: 12499 });
  });
  it("refreshes settings when a price display mounts and while it stays open", () => {
    expect(siteSettingsQuery.staleTime).toBe(0);
    expect(siteSettingsQuery.refetchOnMount).toBe("always");
    expect(siteSettingsQuery.refetchInterval).toBe(30000);
  });
  it("does not show an old default fee when published prices are missing", () => {
    expect(() => termsFor({ webinar: null, banner: null, pricing: null }, "uiux")).toThrow("Published course prices");
    expect(() => termsFor(settings, "comm")).toThrow("Published course prices");
  });
});

import { webinarFor } from "@/lib/site";
describe("separate English and Tamil webinars", () => {
  const en = { title: "EN", date: "2026-11-29", start_time: null, details: "", seat_cap: 30, seats_left: 12, registration_open: true };
  const ta = { ...en, title: "TA", seats_left: 5 };
  it("Tamil page uses the Tamil seats", () => expect(webinarFor({ webinar: en, webinar_ta: ta, banner: null, pricing: null }, true)?.seats_left).toBe(5));
  it("English page uses the English seats", () => expect(webinarFor({ webinar: en, webinar_ta: ta, banner: null, pricing: null }, false)?.seats_left).toBe(12));
});

import { formatWebinarDuration } from "@/lib/site";
describe("formatWebinarDuration", () => {
  it("joins core and Q&A", () => expect(formatWebinarDuration("45 Mins", "15 Mins Q&A")).toBe("45 Mins + 15 Mins Q&A"));
  it("shows only core when Q&A is blank", () => expect(formatWebinarDuration("60 Mins", "  ")).toBe("60 Mins"));
});
