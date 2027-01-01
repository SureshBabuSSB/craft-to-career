import { createHmac, randomBytes } from "crypto";
import { toWhatsapp } from "./integrations.server";
import {
  ONE_TO_ONE_CRM_PROGRAM,
  ONE_TO_ONE_FEE_PAISE,
  ONE_TO_ONE_FEE_RUPEES,
  ONE_TO_ONE_PROGRAM_LABEL,
  buildOneToOneCrmPayload,
  buildOneToOneLegacyNotes,
  computeInviteNotesAmounts,
  computeInvitePricing,
  effectiveInviteExpiryDate,
  effectiveInviteStatus,
  inviteReferenceCode,
  type AdminInviteSummary,
  type InviteCouponOption,
  type PublicInviteDto,
} from "./private-invites";
import { razorpay } from "./payments.server";
import { financialYear, type Receipt } from "./receipt";
import { SITE_ORIGIN } from "./safe-values";
import { buildTestRef, isTestLeadName } from "./test-lead";

type InviteRow = {
  id: string;
  token: string;
  call_request_id: string | null;
  track: string;
  program_label: string;
  student_name: string;
  student_email: string;
  student_whatsapp: string;
  base_amount_paise: number | null;
  coupon_id: string | null;
  coupon_code: string | null;
  discount_paise: number;
  amount_paise: number;
  accept_partial: boolean;
  status: string;
  receipt_no: number | null;
  receipt_fy: string | null;
  receipt_number: string | null;
  razorpay_payment_link_id: string | null;
  razorpay_payment_link_url: string | null;
  razorpay_payment_id: string | null;
  amount_paid_paise: number;
  welcome_sent_at: string | null;
  crm_forwarded_at: string | null;
  expires_at: string;
  created_at: string;
  paid_at: string | null;
  updated_at: string;
  is_test?: boolean;
};

type ConfirmRpcRow = {
  transitioned: boolean;
  invite_id: string;
  token: string;
  call_request_id: string | null;
  track: string;
  program_label: string;
  student_name: string;
  student_email: string;
  student_whatsapp: string;
  amount_paise: number;
  amount_paid_paise: number;
  accept_partial: boolean;
  receipt_no: number | null;
  receipt_fy: string | null;
  receipt_number: string | null;
  razorpay_payment_link_id: string | null;
  razorpay_payment_id: string | null;
  paid_at: string;
  welcome_sent_at: string | null;
};

type LinkPayment = { payment_id: string; amount: number; status: string; created_at: number };
type PaymentLinkDetail = { id: string; amount: number; status: string; payments?: LinkPayment[] | null };

// Avoids editing auto-generated Supabase types.ts while keeping strict server types here.
async function invitesTable() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (supabaseAdmin as any).from("private_payment_invites");
}

function normalizePhoneDisplay(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(-10);
  return digits.length === 10 ? `+91${digits}` : raw.trim();
}

function toSummary(row: InviteRow): AdminInviteSummary {
  const status = (row.status as AdminInviteSummary["status"]) ?? "pending";
  return {
    id: row.id,
    token: row.token,
    call_request_id: row.call_request_id,
    student_name: row.student_name,
    student_email: row.student_email,
    student_whatsapp: row.student_whatsapp,
    base_amount_paise: row.base_amount_paise ?? row.amount_paise,
    coupon_code: row.coupon_code ?? null,
    discount_paise: row.discount_paise ?? 0,
    amount_paise: row.amount_paise,
    accept_partial: row.accept_partial,
    status,
    effectiveStatus: effectiveInviteStatus(status, row.expires_at),
    expires_at: row.expires_at,
    created_at: row.created_at,
    paid_at: row.paid_at,
    receipt_number: row.receipt_number,
    razorpay_payment_link_id: row.razorpay_payment_link_id,
    is_test: Boolean(row.is_test),
  };
}

export async function listInvitesAdmin(showTest = false): Promise<AdminInviteSummary[]> {
  const table = await invitesTable();
  let query = table.select("*").order("created_at", { ascending: false });
  if (!showTest) query = query.eq("is_test", false);
  const { data, error } = await query;
  if (error) throw new Error(`Loading invites failed: ${error.message}`);
  return ((data ?? []) as InviteRow[]).map(toSummary);
}

export async function listInviteCouponsAdmin(): Promise<InviteCouponOption[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [{ data: coupons, error: couponErr }, { data: redemptions, error: redErr }] = await Promise.all([
    supabaseAdmin
      .from("coupons")
      .select("id,code,discount,course,active,expires_at,max_uses")
      .eq("active", true)
      .order("created_at", { ascending: false }),
    supabaseAdmin.from("coupon_redemptions").select("coupon_id"),
  ]);
  if (couponErr) throw new Error(`Loading coupons failed: ${couponErr.message}`);
  if (redErr) throw new Error(`Loading coupon usage failed: ${redErr.message}`);

  const nowMs = Date.now();
  const usedCounts = new Map<string, number>();
  for (const r of redemptions ?? []) {
    usedCounts.set(r.coupon_id, (usedCounts.get(r.coupon_id) ?? 0) + 1);
  }

  return (coupons ?? [])
    .filter((c) => {
      if (c.expires_at && new Date(c.expires_at).getTime() <= nowMs) return false;
      const used = usedCounts.get(c.id) ?? 0;
      if (c.max_uses !== null && used >= c.max_uses) return false;
      return true;
    })
    .map((c) => ({
      id: c.id,
      code: c.code,
      discountType: "flat" as const,
      discountValue: c.discount,
      course: c.course,
      expiresAt: c.expires_at,
      maxUses: c.max_uses,
      used: usedCounts.get(c.id) ?? 0,
    }));
}

export async function createPrivateInvite(input: {
  callRequestId: string;
  studentName: string;
  studentEmail: string;
  studentWhatsapp: string;
  couponCode?: string | null | undefined;
  customAmountEnabled: boolean;
  amountRupees: number;
  acceptPartial: boolean;
  expiryDays: 3 | 7 | 14;
}): Promise<AdminInviteSummary> {
  const table = await invitesTable();
  const token = randomBytes(16).toString("base64url");
  const cleanCode = input.couponCode?.trim().toUpperCase() || null;

  if (cleanCode && input.customAmountEnabled) {
    throw new Error("Choose either a discount code or a custom amount, not both.");
  }

  let couponId: string | null = null;
  let couponExpiresAt: string | null = null;
  let pricing = computeInvitePricing({
    baseRupees: ONE_TO_ONE_FEE_RUPEES,
    customAmountEnabled: input.customAmountEnabled,
    customRupees: input.amountRupees,
  });

  if (cleanCode) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: coupon, error: couponErr } = await supabaseAdmin
      .from("coupons")
      .select("id,code,discount,course,active,expires_at,max_uses")
      .ilike("code", cleanCode)
      .maybeSingle();

    if (couponErr || !coupon || !coupon.active) {
      throw new Error("Selected discount code is inactive or unavailable.");
    }
    if (coupon.expires_at && new Date(coupon.expires_at).getTime() <= Date.now()) {
      throw new Error("Selected discount code has expired.");
    }
    if (coupon.max_uses !== null) {
      const { count } = await supabaseAdmin
        .from("coupon_redemptions")
        .select("id", { count: "exact", head: true })
        .eq("coupon_id", coupon.id);
      if ((count ?? 0) >= coupon.max_uses) {
        throw new Error("Selected discount code has reached its redemption limit.");
      }
    }

    couponId = coupon.id;
    couponExpiresAt = coupon.expires_at;
    pricing = computeInvitePricing({
      baseRupees: ONE_TO_ONE_FEE_RUPEES,
      customAmountEnabled: false,
      coupon: { code: coupon.code, discountType: "flat", discountValue: coupon.discount },
    });
  }

  const acceptPartial = input.customAmountEnabled ? input.acceptPartial : false;
  const expiresAt = effectiveInviteExpiryDate({
    expiryDays: input.expiryDays,
    couponExpiresAt,
  }).toISOString();

  const { data, error } = await table
    .insert({
      token,
      call_request_id: input.callRequestId,
      track: "one-to-one",
      program_label: ONE_TO_ONE_PROGRAM_LABEL,
      student_name: input.studentName.trim(),
      student_email: input.studentEmail.trim().toLowerCase(),
      student_whatsapp: normalizePhoneDisplay(input.studentWhatsapp),
      base_amount_paise: pricing.basePaise,
      coupon_id: couponId,
      coupon_code: pricing.couponCode,
      discount_paise: pricing.discountPaise,
      amount_paise: pricing.finalPaise,
      accept_partial: acceptPartial,
      status: "pending",
      expires_at: expiresAt,
      is_test: isTestLeadName(input.studentName),
    })
    .select("*")
    .single();

  if (error || !data) throw new Error(`Creating payment invite failed: ${error?.message ?? "unknown error"}`);
  return toSummary(data as InviteRow);
}

export async function revokePrivateInvite(inviteId: string): Promise<AdminInviteSummary> {
  const table = await invitesTable();
  const { data: existing, error: loadError } = await table.select("*").eq("id", inviteId).maybeSingle();
  if (loadError || !existing) throw new Error("Invite not found");
  const row = existing as InviteRow;
  if (row.status === "paid") throw new Error("Paid invites cannot be revoked");

  const { data, error } = await table
    .update({ status: "revoked", updated_at: new Date().toISOString() })
    .eq("id", inviteId)
    .select("*")
    .single();
  if (error || !data) throw new Error(`Revoking invite failed: ${error?.message ?? "unknown error"}`);
  return toSummary(data as InviteRow);
}

export async function lookupPublicInvite(token: string): Promise<PublicInviteDto | null> {
  if (!token || token.length < 12) return null;
  const table = await invitesTable();
  const { data, error } = await table.select("*").eq("token", token).maybeSingle();
  if (error || !data) return null;
  const row = data as InviteRow;
  const status = effectiveInviteStatus(row.status, row.expires_at);

  if (row.status === "pending" && status === "expired") {
    await table.update({ status: "expired", updated_at: new Date().toISOString() }).eq("id", row.id).eq("status", "pending");
  }

  return {
    status,
    token: row.token,
    programLabel: row.program_label,
    track: "one-to-one",
    studentName: row.student_name,
    studentEmail: row.student_email,
    studentWhatsapp: row.student_whatsapp,
    baseAmountRupees: Math.round((row.base_amount_paise ?? row.amount_paise) / 100),
    couponCode: row.coupon_code ?? null,
    discountRupees: Math.round((row.discount_paise ?? 0) / 100),
    amountRupees: Math.round(row.amount_paise / 100),
    acceptPartial: row.accept_partial,
    expiresAt: row.expires_at,
    receiptNumber: row.status === "paid" ? row.receipt_number : null,
    paidAt: row.status === "paid" ? row.paid_at : null,
  };
}

export async function createInvitePaymentLink(input: {
  token: string;
  name: string;
  email: string;
  phone: string;
  origin: string;
}): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  if (!process.env["RAZORPAY_KEY_ID"] || !process.env["RAZORPAY_KEY_SECRET"]) {
    return { ok: false, error: "Payments are not configured right now. Please try again later." };
  }

  const table = await invitesTable();
  const { data, error } = await table.select("*").eq("token", input.token).maybeSingle();
  if (error || !data) return { ok: false, error: "This private payment invite is invalid." };

  const row = data as InviteRow;
  const status = effectiveInviteStatus(row.status, row.expires_at);
  if (status === "paid") return { ok: false, error: "This payment invite has already been paid." };
  if (status === "revoked") return { ok: false, error: "This private payment invite was revoked." };
  if (status === "expired") {
    await table.update({ status: "expired", updated_at: new Date().toISOString() }).eq("id", row.id);
    return { ok: false, error: "This private payment link has expired. Please request a fresh invite." };
  }

  // Strictly source fee and partial toggle from DB invite record, never from client input.
  const notesAmounts = computeInviteNotesAmounts(row.amount_paise, row.accept_partial, row.amount_paid_paise);
  const cleanEmail = input.email.trim().toLowerCase();
  const cleanName = input.name.trim();
  const whatsapp = toWhatsapp(input.phone);

  const expireByEpoch = Math.max(
    Math.floor(Date.now() / 1000) + 1800,
    Math.floor(new Date(row.expires_at).getTime() / 1000),
  );
  const ref = inviteReferenceCode(new Date(), row.id);

  let link: { id: string; short_url: string };
  try {
    link = await razorpay<{ id: string; short_url: string }>("payment_links", {
      method: "POST",
      body: {
        amount: row.amount_paise,
        currency: "INR",
        accept_partial: row.accept_partial,
        expire_by: expireByEpoch,
        reference_id: row.id,
        description: `${row.program_label} - Craft to Career`,
        customer: { name: cleanName, email: cleanEmail, contact: whatsapp },
        notify: { sms: false, email: false },
        reminder_enable: true,
        notes: {
          type: "one_to_one_mentorship",
          track: ONE_TO_ONE_CRM_PROGRAM,
          program: ONE_TO_ONE_CRM_PROGRAM,
          course: row.program_label,
          invite_token: row.token,
          invite_id: row.id,
          reference_id: ref,
          total_amount: String(notesAmounts.totalAmount),
          reservation_amount: String(notesAmounts.reservationAmount),
          balance_amount: String(notesAmounts.balanceAmount),
          whatsapp,
        },
        callback_url: `${input.origin}/enroll?invite=${encodeURIComponent(row.token)}`,
        callback_method: "get",
      },
    });
  } catch (e) {
    console.error("Razorpay 1:1 invite link creation failed", e);
    return { ok: false, error: "Could not open the payment page. Please try again." };
  }

  const { error: saveErr } = await table
    .update({
      student_name: cleanName,
      student_email: cleanEmail,
      student_whatsapp: whatsapp,
      razorpay_payment_link_id: link.id,
      razorpay_payment_link_url: link.short_url,
      updated_at: new Date().toISOString(),
    })
    .eq("id", row.id);

  if (saveErr) {
    console.error("Failed saving invite Razorpay link ID", saveErr);
    return { ok: false, error: "Could not prepare checkout. Please try again." };
  }

  return { ok: true, url: link.short_url };
}

function inviteReceiptReturnUrl(token: string, linkId: string, referenceId: string, paymentId: string): string {
  const keySecret = process.env["RAZORPAY_KEY_SECRET"] ?? "";
  const sig = keySecret
    ? createHmac("sha256", keySecret).update(`${linkId}|${referenceId}|paid|${paymentId}`).digest("hex")
    : "";
  const url = new URL("/enroll", SITE_ORIGIN);
  url.search = new URLSearchParams({
    invite: token,
    razorpay_payment_id: paymentId,
    razorpay_payment_link_id: linkId,
    razorpay_payment_link_reference_id: referenceId,
    razorpay_payment_link_status: "paid",
    razorpay_signature: sig,
  }).toString();
  return url.href;
}

async function sendPrivateInviteWelcome(inv: ConfirmRpcRow, r: Receipt, linkId: string) {
  if (inv.welcome_sent_at) return;
  try {
    const [{ gmailHeaders, sendGmail }, { emailMime, welcomeEmail }, { welcomeReceiptPdf }] = await Promise.all([
      import("./gmail.server"),
      import("./welcome-email"),
      import("./welcome-pdf.server"),
    ]);
    const headers = await gmailHeaders();
    const returnUrl = inviteReceiptReturnUrl(inv.token, linkId, inv.invite_id, r.paymentId);
    const template = welcomeEmail(r, returnUrl);
    const pdf = await welcomeReceiptPdf(r);
    const raw = emailMime({
      to: r.email,
      ...template,
      messageId: `invite-welcome.${inv.invite_id}@crafttocareer.site`,
      filename: `${r.receiptNo}.pdf`,
      pdf,
    });
    await sendGmail(headers, raw);
    const table = await invitesTable();
    await table.update({ welcome_sent_at: new Date().toISOString() }).eq("id", inv.invite_id);
  } catch (e) {
    console.error("Private 1:1 invite welcome email failed", e);
  }
}

export async function confirmAndFulfillPrivateInvite(input: {
  linkId: string;
  paymentId: string;
}): Promise<{
  inviteId: string;
  isTest: boolean;
  receipt: Receipt;
  transitioned: boolean;
  shouldForwardCrm: boolean;
  ctcPayload: ReturnType<typeof buildOneToOneCrmPayload>;
  legacyNotes: ReturnType<typeof buildOneToOneLegacyNotes>;
} | null> {
  if (!/^plink_[A-Za-z0-9]+$/.test(input.linkId) || !/^pay_[A-Za-z0-9]+$/.test(input.paymentId)) {
    return null;
  }

  const link = await razorpay<PaymentLinkDetail>(`payment_links/${input.linkId}`);
  const p = link.payments?.find((x) => x.payment_id === input.paymentId);
  if (!p || p.status !== "captured") return null;

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: rpcRows, error } = await (supabaseAdmin as any).rpc("confirm_private_invite_payment", {
    _link_id: input.linkId,
    _payment_id: input.paymentId,
    _amount_paise: p.amount,
    _paid_at: new Date(p.created_at * 1000).toISOString(),
  });

  if (error) throw new Error(`Confirming private invite payment failed: ${error.message}`);
  const row = (rpcRows as ConfirmRpcRow[] | null)?.[0];
  if (!row) return null;

  const totalRupees = Math.round(row.amount_paise / 100);
  const paidRupees = Math.round(row.amount_paid_paise / 100);
  const paidAtIso = new Date(row.paid_at).toISOString();
  const isTest = isTestLeadName(row.student_name) || (row.receipt_number ?? "").startsWith("CTC-TEST-");
  const receipt: Receipt = {
    receiptNo: isTest
      ? (row.receipt_number ?? buildTestRef("CTC-TEST"))
      : (row.receipt_number ?? `CTC-WEB-${financialYear(new Date(paidAtIso))}-${String(row.receipt_no ?? 0).padStart(3, "0")}-F`),
    kind: "full",
    paidAt: paidAtIso,
    name: row.student_name,
    email: row.student_email,
    whatsapp: toWhatsapp(row.student_whatsapp),
    paymentId: input.paymentId,
    reference: inviteReferenceCode(new Date(paidAtIso), row.invite_id),
    courseTitle: row.program_label || ONE_TO_ONE_PROGRAM_LABEL,
    total: totalRupees,
    previousPaid: 0,
    current: paidRupees,
    totalPaid: paidRupees,
    balance: Math.max(totalRupees - paidRupees, 0),
    balanceLinkUrl: null,
    balanceDueAt: null,
  };

  if (row.transitioned) {
    await sendPrivateInviteWelcome(row, receipt, input.linkId);
  }

  const table = await invitesTable();
  const { data: invStatus } = await table.select("crm_forwarded_at").eq("id", row.invite_id).maybeSingle();
  const shouldForwardCrm = !(invStatus as { crm_forwarded_at?: string | null } | null)?.crm_forwarded_at;

  return {
    inviteId: row.invite_id,
    isTest,
    receipt,
    transitioned: row.transitioned,
    shouldForwardCrm,
    ctcPayload: buildOneToOneCrmPayload(receipt, row.invite_id),
    legacyNotes: buildOneToOneLegacyNotes(receipt, {
      id: row.invite_id,
      token: row.token,
      whatsapp: receipt.whatsapp,
    }),
  };
}

export async function markPrivateInviteCrmForwarded(inviteId: string): Promise<void> {
  const table = await invitesTable();
  await table.update({ crm_forwarded_at: new Date().toISOString() }).eq("id", inviteId).is("crm_forwarded_at", null);
}
