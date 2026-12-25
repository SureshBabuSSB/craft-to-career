import { describe, it, expect } from "vitest";
import {
  paidSettingsSchema,
  paidWaitlistSchema,
  paidAction,
  linkIsPaid,
  publicPaidSettings,
  type PaidSettings,
} from "@/lib/paid-webinar";
const settings: PaidSettings = {
  track: "tamil",
  status: "closed",
  ticket_price_paise: 9900,
  webinar_date_label: "",
  language_badge_label: "Live in Tamil",
  session_start: null,
  core_duration_label: "90 Mins",
  qa_label: "",
  seat_capacity: 30,
  paid_whatsapp_group_url: "https://chat.whatsapp.com/PrivatePaidInvite",
  sunday_followup_label: "Sunday 11 AM",
};
describe("isolated paid webinar rules", () => {
  it("never exposes the private paid group in public settings", () => {
    const result = publicPaidSettings(settings, 2);
    expect(result).not.toHaveProperty("paid_whatsapp_group_url");
    expect(JSON.stringify(result)).not.toContain("PrivatePaidInvite");
  });
  it("counts only the verified paid count and never makes seats negative", () => {
    expect(publicPaidSettings(settings, 3).seats_left).toBe(27);
    expect(publicPaidSettings(settings, 35).seats_left).toBe(0);
  });
  it("applies manual offline registrations and online adjustment without exposing internal fields", () => {
    const adjusted: PaidSettings = {
      ...settings,
      status: "open",
      seat_capacity: 20,
      offline_registered: 4,
      online_adjustment: 2,
    };
    const result = publicPaidSettings(adjusted, 3, true);
    expect(result.seats_left).toBe(11);
    expect(result).not.toHaveProperty("offline_registered");
    expect(result).not.toHaveProperty("online_adjustment");
    expect(paidAction(result)).toBe("pay");
    expect(paidAction(publicPaidSettings({ ...adjusted, offline_registered: 15 }, 3, true))).toBe("waitlist");
  });
  it("closed and full webinars use a no-payment interest list", () => {
    expect(paidAction(publicPaidSettings(settings, 0))).toBe("waitlist");
    expect(paidAction(publicPaidSettings({ ...settings, status: "open" }, 30))).toBe("waitlist");
  });
  it("open webinars cannot pretend payments are connected", () => {
    const result = publicPaidSettings({ ...settings, status: "open" }, 0);
    expect(result.payments_ready).toBe(false);
    expect(paidAction(result)).toBe("unavailable");
  });
  it("open webinars take payment only when payments are connected", () => {
    expect(paidAction(publicPaidSettings({ ...settings, status: "open" }, 0, true))).toBe("pay");
    expect(paidAction(publicPaidSettings({ ...settings, status: "open" }, 30, true))).toBe("waitlist");
    expect(paidAction(publicPaidSettings(settings, 0, true))).toBe("waitlist");
  });
  it("marks a seat paid only for a fully paid link at the saved ticket price", () => {
    expect(linkIsPaid({ status: "paid", amount_paid: 9900 }, 9900)).toBe(true);
    expect(linkIsPaid({ status: "paid", amount_paid: 100 }, 9900)).toBe(false);
    expect(linkIsPaid({ status: "created", amount_paid: 0 }, 9900)).toBe(false);
    expect(linkIsPaid({ status: "partially_paid", amount_paid: 9900 }, 9900)).toBe(false);
    expect(linkIsPaid({ status: "paid", amount_paid: 0 }, 0)).toBe(false);
  });
  it("requires a date, time and private invite before opening registration", () => {
    expect(paidSettingsSchema.safeParse({ ...settings, status: "open" }).success).toBe(false);
    expect(
      paidSettingsSchema.safeParse({
        ...settings,
        status: "open",
        webinar_date_label: "Dec 26",
        session_start: "2026-12-26T13:00:00Z",
      }).success,
    ).toBe(true);
  });
  it("passes custom language badge label through public settings", () => {
    const result = publicPaidSettings({ ...settings, language_badge_label: "Live in Tamil / English" }, 0);
    expect(result.language_badge_label).toBe("Live in Tamil / English");
  });
  it("accepts Indian and international WhatsApp numbers and rejects invalid entries", () => {
    const row = {
      requestId: "11111111-1111-4111-8111-111111111111",
      track: "tamil",
      name: "Jo",
      countryCode: "+91",
      phone: "9876543210",
      email: "jo@example.com",
      background: "Student",
    };
    expect(paidWaitlistSchema.safeParse(row).success).toBe(true);
    expect(paidWaitlistSchema.safeParse({ ...row, countryCode: "+971", phone: "501234567" }).success).toBe(true);
    expect(paidWaitlistSchema.safeParse({ ...row, countryCode: "+1", phone: "4155552671" }).success).toBe(true);
    for (const bad of [
      { email: "bad" },
      { phone: "1234567890" },
      { countryCode: "+971", phone: "123" },
      { countryCode: "91", phone: "9876543210" },
      { name: "=IMPORTDATA()" },
      { background: "invalid" },
    ])
      expect(paidWaitlistSchema.safeParse({ ...row, ...bad }).success).toBe(false);
  });
});

import { paidMeetAllowed, paidReceiptNumber, paidSendTime } from "@/lib/paid-webinar";
describe("paid webinar receipts and Meet link emails", () => {
  it("numbers ticket receipts in their own CTC-PW series", () => {
    expect(paidReceiptNumber(7, "2026-27")).toBe("CTC-PW-2026-27-007");
  });
  it("schedules the Meet link one hour before the session", () => {
    const t = paidSendTime("2026-12-26T13:00:00.000Z");
    expect(t.sessionStart - t.sendAt).toBe(60 * 60 * 1000);
    expect(() => paidSendTime(null)).toThrow("Save the webinar date and start time first.");
  });
  it("never bulk selects someone already sent, and resends only to them", () => {
    expect(paidMeetAllowed(null, false)).toBe(true);
    expect(paidMeetAllowed("failed", false)).toBe(true);
    expect(paidMeetAllowed("sent", false)).toBe(false);
    expect(paidMeetAllowed("sending", false)).toBe(false);
    expect(paidMeetAllowed("sent", true)).toBe(true);
    expect(paidMeetAllowed("scheduled", true)).toBe(false);
  });
});
