import { useEffect, useState } from "react";
import { useHydrated } from "@tanstack/react-router";
import { useQuery, type QueryClient } from "@tanstack/react-query";
import { SmoothScroll } from "@/components/landing/SmoothScroll";
import { useWaitExpired } from "@/components/site/Skeletons";
import { PolicyDialog, type PolicyKey } from "@/components/PolicyDialog";
import { RegisterDialog } from "@/components/webinar/RegisterForm";
import { FreeWebinar, type FreeWebinarData } from "@/components/paid-webinar/PaidWebinar";
import { leadOrigin, webinar, whatsappFor, type LeadOrigin } from "@/data/webinar";
import { SITE_ORIGIN } from "@/lib/safe-values";
import {
  formatWebinarDuration,
  settingsWithin,
  siteSettingsQuery,
  webinarDateParts,
  webinarFor,
  webinarTime,
  type SiteSettings,
} from "@/lib/site";
import tamilCover from "@/assets/og-webinar-cover.jpg";
import englishCover from "@/assets/webinar-english-cover.jpg";

export const isTamilSearch = (q: { apply?: string; lang?: string }) =>
  [q.apply, q.lang].some((v) => /^(ta|tamil)$/i.test(v ?? ""));

export function freeWebinarHead(tamil: boolean, path: string) {
  const title = tamil
    ? "Design Better. Think Better. Live Tamil Day 1 Webinar | Craft to Career"
    : "Design Better. Think Better. Live Day 1 Webinar | Craft to Career";
  const description = tamil
    ? "Free Saturday 6:30 PM IST live session in Tamil on product thinking, human-centric UX workflows, and real-world AI — reserve your free Day 1 seat."
    : "Free Saturday 6:30 PM IST live session in English on product thinking, human-centric UX workflows, and real-world AI — reserve your free Day 1 seat.";
  const cover = tamil ? tamilCover : englishCover;
  const alt = tamil
    ? "Craft to Career live Tamil UI/UX and AI design webinar"
    : "Craft to Career live UI/UX and AI design webinar";
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:site_name", content: "Craft to Career" },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE_ORIGIN}${path}` },
      { property: "og:image", content: `${SITE_ORIGIN}${cover}` },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: alt },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: `${SITE_ORIGIN}${cover}` },
    ],
  };
}

export async function loadFreeWebinarSettings(queryClient: QueryClient) {
  return { settings: await settingsWithin(queryClient.ensureQueryData(siteSettingsQuery)) };
}

export function FreeWebinarPage({
  initialSettings,
  tamil,
}: {
  initialSettings: SiteSettings | null;
  tamil: boolean;
}) {
  const hydrated = useHydrated();
  const q = useQuery(siteSettingsQuery);
  const settings = hydrated
    ? (q.data ?? initialSettings ?? undefined)
    : (initialSettings ?? undefined);

  const w = webinarFor(settings, tamil);
  const d = settings?.durations?.[tamil ? "Tamil" : "English"];
  const fallback = webinar.sessions[0]!;
  const date = w?.date ?? fallback.date;
  const dateParts = webinarDateParts(date);
  const dateShort = date
    ? new Intl.DateTimeFormat("en-US", {
        timeZone: "UTC",
        weekday: "short",
        month: "short",
        day: "numeric",
      }).format(new Date(`${date}T00:00:00Z`))
    : "Saturday";
  const coreDuration = (d?.core ?? "").trim() || "45 Mins";
  const qaLabel = (d ? d.qa : "15 Mins Q&A").trim() || "15 Mins Q&A";
  const durationLabel = formatWebinarDuration(d?.core, qaLabel);
  const timeLabel = webinarTime(w?.start_time ?? null) || "6:30 PM IST";
  const seatCap = w?.seat_cap ?? webinar.seatCap;

  // null = still loading; 0 = full or registration closed.
  const seatsLeft = !settings ? null : w && w.registration_open ? w.seats_left : 0;
  const closed = seatsLeft === 0;
  const waitExpired = useWaitExpired(seatsLeft === null);
  const loading = seatsLeft === null && !waitExpired;

  const [applyOpen, setApplyOpen] = useState(false);
  const [policy, setPolicy] = useState<PolicyKey | null>(null);
  const [origin, setOrigin] = useState<LeadOrigin>({
    source: tamil ? "Meta Webinar Ad" : "Website",
    language: tamil ? "Tamil" : "English",
  });

  useEffect(() => {
    const search = window.location.search || (tamil ? "?lang=tamil" : "");
    const o = leadOrigin(search, document.referrer, navigator.userAgent);
    setOrigin({
      source: o.source,
      language: tamil ? "Tamil" : o.language,
    });
    const params = new URLSearchParams(window.location.search);
    const hasApply = params.has("apply");
    const hasLangDetails = params.has("lang");
    if (
      hasApply ||
      (!hasLangDetails && /instagram|facebook/i.test(document.referrer + navigator.userAgent))
    ) {
      setApplyOpen(true);
    }
  }, [tamil]);

  const free: FreeWebinarData = {
    dayLabel: dateParts.day || "Saturday",
    dateLabel: dateParts.label || "Upcoming",
    dateShort,
    timeLabel,
    coreDuration,
    qaLabel,
    durationLabel,
    seatCap,
    seatsLeft,
    closed,
    loading,
    whatsappUrl: whatsappFor(origin, settings?.whatsapp),
    onApply: () => setApplyOpen(true),
  };

  return (
    <>
      <SmoothScroll />
      <FreeWebinar track={tamil ? "tamil" : "english"} free={free} />
      <PolicyDialog policy={policy} onClose={() => setPolicy(null)} />
      <RegisterDialog
        open={applyOpen}
        onOpenChange={setApplyOpen}
        onPolicy={() => setPolicy("privacy")}
        seatsLeft={seatsLeft}
        loading={loading}
        closed={closed}
        refresh={() => {
          void q.refetch();
        }}
        origin={origin}
      />
    </>
  );
}
