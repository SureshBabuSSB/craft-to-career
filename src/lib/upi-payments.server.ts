import { createHmac } from "crypto";
import { checkoutSummary, courseTitles, type CourseKey } from "@/data/course";
import { istTimestamp, toWhatsapp } from "./integrations.server";
import { effectiveInviteStatus, inviteReferenceCode } from "./private-invites";
import { financialYear, referenceCode, type Receipt } from "./receipt";
import { SITE_ORIGIN } from "./safe-values";
import { buildTestRef, isTestLeadName } from "./test-lead";
import {
  UPI_ADMIN_ALERT_RECIPIENT,
  buildUpiAdminNotificationEmail,
  buildUpiCrmPayload,
  canUseDirectUpi,
  canonicalUpiPaymentId,
  programLabelForKey,
  toCourseKeyFromProgram,
  type PaymentMode,
  type PaymentModeSetting,
  type PaymentProgramKey,
  type PublicPaymentConfig,
  type UpiSubmissionRow,
  type UpiSubmissionStatus,
  type UpiVerificationMethod,
  type paymentAdminSaveSchema,
  type submitDirectUpiSchema,
  type upiBankCreditPayloadSchema,
} from "./upi-payments";
import type { z } from "zod";

type ApprovedRpcRow = {
  transitioned: boolean;
  submission_id: string;
  program_key: PaymentProgramKey;
  invite_id: string | null;
  enrollment_id: string | null;
  student_name: string;
  student_email: string;
  student_whatsapp: string;
  payment_kind: "full" | "reservation" | "partial";
  total_amount_paise: number;
  expected_amount_paise: number;
  previous_paid_paise: number;
  total_paid_paise: number;
  balance_paise: number;
  utr: string;
  status: UpiSubmissionStatus;
  verification_method: UpiVerificationMethod;
  receipt_number: string;
  is_test: boolean;
  verified_at: string;
  created_at: string;
};

async function adminDb() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return supabaseAdmin as any;
}

export async function readPublicPaymentModesAndUpi(): Promise<PublicPaymentConfig> {
  const db = await adminDb();
  const [{ data: modeRows, error: modeErr }, { data: upiRow, error: upiErr }] = await Promise.all([
    db.from("payment_mode_settings").select("program_key,payment_mode"),
    db.from("upi_config").select("upi_id,payee_name,qr_image_url").eq("id", 1).maybeSingle(),
  ]);
  if (modeErr) throw new Error("Unable to load payment modes.");
  if (upiErr) throw new Error("Unable to load UPI settings.");

  const modes: Record<PaymentProgramKey, PaymentMode> = {
    uiux: "razorpay",
    communication: "razorpay",
    one_to_one: "razorpay",
  };
  for (const row of (modeRows ?? []) as Array<{ program_key: PaymentProgramKey; payment_mode: PaymentMode }>) {
    if (row.program_key in modes) modes[row.program_key] = row.payment_mode;
  }

  const anyUpiEnabled = Object.values(modes).some(canUseDirectUpi);
  return {
    modes,
    upiConfig:
      anyUpiEnabled && upiRow
        ? {
            upiId: upiRow.upi_id ?? "",
            payeeName: upiRow.payee_name ?? "Craft to Career",
            qrImageUrl: upiRow.qr_image_url ?? "",
          }
        : null,
  };
}

export async function readPaymentAdminData(input: { status: UpiSubmissionStatus | "all"; showTest: boolean }) {
  const db = await adminDb();
  const [{ data: modes, error: modeErr }, { data: upi, error: upiErr }, subRes] = await Promise.all([
    db.from("payment_mode_settings").select("*"),
    db.from("upi_config").select("*").eq("id", 1).maybeSingle(),
    (() => {
      let q = db.from("upi_payment_submissions").select("*").order("created_at", { ascending: false }).limit(200);
      if (input.status !== "all") q = q.eq("status", input.status);
      if (!input.showTest) q = q.eq("is_test", false);
      return q;
    })(),
  ]);

  if (modeErr) throw new Error(`Unable to load payment modes: ${modeErr.message}`);
  if (upiErr) throw new Error(`Unable to load UPI config: ${upiErr.message}`);
  if (subRes.error) throw new Error(`Unable to load UPI submissions: ${subRes.error.message}`);

  const order: PaymentProgramKey[] = ["uiux", "communication", "one_to_one"];
  const sortedModes = ((modes ?? []) as PaymentModeSetting[]).sort(
    (a, b) => order.indexOf(a.program_key) - order.indexOf(b.program_key),
  );

  return {
    modes: sortedModes,
    upiConfig: {
      upiId: upi?.upi_id ?? "",
      payeeName: upi?.payee_name ?? "Craft to Career",
      qrImageUrl: upi?.qr_image_url ?? "",
    },
    submissions: (subRes.data ?? []) as UpiSubmissionRow[],
  };
}

export async function savePaymentAdminSettings(input: z.infer<typeof paymentAdminSaveSchema>) {
  const db = await adminDb();
  const nowIso = new Date().toISOString();
  for (const row of input.modes) {
    const { error } = await db
      .from("payment_mode_settings")
      .update({ payment_mode: row.payment_mode, updated_at: nowIso })
      .eq("program_key", row.program_key);
    if (error) throw new Error(`Unable to update payment mode: ${error.message}`);
  }

  const { error: upiErr } = await db
    .from("upi_config")
    .upsert({
      id: 1,
      upi_id: input.upiConfig.upiId.trim(),
      payee_name: input.upiConfig.payeeName.trim(),
      qr_image_url: input.upiConfig.qrImageUrl.trim(),
      updated_at: nowIso,
    });
  if (upiErr) throw new Error(`Unable to save UPI receiving details: ${upiErr.message}`);

  return { saved: true };
}

async function notifyAdminOfPendingUpi(input: {
  id: string;
  studentName: string;
  studentEmail: string;
  studentWhatsapp: string;
  programLabel: string;
  amountRupees: number;
  utr: string;
  isTest: boolean;
}) {
  try {
    const [{ gmailHeaders, sendGmail }, { emailMime }] = await Promise.all([
      import("./gmail.server"),
      import("./welcome-email"),
    ]);
    const mail = buildUpiAdminNotificationEmail({
      ...input,
      submittedAt: istTimestamp(),
    });
    const to = process.env["CALL_NOTIFY_EMAIL"]?.trim() || UPI_ADMIN_ALERT_RECIPIENT;
    const raw = emailMime({
      to: /^[^\s@<>"]+@[^\s@<>"]+$/.test(to) ? to : UPI_ADMIN_ALERT_RECIPIENT,
      ...mail,
      messageId: `upi-pending.${input.id}@crafttocareer.site`,
    });
    await sendGmail(await gmailHeaders(), raw);
  } catch (e) {
    console.error("Direct UPI admin alert failed", e);
  }
}

export async function submitDirectUpiPayment(
  input: z.infer<typeof submitDirectUpiSchema>,
): Promise<
  | { ok: true; status: "approved"; submissionId: string; receiptNumber: string }
  | { ok: true; status: "pending_verification"; submissionId: string }
  | { ok: false; error: string }
> {
  const db = await adminDb();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const { data: modeRow } = await db
    .from("payment_mode_settings")
    .select("payment_mode")
    .eq("program_key", input.programKey)
    .maybeSingle();
  const mode = (modeRow?.payment_mode ?? "razorpay") as PaymentMode;
  if (!canUseDirectUpi(mode)) {
    return { ok: false, error: "Direct UPI is not enabled for this program right now." };
  }

  const { data: upiRow } = await db
    .from("upi_config")
    .select("upi_id,qr_image_url")
    .eq("id", 1)
    .maybeSingle();
  if (!upiRow?.upi_id && !upiRow?.qr_image_url) {
    return { ok: false, error: "UPI receiving details are not configured yet. Please try Razorpay or contact support." };
  }

  let expectedAmountPaise = 0;
  let totalAmountPaise = 0;
  let paymentKind: "full" | "reservation" | "partial" = "full";
  let inviteId: string | null = null;
  let couponId: string | null = null;
  let isTest = isTestLeadName(input.name);

  if (input.programKey === "one_to_one") {
    if (!input.inviteToken) {
      return { ok: false, error: "A valid private 1:1 invite token is required." };
    }
    const { data: inv, error: invErr } = await db
      .from("private_payment_invites")
      .select("*")
      .eq("token", input.inviteToken)
      .maybeSingle();
    if (invErr || !inv) {
      return { ok: false, error: "This private 1:1 payment invite was not found." };
    }
    if (effectiveInviteStatus(inv.status, inv.expires_at) !== "pending") {
      return { ok: false, error: "This private 1:1 payment invite is no longer open for payment." };
    }
    const remainingPaise = Math.max(Number(inv.amount_paise) - Number(inv.amount_paid_paise ?? 0), 0);
    if (remainingPaise <= 0) {
      return { ok: false, error: "This private invite has already been paid in full." };
    }

    inviteId = inv.id;
    isTest = isTest || Boolean(inv.is_test) || isTestLeadName(inv.student_name);
    totalAmountPaise = Number(inv.amount_paise);

    if (inv.accept_partial && input.paymentOption === "partial" && input.partialAmountRupees) {
      const requestedPaise = input.partialAmountRupees * 100;
      if (requestedPaise < 10000 || requestedPaise > remainingPaise) {
        return { ok: false, error: "Enter a partial amount within the remaining 1:1 balance." };
      }
      expectedAmountPaise = requestedPaise;
      paymentKind = requestedPaise < remainingPaise ? "partial" : "full";
    } else {
      expectedAmountPaise = remainingPaise;
      paymentKind = "full";
    }

    await db
      .from("private_payment_invites")
      .update({
        student_name: input.name.trim(),
        student_email: input.email.trim().toLowerCase(),
        student_whatsapp: toWhatsapp(input.phone),
        updated_at: new Date().toISOString(),
      })
      .eq("id", inv.id);
  } else {
    const course = toCourseKeyFromProgram(input.programKey);
    if (!course) return { ok: false, error: "Invalid program selected." };
    let discount = 0;
    if (input.couponCode) {
      const { data: rows } = await supabaseAdmin.rpc("check_coupon", { _code: input.couponCode, _course: course });
      if (rows?.[0]?.reason !== "ok") {
        return { ok: false, error: "Your discount code is no longer valid. Remove it and try again." };
      }
      discount = rows[0].discount;
      const { data: c } = await supabaseAdmin
        .from("coupons")
        .select("id")
        .ilike("code", input.couponCode.trim().toUpperCase())
        .eq("course", course)
        .maybeSingle();
      couponId = c?.id ?? null;
    }

    const { data: priceRows } = await supabaseAdmin.rpc("course_price", { _course: course });
    const price = priceRows?.[0];
    if (!price) {
      return { ok: false, error: "Published course prices are unavailable right now. Please try again later." };
    }
    const opt = input.paymentOption === "full" ? "full" : "reservation";
    const sum = checkoutSummary(
      {
        value: price.value,
        fee: price.fee,
        reservation: price.reservation,
        balanceDueDays: price.balance_due_days,
        acceptsCoupons: price.accepts_coupons,
      },
      discount,
      opt,
    );
    expectedAmountPaise = sum.payToday * 100;
    totalAmountPaise = sum.total * 100;
    paymentKind = sum.balance > 0 ? "reservation" : "full";
  }

  const cleanUtr = input.utr.trim();
  const whatsapp = toWhatsapp(input.phone);

  const { data: inserted, error: insertErr } = await db
    .from("upi_payment_submissions")
    .insert({
      program_key: input.programKey,
      invite_id: inviteId,
      coupon_id: couponId,
      student_name: input.name.trim(),
      student_email: input.email.trim().toLowerCase(),
      student_whatsapp: whatsapp,
      payment_kind: paymentKind,
      total_amount_paise: totalAmountPaise,
      expected_amount_paise: expectedAmountPaise,
      utr: cleanUtr,
      note: input.note?.trim() || null,
      status: "pending_verification",
      is_test: isTest,
    })
    .select("id,utr,expected_amount_paise")
    .single();

  if (insertErr || !inserted) {
    const code = (insertErr as { code?: string } | null)?.code;
    if (code === "23505" || /duplicate|unique/i.test(insertErr?.message ?? "")) {
      return {
        ok: false,
        error: "This 12-digit UTR has already been submitted. Please double check your reference number.",
      };
    }
    console.error("Direct UPI submission insert failed", insertErr);
    return { ok: false, error: "Could not save your payment reference. Please try again." };
  }

  // Case B (out-of-order match): check if HDFC bank credit arrived earlier for BOTH exact UTR & exact amount.
  const { data: matchedCredit } = await db
    .from("upi_bank_credits")
    .select("id")
    .eq("utr", cleanUtr)
    .eq("amount_paise", expectedAmountPaise)
    .maybeSingle();

  if (matchedCredit?.id) {
    try {
      const approved = await approveAndFulfillUpiSubmission(inserted.id, "auto_hdfc_email");
      return {
        ok: true,
        status: "approved",
        submissionId: inserted.id,
        receiptNumber: approved.receipt.receiptNo,
      };
    } catch (e) {
      console.error("Instant auto-approval failed, leaving pending for retry/admin", e);
    }
  }

  await notifyAdminOfPendingUpi({
    id: inserted.id,
    studentName: input.name.trim(),
    studentEmail: input.email.trim().toLowerCase(),
    studentWhatsapp: whatsapp,
    programLabel: programLabelForKey(input.programKey),
    amountRupees: Math.round(expectedAmountPaise / 100),
    utr: cleanUtr,
    isTest,
  });

  return { ok: true, status: "pending_verification", submissionId: inserted.id };
}

export async function getPublicUpiSubmissionStatus(submissionId: string): Promise<{
  status: UpiSubmissionStatus;
  verificationMethod: UpiVerificationMethod | null;
  receiptNumber: string | null;
} | null> {
  const db = await adminDb();
  const { data, error } = await db
    .from("upi_payment_submissions")
    .select("status,verification_method,receipt_number")
    .eq("id", submissionId)
    .maybeSingle();
  if (error || !data) return null;
  return {
    status: data.status as UpiSubmissionStatus,
    verificationMethod: (data.verification_method as UpiVerificationMethod | null) ?? null,
    receiptNumber: (data.receipt_number as string | null) ?? null,
  };
}

export async function recordBankCreditAndMatch(payload: z.infer<typeof upiBankCreditPayloadSchema>): Promise<{
  recorded: boolean;
  matched: boolean;
  approved: boolean;
  submissionId?: string;
  receiptNumber?: string;
}> {
  const db = await adminDb();
  const cleanUtr = payload.utr.trim();

  const { error: upsertErr } = await db.from("upi_bank_credits").upsert(
    {
      utr: cleanUtr,
      amount_paise: payload.amountPaise,
      received_at: payload.receivedAt,
      source: payload.source,
    },
    { onConflict: "utr", ignoreDuplicates: true },
  );
  if (upsertErr) throw new Error(`Saving UPI bank credit failed: ${upsertErr.message}`);

  // CRITICAL: Require BOTH exact utr AND exact amount_paise (never match by amount alone).
  const { data: pendingSub, error: lookupErr } = await db
    .from("upi_payment_submissions")
    .select("id")
    .eq("utr", cleanUtr)
    .eq("status", "pending_verification")
    .eq("expected_amount_paise", payload.amountPaise)
    .maybeSingle();

  if (lookupErr) throw new Error(`Checking pending UPI submissions failed: ${lookupErr.message}`);
  if (!pendingSub?.id) return { recorded: true, matched: false, approved: false };

  const approved = await approveAndFulfillUpiSubmission(pendingSub.id, "auto_hdfc_email");
  return {
    recorded: true,
    matched: true,
    approved: true,
    submissionId: pendingSub.id,
    receiptNumber: approved.receipt.receiptNo,
  };
}

function buildDirectUpiReceiptUrl(row: ApprovedRpcRow): string {
  const keySecret = process.env["RAZORPAY_KEY_SECRET"] ?? "";
  const paymentId = canonicalUpiPaymentId(row.utr);
  if (row.program_key === "one_to_one" && row.invite_id) {
    return `${SITE_ORIGIN}/enroll?upi_ref=${encodeURIComponent(row.submission_id)}`;
  }
  const course = toCourseKeyFromProgram(row.program_key) ?? "uiux";
  const sig = keySecret
    ? createHmac("sha256", keySecret).update(`${row.submission_id}|${row.enrollment_id ?? row.submission_id}|paid|${paymentId}`).digest("hex")
    : "";
  const url = new URL("/checkout", SITE_ORIGIN);
  url.search = new URLSearchParams({
    course,
    upi_ref: row.submission_id,
    ...(sig ? { sig } : {}),
  }).toString();
  return url.href;
}

export async function approveAndFulfillUpiSubmission(
  submissionId: string,
  method: UpiVerificationMethod,
): Promise<{ transitioned: boolean; receipt: Receipt; welcomeSent: boolean; crmForwarded: boolean }> {
  const db = await adminDb();
  const { data: rpcRows, error: rpcErr } = await db.rpc("approve_upi_submission", {
    _submission_id: submissionId,
    _method: method,
  });
  if (rpcErr) throw new Error(`UPI approval failed: ${rpcErr.message}`);

  const row = (rpcRows as ApprovedRpcRow[] | null)?.[0];
  if (!row) throw new Error("UPI submission approval returned no row");

  const paidAtIso = new Date(row.verified_at || row.created_at).toISOString();
  const totalRupees = Math.round(row.total_amount_paise / 100);
  const currentRupees = Math.round(row.expected_amount_paise / 100);
  const prevRupees = Math.round(row.previous_paid_paise / 100);
  const totalPaidRupees = Math.round(row.total_paid_paise / 100);
  const balanceRupees = Math.round(row.balance_paise / 100);
  const kind: Receipt["kind"] = balanceRupees > 0 || row.payment_kind === "reservation" ? "reservation" : "full";
  const courseKey: CourseKey = toCourseKeyFromProgram(row.program_key) ?? "uiux";

  const reference =
    row.program_key === "one_to_one" && row.invite_id
      ? inviteReferenceCode(new Date(paidAtIso), row.invite_id)
      : referenceCode(courseKey, new Date(paidAtIso), row.enrollment_id ?? row.submission_id);

  const receipt: Receipt = {
    receiptNo: row.receipt_number || buildTestRef("CTC-TEST"),
    kind,
    paidAt: paidAtIso,
    name: row.student_name,
    email: row.student_email,
    whatsapp: toWhatsapp(row.student_whatsapp),
    paymentId: canonicalUpiPaymentId(row.utr),
    reference,
    courseTitle: programLabelForKey(row.program_key),
    total: totalRupees,
    previousPaid: prevRupees,
    current: currentRupees,
    totalPaid: totalPaidRupees,
    balance: balanceRupees,
    balanceLinkUrl: null,
    balanceDueAt:
      balanceRupees > 0
        ? new Date(new Date(paidAtIso).getTime() + 7 * 24 * 60 * 60 * 1000).toISOString()
        : null,
  };

  let welcomeSent = false;
  let crmForwarded = false;

  // Claim welcome email separately so double calls can never send duplicate welcome emails.
  const { data: emailClaim } = await db
    .from("upi_payment_submissions")
    .update({ welcome_sent_at: new Date().toISOString() })
    .eq("id", row.submission_id)
    .eq("status", "approved")
    .is("welcome_sent_at", null)
    .select("id")
    .maybeSingle();

  if (emailClaim?.id) {
    try {
      const [{ gmailHeaders, sendGmail }, { emailMime, welcomeEmail }, { welcomeReceiptPdf }] = await Promise.all([
        import("./gmail.server"),
        import("./welcome-email"),
        import("./welcome-pdf.server"),
      ]);
      const headers = await gmailHeaders();
      const template = welcomeEmail(receipt, buildDirectUpiReceiptUrl(row));
      const pdf = await welcomeReceiptPdf(receipt);
      const raw = emailMime({
        to: receipt.email,
        ...template,
        messageId: `upi-welcome.${row.submission_id}@crafttocareer.site`,
        filename: `${receipt.receiptNo}.pdf`,
        pdf,
      });
      await sendGmail(headers, raw);
      welcomeSent = true;
      if (row.invite_id && balanceRupees === 0) {
        await db
          .from("private_payment_invites")
          .update({ welcome_sent_at: new Date().toISOString() })
          .eq("id", row.invite_id)
          .is("welcome_sent_at", null);
      }
    } catch (e) {
      console.error("Direct UPI welcome email failed", e);
      await db.from("upi_payment_submissions").update({ welcome_sent_at: null }).eq("id", row.submission_id);
    }
  }

  // Claim CRM forward separately so concurrent runs never double-sync Code.gs.
  const { data: crmClaim } = await db
    .from("upi_payment_submissions")
    .update({ crm_forwarded_at: new Date().toISOString() })
    .eq("id", row.submission_id)
    .eq("status", "approved")
    .is("crm_forwarded_at", null)
    .select("id")
    .maybeSingle();

  if (crmClaim?.id) {
    const crmUrl = process.env["RAZORPAY_CRM_WEBHOOK_URL"];
    const internal = process.env["CTC_WEBHOOK_INTERNAL_SECRET"] ?? "";
    if (crmUrl) {
      try {
        const url = new URL(crmUrl);
        url.searchParams.set("secret", internal);
        const ctc = buildUpiCrmPayload(receipt, row.program_key, row.invite_id ?? row.enrollment_id ?? row.submission_id);
        const isTest = Boolean(row.is_test) || Boolean((ctc as { isTest?: boolean }).isTest);
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({
            event: "upi.approved",
            ctc,
            ...(isTest ? { isTest: true } : {}),
            secret: internal,
            internal_secret: internal,
          }),
          redirect: "follow",
        });
        if (!res.ok) throw new Error(`CRM forward HTTP ${res.status}`);
        crmForwarded = true;
        if (row.invite_id && balanceRupees === 0) {
          await db
            .from("private_payment_invites")
            .update({ crm_forwarded_at: new Date().toISOString() })
            .eq("id", row.invite_id)
            .is("crm_forwarded_at", null);
        }
      } catch (e) {
        console.error("Direct UPI CRM forward failed", e);
        await db.from("upi_payment_submissions").update({ crm_forwarded_at: null }).eq("id", row.submission_id);
      }
    }
  }

  return { transitioned: row.transitioned, receipt, welcomeSent, crmForwarded };
}

export async function rejectUpiSubmission(submissionId: string, reason?: string) {
  const db = await adminDb();
  const { data, error } = await db
    .from("upi_payment_submissions")
    .update({
      status: "rejected",
      rejected_reason: reason?.trim() || "Reference could not be verified.",
      verified_at: new Date().toISOString(),
    })
    .eq("id", submissionId)
    .eq("status", "pending_verification")
    .select("id,status")
    .maybeSingle();

  if (error) throw new Error(`Unable to reject UPI submission: ${error.message}`);
  if (!data) throw new Error("Only pending UPI submissions can be rejected.");
  return { rejected: true, id: data.id };
}
