// ₹99 webinar payments: creates the Razorpay link and is the only code that marks a registration paid.
import { linkIsPaid, paidReceiptNumber, type PaidTrack, type PaidCheckoutInput, type PaidStatus } from "./paid-webinar";
import { razorpay } from "./payments.server";
import { sheets, istTimestamp } from "./integrations.server";
import { sheetSafe } from "./safe-values";
import { buildTestRef, isTestLeadName } from "./test-lead";

type Link = { id: string; short_url: string; status: string; amount_paid?: number; payments?: { payment_id: string; status: string }[] | null };
const PAID_TAB = "Paid Leads";
const HEADERS = ["Timestamp", "Name", "WhatsApp", "Email", "Background", "Language", "Amount (Rs.)", "Payment ID", "Status", "Session"];
const COLS = "id,track,name,email,whatsapp_e164,background,amount_paise,payment_status,razorpay_payment_link_id,razorpay_payment_url,razorpay_payment_id,sheet_synced,confirmation_email_sent_at,is_test,receipt_number" as "id,track,name,email,whatsapp_e164,background,amount_paise,payment_status,razorpay_payment_link_id,razorpay_payment_url,razorpay_payment_id,sheet_synced,confirmation_email_sent_at";
const lang = (t: string) => (t === "tamil" ? "Tamil" : "English");

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

/** Saves the sign-up as awaiting payment and returns the Razorpay page; the price always comes from the saved settings. */
export async function startPaidCheckout(data: PaidCheckoutInput, pricePaise: number, origin: string) {
  const db = await admin();
  const { data: existing } = await db.from("paid_webinar_registrations").select("id,payment_status,razorpay_payment_url,amount_paise").eq("request_id", data.requestId).maybeSingle();
  if (existing?.payment_status === "paid") return { paymentUrl: `${origin}/webinar/${data.track}/paid?payment=${existing.id}` };
  if (existing?.payment_status === "initiated" && existing.razorpay_payment_url && existing.amount_paise === pricePaise) return { paymentUrl: existing.razorpay_payment_url };
  const row = { request_id: data.requestId, track: data.track, name: data.name, whatsapp_e164: `${data.countryCode}${data.phone}`, email: data.email.toLowerCase(), background: data.background, payment_status: "initiated", amount_paise: pricePaise, is_test: isTestLeadName(data.name) };
  const { data: saved, error } = await db.from("paid_webinar_registrations").upsert(row as never, { onConflict: "request_id" }).select("id").single();
  if (error || !saved) throw new Error("Unable to save your details. Please try again.");
  let link: Link;
  try {
    link = await razorpay<Link>("payment_links", { method: "POST", body: {
      amount: pricePaise, currency: "INR", accept_partial: false, reference_id: `PW-${saved.id}`,
      description: `Craft to Career Paid Live Webinar (${lang(data.track)})`,
      customer: { name: data.name, email: row.email, contact: row.whatsapp_e164 },
      notify: { sms: false, email: false }, reminder_enable: false,
      expire_by: Math.floor(Date.now() / 1000) + 60 * 60,
      callback_url: `${origin}/webinar/${data.track}/paid?payment=${saved.id}`, callback_method: "get",
      notes: { type: "paid_webinar", track: data.track, registration_id: saved.id },
    } });
  } catch (e) {
    console.error("Paid webinar link failed", e);
    await db.from("paid_webinar_registrations").update({ payment_status: "failed" }).eq("id", saved.id).eq("payment_status", "initiated");
    throw new Error("We could not open the payment page. No money has been taken. Please try again.");
  }
  await db.from("paid_webinar_registrations").update({ razorpay_payment_link_id: link.id, razorpay_payment_url: link.short_url }).eq("id", saved.id);
  return { paymentUrl: link.short_url };
}

async function addToSheet(r: { id: string; track: string; name: string; email: string; whatsapp_e164: string; background: string; amount_paise: number; razorpay_payment_id: string | null; is_test?: boolean }, session: string) {
  if (r.is_test || isTestLeadName(r.name)) return;
  const db = await admin();
  const { data: claimed } = await db.from("paid_webinar_registrations").update({ sheet_synced: true }).eq("id", r.id).eq("sheet_synced", false).select("id").maybeSingle();
  if (!claimed) return;
  try {
    const meta = await sheets<{ sheets?: { properties?: { title?: string } }[] }>("?fields=sheets.properties.title");
    if (!meta.sheets?.some((t) => t.properties?.title === PAID_TAB)) {
      await sheets(":batchUpdate", { method: "POST", body: { requests: [{ addSheet: { properties: { title: PAID_TAB } } }] } });
      await sheets(`/values/'${PAID_TAB}'!A1:J1?valueInputOption=RAW`, { method: "PUT", body: { values: [HEADERS] } });
    }
    // RAW stores every value as plain text, so a name can never run as a formula.
    await sheets(`/values/'${PAID_TAB}'!A:J:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, { method: "POST", body: { values: [[
      istTimestamp(), sheetSafe(r.name), r.whatsapp_e164, sheetSafe(r.email), r.background, lang(r.track), String(r.amount_paise / 100), r.razorpay_payment_id ?? "", "Paid", session,
    ]] } });
  } catch (e) {
    console.error("Paid Leads sheet update failed", e);
    await db.from("paid_webinar_registrations").update({ sheet_synced: false }).eq("id", r.id);
  }
}

async function sendConfirmation(r: { id: string; track: string; name: string; email: string }, s: { webinar_date_label: string; sunday_followup_label: string; paid_whatsapp_group_url: string }) {
  const db = await admin();
  const { data: claimed } = await db.from("paid_webinar_registrations").update({ confirmation_email_sent_at: new Date().toISOString(), email_error: null }).eq("id", r.id).is("confirmation_email_sent_at", null)
    .select("whatsapp_e164,amount_paise,razorpay_payment_id,paid_at,receipt_no,receipt_fy,is_test,receipt_number" as "whatsapp_e164,amount_paise,razorpay_payment_id,paid_at,receipt_no,receipt_fy").maybeSingle();
  if (!claimed) return;
  try {
    const claimedExtra = claimed as typeof claimed & { is_test?: boolean; receipt_number?: string | null };
    const isTest = Boolean(claimedExtra.is_test) || isTestLeadName(r.name);
    if (!isTest && (!claimed.receipt_no || !claimed.receipt_fy)) throw new Error("Receipt number is missing");
    const [{ paidWebinarConfirmEmail }, { emailMime }, { gmailHeaders, sendGmail }, { welcomeReceiptPdf }, { receiptRupees }] = await Promise.all([import("./webinar-email"), import("./welcome-email"), import("./gmail.server"), import("./welcome-pdf.server"), import("./receipt-format")]);
    const amount = claimed.amount_paise / 100;
    const receiptNo = isTest
      ? (claimedExtra.receipt_number ?? buildTestRef("CTC-TEST-PW"))
      : paidReceiptNumber(claimed.receipt_no!, claimed.receipt_fy!);
    const title = `Craft to Career Paid Live Webinar (${lang(r.track)})`;
    // Same receipt layout the course students get, worded for a webinar ticket.
    const pdf = await welcomeReceiptPdf({
      receiptNo, kind: "full", paidAt: claimed.paid_at ?? new Date().toISOString(), name: r.name, email: r.email, whatsapp: claimed.whatsapp_e164,
      paymentId: claimed.razorpay_payment_id ?? "", reference: `PW-${r.id.slice(0, 8).toUpperCase()}`, courseTitle: title,
      total: amount, previousPaid: 0, current: amount, totalPaid: amount, balance: 0, balanceLinkUrl: null, balanceDueAt: null,
    }, undefined, {
      party: "Attendee details", heading: "WEBINAR", item: title, line: "Live Webinar Ticket", feeLabel: "Ticket Price:",
      notice: { title: "Payment complete", text: `Your seat is confirmed. This ${receiptRupees(amount)} is adjusted against your cohort fee if you choose to enroll later.` },
    });
    const mail = paidWebinarConfirmEmail({ name: r.name, language: lang(r.track), day1: s.webinar_date_label, day2: s.sunday_followup_label, amount: `Rs. ${amount.toLocaleString("en-IN")}`, paymentId: claimed.razorpay_payment_id ?? "", receiptNo, community: s.paid_whatsapp_group_url });
    await sendGmail(await gmailHeaders(), emailMime({ to: r.email, ...mail, messageId: `paid-webinar.${r.id}.${Date.now()}@crafttocareer.site`, filename: `${receiptNo}.pdf`, pdf }));
  } catch (e) {
    const message = e instanceof Error ? e.message : "Confirmation email failed";
    console.error(message);
    await db.from("paid_webinar_registrations").update({ email_error: message.slice(0, 500) }).eq("id", r.id);
  }
}

/** An admin's explicit retry of a confirmation that failed; a sent one is never repeated. */
export async function retryPaidConfirmation(id: string) {
  const db = await admin();
  const { data: row } = await db.from("paid_webinar_registrations").update({ confirmation_email_sent_at: null, email_error: null }).eq("id", id).eq("payment_status", "paid").not("email_error", "is", null).select("id,track,name,email").maybeSingle();
  if (!row) return { sent: false, skipped: true };
  const { data: s } = await db.from("paid_webinar_settings").select("webinar_date_label,sunday_followup_label,paid_whatsapp_group_url").eq("track", row.track).single();
  await sendConfirmation(row, s ?? { webinar_date_label: "", sunday_followup_label: "", paid_whatsapp_group_url: "" });
  const { data: after } = await db.from("paid_webinar_registrations").select("email_error").eq("id", id).single();
  return { sent: !after?.email_error, skipped: false };
}

/** Asks Razorpay whether this registration's link is paid in full, and only then marks it paid, adds it to the sheet and emails the attendee.
 * Throws when Razorpay cannot be read, so a webhook is delivered again. */
export async function confirmPaid(by: { id: string } | { linkId: string }): Promise<PaidStatus | null> {
  const db = await admin();
  const q = db.from("paid_webinar_registrations").select(COLS);
  const { data: found, error } = await ("id" in by ? q.eq("id", by.id) : q.eq("razorpay_payment_link_id", by.linkId)).maybeSingle();
  if (error) throw new Error("Unable to read the registration");
  if (!found) return null;
  let row = found;
  if (row.payment_status !== "paid" && row.payment_status !== "waitlist" && row.razorpay_payment_link_id) {
    const link = await razorpay<Link>(`payment_links/${row.razorpay_payment_link_id}`);
    if (linkIsPaid(link, row.amount_paise)) {
      const paymentId = link.payments?.find((p) => p.status === "captured")?.payment_id ?? link.payments?.[0]?.payment_id ?? null;
      const { error: saveError } = await db.from("paid_webinar_registrations").update({ payment_status: "paid", razorpay_payment_id: paymentId, paid_at: new Date().toISOString() }).eq("id", row.id).neq("payment_status", "paid");
      if (saveError) throw new Error("Unable to save the payment");
      row = { ...row, payment_status: "paid", razorpay_payment_id: paymentId };
    } else if ((link.status === "expired" || link.status === "cancelled") && row.payment_status === "initiated") {
      await db.from("paid_webinar_registrations").update({ payment_status: "abandoned" }).eq("id", row.id).eq("payment_status", "initiated");
      row = { ...row, payment_status: "abandoned" };
    }
  }
  const track = row.track as PaidTrack;
  if (row.payment_status !== "paid") return { status: row.payment_status === "initiated" ? "pending" : "unpaid", track, paymentId: null, whatsappUrl: null, retryUrl: row.payment_status === "initiated" ? row.razorpay_payment_url : null };
  const { data: s } = await db.from("paid_webinar_settings").select("webinar_date_label,sunday_followup_label,paid_whatsapp_group_url").eq("track", track).single();
  const settings = s ?? { webinar_date_label: "", sunday_followup_label: "", paid_whatsapp_group_url: "" };
  await Promise.all([
    row.sheet_synced ? null : addToSheet(row, settings.webinar_date_label),
    row.confirmation_email_sent_at ? null : sendConfirmation(row, settings),
  ]);
  return { status: "paid", track, paymentId: row.razorpay_payment_id, whatsappUrl: settings.paid_whatsapp_group_url || null, retryUrl: null };
}
