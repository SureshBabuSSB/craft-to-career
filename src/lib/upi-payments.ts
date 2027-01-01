import { z } from "zod";
import { courseTitles, type CourseKey } from "@/data/course";
import { ONE_TO_ONE_CRM_PROGRAM, ONE_TO_ONE_PROGRAM_LABEL } from "./private-invites";
import { crmReceiptPayload, type Receipt } from "./receipt";
import { SITE_ORIGIN, sheetSafe, startsLikeFormula } from "./safe-values";
import { isTestLeadName } from "./test-lead";
import { escapeHtml, rupeesForEmail, theme } from "./welcome-email";

export type PaymentProgramKey = "uiux" | "communication" | "one_to_one";
export type PaymentMode = "razorpay" | "direct_upi" | "both";
export type UpiPaymentKind = "full" | "reservation" | "partial";
export type UpiVerificationMethod = "auto_hdfc_email" | "admin_manual";
export type UpiSubmissionStatus = "pending_verification" | "approved" | "rejected";

export const UTR_REGEX = /^[0-9]{12}$/;
export const UPI_ADMIN_ALERT_RECIPIENT = "babusuresh250@gmail.com";

export type PaymentModeSetting = {
  program_key: PaymentProgramKey;
  program_label: string;
  payment_mode: PaymentMode;
  updated_at: string;
};

export type PublicUpiConfig = {
  upiId: string;
  payeeName: string;
  qrImageUrl: string;
};

export type PublicPaymentConfig = {
  modes: Record<PaymentProgramKey, PaymentMode>;
  upiConfig: PublicUpiConfig | null;
};

export type UpiSubmissionRow = {
  id: string;
  program_key: PaymentProgramKey;
  invite_id: string | null;
  enrollment_id: string | null;
  student_name: string;
  student_email: string;
  student_whatsapp: string;
  payment_kind: UpiPaymentKind;
  total_amount_paise: number | null;
  expected_amount_paise: number;
  utr: string;
  note: string | null;
  status: UpiSubmissionStatus;
  verification_method: UpiVerificationMethod | null;
  receipt_number: string | null;
  is_test: boolean;
  welcome_sent_at: string | null;
  crm_forwarded_at: string | null;
  verified_at: string | null;
  rejected_reason: string | null;
  created_at: string;
};

export function toPaymentProgramKey(track: CourseKey | "one-to-one" | "one_to_one"): PaymentProgramKey {
  if (track === "comm") return "communication";
  if (track === "one-to-one" || track === "one_to_one") return "one_to_one";
  return "uiux";
}

export function toCourseKeyFromProgram(programKey: PaymentProgramKey): CourseKey | null {
  if (programKey === "uiux") return "uiux";
  if (programKey === "communication") return "comm";
  return null;
}

export function programLabelForKey(programKey: PaymentProgramKey): string {
  if (programKey === "uiux") return courseTitles.uiux;
  if (programKey === "communication") return courseTitles.comm;
  return ONE_TO_ONE_PROGRAM_LABEL;
}

export function crmCourseTitleForKey(programKey: PaymentProgramKey): string {
  if (programKey === "uiux") return courseTitles.uiux;
  if (programKey === "communication") return courseTitles.comm;
  return ONE_TO_ONE_CRM_PROGRAM;
}

export function canUseDirectUpi(mode: PaymentMode): boolean {
  return mode === "direct_upi" || mode === "both";
}

export function canUseRazorpay(mode: PaymentMode): boolean {
  return mode === "razorpay" || mode === "both";
}

export function canonicalUpiPaymentId(utr: string): string {
  return `UPI_${utr.trim()}`;
}

export function buildUpiPaymentUri(input: {
  upiId: string;
  payeeName: string;
  amountRupees: number;
  note?: string;
}): string {
  const pa = input.upiId.trim();
  if (!pa) return "";
  const params = new URLSearchParams({
    pa,
    pn: input.payeeName.trim() || "Craft to Career",
    cu: "INR",
  });
  if (Number.isFinite(input.amountRupees) && input.amountRupees > 0) {
    params.set("am", String(Math.round(input.amountRupees)));
  }
  if (input.note?.trim()) {
    params.set("tn", input.note.trim().slice(0, 60));
  }
  return `upi://pay?${params.toString()}`;
}

export function matchesBankCredit(
  submission: { utr: string; expected_amount_paise: number; status: UpiSubmissionStatus },
  credit: { utr: string; amount_paise: number },
): boolean {
  return (
    submission.status === "pending_verification" &&
    submission.utr === credit.utr &&
    submission.expected_amount_paise === credit.amount_paise
  );
}

export function buildUpiCrmPayload(r: Receipt, programKey: PaymentProgramKey, recordId: string) {
  const test = isTestLeadName(r.name) || r.receiptNo.startsWith("CTC-TEST-");
  const crmTitle = crmCourseTitleForKey(programKey);
  return {
    ...crmReceiptPayload(r, recordId),
    courseTitle: crmTitle,
    program: crmTitle,
    currentPayment: r.current,
    amountReceived: r.current,
    amountPaid: r.current,
    paymentComplete: r.balance === 0,
    ...(test ? { isTest: true } : {}),
  };
}

export function buildUpiAdminNotificationEmail(input: {
  studentName: string;
  studentEmail: string;
  studentWhatsapp: string;
  programLabel: string;
  amountRupees: number;
  utr: string;
  submittedAt: string;
  isTest?: boolean;
}) {
  const adminUrl = `${SITE_ORIGIN}/admin`;
  const testPrefix = input.isTest ? "[TEST] " : "";
  const safeName = input.studentName.replace(/[\r\n]+/g, " ").trim();
  const subject = `${testPrefix}Direct UPI Reference Submitted: ${safeName} (${rupeesForEmail(input.amountRupees)})`;
  const rows: readonly (readonly [string, string])[] = [
    ["Student", safeName],
    ["Program", input.programLabel],
    ["Amount", rupeesForEmail(input.amountRupees)],
    ["12-Digit UTR", input.utr],
    ["Email", input.studentEmail],
    ["WhatsApp", input.studentWhatsapp],
    ["Submitted (IST)", input.submittedAt],
  ];

  const text = [
    "A student submitted a Direct UPI payment reference on Craft to Career.",
    "",
    ...rows.map(([l, v]) => `${l}: ${v}`),
    "",
    `Verify and approve in Admin: ${adminUrl}`,
  ].join("\n");

  const html = `<!doctype html><html><body style="margin:0;background:${theme.paper};color:${theme.ink};font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6"><div style="max-width:560px;margin:0 auto;padding:24px 20px">
<p><strong>${escapeHtml(testPrefix)}New Direct UPI reference awaiting verification</strong></p>
<table role="presentation" style="width:100%;border-collapse:collapse;margin:16px 0">${rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:8px 0;border-bottom:1px solid ${theme.border};color:${theme.muted};width:40%">${escapeHtml(label)}</td><td style="padding:8px 0;border-bottom:1px solid ${theme.border}"><strong>${escapeHtml(value)}</strong></td></tr>`,
    )
    .join("")}</table>
<p><a href="${escapeHtml(adminUrl)}" style="display:inline-block;padding:10px 18px;border-radius:8px;background:#F97316;color:#111827;font-weight:600;text-decoration:none">Open Payments &amp; UPI in Admin</a></p>
</div></body></html>`;

  return { subject, text, html };
}

export const paymentProgramSchema = z.enum(["uiux", "communication", "one_to_one"]);
export const paymentModeSchema = z.enum(["razorpay", "direct_upi", "both"]);

export const paymentAdminSaveSchema = z.object({
  modes: z.array(
    z.object({
      program_key: paymentProgramSchema,
      payment_mode: paymentModeSchema,
    }),
  ).length(3),
  upiConfig: z.object({
    upiId: z
      .string()
      .trim()
      .max(120)
      .refine((v) => v === "" || /^[a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+$/.test(v), "Enter a valid UPI ID (example@bank)")
      .refine((v) => !startsLikeFormula(v), "Invalid UPI ID"),
    payeeName: z.string().trim().min(2, "Payee name is required").max(100),
    qrImageUrl: z
      .string()
      .trim()
      .max(450000)
      .refine(
        (v) => v === "" || /^https:\/\/.+/i.test(v) || /^data:image\/(png|jpeg|webp);base64,/i.test(v),
        "Upload a PNG/JPG/WebP image or enter an https:// QR URL",
      ),
  }),
});

export const submitDirectUpiSchema = z.object({
  programKey: paymentProgramSchema,
  inviteToken: z.string().trim().max(80).optional(),
  name: z
    .string()
    .trim()
    .min(2, "Enter your full name")
    .max(100)
    .refine((v) => !startsLikeFormula(v), "Enter a valid name"),
  email: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .max(200)
    .refine((v) => !startsLikeFormula(v), "Enter a valid email"),
  phone: z.string().regex(/^\d{10}$/, "Enter a 10-digit mobile number"),
  couponCode: z.string().trim().max(40).optional(),
  paymentOption: z.enum(["reservation", "full", "partial"]).default("full"),
  partialAmountRupees: z.number().int().min(100).max(500000).optional(),
  utr: z.string().trim().regex(UTR_REGEX, "Enter the exact 12-digit UPI Reference Number (UTR)"),
  note: z
    .string()
    .trim()
    .max(240)
    .refine((v) => !startsLikeFormula(v), "Invalid note")
    .optional(),
});

export const upiBankCreditPayloadSchema = z.object({
  utr: z.string().trim().regex(UTR_REGEX, "UTR must be 12 digits"),
  amountPaise: z.number().int().positive(),
  receivedAt: z.string().datetime({ offset: true }).or(z.string().datetime()),
  source: z.string().trim().min(1).max(60).default("hdfc_email"),
});

export const upiAdminFilterSchema = z.object({
  status: z.enum(["pending_verification", "approved", "rejected", "all"]).default("pending_verification"),
  showTest: z.boolean().default(false),
});

export function normalizeSheetSafeName(name: string) {
  return sheetSafe(name);
}
