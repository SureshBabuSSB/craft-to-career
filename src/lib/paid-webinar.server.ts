import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireWelcomeAdmin } from "./welcome-admin.server";
import { paidSeatsBreakdown, publicPaidSettings, type PaidTrack, type PaidSettings } from "./paid-webinar";
export async function readPublicPaid(track: PaidTrack) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("paid_webinar_settings")
    .select("*")
    .eq("track", track)
    .single();
  if (error) throw new Error("Unable to load this webinar. Please refresh.");
  const { count, error: countError } = await supabaseAdmin
    .from("paid_webinar_registrations")
    .select("id", { count: "exact", head: true })
    .eq("track", track)
    .eq("payment_status", "paid")
    .eq("is_test" as never, false as never);
  if (countError) throw new Error("Unable to load seat availability.");
  return publicPaidSettings(
    data as PaidSettings,
    count ?? 0,
    !!(process.env["RAZORPAY_KEY_ID"] && process.env["RAZORPAY_KEY_SECRET"]),
  );
}
export async function readPaidAdmin(
  client: SupabaseClient<Database>,
  userId: string,
  track: PaidTrack,
  page: number,
  filter: string,
  showTest = false,
) {
  await requireWelcomeAdmin(client, userId);
  const { data: settings, error: settingsError } = await client
    .from("paid_webinar_settings")
    .select("*")
    .eq("track", track)
    .single();
  if (settingsError) throw new Error("Unable to load paid webinar settings.");
  const cols =
    "id,track,name,email,whatsapp_e164,background,payment_status,amount_paise,created_at,sheet_synced,abandoned_email_sent_at,is_test" as
      "id,track,name,email,whatsapp_e164,background,payment_status,amount_paise,created_at,sheet_synced,abandoned_email_sent_at";
  let query = client
    .from("paid_webinar_registrations")
    .select(cols, { count: "exact" })
    .eq("track", track);
  if (filter !== "all") query = query.eq("payment_status", filter);
  if (!showTest) query = query.eq("is_test" as never, false as never);
  const {
    data: rows,
    count,
    error,
  } = await query
    .order("created_at", { ascending: false })
    .order("id")
    .range(page * 25, page * 25 + 24);
  if (error) throw new Error("Unable to load paid webinar registrations.");
  const { count: paidCount, error: countError } = await client
    .from("paid_webinar_registrations")
    .select("id", { count: "exact", head: true })
    .eq("track", track)
    .eq("payment_status", "paid")
    .eq("is_test" as never, false as never);
  if (countError) throw new Error("Unable to load paid seat count.");
  const verifiedPaidCount = paidCount ?? 0;
  const parsed = settings as PaidSettings;
  return {
    settings: parsed,
    rows: rows ?? [],
    total: count ?? 0,
    paidCount: verifiedPaidCount,
    seatsLeft: paidSeatsBreakdown(parsed, verifiedPaidCount).left,
  };
}
