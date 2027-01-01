import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  paidTrack,
  paidWaitlistSchema,
  paidSettingsSchema,
  paidSeatsSchema,
  paidAction,
  type PaidStatus,
} from "./paid-webinar";
import { MEET_LINK } from "./webinar-meet";
import { MEET_SELECTION_LIMIT } from "./webinar-delivery";
export const getPaidWebinar = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ track: paidTrack }).parse(d))
  .handler(async ({ data }) => {
    const { readPublicPaid } = await import("./paid-webinar.server");
    return readPublicPaid(data.track);
  });
export const joinPaidWaitlist = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => paidWaitlistSchema.parse(d))
  .handler(async ({ data }) => {
    const { readPublicPaid } = await import("./paid-webinar.server");
    const s = await readPublicPaid(data.track);
    if (paidAction(s) !== "waitlist")
      throw new Error("Payments are not set up yet. No payment has been taken.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("paid_webinar_registrations")
      .upsert(
        {
          request_id: data.requestId,
          track: data.track,
          name: data.name,
          whatsapp_e164: `${data.countryCode}${data.phone}`,
          email: data.email.toLowerCase(),
          background: data.background,
          payment_status: "waitlist",
          amount_paise: 0,
        },
        { onConflict: "request_id", ignoreDuplicates: true },
      );
    if (error) throw new Error("Unable to save your request. Please try again.");
    return { saved: true };
  });
export const payForPaidWebinar = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => paidWaitlistSchema.parse(d))
  .handler(async ({ data }) => {
    const { readPublicPaid } = await import("./paid-webinar.server");
    const s = await readPublicPaid(data.track);
    const action = paidAction(s);
    if (action === "waitlist")
      throw new Error("Seats just filled up. No money has been taken. Please refresh the page.");
    if (action !== "pay")
      throw new Error("Payments are not set up yet. No payment has been taken.");
    const [{ startPaidCheckout }, { getRequest }, { trustedOrigin }] = await Promise.all([
      import("./paid-webinar-pay.server"),
      import("@tanstack/react-start/server"),
      import("./safe-values"),
    ]);
    return startPaidCheckout(data, s.ticket_price_paise, trustedOrigin(getRequest().url));
  });
export const getPaidPaymentStatus = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ ref: z.string().uuid() }).parse(d))
  .handler(async ({ data }): Promise<PaidStatus | null> => {
    const { confirmPaid } = await import("./paid-webinar-pay.server");
    try {
      return await confirmPaid({ id: data.ref });
    } catch (e) {
      console.error("Paid webinar status check failed", e);
      return null;
    }
  });
export const getPaidWebinarAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        track: paidTrack,
        page: z.number().int().min(0).max(10000),
        filter: z.enum(["all", "paid", "initiated", "abandoned", "failed", "waitlist"]),
        showTest: z.boolean().optional().default(false),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { readPaidAdmin } = await import("./paid-webinar.server");
    return readPaidAdmin(context.supabase, context.userId, data.track, data.page, data.filter, data.showTest);
  });
export const savePaidWebinar = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => paidSettingsSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { requireWelcomeAdmin } = await import("./welcome-admin.server");
    await requireWelcomeAdmin(context.supabase, context.userId);
    const { offline_registered: _off, online_adjustment: _adj, ...fields } = data;
    const { error } = await context.supabase
      .from("paid_webinar_settings")
      .update({ ...fields, updated_at: new Date().toISOString() })
      .eq("track", data.track);
    if (error) throw new Error("Unable to save paid webinar settings.");
    return { saved: true };
  });
export const savePaidWebinarSeats = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => paidSeatsSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { requireWelcomeAdmin } = await import("./welcome-admin.server");
    await requireWelcomeAdmin(context.supabase, context.userId);
    if (data.status === "open") {
      const { data: current, error: readErr } = await context.supabase
        .from("paid_webinar_settings")
        .select("session_start,webinar_date_label,paid_whatsapp_group_url")
        .eq("track", data.track)
        .single();
      if (readErr || !current) throw new Error("Unable to check paid webinar settings.");
      if (!current.session_start || !current.webinar_date_label || !current.paid_whatsapp_group_url) {
        throw new Error("Set the date, start time and paid group in Paid Webinar (₹99) before opening registration.");
      }
    }
    const patch = {
      seat_capacity: data.seat_capacity,
      offline_registered: data.offline_registered,
      online_adjustment: data.online_adjustment,
      ...(data.status ? { status: data.status } : {}),
      updated_at: new Date().toISOString(),
    };
    const { error } = await context.supabase
      .from("paid_webinar_settings")
      .update(patch)
      .eq("track", data.track);
    if (error) throw new Error("Unable to save paid webinar seats.");
    return { saved: true };
  });
export const getPaidAttendees = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ track: paidTrack }).parse(d))
  .handler(async ({ data, context }) => {
    const { listPaidAttendees } = await import("./paid-webinar-meet.server");
    return listPaidAttendees(context.supabase, context.userId, data.track);
  });
export const sendPaidMeetLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        track: paidTrack,
        ids: z.array(z.string().uuid()).min(1).max(MEET_SELECTION_LIMIT),
        meetLink: z.string().trim().regex(MEET_LINK),
        note: z.string().max(1000),
        confirmLate: z.boolean().default(false),
        resend: z.boolean().default(false),
        sendNow: z.boolean().default(false),
      })
      .refine((v) => (v.resend ? v.ids.length === 1 : !v.sendNow))
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { schedulePaidMeet } = await import("./paid-webinar-meet.server");
    return schedulePaidMeet(context.supabase, context.userId, data);
  });
export const resendPaidConfirmation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { requireWelcomeAdmin } = await import("./welcome-admin.server");
    await requireWelcomeAdmin(context.supabase, context.userId);
    const { retryPaidConfirmation } = await import("./paid-webinar-pay.server");
    return retryPaidConfirmation(data.id);
  });
