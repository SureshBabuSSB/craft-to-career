import { z } from "zod";
import { crmReceiptPayload, type Receipt } from "./receipt";
import { startsLikeFormula } from "./safe-values";
import { isTestLeadName } from "./test-lead";

export const ONE_TO_ONE_FEE_RUPEES = 23999;
export const ONE_TO_ONE_FEE_PAISE = ONE_TO_ONE_FEE_RUPEES * 100;
export const ONE_TO_ONE_PROGRAM_LABEL = "1:1 Mentorship Program";
export const ONE_TO_ONE_CRM_PROGRAM = "1:1 Mentorship";

export type PrivateInviteStatus = "pending" | "paid" | "expired" | "revoked";

export type InviteCouponOption = {
  id: string;
  code: string;
  discountType: "flat" | "percent";
  discountValue: number;
  course: string;
  expiresAt: string | null;
  maxUses: number | null;
  used: number;
};

export type PublicInviteDto = {
  status: PrivateInviteStatus;
  token: string;
  programLabel: string;
  track: "one-to-one";
  studentName: string;
  studentEmail: string;
  studentWhatsapp: string;
  baseAmountRupees: number;
  couponCode: string | null;
  discountRupees: number;
  amountRupees: number;
  acceptPartial: boolean;
  expiresAt: string;
  receiptNumber: string | null;
  paidAt: string | null;
};

export type AdminInviteSummary = {
  id: string;
  token: string;
  call_request_id: string | null;
  student_name: string;
  student_email: string;
  student_whatsapp: string;
  base_amount_paise: number;
  coupon_code: string | null;
  discount_paise: number;
  amount_paise: number;
  accept_partial: boolean;
  status: PrivateInviteStatus;
  effectiveStatus: PrivateInviteStatus;
  is_test: boolean;
  expires_at: string;
  created_at: string;
  paid_at: string | null;
  receipt_number: string | null;
  razorpay_payment_link_id: string | null;
};

export const MIN_INVITE_RUPEES = 100;
export const MAX_INVITE_RUPEES = 500000;

export function computeInvitePricing(input: {
  baseRupees?: number;
  customAmountEnabled?: boolean;
  customRupees?: number;
  coupon?: { code: string; discountType: "flat" | "percent"; discountValue: number } | null;
}) {
  const defaultBase = Math.round(input.baseRupees ?? ONE_TO_ONE_FEE_RUPEES);
  if (input.customAmountEnabled) {
    const clampedCustom = Math.min(
      MAX_INVITE_RUPEES,
      Math.max(MIN_INVITE_RUPEES, Math.round(input.customRupees ?? defaultBase)),
    );
    return {
      baseRupees: clampedCustom,
      discountRupees: 0,
      finalRupees: clampedCustom,
      basePaise: clampedCustom * 100,
      discountPaise: 0,
      finalPaise: clampedCustom * 100,
      couponCode: null as string | null,
    };
  }

  if (input.coupon) {
    const rawDiscount =
      input.coupon.discountType === "percent"
        ? Math.round((defaultBase * Math.max(0, input.coupon.discountValue)) / 100)
        : Math.round(Math.max(0, input.coupon.discountValue));
    const maxAllowedDiscount = Math.max(defaultBase - MIN_INVITE_RUPEES, 0);
    const discountRupees = Math.min(rawDiscount, maxAllowedDiscount);
    const finalRupees = Math.max(defaultBase - discountRupees, MIN_INVITE_RUPEES);
    return {
      baseRupees: defaultBase,
      discountRupees,
      finalRupees,
      basePaise: defaultBase * 100,
      discountPaise: discountRupees * 100,
      finalPaise: finalRupees * 100,
      couponCode: input.coupon.code.trim().toUpperCase(),
    };
  }

  return {
    baseRupees: defaultBase,
    discountRupees: 0,
    finalRupees: defaultBase,
    basePaise: defaultBase * 100,
    discountPaise: 0,
    finalPaise: defaultBase * 100,
    couponCode: null as string | null,
  };
}

export function effectiveInviteExpiryDate(input: {
  expiryDays: 3 | 7 | 14;
  couponExpiresAt?: string | null;
  now?: Date;
}): Date {
  const now = input.now ?? new Date();
  const requested = new Date(now.getTime() + input.expiryDays * 24 * 60 * 60 * 1000);
  if (!input.couponExpiresAt) return requested;
  const couponEnd = new Date(input.couponExpiresAt);
  if (Number.isNaN(couponEnd.getTime())) return requested;
  return couponEnd.getTime() < requested.getTime() ? couponEnd : requested;
}

export function effectiveInviteStatus(
  status: string,
  expiresAt: string,
  now = new Date(),
): PrivateInviteStatus {
  if (status === "paid") return "paid";
  if (status === "revoked") return "revoked";
  if (status === "expired") return "expired";
  if (new Date(expiresAt).getTime() <= now.getTime()) return "expired";
  return "pending";
}

export function inviteReferenceCode(createdAt: Date, id: string): string {
  const ist = new Date(createdAt.getTime() + 5.5 * 60 * 60 * 1000);
  const ymd = `${ist.getUTCFullYear()}${String(ist.getUTCMonth() + 1).padStart(2, "0")}${String(ist.getUTCDate()).padStart(2, "0")}`;
  return `CTC-1ON1-${ymd}-${id.replace(/-/g, "").slice(0, 5).toUpperCase()}`;
}

export function buildOneToOneCrmPayload(r: Receipt, inviteId: string) {
  const test = isTestLeadName(r.name) || r.receiptNo.startsWith("CTC-TEST-");
  return {
    ...crmReceiptPayload(r, inviteId),
    courseTitle: ONE_TO_ONE_CRM_PROGRAM,
    program: ONE_TO_ONE_CRM_PROGRAM,
    currentPayment: r.current,
    amountReceived: r.current,
    amountPaid: r.current,
    paymentComplete: r.balance === 0,
    ...(test ? { isTest: true } : {}),
  };
}

export function computeInviteNotesAmounts(
  amountPaise: number,
  acceptPartial: boolean,
  amountPaidPaise = 0,
) {
  const totalRupees = Math.round(amountPaise / 100);
  const paidRupees = Math.round(amountPaidPaise / 100);
  const balanceRupees = acceptPartial ? Math.max(totalRupees - paidRupees, 0) : 0;
  return {
    totalAmount: String(totalRupees),
    reservationAmount: acceptPartial ? String(paidRupees) : String(totalRupees),
    balanceAmount: String(balanceRupees),
  };
}

export function buildOneToOneLegacyNotes(
  r: Pick<Receipt, "reference" | "total" | "current" | "balance">,
  invite: { id: string; token: string; whatsapp: string },
) {
  return {
    type: "one_to_one_mentorship",
    track: ONE_TO_ONE_CRM_PROGRAM,
    program: ONE_TO_ONE_CRM_PROGRAM,
    course: ONE_TO_ONE_PROGRAM_LABEL,
    invite_token: invite.token,
    invite_id: invite.id,
    reference_id: r.reference,
    total_amount: String(r.total),
    reservation_amount: String(r.current),
    balance_amount: String(r.balance),
    whatsapp: invite.whatsapp,
  };
}

export const createInviteSchema = z
  .object({
    callRequestId: z.string().uuid(),
    studentName: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
    studentEmail: z
      .string()
      .trim()
      .max(200)
      .refine((v) => v === "" || z.string().email().safeParse(v).success, "Enter a valid email address"),
    studentWhatsapp: z.string().trim().max(24),
    couponCode: z.string().trim().max(40).optional().nullable(),
    customAmountEnabled: z.boolean().default(false),
    amountRupees: z.number().int().min(100).max(500000).default(ONE_TO_ONE_FEE_RUPEES),
    acceptPartial: z.boolean().default(false),
    expiryDays: z.union([z.literal(3), z.literal(7), z.literal(14)]).default(7),
  })
  .refine((v) => !(v.customAmountEnabled && v.couponCode && v.couponCode.trim().length > 0), {
    message: "Choose either a discount code or a custom amount, not both.",
  });

export const revokeInviteSchema = z.object({
  inviteId: z.string().uuid(),
});

export const startPrivateInviteCheckoutSchema = z.object({
  token: z.string().trim().min(12).max(80),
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
});
