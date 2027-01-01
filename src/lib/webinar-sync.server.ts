import { istTimestamp, postToAppsScript, sheets, toWhatsapp } from "./integrations.server";
import { sheetSafe } from "./safe-values";
import { isTestLeadName } from "./test-lead";

// A sign-up can be copied to the sheet once, shortly after it was made.
const SYNC_WINDOW_MS = 15 * 60 * 1000;

const WEBINAR_TAB = { id: 1215171570, name: "Webinar" };
const LANG_HEADER = "Ad Language";
const STATUS_HEADER = "Status";
const EMAIL_HEADER = "Email";

/** Corrects this sign-up's row if it is in the sheet; true when nothing more is needed. */
async function fixRow(rows: string[][], whatsapp: string, background: string, language: string, status: string, email: string): Promise<boolean> {
  for (let i = rows.length - 1; i >= 1; i--) {
    const r = rows[i] ?? [];
    if (r[2] !== whatsapp) continue;
    const [lang = "", bg = "", st = ""] = [r[4], r[5], r[6]];
    if ((lang === "English" || lang === "Tamil") && bg !== background) return true; // an older sign-up from this number
    if ((lang === "English" || lang === "Tamil") && st === status && (r[7] ?? "") === email) return true; // already filled
    // The script wrote Background into the language column (or the column was just added and pushed it right).
    const value = [...(lang === "English" || lang === "Tamil" ? [language, bg, status] : bg ? [language, bg, status] : [language, lang, status]), sheetSafe(email)];
    await sheets(`/values/${WEBINAR_TAB.name}!E${i + 1}:H${i + 1}?valueInputOption=RAW`, { method: "PUT", body: { values: [value] } });
    return true;
  }
  return false;
}

/** Puts the language track in the Webinar tab's "Ad Language" column (between Source and Background) and the lead intent in "Status".
 * The Apps Script still adds the row (and the Leads tab entry) but always fills 5 fixed columns,
 * so the row is corrected here. Adds missing columns; adds the row itself if the script failed. */
async function writeWebinarRow(whatsapp: string, background: string, source: string, language: string, name: string, status: string, email: string) {
  let rows = (await sheets<{ values?: string[][] }>(`/values/${WEBINAR_TAB.name}!A:H`)).values ?? [];
  if (rows[0]?.[4] !== LANG_HEADER) {
    await sheets(":batchUpdate", { method: "POST", body: { requests: [
      { insertDimension: { range: { sheetId: WEBINAR_TAB.id, dimension: "COLUMNS", startIndex: 4, endIndex: 5 }, inheritFromBefore: false } },
      { updateCells: { range: { sheetId: WEBINAR_TAB.id, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 4, endColumnIndex: 5 }, rows: [{ values: [{ userEnteredValue: { stringValue: LANG_HEADER } }] }], fields: "userEnteredValue" } },
    ] } });
    rows = rows.map((r) => [...r.slice(0, 4), "", ...r.slice(4)]);
  }
  if (rows[0]?.[7] !== EMAIL_HEADER) await sheets(`/values/${WEBINAR_TAB.name}!H1?valueInputOption=RAW`, { method: "PUT", body: { values: [[EMAIL_HEADER]] } });
  if (rows[0]?.[6] !== STATUS_HEADER) await sheets(`/values/${WEBINAR_TAB.name}!G1?valueInputOption=RAW`, { method: "PUT", body: { values: [[STATUS_HEADER]] } });
  // The script's row can land a moment after it answers, so look again briefly before adding our own.
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt > 0) { await new Promise((r) => setTimeout(r, 1500)); rows = (await sheets<{ values?: string[][] }>(`/values/${WEBINAR_TAB.name}!A:H`)).values ?? []; }
    if (await fixRow(rows, whatsapp, background, language, status, email)) return;
  }
  // The script didn't add the row: add it here. RAW stores every value as plain text, so nothing is read as a formula.
  await sheets(`/values/${WEBINAR_TAB.name}!A:H:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, { method: "POST", body: { values: [[istTimestamp(), sheetSafe(name), whatsapp, source, language, background, status, sheetSafe(email)]] } });
}

/** Copies a fresh sign-up to the CRM sheet, once, using only the saved sign-up so callers cannot change sheet rows. */
export async function syncWebinarLeadToSheet(data: { date: string; phone: string; token: string }) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: row, error } = await supabaseAdmin.from("webinar_registrations").update({ sheet_synced_at: new Date().toISOString(), sync_token: null })
    .eq("phone", toWhatsapp(data.phone)).eq("webinar_date", data.date).eq("sync_token", data.token).is("sheet_synced_at", null).gte("created_at", new Date(Date.now() - SYNC_WINDOW_MS).toISOString())
    .select("id, name, email, profile, source, ad_language, status, is_test" as "id, name, email, profile, source, ad_language, status").maybeSingle();
  if (error || !row) { if (error) console.error("claiming sign-up for sheet failed", error); return { ok: false }; }
  if ((row as { is_test?: boolean }).is_test || isTestLeadName(row.name)) return { ok: true };
  const source = row.source ?? "Website";
  const language = row.ad_language ?? "English";
  const background = row.profile ?? "";
  const status = row.status;
  const whatsapp = toWhatsapp(data.phone);
  const email = row.email ?? "";
  const { sendWebinarGreeting } = await import("./webinar-email.server");
  const greeting = sendWebinarGreeting(row.id);
  const ok = await postToAppsScript(process.env["APPS_SCRIPT_WEB_APP_URL"], {
    type: "webinar", name: sheetSafe(row.name), whatsapp, background, source, adLanguage: language, status, email: sheetSafe(email), webinarDate: data.date,
  });
  try { await writeWebinarRow(whatsapp, background, source, language, row.name, status, email); }
  catch (e) { console.error("Webinar sheet update failed", e); }
  await greeting;
  return { ok };
}
