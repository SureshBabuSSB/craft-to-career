// Server-only Razorpay payment-link handling: records payments, sends the balance link and builds receipts.
import { createHmac, timingSafeEqual } from "crypto";
import { courseTitles, type CourseKey } from "@/data/course";
import { toWhatsapp } from "./integrations.server";
import { financialYear, paymentKind, receiptNumber, receiptTotals, referenceCode, type Receipt } from "./receipt";
import { buildTestRef, isTestLeadName } from "./test-lead";

const API = "https://api.razorpay.com/v1";

function keys() {
  const keyId = process.env["RAZORPAY_KEY_ID"];
  const keySecret = process.env["RAZORPAY_KEY_SECRET"];
  if (!keyId || !keySecret) throw new Error("Razorpay keys are not configured");
  return { keyId, keySecret };
}

export async function razorpay<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const { keyId, keySecret } = keys();
  const res = await fetch(`${API}/${path}`, {
    method: init.method ?? "GET",
    headers: { "Content-Type": "application/json", Authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}` },
    ...(init.body ? { body: JSON.stringify(init.body) } : {}),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Razorpay ${path} failed [${res.status}]: ${text.slice(0, 500)}`);
  return JSON.parse(text) as T;
}

/** Razorpay signs the payment-link redirect: HMAC-SHA256 of "link|reference|status|payment" with the key secret. */
export function verifyLinkSignature(p: { linkId: string; referenceId: string; status: string; paymentId: string; signature: string }) {
  const expected = createHmac("sha256", keys().keySecret).update(`${p.linkId}|${p.referenceId}|${p.status}|${p.paymentId}`).digest("hex");
  return p.signature.length === expected.length && timingSafeEqual(Buffer.from(p.signature), Buffer.from(expected));
}

type LinkPayment = { payment_id: string; amount: number; status: string; created_at: number };
type PaymentLink = { id: string; amount: number; status: string; payments?: LinkPayment[] | null };

export type LinkInput = {
  amount: number; referenceId: string; description: string; dueDays: number; origin: string; course: CourseKey; notify: boolean;
  customer: { name: string; email: string; phone: string }; notes: Record<string, string>;
  /** Balance links stay payable after the due date, so a late student can still pay instead of seeing "link expired". */
  noExpiry?: boolean;
};

/** Creates a Razorpay payment link for an exact amount (in rupees). */
export function createPaymentLink(i: LinkInput) {
  return razorpay<{ id: string; short_url: string }>("payment_links", {
    method: "POST",
    body: {
      amount: i.amount * 100,
      currency: "INR",
      accept_partial: false,
      ...(i.noExpiry ? {} : { expire_by: Math.floor(Date.now() / 1000) + i.dueDays * 24 * 60 * 60 }),
      reference_id: i.referenceId,
      description: i.description,
      customer: { name: i.customer.name, email: i.customer.email, contact: toWhatsapp(i.customer.phone) },
      notify: { sms: i.notify, email: i.notify },
      reminder_enable: true,
      notes: i.notes,
      callback_url: `${i.origin}/checkout?course=${i.course}`,
      callback_method: "get",
    },
  });
}

type EnrollmentForLink = { id: string; course: string; created_at: string; total: number; phone: string };

function balanceNotes(enr: EnrollmentForLink, course: CourseKey, paid: number): Record<string, string> {
  const balance = String(enr.total - paid);
  return { program: courseTitles[course], reference_id: referenceCode(enr.course, new Date(enr.created_at), enr.id), total_amount: String(enr.total), balance_amount: balance, enrollment_id: enr.id, payment_kind: "balance", course: courseTitles[course], course_key: course, total_fee: String(enr.total), balance, whatsapp: toWhatsapp(enr.phone) };
}

/**
 * Admin action: replaces a student's balance link with a fresh one that never expires and a new due date.
 * The old link is cancelled first (when still open) so the student cannot pay twice.
 */
export async function regenerateBalanceLink(enrollmentId: string, dueDays: number, origin: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: enr } = await supabaseAdmin.from("enrollments").select("*").eq("id", enrollmentId).maybeSingle();
  if (!enr) throw new Error("Enrollment not found");
  const { data: pays } = await supabaseAdmin.from("enrollment_payments").select("amount").eq("enrollment_id", enr.id);
  const paid = (pays ?? []).reduce((a, p) => a + p.amount, 0);
  if (paid <= 0) throw new Error("No reservation payment recorded yet");
  if (paid >= enr.total) throw new Error("This student has already paid in full");
  if (enr.balance_link_id) {
    const old = await razorpay<PaymentLink>(`payment_links/${enr.balance_link_id}`);
    if (old.status === "paid" || old.status === "partially_paid") throw new Error("The current balance link already has a payment. Refresh to see it.");
    if (old.status === "created") await razorpay(`payment_links/${enr.balance_link_id}/cancel`, { method: "POST" });
  }
  const course = (enr.course === "comm" ? "comm" : "uiux") as CourseKey;
  const bal = await createPaymentLink({
    amount: enr.total - paid,
    // Razorpay needs a unique reference of at most 40 characters for every link.
    referenceId: `${enr.id.slice(0, 27)}-B${Date.now().toString(36)}`,
    description: `Balance fee - ${courseTitles[course]} - Craft to Career`, dueDays, origin, course, notify: true, noExpiry: true,
    customer: { name: enr.name, email: enr.email, phone: enr.phone },
    notes: balanceNotes(enr, course, paid),
  });
  const dueAt = new Date(Date.now() + dueDays * 24 * 60 * 60 * 1000).toISOString();
  const { error } = await supabaseAdmin.from("enrollments").update({ balance_link_id: bal.id, balance_link_url: bal.short_url, balance_due_at: dueAt, updated_at: new Date().toISOString() }).eq("id", enr.id);
  if (error) throw new Error(`Saving new link failed: ${error.message}`);
  return { url: bal.short_url, dueAt };
}

const LINK_ID = /^plink_[A-Za-z0-9]+$/;
const PAYMENT_ID = /^pay_[A-Za-z0-9]+$/;

/**
 * Records a payment made on one of an enrollment's links (idempotent), updates the enrollment,
 * sends the 7-day balance link after a reservation, and returns the receipt. Returns null when
 * the link or payment isn't ours or isn't captured yet.
 */
export async function recordLinkPayment(linkId: string, paymentId: string, origin: string, sendWelcome = true): Promise<Receipt | null> {
  if (!LINK_ID.test(linkId) || !PAYMENT_ID.test(paymentId)) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const load = () => supabaseAdmin.from("enrollments").select("*").or(`payment_link_id.eq.${linkId},balance_link_id.eq.${linkId}`).maybeSingle();
  let { data: enr } = await load();
  if (!enr) return null;

  const { data: existing } = await supabaseAdmin.from("enrollment_payments").select("id").eq("razorpay_payment_id", paymentId).maybeSingle();
  let link: PaymentLink | null = null;
  if (!existing) {
    // Proof of payment: the link itself lists this payment as captured.
    link = await razorpay<PaymentLink>(`payment_links/${linkId}`);
    const p = link.payments?.find((x) => x.payment_id === paymentId);
    if (!p || p.status !== "captured") return null;
    const amount = Math.round(p.amount / 100);
    const kind = paymentKind({ isBalanceLink: enr.balance_link_id === linkId, amount, total: enr.total });
    const { error } = await supabaseAdmin.from("enrollment_payments").upsert(
      { enrollment_id: enr.id, razorpay_payment_id: paymentId, payment_link_id: linkId, kind, amount, paid_at: new Date(p.created_at * 1000).toISOString() },
      { onConflict: "razorpay_payment_id", ignoreDuplicates: true },
    );
    if (error) throw new Error(`Saving payment failed: ${error.message}`);
  }

  const { data: pays } = await supabaseAdmin.from("enrollment_payments").select("*").eq("enrollment_id", enr.id).order("receipt_seq");
  const payments = pays ?? [];
  const paid = payments.reduce((a, p) => a + p.amount, 0);
  const status = paid >= enr.total ? "paid" : "reserved";
  if (enr.status !== status || enr.amount_paid !== paid) {
    await supabaseAdmin.from("enrollments").update({ status, amount_paid: paid, updated_at: new Date().toISOString() }).eq("id", enr.id);
  }
  const enrIsTest = Boolean((enr as { is_test?: boolean }).is_test) || isTestLeadName(enr.name);
  if (enr.coupon_id && !enrIsTest) {
    await supabaseAdmin.from("coupon_redemptions").upsert({ coupon_id: enr.coupon_id, email: enr.email, enrollment_id: enr.id }, { onConflict: "enrollment_id", ignoreDuplicates: true });
  }

  // After a reservation-only payment, send the balance link (SMS + email, with Razorpay reminders).
  const firstLinkWasReservationOnly = enr.payment_link_id === linkId && (link ? link.amount / 100 < enr.total : true);
  if (status === "reserved" && !enr.balance_link_id && firstLinkWasReservationOnly) {
    const course = (enr.course === "comm" ? "comm" : "uiux") as CourseKey;
    const { data: priceRows } = await supabaseAdmin.rpc("course_price", { _course: course });
    const dueDays = priceRows?.[0]?.balance_due_days ?? 7;
    try {
      const bal = await createPaymentLink({
        amount: enr.total - paid, referenceId: `${enr.id}-B`, description: `Balance fee - ${courseTitles[course]} - Craft to Career`, dueDays, origin, course, notify: true, noExpiry: true,
        customer: { name: enr.name, email: enr.email, phone: enr.phone },
        notes: balanceNotes(enr, course, paid),
      });
      const dueAt = new Date(Date.now() + dueDays * 24 * 60 * 60 * 1000).toISOString();
      await supabaseAdmin.from("enrollments").update({ balance_link_id: bal.id, balance_link_url: bal.short_url, balance_due_at: dueAt, updated_at: new Date().toISOString() }).eq("id", enr.id).is("balance_link_id", null);
    } catch (e) {
      // A parallel request (redirect + webhook) may have created it already; Razorpay rejects the duplicate reference.
      console.error("balance link creation failed", e);
    }
    ({ data: enr } = await load());
    if (!enr) return null;
  }

  // The student's receipt number is assigned by the database on their first confirmed payment (skipped for TEST rows).
  if (!enrIsTest && enr.receipt_no == null) {
    ({ data: enr } = await load());
    if (!enr) return null;
  }
  if (!enrIsTest && enr.receipt_no == null) throw new Error("Receipt number missing for enrollment");

  const index = payments.findIndex((p) => p.razorpay_payment_id === paymentId);
  const row = payments[index];
  if (!row) return null;
  const t = receiptTotals(enr.total, payments.map((p) => p.amount), index);
  const testReceiptNo = (enr as { receipt_number?: string | null }).receipt_number ?? `${buildTestRef("CTC-TEST")}-${row.kind === "reservation" ? "R" : "F"}`;
  const receipt: Receipt = {
    receiptNo: enrIsTest ? testReceiptNo : receiptNumber(enr.receipt_no!, enr.receipt_fy ?? financialYear(new Date(row.paid_at)), row.kind as Receipt["kind"]),
    kind: row.kind as Receipt["kind"],
    paidAt: row.paid_at,
    name: enr.name,
    email: enr.email,
    whatsapp: toWhatsapp(enr.phone),
    paymentId,
    reference: referenceCode(enr.course, new Date(enr.created_at), enr.id),
    courseTitle: courseTitles[(enr.course === "comm" ? "comm" : "uiux") as CourseKey],
    total: enr.total,
    ...t,
    balanceLinkUrl: t.balance > 0 ? enr.balance_link_url : null,
    balanceDueAt: t.balance > 0 ? enr.balance_due_at : null,
  };
  if (sendWelcome) try {
    const { sendEnrollmentWelcome } = await import('./welcome-email.server');
    await sendEnrollmentWelcome(enr.id, receipt, linkId, enr.id, enr.course);
  } catch (e) {
    console.error('Welcome email delivery failed', e);
    // Email failure must never hide a successfully recorded payment receipt.
  }
  return receipt;
}
