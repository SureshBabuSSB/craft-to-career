import type { Receipt } from "./receipt";

// Shared by the on-screen receipt and the emailed PDF so both always say the same thing.
export const receiptRupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
export const receiptDate = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
export const receiptDateTime = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });
export const receiptTitles = { reservation: "ADVANCE PAYMENT RECEIPT", balance: "PAYMENT RECEIPT", full: "PAYMENT RECEIPT" } as const;
export const receiptLines = { reservation: "Advance Seat Reservation Payment", balance: "Full Program Enrollment Payment", full: "Full Program Enrollment Payment" } as const;
export const receiptStatutory = "This document acknowledges payment received. Business is not registered under GST. This is a computer-generated receipt and does not require a physical signature.";

export function receiptNotice(r: Receipt) {
  const complete = r.balance === 0;
  return {
    title: complete ? "Payment complete" : "Advance payment received",
    text: complete ? "Full program fee received. Your payment is complete." : `Seat reservation confirmed. Remaining balance of ${receiptRupees(r.balance)} payable${r.balanceDueAt ? ` by ${receiptDate(r.balanceDueAt)}` : " prior to cohort commencement"}.`,
  };
}
