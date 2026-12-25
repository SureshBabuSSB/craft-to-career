import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, X } from "lucide-react";
import { announcementFor, siteSettingsQuery } from "@/lib/site";

/** Admin-controlled campaign strip. Dismissal is remembered for this visit; a new published version shows again. */
export function AnnouncementBanner() {
  const { data } = useQuery(siteSettingsQuery);
  const banner = announcementFor(data);
  const key = banner ? `ctc-banner-dismissed-${banner.version}` : "";
  const [visible, setVisible] = useState(false);
  useEffect(() => { setVisible(!!banner && sessionStorage.getItem(key) !== "1"); }, [banner, key]);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  // Rendered only in the browser: dismissal lives in sessionStorage.
  if (!banner || !mounted) return null;
  const close = () => { sessionStorage.setItem(key, "1"); setVisible(false); };
  return (
    <div className={`mx-auto grid max-w-[1200px] transition-[grid-template-rows,opacity,margin] duration-500 ease-out ${visible ? "mb-2 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`} aria-hidden={!visible}>
      <div className="overflow-hidden">
        <div role="region" aria-label="Announcement" className="flex items-center gap-2 rounded-xl bg-ink py-2 pl-3.5 pr-1.5 sm:gap-3 sm:py-2.5 sm:pr-2 text-ink-foreground sm:pl-5">
          <span className="hidden size-2 shrink-0 animate-pulse rounded-full bg-primary sm:block" aria-hidden />
          <p className="line-clamp-2 min-w-0 flex-1 text-xs leading-snug sm:text-sm">
            <span className="font-semibold sm:tracking-wide">{banner.headline}</span>
            {banner.text && <span className="hidden text-ink-foreground/75 md:inline">, {banner.text}</span>}
          </p>
          <a href={banner.cta_url} tabIndex={visible ? 0 : -1} className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg bg-card px-2.5 text-xs sm:gap-1.5 sm:px-3.5 sm:text-sm font-semibold text-ink transition-colors hover:bg-secondary">
            {banner.cta_label}<ArrowRight className="hidden size-4 min-[380px]:block" aria-hidden />
          </a>
          <button type="button" onClick={close} tabIndex={visible ? 0 : -1} aria-label="Close announcement" className="grid size-8 shrink-0 sm:size-9 place-items-center rounded-lg text-ink-foreground/70 transition-colors hover:bg-ink-soft hover:text-ink-foreground"><X className="size-4" /></button>
        </div>
      </div>
    </div>
  );
}
