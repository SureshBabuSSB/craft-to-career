import { describe, expect, it, vi } from "vitest";
vi.mock("@/styles.css?raw", async () => ({
  default: await (await import("node:fs/promises")).readFile(`${process.cwd()}/src/styles.css`, "utf8"),
}));
import { callLeadRow, callRequestSchema, nextLeadId } from "@/data/call-request";
import { callNotifyRecipient, callRequestEmail } from "@/lib/call-email";
import { enrollmentEmailBenefits } from "@/data/enrollment-email";

describe("1:1 call request rules", () => {
  it("accepts a 10-digit WhatsApp number and a listed background", () => {
    expect(callRequestSchema.safeParse({ name: "Priya R", phone: "9876543210", background: "Career Switcher" }).success).toBe(true);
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
  it("fills status New, source Website and the WhatsApp number with +91", () => {
    const row = callLeadRow({ name: "Priya R", phone: "9876543210", background: "Student" }, "CTC-0055", "25/11/2026 10:00:00");
    expect(row[2]).toBe("+919876543210");
    expect(row[4]).toBe("New");
    expect(row[5]).toBe("Website");
    expect(row[9]).toBe("CTC-0055");
  });
});

describe("1:1 call request email alert", () => {
  it("defaults recipient to support email and allows valid override", () => {
    expect(callNotifyRecipient(undefined)).toBe(enrollmentEmailBenefits.supportEmail);
    expect(callNotifyRecipient("bad email")).toBe(enrollmentEmailBenefits.supportEmail);
    expect(callNotifyRecipient("team@crafttocareer.site")).toBe("team@crafttocareer.site");
  });

  it("includes escaped lead details, WhatsApp deep link, and Lead ID when present", () => {
    const mail = callRequestEmail({
      req: { name: "Priya <R>", phone: "9876543210", background: "Career Switcher" },
      submittedAt: "01/01/2027 01:30:00",
      leadId: "CTC-0099",
    });
    expect(mail.subject).toBe("New 1:1 Call Request: Priya <R> (Career Switcher) [CTC-0099]");
    expect(mail.text).toContain("https://wa.me/919876543210");
    expect(mail.text).toContain("CTC-0099");
    expect(mail.html).toContain("Priya &lt;R&gt;");
    expect(mail.html).not.toContain("Priya <R>");
    expect(mail.html).toContain("https://wa.me/919876543210");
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
