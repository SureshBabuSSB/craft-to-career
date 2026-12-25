import { describe, expect, it } from "vitest";
import { checkoutSummary } from "@/data/course";
import { crmReceiptPayload, financialYear, paymentKind, receiptNumber, receiptTotals, referenceCode } from "@/lib/receipt";

const uiux = { value: 14999, fee: 6999, reservation: 1500, balanceDueDays: 7, acceptsCoupons: true };

describe("Reservation-first checkout", () => {
  it("charges only the ₹1,500 reservation today", () => expect(checkoutSummary(uiux).payToday).toBe(1500));
  it("leaves ₹5,499 for the balance link on a ₹6,999 fee", () => expect(checkoutSummary(uiux).balance).toBe(5499));
  it("gives the balance link 7 days", () => expect(checkoutSummary(uiux).dueDays).toBe(7));
});

describe("Receipts", () => {
  it("labels a ₹1,500 payment on a ₹6,999 fee as the reservation", () => expect(paymentKind({ isBalanceLink: false, amount: 1500, total: 6999 })).toBe("reservation"));
  it("labels a payment on the balance link as the balance", () => expect(paymentKind({ isBalanceLink: true, amount: 5499, total: 6999 })).toBe("balance"));
  it("shows ₹5,499 still due after the reservation", () => expect(receiptTotals(6999, [1500], 0)).toEqual({ previousPaid: 0, current: 1500, totalPaid: 1500, balance: 5499 }));
  it("shows nothing due after the balance is paid", () => expect(receiptTotals(6999, [1500, 5499], 1)).toEqual({ previousPaid: 1500, current: 5499, totalPaid: 6999, balance: 0 }));
  it("numbers the reservation receipt with the student's number and -R", () => expect(receiptNumber(1, "2026-27", "reservation")).toBe("CTC-WEB-2026-27-001-R"));
  it("numbers the balance receipt with the same student's number and -F", () => expect(receiptNumber(1, "2026-27", "balance")).toBe("CTC-WEB-2026-27-001-F"));
  it("numbers a one-go full payment receipt with -F", () => expect(receiptNumber(7, "2026-27", "full")).toBe("CTC-WEB-2026-27-007-F"));
  it("treats March as the previous financial year", () => expect(financialYear(new Date("2027-03-31T10:00:00Z"))).toBe("2026-27"));
  it("builds the UI/UX reference ID", () => expect(referenceCode("uiux", new Date("2026-09-29T10:00:00Z"), "pbic9aaa-0000-0000-0000-000000000000")).toBe("CTC-UXAI-20260929-PBIC9"));
});

describe("Receipt details sent to the Google Apps Script", () => {
  const r = { receiptNo: "CTC-WEB-2026-27-001-R", kind: "reservation" as const, paidAt: "2026-09-29T10:00:00Z", name: "Narendhiran S", email: "n@example.com", whatsapp: "+919876543210", paymentId: "pay_X", reference: "CTC-UXAI-20260929-PBIC9", courseTitle: "UI/UX + AI Design", total: 6999, previousPaid: 0, current: 1500, totalPaid: 1500, balance: 5499, balanceLinkUrl: "https://rzp.io/x", balanceDueAt: "2026-10-06T10:00:00Z" };
  const p = crmReceiptPayload(r, "enr-1");
  it("reports ₹1,500 received after the reservation", () => expect(p.amountReceived).toBe(1500));
  it("reports ₹1,500 paid to date after the reservation", () => expect(p.totalPaidToDate).toBe(1500));
  it("reports ₹5,499 remaining on a ₹6,999 fee", () => expect(p.remainingBalance).toBe(5499));
  it("marks the payment complete once nothing is due", () => expect(crmReceiptPayload({ ...r, kind: "balance", previousPaid: 1500, current: 5499, totalPaid: 6999, balance: 0 }, "enr-1").paymentComplete).toBe(true));
});

describe("Notes the CRM script needs", () => {
  it("names the program so the receipt is not blocked", async () => {
    const { crmLegacyNotes } = await import("@/lib/receipt");
    expect(crmLegacyNotes({ courseTitle: "Career Communication", reference: "CTC-COMM-1", total: 10000, current: 1500, balance: 8500 }).program).toBe("Career Communication");
  });
});
