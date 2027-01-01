import { describe, expect, it, vi } from "vitest";
vi.mock("@/styles.css?raw", async () => ({
  default: await (await import("node:fs/promises")).readFile(`${process.cwd()}/src/styles.css`, "utf8"),
}));
import {
  ONE_TO_ONE_CRM_PROGRAM,
  ONE_TO_ONE_FEE_RUPEES,
  ONE_TO_ONE_PROGRAM_LABEL,
  buildOneToOneCrmPayload,
  buildOneToOneLegacyNotes,
  computeInviteNotesAmounts,
  computeInvitePricing,
  createInviteSchema,
  effectiveInviteExpiryDate,
  effectiveInviteStatus,
  inviteReferenceCode,
  startPrivateInviteCheckoutSchema,
} from "@/lib/private-invites";
import { welcomeEmail } from "@/lib/welcome-email";
import { welcomeReceiptPdf } from "@/lib/welcome-pdf.server";
import type { Receipt } from "@/lib/receipt";

const sampleInviteReceipt: Receipt = {
  receiptNo: "CTC-WEB-2026-27-003-F",
  kind: "full",
  paidAt: "2027-01-01T18:30:00Z",
  name: "Dhanush Kumar",
  email: "dhanush@example.com",
  whatsapp: "+919876543210",
  paymentId: "pay_SAMPLE1ON1",
  reference: "CTC-1ON1-20270102-ABCDE",
  courseTitle: ONE_TO_ONE_PROGRAM_LABEL,
  total: ONE_TO_ONE_FEE_RUPEES,
  previousPaid: 0,
  current: ONE_TO_ONE_FEE_RUPEES,
  totalPaid: ONE_TO_ONE_FEE_RUPEES,
  balance: 0,
  balanceLinkUrl: null,
  balanceDueAt: null,
};

describe("Private 1:1 Mentorship Invite Logic & Version 7 CRM Payload", () => {
  it("computes effective invite status cleanly across pending, expired, revoked, and paid", () => {
    const future = new Date(Date.now() + 86_400_000).toISOString();
    const past = new Date(Date.now() - 86_400_000).toISOString();
    expect(effectiveInviteStatus("pending", future)).toBe("pending");
    expect(effectiveInviteStatus("pending", past)).toBe("expired");
    expect(effectiveInviteStatus("revoked", future)).toBe("revoked");
    expect(effectiveInviteStatus("paid", past)).toBe("paid");
  });

  it("validates admin invite creation and student checkout inputs safely", () => {
    const okAdmin = createInviteSchema.safeParse({
      callRequestId: "11111111-1111-4111-8111-111111111111",
      studentName: "Dhanush Kumar",
      studentEmail: "dhanush@example.com",
      studentWhatsapp: "+919876543210",
      customAmountEnabled: false,
      amountRupees: 23999,
      acceptPartial: false,
      expiryDays: 7,
    });
    expect(okAdmin.success).toBe(true);

    const badFormula = startPrivateInviteCheckoutSchema.safeParse({
      token: "abcdefghijklmnop1234",
      name: "=SUM(1,2)",
      email: "dhanush@example.com",
      phone: "9876543210",
    });
    expect(badFormula.success).toBe(false);
  });

  it("builds Version 7 Code.gs CRM payload with exact normalizePayload keys and 1:1 Mentorship label", () => {
    const ref = inviteReferenceCode(new Date("2027-01-01T18:30:00Z"), "abcdef12-0000-0000-0000-000000000000");
    expect(ref).toBe("CTC-1ON1-20270102-ABCDE");

    const ctc = buildOneToOneCrmPayload(sampleInviteReceipt, "abcdef12-0000-0000-0000-000000000000");
    expect(ctc.courseTitle).toBe(ONE_TO_ONE_CRM_PROGRAM);
    expect(ctc.program).toBe(ONE_TO_ONE_CRM_PROGRAM);
    expect(ctc.currentPayment).toBe(23999);
    expect(ctc.amountReceived).toBe(23999);
    expect(ctc.totalFee).toBe(23999);
    expect(ctc.totalPaid).toBe(23999);
    expect(ctc.previousPaid).toBe(0);
    expect(ctc.balance).toBe(0);
    expect(ctc.paymentComplete).toBe(true);
    expect(ctc.paidAt).toBe(sampleInviteReceipt.paidAt);
    expect(ctc.paymentId).toBe("pay_SAMPLE1ON1");
    expect(ctc.reference).toBe(sampleInviteReceipt.reference);
    expect(ctc.receiptNo).toBe(sampleInviteReceipt.receiptNo);
    expect(ctc.studentName).toBe(sampleInviteReceipt.name);
    expect(ctc.email).toBe(sampleInviteReceipt.email);
    expect(ctc.whatsapp).toBe(sampleInviteReceipt.whatsapp);

    const notes = buildOneToOneLegacyNotes(sampleInviteReceipt, {
      id: "abcdef12-0000-0000-0000-000000000000",
      token: "tok_1234567890abcdef",
      whatsapp: "+919876543210",
    });
    expect(notes.type).toBe("one_to_one_mentorship");
    expect(notes.program).toBe("1:1 Mentorship");
    expect(notes.total_amount).toBe("23999");
    expect(notes.balance_amount).toBe("0");
  });

  it("renders full-payment email and server PDF receipt with zero reservation or 7-day balance wording", async () => {
    const mail = welcomeEmail(sampleInviteReceipt, "https://crafttocareer.site/enroll?invite=test");
    expect(mail.text).toContain("1:1 Mentorship Program");
    expect(mail.text).toContain("Rs. 23,999");
    expect(mail.text).not.toMatch(/Seat Reservation/i);
    expect(mail.text).not.toMatch(/balance.*7 days/i);

    const pdf = await welcomeReceiptPdf(sampleInviteReceipt);
    expect(pdf.byteLength).toBeGreaterThan(1000);
  });

  it("validates optional blank email at invite creation and enforces valid email at /enroll checkout", () => {
    const okBlankEmail = createInviteSchema.safeParse({
      callRequestId: "11111111-1111-4111-8111-111111111111",
      studentName: "Dhanush Kumar",
      studentEmail: "",
      studentWhatsapp: "+919876543210",
      couponCode: "DESIGNCC",
      customAmountEnabled: false,
      amountRupees: 23999,
      acceptPartial: false,
      expiryDays: 7,
    });
    expect(okBlankEmail.success).toBe(true);

    const conflictCustomAndCoupon = createInviteSchema.safeParse({
      callRequestId: "11111111-1111-4111-8111-111111111111",
      studentName: "Dhanush Kumar",
      studentEmail: "",
      studentWhatsapp: "+919876543210",
      couponCode: "DESIGNCC",
      customAmountEnabled: true,
      amountRupees: 20000,
      acceptPartial: false,
      expiryDays: 7,
    });
    expect(conflictCustomAndCoupon.success).toBe(false);

    const missingCheckoutEmail = startPrivateInviteCheckoutSchema.safeParse({
      token: "abcdefghijklmnop1234",
      name: "Dhanush Kumar",
      email: "",
      phone: "9876543210",
    });
    expect(missingCheckoutEmail.success).toBe(false);

    const validCheckoutEmail = startPrivateInviteCheckoutSchema.safeParse({
      token: "abcdefghijklmnop1234",
      name: "Dhanush Kumar",
      email: "dhanush@example.com",
      phone: "9876543210",
    });
    expect(validCheckoutEmail.success).toBe(true);
  });

  it("computes flat and percent coupon discounts capped safely with Rs. 100 payable floor and expiry cap", () => {
    const flat = computeInvitePricing({
      coupon: { code: "designcc", discountType: "flat", discountValue: 2999 },
    });
    expect(flat).toEqual({
      baseRupees: 23999,
      discountRupees: 2999,
      finalRupees: 21000,
      basePaise: 2399900,
      discountPaise: 299900,
      finalPaise: 2100000,
      couponCode: "DESIGNCC",
    });

    const pct = computeInvitePricing({
      coupon: { code: "VIP20", discountType: "percent", discountValue: 20 },
    });
    expect(pct.discountRupees).toBe(4800);
    expect(pct.finalRupees).toBe(19199);

    const cappedFlat = computeInvitePricing({
      coupon: { code: "MEGA", discountType: "flat", discountValue: 50000 },
    });
    expect(cappedFlat.finalRupees).toBe(100);
    expect(cappedFlat.discountRupees).toBe(23899);

    const cappedPct = computeInvitePricing({
      coupon: { code: "FULL100", discountType: "percent", discountValue: 100 },
    });
    expect(cappedPct.finalRupees).toBe(100);
    expect(cappedPct.discountRupees).toBe(23899);

    const now = new Date("2027-01-01T10:00:00Z");
    const earlier = "2027-01-03T10:00:00Z";
    const later = "2027-01-20T10:00:00Z";
    expect(effectiveInviteExpiryDate({ expiryDays: 7, couponExpiresAt: earlier, now }).toISOString()).toBe(
      "2027-01-03T10:00:00.000Z",
    );
    expect(effectiveInviteExpiryDate({ expiryDays: 7, couponExpiresAt: later, now }).toISOString()).toBe(
      "2027-01-08T10:00:00.000Z",
    );
  });

  it("computes dynamic balance_amount for partial invites and flags TEST CRM payloads with isTest", () => {
    expect(computeInviteNotesAmounts(2399900, false)).toEqual({
      totalAmount: "23999",
      reservationAmount: "23999",
      balanceAmount: "0",
    });
    expect(computeInviteNotesAmounts(2399900, true, 500000)).toEqual({
      totalAmount: "23999",
      reservationAmount: "5000",
      balanceAmount: "18999",
    });
    expect(computeInviteNotesAmounts(2399900, true, 0)).toEqual({
      totalAmount: "23999",
      reservationAmount: "0",
      balanceAmount: "23999",
    });

    const normalCtc = buildOneToOneCrmPayload(sampleInviteReceipt, "abcdef12-0000-0000-0000-000000000000");
    expect("isTest" in normalCtc).toBe(false);

    const testCtc = buildOneToOneCrmPayload(
      { ...sampleInviteReceipt, name: "TEST Dhanush", receiptNo: "CTC-TEST-270102-AB12" },
      "abcdef12-0000-0000-0000-000000000000",
    );
    expect(testCtc.isTest).toBe(true);
    expect(testCtc.receiptNo).toBe("CTC-TEST-270102-AB12");
  });
});
