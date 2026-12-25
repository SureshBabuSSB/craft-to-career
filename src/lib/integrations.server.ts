// Server-only helpers for Google Apps Script (CRM sheet) and Razorpay.
/** POST JSON to a Google Apps Script web app. Apps Script answers with a 302 to the result page; fetch follows it server-side. */
export async function postToAppsScript(url: string | undefined, payload: unknown): Promise<boolean> {
  if (!url) { console.error("Apps Script URL is not configured"); return false; }
  try {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(payload), redirect: "follow" });
    const text = await res.text();
    if (!res.ok) { console.error(`Apps Script request failed [${res.status}]: ${text.slice(0, 500)}`); return false; }
    return true;
  } catch (e) {
    console.error("Apps Script request error", e);
    return false;
  }
}

export const toWhatsapp = (digits: string) => `+91${digits}`;

import { getSheetsAccessToken } from "./google-auth.server";

// Google Sheets (CRM sheet) via direct Google Sheets v4 API.
const SHEETS_URL = "https://sheets.googleapis.com/v4";
export const CRM_SHEET_ID = "1YRgaOA4NloaACsPE76ZwpTL3ZdkkpPJrtDFpdWAf12w";

export async function sheets<T = unknown>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const accessToken = await getSheetsAccessToken();
  const sheetId = process.env["GOOGLE_CRM_SHEET_ID"] || CRM_SHEET_ID;
  const res = await fetch(`${SHEETS_URL}/spreadsheets/${sheetId}${path}`, {
    method: init?.method ?? "GET",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    ...(init?.body === undefined ? {} : { body: JSON.stringify(init.body) }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Google Sheets request failed [${res.status}]: ${text.slice(0, 500)}`);
  return (text ? JSON.parse(text) : {}) as T;
}

/** "20/11/2026 19:02:20" in India time, matching the sheet's existing timestamps. */
export function istTimestamp(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p["day"]}/${p["month"]}/${p["year"]} ${p["hour"]}:${p["minute"]}:${p["second"]}`;
}
