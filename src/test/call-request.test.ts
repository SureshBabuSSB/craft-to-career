import { describe, expect, it, vi } from "vitest";
vi.mock("@/styles.css?raw", async () => ({
  default: await (await import("node:fs/promises")).readFile(`${process.cwd()}/src/styles.css`, "utf8"),
}));
import {
  callInviteSchema,
  callLeadRow,
  callRequestFormSchema,
  callRequestSchema,
  defaultCallInviteMessage,
  nextLeadId,
} from "@/data/call-request";
import { callInviteEmail, callNotifyRecipient, callRequestEmail } from "@/lib/call-email";
import { enrollmentEmailBenefits } from "@/data/enrollment-email";

describe("1:1 call request rules", () => {
  it("accepts a 10-digit WhatsApp number and a listed background", () => {
    expect(callRequestSchema.safeParse({ name: "Priya R", phone: "9876543210", background: "Career Switcher" }).success).toBe(true);
  });
  it("requires a valid email on the Book a 1:1 Call form", () => {
    expect(callRequestFormSchema.safeParse({ name: "Priya R", email: "priya@example.com", phone: "9876543210", background: "Career Switcher" }).success).toBe(true);
    expect(callRequestFormSchema.safeParse({ name: "Priya R", email: "", phone: "9876543210", background: "Career Switcher" }).success).toBe(false);
    expect(callRequestFormSchema.safeParse({ name: "Priya R", email: "not-an-email", phone: "9876543210", background: "Career Switcher" }).success).toBe(false);
  });
  it("rejects short numbers and unknown backgrounds", () => {
    expect(callRequestSchema.safeParse({ name: "Priya R", phone: "98765", background: "Student" }).success).toBe(false);
    expect(callRequestSchema.safeParse({ name: "Priya R", phone: "9876543210", background: "Manager" }).success).toBe(false);
  });
});

describe("1:1 call requests in the Leads tab", () => {
  it("gives the next Lead ID after the highest one", () => {
    expect(nextLeadId(["CTC-0052", "CTC-0054", "", "CTC-0053"])).toBe("CTC-0055");
    expect(nextLeadId([])).toBe("CTC-0001");
  });
  it("fills status New, source Website, WhatsApp with +91, and email in notes when provided", () => {
    const row = callLeadRow({ name: "Priya R", email: "priya@example.com", phone: "9876543210", background: "Student" }, "CTC-0055", "25/11/2026 10:00:00");
    expect(row[2]).toBe("+919876543210");
    expect(row[4]).toBe("New");
    expect(row[5]).toBe("Website");
    expect(row[8]).toContain("Email: priya@example.com");
    expect(row[9]).toBe("CTC-0055");
  });
});

describe("1:1 call request email alert", () => {
  it("defaults recipient to support email and allows valid override", () => {
    expect(callNotifyRecipient(undefined)).toBe(enrollmentEmailBenefits.supportEmail);
    expect(callNotifyRecipient("bad email")).toBe(enrollmentEmailBenefits.supportEmail);
    expect(callNotifyRecipient("team@crafttocareer.site")).toBe("team@crafttocareer.site");
  });

  it("includes escaped lead details, email mailto, WhatsApp deep link, and Lead ID", () => {
    const mail = callRequestEmail({
      req: { name: "Priya <R>", email: "priya@example.com", phone: "9876543210", background: "Career Switcher" },
      submittedAt: "01/01/2027 01:30:00",
      leadId: "CTC-0099",
    });
    expect(mail.subject).toBe("New 1:1 Call Request: Priya <R> (Career Switcher) [CTC-0099]");
    expect(mail.text).toContain("Email: priya@example.com");
    expect(mail.text).toContain("https://wa.me/919876543210");
    expect(mail.text).toContain("CTC-0099");
    expect(mail.html).toContain("mailto:priya@example.com");
    expect(mail.html).toContain("Priya &lt;R&gt;");
    expect(mail.html).not.toContain("Priya <R>");
  });

  it("omits Lead ID cleanly if sheet copy failed", () => {
    const mail = callRequestEmail({
      req: { name: "Karthik", phone: "9876500000", background: "Student" },
      submittedAt: "01/01/2027 01:35:00",
    });
    expect(mail.subject).toBe("New 1:1 Call Request: Karthik (Student)");
    expect(mail.text).not.toContain("Lead ID:");
  });
});

describe("15-min 1:1 Google Meet invite email", () => {
  it("validates Google Meet URL and recipient email", () => {
    const valid = callInviteSchema.safeParse({
      callId: "871d1cac-b495-4855-9b8d-d39587867597",
      name: "Dhanush",
      to: "dhanush@example.com",
      schedule: "Tomorrow, 4:00 PM IST",
      meetLink: "https://meet.google.com/abc-defg-hij",
      subject: "Your 15-Min 1:1 Call with Craft to Career",
      message: defaultCallInviteMessage("Dhanush"),
    });
    expect(valid.success).toBe(true);

    const badLink = callInviteSchema.safeParse({
      callId: "871d1cac-b495-4855-9b8d-d39587867597",
      name: "Dhanush",
      to: "dhanush@example.com",
      schedule: "Tomorrow, 4:00 PM IST",
      meetLink: "https://evil.example.com/meet",
      subject: "Your 15-Min 1:1 Call with Craft to Career",
      message: defaultCallInviteMessage("Dhanush"),
    });
    expect(badLink.success).toBe(false);
  });

  it("includes logo, bold highlights, bullet list, exact phone numbers, and escapes HTML", () => {
    const mail = callInviteEmail({
      callId: "871d1cac-b495-4855-9b8d-d39587867597",
      name: "Dhanush",
      to: "dhanush@example.com",
      schedule: "Tomorrow, 4:00 PM IST",
      meetLink: "https://meet.google.com/abc-defg-hij",
      subject: "Your 15-Min 1:1 Call with Craft to Career",
      message: "Hi **Dhanush**,\n\n- Review **goals**\n- <b>Welcome</b> to your call!",
    });
    expect(mail.text).toContain("https://meet.google.com/abc-defg-hij");
    expect(mail.text).toContain("Tomorrow, 4:00 PM IST");
    expect(mail.text).toContain("Hi Dhanush,");
    expect(mail.text).not.toContain("**");
    expect(mail.text).toContain("+91 7639568280");
    expect(mail.text).toContain("+91 9043892915");
    expect(mail.text).not.toContain("9600327023");
    expect(mail.html).toContain("https://crafttocareer.site/images/signature-logo.png");
    expect(mail.html).toContain("<strong>Dhanush</strong>");
    expect(mail.html).toContain("<ul");
    expect(mail.html).toContain("<strong>goals</strong>");
    expect(mail.html).toContain("&lt;b&gt;Welcome&lt;/b&gt;");
    expect(mail.html).toContain("Join Google Meet (15 Mins)");
    expect(mail.html).toContain("https://wa.me/917639568280");
    expect(mail.html).toContain("tel:+919043892915");
    expect(mail.html).not.toContain("9600327023");
  });
});
