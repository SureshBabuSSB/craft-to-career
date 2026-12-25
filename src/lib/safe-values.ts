// Pure helpers that keep caller-supplied values from steering redirects or spreadsheets.

/** Origins Razorpay may send students back to. Anything else falls back to the main site. */
export const SITE_ORIGIN = "https://crafttocareer.site";
const ALLOWED_ORIGINS = new Set([
  SITE_ORIGIN,
  "https://www.crafttocareer.site",
  "http://localhost:5173",
  "http://localhost:3000",
  "http://localhost:8080",
]);

/** The return address for payment links: the request's own origin only when it is one of ours. */
export function trustedOrigin(requestUrl: string): string {
  try {
    const o = new URL(requestUrl).origin;
    return ALLOWED_ORIGINS.has(o) ? o : SITE_ORIGIN;
  } catch {
    return SITE_ORIGIN;
  }
}

/** Text that a spreadsheet will never run as a formula: values starting with = + - @ (or a tab/return) get a leading apostrophe. */
export function sheetSafe(value: string): string {
  return startsLikeFormula(value) ? `'${value}` : value;
}

/** True when a spreadsheet would treat the text as a formula. Names and emails never legitimately start this way, so forms reject them. */
export function startsLikeFormula(value: string): boolean {
  return /^[=+\-@\t\r]/.test(value);
}
