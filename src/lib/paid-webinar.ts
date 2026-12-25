import { z } from "zod";
import { startsLikeFormula } from "./safe-values";
export const paidTrack = z.enum(["tamil", "english"]);
export type PaidTrack = z.infer<typeof paidTrack>;
export const paidBackgrounds = [
  "Student",
  "Working Professional",
  "Already working in UI/UX or Design",
  "Working in another field & exploring UI/UX",
] as const;
export const paidCountryCodes = [
  { code: "+91", label: "India (+91)" },
  { code: "+971", label: "UAE (+971)" },
  { code: "+65", label: "Singapore (+65)" },
  { code: "+1", label: "USA / Canada (+1)" },
  { code: "+44", label: "UK (+44)" },
  { code: "+60", label: "Malaysia (+60)" },
  { code: "+61", label: "Australia (+61)" },
  { code: "+94", label: "Sri Lanka (+94)" },
  { code: "+966", label: "Saudi Arabia (+966)" },
  { code: "+974", label: "Qatar (+974)" },
  { code: "+968", label: "Oman (+968)" },
  { code: "+965", label: "Kuwait (+965)" },
  { code: "+49", label: "Germany (+49)" },
  { code: "+33", label: "France (+33)" },
  { code: "+31", label: "Netherlands (+31)" },
  { code: "+353", label: "Ireland (+353)" },
  { code: "+64", label: "New Zealand (+64)" },
] as const;
const safeText = z
  .string()
  .trim()
  .min(2, "Please enter at least 2 characters.")
  .max(100)
  .refine((v) => !startsLikeFormula(v), "Please enter valid text.");
export const paidWaitlistSchema = z
  .object({
    requestId: z.string().uuid(),
    track: paidTrack,
    name: safeText,
    countryCode: z
      .string()
      .trim()
      .regex(/^\+[1-9]\d{0,3}$/, "Choose a valid country code.")
      .default("+91"),
    phone: z
      .string()
      .trim()
      .transform((v) => v.replace(/[\s()-]/g, "")),
    email: z
      .string()
      .trim()
      .email("Enter a valid email address.")
      .max(254)
      .refine((v) => !startsLikeFormula(v)),
    background: z.enum(paidBackgrounds),
  })
  .superRefine((v, ctx) => {
    if (v.countryCode === "+91") {
      if (!/^[6-9]\d{9}$/.test(v.phone)) {
        ctx.addIssue({
          code: "custom",
          path: ["phone"],
          message: "Enter a valid 10 digit Indian mobile number.",
        });
      }
      return;
    }
    const digits = v.countryCode.slice(1) + v.phone;
    if (!/^\d{6,14}$/.test(v.phone) || digits.length < 7 || digits.length > 15) {
      ctx.addIssue({
        code: "custom",
        path: ["phone"],
        message: "Enter a valid WhatsApp number for the selected country.",
      });
    }
  });
export const paidSettingsSchema = z
  .object({
    track: paidTrack,
    status: z.enum(["open", "closed"]),
    ticket_price_paise: z.number().int().min(100).max(1000000),
    webinar_date_label: z.string().trim().max(150),
    language_badge_label: z.string().trim().max(60),
    session_start: z.string().datetime({ offset: true }).nullable(),
    core_duration_label: z.string().trim().min(1).max(60),
    qa_label: z.string().trim().max(100),
    seat_capacity: z.number().int().min(1).max(10000),
    offline_registered: z.number().int().min(0).max(10000).optional(),
    online_adjustment: z.number().int().min(-10000).max(10000).optional(),
    paid_whatsapp_group_url: z
      .string()
      .trim()
      .regex(/^(?:https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]+)?$/, "Use a WhatsApp group invite."),
    sunday_followup_label: z.string().trim().max(200),
  })
  .refine(
    (v) =>
      v.status === "closed" ||
      !!(v.session_start && v.webinar_date_label && v.paid_whatsapp_group_url),
    "Set the date, start time and paid group before opening registration.",
  );
export const paidSeatsSchema = z.object({
  track: paidTrack,
  seat_capacity: z.number().int().min(0).max(10000),
  offline_registered: z.number().int().min(0).max(10000),
  online_adjustment: z.number().int().min(-10000).max(10000),
  status: z.enum(["open", "closed"]).optional(),
});
export type PaidSettings = z.infer<typeof paidSettingsSchema>;
export type PublicPaidSettings = Omit<
  PaidSettings,
  "paid_whatsapp_group_url" | "offline_registered" | "online_adjustment"
> & {
  seats_left: number;
  payments_ready: boolean;
};
export type PaidCheckoutInput = z.infer<typeof paidWaitlistSchema>;
/** What the payer's own browser may see; the private group link is filled only after verified payment. */
export type PaidStatus = {
  status: "paid" | "pending" | "unpaid";
  track: PaidTrack;
  paymentId: string | null;
  whatsappUrl: string | null;
  retryUrl: string | null;
};
/** A link counts as paid only when Razorpay reports it paid for exactly the saved ticket price. */
export function linkIsPaid(link: { status: string; amount_paid?: number }, pricePaise: number) {
  return link.status === "paid" && pricePaise > 0 && link.amount_paid === pricePaise;
}
/** Computes online, manual offline, total taken and remaining paid webinar seats. */
export function paidSeatsBreakdown(
  s: Pick<PaidSettings, "seat_capacity" | "offline_registered" | "online_adjustment">,
  paidCount: number,
) {
  const online = Math.max(paidCount + (s.online_adjustment ?? 0), 0);
  const offline = Math.max(s.offline_registered ?? 0, 0);
  const taken = online + offline;
  const left = Math.max(0, s.seat_capacity - taken);
  return { online, offline, taken, left };
}
export function publicPaidSettings(
  s: PaidSettings,
  paidCount: number,
  paymentsReady = false,
): PublicPaidSettings {
  return {
    track: s.track,
    status: s.status,
    ticket_price_paise: s.ticket_price_paise,
    webinar_date_label: s.webinar_date_label,
    language_badge_label: s.language_badge_label,
    session_start: s.session_start,
    core_duration_label: s.core_duration_label,
    qa_label: s.qa_label,
    seat_capacity: s.seat_capacity,
    sunday_followup_label: s.sunday_followup_label,
    seats_left: paidSeatsBreakdown(s, paidCount).left,
    payments_ready: paymentsReady,
  };
}
export function paidAction(s: PublicPaidSettings): "waitlist" | "pay" | "unavailable" {
  if (s.status !== "open" || s.seats_left <= 0) return "waitlist";
  return s.payments_ready ? "pay" : "unavailable";
}
export const paidPrice = (paise: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(paise / 100);
/** Ticket receipts use their own series, CTC-PW-<financial year>-<NNN>, so they never mix with course receipts. */
export const paidReceiptNumber = (no: number, fy: string) =>
  `CTC-PW-${fy}-${String(no).padStart(3, "0")}`;
/** The Meet link is due one hour before the saved session start. */
export function paidSendTime(sessionStart: string | null) {
  const start = sessionStart ? Date.parse(sessionStart) : NaN;
  if (!Number.isFinite(start)) throw new Error("Save the webinar date and start time first.");
  return { sessionStart: start, sendAt: start - 60 * 60 * 1000 };
}
/** Bulk scheduling skips anyone whose link is sent or being sent; a resend is only for someone who already got it. */
export function paidMeetAllowed(deliveryStatus: string | null, resend: boolean) {
  if (resend) return deliveryStatus === "sent";
  return !["sending", "sent", "uncertain"].includes(deliveryStatus ?? "");
}
