import type { BeforeSendEvent } from "@vercel/analytics";

const ALLOWED_UTM = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;

/** Normalizes analytics URLs: skips internal/admin pages, separates Tamil webinar views, and strips sensitive query params. */
export function filterAnalyticsEvent(event: BeforeSendEvent): BeforeSendEvent | null {
  try {
    const url = new URL(event.url);
    if (url.pathname.startsWith("/admin") || url.pathname === "/receipt-preview") return null;

    if (url.pathname === "/webinar") {
      const lang = url.searchParams.get("lang") ?? "";
      const apply = url.searchParams.get("apply") ?? "";
      if (/^(ta|tamil)$/i.test(lang) || /^(ta|tamil)$/i.test(apply)) {
        url.pathname = "/webinar/tamil";
      }
    }

    const kept = new URLSearchParams();
    for (const key of ALLOWED_UTM) {
      const val = url.searchParams.get(key);
      if (val) kept.set(key, val);
    }
    url.search = kept.toString();
    return { ...event, url: url.toString() };
  } catch {
    return event;
  }
}
