import { sheetSafe } from "./safe-values";
// Pure helpers for payment receipts (shared by server and browser; easy to test).
export type PaymentKind = "reservation" | "balance" | "full";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const ist = (d: Date) => new Date(d.getTime() + IST_OFFSET_MS);

/** Indian financial year (April-March) for a date, e.g. "2026-27". */
export function financialYear(d: Date) {
  const t = ist(d);
  const start = t.getUTCMonth() >= 3 ? t.getUTCFullYear() : t.getUTCFullYear() - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

/**
 * Receipt number CTC-WEB-<financial year>-<student number>-<R|F>: one number per enrolled student, with -R for the
 * reservation/advance receipt and -F for the final (balance or one-go) receipt. A separate series from the Sheet's CTC-REC.
 */
export const receiptNumber = (studentNo: number, fy: string, kind: PaymentKind) =>
  `CTC-WEB-${fy}-${String(studentNo).padStart(3, "0")}-${kind === "reservation" ? "R" : "F"}`;

/** Human-friendly enrollment reference, e.g. CTC-UXAI-20260929-PBIC9. */
export function referenceCode(course: string, createdAt: Date, id: string) {
  const t = ist(createdAt);
  const ymd = `${t.getUTCFullYear()}${String(t.getUTCMonth() + 1).padStart(2, "0")}${String(t.getUTCDate()).padStart(2, "0")}`;
  return `CTC-${course === "comm" ? "COMM" : "UXAI"}-${ymd}-${id.replace(/-/g, "").slice(0, 5).toUpperCase()}`;
}

/** What a payment pays for: the balance link, the whole fee in one go, or the seat reservation. */
export function paymentKind(p: { isBalanceLink: boolean; amount: number; total: number }): PaymentKind {
  if (p.isBalanceLink) return "balance";
  return p.amount >= p.total ? "full" : "reservation";
}

export type Receipt = {
  receiptNo: string;
  kind: PaymentKind;
  paidAt: string;
  name: string;
  email: string;
  whatsapp: string;
  paymentId: string;
  reference: string;
  courseTitle: string;
  total: number;
  previousPaid: number;
  current: number;
  totalPaid: number;
  balance: number;
  balanceLinkUrl: string | null;
  balanceDueAt: string | null;
};

/** Money lines on the receipt, from the payments received so far (oldest first). */
export function receiptTotals(total: number, amountsInOrder: number[], index: number) {
  const previousPaid = amountsInOrder.slice(0, index).reduce((a, b) => a + b, 0);
  const current = amountsInOrder[index] ?? 0;
  const totalPaid = previousPaid + current;
  return { previousPaid, current, totalPaid, balance: Math.max(total - totalPaid, 0) };
}

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/**
 * Receipt details sent to the Google Apps Script with each confirmed payment, so the script can email the
 * student (summary + PDF) and save the PDF to Drive using the site's own figures instead of recomputing them.
 */
export function crmReceiptPayload(r: Receipt, enrollmentId: string) {
  return {
    enrollmentId,
    receiptNo: r.receiptNo,
    paymentKind: r.kind,
    receiptTitle: r.kind === "reservation" ? "Advance Payment Receipt" : "Payment Receipt",
    paidAt: r.paidAt,
    studentName: sheetSafe(r.name),
    email: r.email,
    whatsapp: r.whatsapp,
    paymentId: r.paymentId,
    reference: r.reference,
    courseTitle: `Craft to Career - ${r.courseTitle}`,
    totalFee: r.total,
    previousPaid: r.previousPaid,
    currentPayment: r.current,
    amountReceived: r.current,
    totalPaid: r.totalPaid,
    totalPaidToDate: r.totalPaid,
    balance: r.balance,
    remainingBalance: r.balance,
    paymentComplete: r.balance === 0,
    balanceLinkUrl: r.balanceLinkUrl,
    balanceDueAt: r.balanceDueAt,
    display: { totalFee: inr(r.total), amountReceived: inr(r.current), totalPaidToDate: inr(r.totalPaid), remainingBalance: inr(r.balance) },
  };
}

/**
 * Legacy note keys the CRM Apps Script reads (program, reference_id, *_amount). Without `program` it blocks the receipt.
 */
export function crmLegacyNotes(r: Pick<Receipt, "courseTitle" | "reference" | "total" | "current" | "balance">) {
  return { program: r.courseTitle, reference_id: r.reference, total_amount: String(r.total), reservation_amount: String(r.current), balance_amount: String(r.balance) };
}
