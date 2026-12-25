import { queryOptions } from "@tanstack/react-query";
import { courseInvestments, type CourseKey, type PriceTerms } from "@/data/course";
import { getSiteSettings } from "./site.functions";
import type { WhatsappLinks } from "@/data/webinar";

type DbPrice = { value: number; fee: number; reservation: number; balance_due_days: number; accepts_coupons: boolean };
export type PublicWebinar = { title: string; date: string; start_time: string | null; details: string; seat_cap: number; seats_left: number; registration_open: boolean };
export type SiteSettings = {
  webinar: PublicWebinar | null;
  /** The Tamil webinar has its own date, details and seat pool. */
  webinar_ta?: PublicWebinar | null;
  /** WhatsApp community link per webinar language, edited on /admin. */
  whatsapp?: WhatsappLinks;
  banner: { headline: string; text: string; cta_label: string; cta_url: string; version: number; webinar_language?: 'English' | 'Tamil' | null } | null;
  pricing: Record<string, DbPrice> | null;
  /** Webinar length per language, edited on /admin. */
  durations?: Partial<Record<"English" | "Tamil", { core: string; qa: string } | null>>;
  cohorts?: { comm: { month: string; start_date: string | null } };
};

export const siteSettingsQuery = queryOptions({ queryKey: ["site-settings"], queryFn: () => getSiteSettings(), staleTime: 0, refetchOnMount: "always", refetchInterval: 30_000 });

/** Course terms with the admin-published prices applied over the course's display content. */
export function termsFor(settings: SiteSettings | undefined, course: CourseKey) {
  const base = courseInvestments[course];
  const p = settings?.pricing?.[course];
  if (!p) throw new Error("Published course prices are temporarily unavailable. Please try again.");
  return { ...base, value: p.value, fee: p.fee, reservation: p.reservation, balanceDueDays: p.balance_due_days, acceptsCoupons: p.accepts_coupons };
}

export function reservationTerms(settings: SiteSettings | undefined, course: CourseKey) {
  const terms = termsFor(settings, course);
  return { fee: terms.fee, reservation: terms.reservation, balanceDueDays: terms.balanceDueDays };
}

/** The English or Tamil webinar, each managed separately on /admin. */
export const webinarFor = (settings: SiteSettings | null | undefined, tamil: boolean) => (tamil ? settings?.webinar_ta : settings?.webinar) ?? null;

/** A selected webinar uses its live published details, never another language's fallback. */
export function announcementFor(settings: SiteSettings | undefined) {
  const banner = settings?.banner;
  if (!banner) return null;
  if (!banner.webinar_language) return banner;
  const webinar = webinarFor(settings, banner.webinar_language === 'Tamil');
  if (!webinar) return null;
  return { ...banner, headline: webinar.title, text: [webinarDateParts(webinar.date).label, webinarTime(webinar.start_time)].filter(Boolean).join(', '), cta_label: 'View details', cta_url: banner.webinar_language === 'Tamil' ? '/webinar?lang=tamil' : '/webinar', version: `${banner.version}-${banner.webinar_language}-${webinar.title}-${webinar.date}-${webinar.start_time}` };
}

/** Dates are stored as plain calendar days; format them without a timezone shift. */
export function webinarDateParts(date: string) {
  const d = new Date(`${date}T00:00:00Z`);
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...o }).format(d);
  return { label: f({ day: "numeric", month: "long" }), short: f({ day: "numeric", month: "short" }), day: f({ weekday: "long" }) };
}

/** "18:30:00" → "6:30 PM IST" (times are entered in Asia/Kolkata). */
export function webinarTime(t: string | null) {
  if (!t) return "";
  const [h = 0, m = 0] = t.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"} IST`;
}

/** Never hold a page's first paint on the settings lookup for longer than this. */
export const SETTINGS_WAIT_MS = 300;
export function settingsWithin(promise: Promise<SiteSettings>, ms = SETTINGS_WAIT_MS): Promise<SiteSettings | null> {
  return Promise.race([promise.catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), ms))]);
}

/** "45 Mins" + "15 Mins Q&A" -> "45 Mins + 15 Mins Q&A"; a blank Q&A shows only the core length. */
export function formatWebinarDuration(core: string | null | undefined, qa?: string | null) {
  const c = (core ?? "").trim() || "45 Mins";
  const q = (qa ?? "").trim();
  return q ? `${c} + ${q}` : c;
}
