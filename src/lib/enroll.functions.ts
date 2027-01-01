import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { checkoutSummary, courseTitles, type CourseKey } from "@/data/course";
import { postToAppsScript, toWhatsapp } from "./integrations.server";
import { sheetSafe, startsLikeFormula, trustedOrigin } from "./safe-values";
import { isTestLeadName } from "./test-lead";

const input = z.object({
  course: z.enum(["uiux", "comm"]),
  name: z.string().trim().min(2).max(100).refine((v) => !startsLikeFormula(v)),
  email: z.string().trim().email().max(200).refine((v) => !startsLikeFormula(v)),
  phone: z.string().regex(/^\d{10}$/),
  code: z.string().trim().max(40).optional(),
  paymentOption: z.enum(["reservation", "full"]).default("reservation"),
});

type Result = { ok: true; url: string } | { ok: false; error: string };

/** Records the enrollment, logs the lead in the CRM sheet and returns a Razorpay link for the seat reservation. Prices are computed here, never trusted from the browser. */
export const startEnrollment = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => input.parse(d))
  .handler(async ({ data }): Promise<Result> => {
    if (!process.env["RAZORPAY_KEY_ID"] || !process.env["RAZORPAY_KEY_SECRET"]) return { ok: false, error: "Payments aren't available right now. Please try again later." };
    const course = data.course as CourseKey;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Re-check the discount code on the server.
    let discount = 0;
    let couponId: string | null = null;
    let code: string | null = null;
    if (data.code) {
      const { data: rows } = await supabaseAdmin.rpc("check_coupon", { _code: data.code, _course: course });
      if (rows?.[0]?.reason !== "ok") return { ok: false, error: "Your discount code is no longer valid. Remove it and try again." };
      discount = rows[0].discount;
      code = data.code.toUpperCase();
    }
    // Authoritative prices: the admin-managed course_pricing table, read one course at a time via course_price().
    const { data: priceRows } = await supabaseAdmin.rpc("course_price", { _course: course });
    const price = priceRows?.[0];
    if (!price) return { ok: false, error: "Payments aren't available right now. Please try again later." };
    const sum = checkoutSummary({ value: price.value, fee: price.fee, reservation: price.reservation, balanceDueDays: price.balance_due_days, acceptsCoupons: price.accepts_coupons }, discount, data.paymentOption);

    if (code) {
      const { data: c } = await supabaseAdmin.from("coupons").select("id").ilike("code", code).eq("course", course).maybeSingle();
      couponId = c?.id ?? null;
    }
    // The enrollment id is chosen here so the Razorpay link can be created first and the row saved once, complete, with no later update.
    const id = crypto.randomUUID();
    const origin = trustedOrigin(getRequest().url);
    const { createPaymentLink } = await import("./payments.server");
    let link: { id: string; short_url: string };
    try {
      // Seat reservation only. The balance link is sent automatically once this is paid.
      link = await createPaymentLink({
        amount: sum.payToday, referenceId: id, dueDays: 1, origin, course, notify: false,
        description: sum.balance > 0 ? `Seat reservation - ${courseTitles[course]} - Craft to Career` : `${courseTitles[course]} - Craft to Career`,
        customer: { name: data.name, email: data.email, phone: data.phone },
        notes: { program: courseTitles[course], total_amount: String(sum.total), reservation_amount: String(sum.payToday), balance_amount: String(sum.balance), enrollment_id: id, payment_kind: sum.balance > 0 ? "reservation" : "full", course: courseTitles[course], course_key: course, discount_code: code ?? "", total_fee: String(sum.total), reservation: String(sum.payToday), balance: String(sum.balance), whatsapp: toWhatsapp(data.phone) },
      });
    } catch (e) { console.error(e); return { ok: false, error: "We couldn't open the payment page. Please try again." }; }

    const isTest = isTestLeadName(data.name);
    const { error } = await supabaseAdmin.from("enrollments").insert({
      id, course, name: data.name, email: data.email.toLowerCase(), phone: data.phone, coupon_id: couponId, discount: sum.couponApplied ? discount : 0, total: sum.total, reservation: sum.payToday,
      payment_link_id: link.id, payment_link_url: link.short_url, is_test: isTest,
    } as never);
    if (error) { console.error("enrollment insert failed", error); return { ok: false, error: "Something went wrong. Please try again." }; }

    // Pre-record non-test leads in the CRM sheet.
    if (!isTest) {
      await postToAppsScript(process.env["APPS_SCRIPT_WEB_APP_URL"], {
        type: "enrollment", enrollmentId: id, name: sheetSafe(data.name), email: data.email, whatsapp: toWhatsapp(data.phone), course: courseTitles[course],
        totalFee: sum.total, payToday: sum.payToday, balance: sum.balance, discountCode: code ?? "", discount: sum.couponApplied ? discount : 0, status: "Payment Pending", source: "Website - Checkout",
      });
    }
    return { ok: true, url: link.short_url };
  });

const couponInput = z.object({ course: z.enum(["uiux", "comm"]), code: z.string().trim().min(1).max(40) });

/** Checks a discount code for one course. The lookup runs only here, so the code list is never queried from the browser. */
export const checkCoupon = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => couponInput.parse(d))
  .handler(async ({ data }): Promise<{ reason: string; discount: number } | null> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin.rpc("check_coupon", { _code: data.code, _course: data.course });
    if (error || !rows?.[0]) { if (error) console.error("check_coupon failed", error); return null; }
    return { reason: rows[0].reason, discount: rows[0].reason === "ok" ? rows[0].discount : 0 };
  });
