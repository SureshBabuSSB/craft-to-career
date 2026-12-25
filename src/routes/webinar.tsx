import roadmapImg from "@/assets/resource-roadmap.webp";
import resumeImg from "@/assets/resource-resume.webp";
import caseStudyImg from "@/assets/resource-case-study.webp";
import { createContext, useContext, useEffect, useState, type MouseEvent } from "react";
import { createFileRoute, useHydrated } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ShimmerBlock, useWaitExpired } from "@/components/site/Skeletons";
import { formatWebinarDuration, siteSettingsQuery, webinarDateParts, webinarFor, webinarTime } from "@/lib/site";
import { Armchair, CalendarDays, CheckCircle2, Lightbulb, Menu, Users, ArrowRight, X, Target, Wand2, FileText, Layers, Plus, Minus, Map, ShoppingBag, Zap, Stethoscope } from "lucide-react";
import logoDark from "@/assets/logo-dark.svg";
import logo from "@/assets/logo.svg";
import tamilCover from "@/assets/og-webinar-cover.jpg";
import { Presenters } from "@/components/webinar/Presenters";
import englishCover from "@/assets/webinar-english-cover.jpg";
import thumb800 from "@/assets/video-thumb-800.webp";
import thumb1600 from "@/assets/video-thumb-1600.webp";
import thumb1200 from "@/assets/video-thumb-1200.webp";
import { webinar, webinarFaqsFor, testimonials, leadOrigin, whatsappFor, type LeadOrigin } from "@/data/webinar";
import { Reveal, Cta } from "@/components/landing/Reveal";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { PolicyDialog, type PolicyKey } from "@/components/PolicyDialog";
import { RegisterDialog } from "@/components/webinar/RegisterForm";
import { SocialLinks } from "@/components/site/SocialLinks";
import { SmoothScroll } from "@/components/landing/SmoothScroll";
import { SITE_ORIGIN } from "@/lib/safe-values";

export const Route = createFileRoute("/webinar")({
  staticData: { sitemap: true },
  validateSearch: (q: Record<string, unknown>): { apply?: string; lang?: string } => ({
    ...(typeof q["apply"] === "string" ? { apply: q["apply"] } : q["apply"] !== undefined ? { apply: "" } : {}),
    ...(typeof q["lang"] === "string" ? { lang: q["lang"] } : {}),
  }),
  head: ({ match }: { match: { search: { apply?: string; lang?: string } } }) => isTamilSearch(match.search) ? {
    meta: [
      { title: "A Practical Look at Modern UX + AI, Live Tamil Webinar | Craft to Career" },
      { name: "description", content: "A free 45-minute live webinar in Tamil on product thinking, practical AI workflows and human-centered UX, with a live walkthrough of real portfolios and case studies." },
      { property: "og:title", content: "A Practical Look at Modern UX + AI, Live Tamil Webinar | Craft to Career" },
      { property: "og:description", content: "Free 45-minute live webinar in Tamil on modern UX and practical AI workflows." },
      { property: "og:site_name", content: "Craft to Career" },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE_ORIGIN}/webinar?lang=tamil` },
      ...shareImage(tamilCover, "Craft to Career live Tamil webinar on modern UX and AI"),
    ],
    links: [heroPreload],
  } : {
    meta: [
      { title: "A Practical Look at Modern UX + AI, Live Webinar | Craft to Career" },
      { name: "description", content: "A free 45-minute live webinar on product thinking, practical AI workflows and human-centered UX, with a live walkthrough of real portfolios and case studies." },
      { property: "og:title", content: "A Practical Look at Modern UX + AI, Live Webinar | Craft to Career" },
      { property: "og:description", content: "Free 45-minute live webinar on modern UX and practical AI workflows." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE_ORIGIN}/webinar` },
      ...shareImage(englishCover, "Craft to Career live UI/UX and AI design webinar"),
    ],
    links: [heroPreload],
  },
  // Wait briefly for live details (usually cached and instant); never hold the page longer.
  // If they are slow, the page renders with defaults and fills them in once they arrive.
  loader: async ({ context }) => {
    const settings = await Promise.race([context.queryClient.ensureQueryData(siteSettingsQuery).catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), 300))]);
    return { settings };
  },
  component: WebinarPage,
});

// Hero photo is the largest first-screen element: offer a mid size for phones and start loading it with the HTML.
const HERO_SRCSET = `${thumb800} 800w, ${thumb1200} 1200w, ${thumb1600} 1600w`;
const HERO_SIZES = "(min-width: 1024px) 50vw, 100vw";
const heroPreload = { rel: "preload", as: "image", type: "image/webp", imageSrcSet: HERO_SRCSET, imageSizes: HERO_SIZES, fetchPriority: "high" } as const;

/** WhatsApp and social link previews need an absolute image URL at 1200x630. */
const shareImage = (path: string, alt: string) => [
  { property: "og:image", content: `${SITE_ORIGIN}${path}` },
  { property: "og:image:width", content: "1200" },
  { property: "og:image:height", content: "630" },
  { property: "og:image:alt", content: alt },
  { name: "twitter:card", content: "summary_large_image" },
  { name: "twitter:image", content: `${SITE_ORIGIN}${path}` },
];
const APPLY = "#apply";
const navLinks = [["Overview", "overview"], ["What You'll Learn", "what-youll-learn"], ["Exclusive", "exclusive-resources"], ["Presenters", "mentors"], ["FAQs", "faqs"]] as const;
const eyebrow = "text-xs font-semibold uppercase tracking-[0.18em] text-primary-strong";
const h2 = "text-[clamp(2rem,4vw,3rem)] font-semibold leading-[1.1] tracking-[-0.03em]";

/** closed = this language's webinar is set to Seats Full / Closed on /admin (or every seat is taken): CTAs switch to Get Notified. */
type Seats = { seatsLeft: number | null; openApply: (e?: MouseEvent) => void; tamil: boolean; closed: boolean; loading: boolean };
const SeatsCtx = createContext<Seats>({ seatsLeft: null, openApply: () => {}, tamil: false, closed: false, loading: false });
/** Seat count placeholder while live details load (stops after a short safety timeout). */
const SeatShimmer = ({ w = "2.5em" }: { w?: string }) => <ShimmerBlock className="inline-block align-middle" w={w} h="1em" r="6px" />;
// Both languages share one page; the Tamil link (/webinar?apply=tamil or ?lang=tamil) only switches the session data and language labels.
const isTamilSearch = (q: { apply?: string; lang?: string }) => [q.apply, q.lang].some((v) => /^(ta|tamil)$/i.test(v ?? ""));
const RESERVE = "Reserve My Seat";
const NOTIFY = "Get Notified";
const CLOSED_NOTE = "Seats Full • Next webinar will be announced soon";
const useSeats = () => useContext(SeatsCtx);
/** Live details; when the server rendered defaults, keep them until hydration so the first paint matches. */
function useSettings() {
  const { settings } = Route.useLoaderData();
  const hydrated = useHydrated();
  const q = useQuery(siteSettingsQuery);
  return { data: hydrated ? (q.data ?? settings ?? undefined) : (settings ?? undefined), refetch: q.refetch };
}

/** The published webinar (managed on /admin). Falls back to the default content while nothing is published. */
function useSession() {
  const { data } = useSettings();
  const tamil = isTamilSearch(Route.useSearch());
  const w = webinarFor(data, tamil);
  const d = data?.durations?.[tamil ? "Tamil" : "English"];
  const fallback = webinar.sessions[0]!;
  const date = w?.date ?? fallback.date;
  return { date, ...webinarDateParts(date), time: webinarTime(w?.start_time ?? null) || webinar.timing, seatCap: w?.seat_cap ?? webinar.seatCap, title: w?.title ?? webinar.topic, details: w?.details ?? "", duration: formatWebinarDuration(d?.core, d ? d.qa : "15 Mins Q&A"), core: (d?.core ?? "").trim() || "45 Mins", startTime: w?.start_time ?? null };
}

function WebinarPage() {
  const [policy, setPolicy] = useState<PolicyKey | null>(null);
  const { data: settings, refetch } = useSettings();
  const tamil = isTamilSearch(Route.useSearch());
  const w = webinarFor(settings, tamil);
  // null = still loading (shows "-"); 0 = full or registration closed.
  const seatsLeft = !settings ? null : w && w.registration_open ? w.seats_left : 0;
  const [applyOpen, setApplyOpen] = useState(false);
  const [origin, setOrigin] = useState<LeadOrigin>({ source: "Website", language: "English" });
  const openApply = (e?: MouseEvent) => { e?.preventDefault(); setApplyOpen(true); };
  const refresh = () => { void refetch(); };
  const closed = seatsLeft === 0;
  // Shimmer the seat counters until live details arrive; never wait longer than the safety timeout.
  const waitExpired = useWaitExpired(seatsLeft === null);
  const loading = seatsLeft === null && !waitExpired;
  // Ad visitors (Instagram/Facebook or ?apply) land straight on the sign-up popup; closing it shows the full page.
  useEffect(() => {
    const o = leadOrigin(window.location.search, document.referrer, navigator.userAgent);
    setOrigin(o);
    const detailsLink = new URLSearchParams(window.location.search).has("lang");
    // When the webinar is closed this opens the Get Notified version of the popup.
    if (o.source === "Meta Webinar Ad" && !detailsLink) setApplyOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <SeatsCtx.Provider value={{ seatsLeft, openApply, tamil, closed, loading }}>
    <SmoothScroll />
    <div className="min-h-screen bg-background pb-[calc(84px+env(safe-area-inset-bottom))] text-foreground md:pb-0">
      <Header />
      <main>
        <Hero />
        <Learn />
        <CareerResources />
        <Presenters />
        <Details />
        {testimonials.length > 0 && <Testimonials />}
        <Faqs />
        <FinalCta />
      </main>
      <Footer onPolicy={setPolicy} whatsappUrl={whatsappFor(origin, settings?.whatsapp)} />
      <PolicyDialog policy={policy} onClose={() => setPolicy(null)} />
      <RegisterDialog open={applyOpen} onOpenChange={setApplyOpen} onPolicy={() => setPolicy("privacy")} seatsLeft={seatsLeft} loading={loading} closed={closed} refresh={refresh} origin={origin} />
      <MobileCtaBar />
    </div>
    </SeatsCtx.Provider>
  );
}

function Header() {
  const [open, setOpen] = useState(false);
  const { openApply, closed } = useSeats();
  const links = navLinks;
  const label = (l: string) => l === "Exclusive" ? <span className="relative inline-flex items-center">Exclusive<span className="free-glow absolute -right-10 -top-3 inline-flex items-center justify-center rounded-full bg-gradient-to-r from-primary to-primary-strong px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-spotlight-foreground">Bonus</span></span> : l;
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/90 backdrop-blur">
      <nav aria-label="Webinar" className="container-page flex h-16 items-center justify-between md:h-20">
        <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} aria-label="Back to top" className="rounded-md focus-visible:outline-2 focus-visible:outline-primary"><img src={logoDark} alt="Craft to Career" className="h-9 w-auto md:h-10" /></button>
        <ul className="hidden items-center gap-1 lg:flex">
          {links.map(([l, id]) => <li key={id}><a href={`#${id}`} className={`block rounded-md py-3 ${l === "Exclusive" ? "pl-3.5 pr-11" : "px-3.5"} text-[15px] transition-colors hover:text-primary-strong focus-visible:outline-2 focus-visible:outline-primary`}>{label(l)}</a></li>)}
        </ul>
        <div className="flex items-center gap-2">
          <span className="hidden md:block"><Cta href={APPLY} onClick={openApply}>{closed ? NOTIFY : RESERVE}</Cta></span>
          <button aria-expanded={open} aria-controls="webinar-nav" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)} className="flex size-11 items-center justify-center rounded-lg bg-secondary lg:hidden">{open ? <X className="size-5" /> : <Menu className="size-5" />}</button>
        </div>
      </nav>
      <div id="webinar-nav" className={`overflow-hidden border-border transition-all duration-300 lg:hidden ${open ? "max-h-[420px] border-t" : "max-h-0"}`}>
        <ul className="container-page py-2">
          {links.map(([l, id]) => <li key={id}><a onClick={() => setOpen(false)} href={`#${id}`} className="block rounded-lg px-2 py-3.5 text-base font-medium hover:bg-secondary">{label(l)}</a></li>)}
        </ul>
      </div>
    </header>
  );
}

function SeatsBadge({ className = "" }: { className?: string }) {
  const session = useSession();
  const { seatsLeft, closed, loading } = useSeats();
  const label = loading ? <SeatShimmer w="7.5em" /> : seatsLeft === null ? `${session.seatCap} seats in total` : closed ? CLOSED_NOTE : `Only ${seatsLeft} seats left`;
  return (
    <span className={`inline-flex flex-col gap-0.5 ${className}`}>
      <span className="inline-flex w-fit items-center gap-2 rounded-full border border-spotlight-foreground/25 bg-spotlight px-3.5 py-1.5 text-xs font-bold uppercase tracking-normal text-spotlight-foreground">{!closed && <span className="relative flex size-2" aria-hidden><span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" /><span className="relative inline-flex size-2 rounded-full bg-primary" /></span>}<Users className="size-4" aria-hidden /><span key={loading ? "l" : "v"} className={loading ? "" : "value-in"}>{label}</span></span>
    </span>
  );
}

// Date and seats side by side; shared by the hero and the Apply card.
function SessionFacts({ className = "" }: { className?: string }) {
  const session = useSession();
  const { seatsLeft, closed, loading } = useSeats();
  return (
    <div className={`grid grid-cols-2 divide-x divide-border rounded-xl border border-border bg-secondary ${className}`}>
      <p className="flex items-center gap-2.5 px-3 py-3.5 sm:px-4"><CalendarDays className="size-5 shrink-0 text-primary-strong" aria-hidden /><span><span className="block whitespace-nowrap font-semibold">{session.label}</span><span className="text-sm text-muted-foreground">{session.day}</span></span></p>
      <p className="flex items-center gap-2.5 px-3 py-3.5 sm:px-4"><Armchair className="size-5 shrink-0 text-primary-strong" aria-hidden /><span>{closed ? <><span className="block font-semibold">Seats full</span><span className="text-sm text-muted-foreground">Next date soon</span></> : <><span className="block font-semibold">{loading ? <SeatShimmer /> : <span className="value-in">{seatsLeft ?? "-"}</span>}/{session.seatCap}</span><span className="text-sm text-muted-foreground">seats left</span></>}</span></p>
    </div>
  );
}

function Hero() {
  const { openApply, closed, tamil } = useSeats();
  const { duration } = useSession();
  return (
    <section id="overview" className="scroll-mt-24 pb-8 pt-6 md:py-14">
      <div className="container-page grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
        <div className="lg:col-span-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-3 py-1 text-xs font-medium text-[#374151]"><span className="size-1.5 rounded-full bg-[#F97316]" aria-hidden />Free live session in {tamil ? "Tamil" : "English"} • 45 Mins</span>
          <h1 className="mt-4 text-3xl font-bold leading-[1.15] tracking-tight text-[#111827] sm:text-4xl lg:text-5xl">Design Better. Think Deeper. <span className="text-[#F97316]">Use AI Smarter.</span></h1>
          <p className="mt-3 max-w-xl text-sm text-[#4B5563] sm:text-base">Learn practical AI-assisted UX workflows, product thinking, and how real apps integrate AI, plus a live walkthrough of real portfolios and case studies.</p>
          <div id="tamil-hero-cta" className="mt-5 flex flex-col gap-3 sm:flex-row">
            <Cta href={APPLY} onClick={openApply} arrow>{closed ? NOTIFY : RESERVE}</Cta>
            <Cta href="#what-youll-learn" variant="white" className="border border-border">View Webinar Details</Cta>
          </div>
          <div className="mt-6 rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-semibold">Upcoming Webinar</p>
              <SeatsBadge />
            </div>
            <p className="mt-3 text-sm text-muted-foreground">{duration} • Live weekend session with real portfolio walkthroughs</p>
            <Countdown />
            <SessionFacts className="mt-4" />
          </div>
        </div>
        <div className="lg:col-span-6">
          <figure className="relative overflow-hidden rounded-3xl bg-secondary shadow-lift">
            <picture><source type="image/webp" srcSet={HERO_SRCSET} sizes="(min-width: 1024px) 50vw, 100vw" /><img src={thumb1600} alt="Two designers reviewing an app design together during a mentoring session" width={1600} height={912} loading="eager" fetchPriority="high" className="aspect-[4/3] w-full object-cover lg:aspect-[5/6]" /></picture>
          </figure>
        </div>
      </div>
    </section>
  );
}

const topics = [
  [Target, "Product Thinking"],
  [Wand2, "AI Assisted Workflows"],
  [Users, "Human Centric UX"],
  [Lightbulb, "Design Storytelling"],
] as const;

function Learn() {
  return (
    <section id="what-youll-learn" className="scroll-mt-24 border-t border-border bg-card py-16 md:py-24">
      <div className="container-page">
        <Reveal><h2 className={h2}>What You'll Learn in 45 Minutes</h2></Reveal>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {topics.map(([Icon, t], i) => (
            <Reveal key={t} delay={i * 70} className="flex h-full items-center gap-4 rounded-2xl border border-border bg-background p-5">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-webinar-icon"><Icon className="size-5 text-primary-strong" aria-hidden /></span>
              <h3 className="text-lg font-semibold">{t}</h3>
            </Reveal>
          ))}
        </div>
        <div className="mt-4 grid items-stretch gap-4 lg:grid-cols-2">
          <Reveal delay={80} className="rounded-lg border border-border bg-card p-5 md:p-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary-strong">Real-world product AI</p>
            <h3 className="mt-3 text-2xl font-semibold">Designing AI Into Real Products</h3>
            <ul className="mt-5 grid grid-cols-3 gap-3">
              {([[ShoppingBag, "E-Commerce"], [Zap, "Quick Commerce"], [Stethoscope, "Doctor Booking"]] as const).map(([Icon, label]) => (
                <li key={label} className="flex min-w-0 flex-col items-center gap-2 text-center"><span className="flex size-11 items-center justify-center rounded-lg bg-webinar-icon"><Icon aria-hidden className="size-5 text-primary-strong" /></span><span className="whitespace-nowrap text-[10px] font-medium sm:text-sm">{label}</span></li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={120} className="rounded-lg bg-ink p-5 text-ink-foreground md:p-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">Live in the session</p>
            <h3 className="mt-3 text-2xl font-semibold">Real Portfolios, Walked Through</h3>
            <p className="mt-4 text-base leading-relaxed text-ink-foreground/75">See real portfolios and case studies, and how they work.</p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/** Days : Hrs : Mins until the session starts (IST); hidden when closed, without a time, or once it has started. */
function Countdown() {
  const { closed } = useSeats();
  const { date, startTime } = useSession();
  const hydrated = useHydrated();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, []);
  if (!hydrated || closed || !startTime || !date) return null;
  const left = new Date(`${date}T${startTime.slice(0, 5)}:00+05:30`).getTime() - now;
  if (!(left > 0)) return null;
  const mins = Math.floor(left / 60_000);
  const parts = [[Math.floor(mins / 1440), "Days"], [Math.floor(mins / 60) % 24, "Hrs"], [mins % 60, "Mins"]] as const;
  return (
    <div className="mt-4 flex items-center gap-2 rounded-xl bg-secondary px-4 py-3" aria-label={`Starts in ${parts.map(([v, l]) => `${v} ${l}`).join(", ")}`}>
      <span className="mr-auto text-sm font-medium text-muted-foreground">Starts in</span>
      {parts.map(([v, l], i) => (
        <span key={l} className="flex items-baseline gap-1">{i > 0 && <span className="pr-1 text-muted-foreground" aria-hidden>:</span>}<span className="font-mono text-lg font-semibold tabular-nums">{String(v).padStart(2, "0")}</span><span className="text-xs text-muted-foreground">{l}</span></span>
      ))}
    </div>
  );
}

const careerResources = [
  { icon: Map, badge: "Structured PDF Guide", img: roadmapImg, title: "UI/UX + AI Learning Roadmap", body: "A step-by-step sequence of what to learn, practice and skip, so you don't waste months jumping between scattered tutorials and AI tools." },
  { icon: FileText, badge: "Plug-and-Play Framework", img: resumeImg, title: "ATS-Ready Resume Script", body: "Proven bullet-point formulas and AI refinement prompts to rewrite your projects around real UX decisions and measurable outcomes that pass recruiter screening." },
  { icon: Layers, badge: "Case Study Blueprint", img: caseStudyImg, title: "Decision-Led Portfolio & Case Study Structure", body: "A section by section narrative structure to turn UI screens into interview-ready product case studies." },
];

function CareerResources() {
  return (
    <section id="exclusive-resources" className="scroll-mt-24 border-t border-border py-16 text-left md:py-24" style={{ backgroundColor: "#FFFDF9" }}>
      <div className="container-page">
        <Reveal><p className="text-xs font-semibold uppercase tracking-wider text-[#F97316]">Live attendee resources</p></Reveal>
        <Reveal delay={60}><h2 className={`mt-3 max-w-3xl ${h2}`}>3 Practical Career Resources Included</h2></Reveal>
        <Reveal delay={100}><p className="mt-4 max-w-2xl text-lg text-muted-foreground">Stay till the end of the live session to receive all 3 structured guides directly via Personal DM right after Q&amp;A.</p></Reveal>
        <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-6">
          {careerResources.map(({ badge, title, body, img }, i) => (
            <Reveal key={title} delay={i * 60} className="flex h-full flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
              <div className="relative h-56 overflow-hidden border-b border-[#F3E8DC] bg-[#FFF4E8] px-8 pt-6">
                <img src={img} alt={`Preview of the ${title}`} width={600} height={848} loading="lazy" decoding="async" className="mx-auto w-full max-w-[240px] rounded-t-md shadow-lg ring-1 ring-black/5" />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-[#FFF4E8] to-transparent" />
              </div>
              <div className="flex flex-1 flex-col p-6">
              <p className="text-xs text-muted-foreground"><span className="font-mono font-semibold text-[#F97316]">{String(i + 1).padStart(2, "0")}</span> • {badge}</p>
              <h3 className="mt-4 text-lg font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function Details() {
  const session = useSession();
  const { seatsLeft, openApply, tamil, closed, loading } = useSeats();
  const row = "grid gap-1 border-t border-border py-4 sm:grid-cols-[140px_1fr] sm:gap-6";
  return (
    <section id="details" className="scroll-mt-24 py-16 md:py-24">
      <div className="container-page grid gap-10 lg:grid-cols-12 lg:gap-14">
        <div className="lg:col-span-6">
          <Reveal><h2 className={h2}>Webinar Details</h2></Reveal>
          <Reveal delay={60} as="dl" className="mt-8 text-base">
              <div className={row}><dt className="font-semibold">Date</dt><dd className="text-muted-foreground">{session.day}, {session.label}</dd></div>
              <div className={row}><dt className="font-semibold">Seats left</dt><dd className="text-muted-foreground">{closed ? CLOSED_NOTE : loading ? <><SeatShimmer />/{session.seatCap}</> : `${seatsLeft ?? "-"}/${session.seatCap}`}</dd></div>
              <div className={row}><dt className="font-semibold">Duration</dt><dd className="text-muted-foreground">{session.duration}</dd></div>
              <div className={row}><dt className="font-semibold">Language</dt><dd className="text-muted-foreground">{tamil ? "Tamil (with Industry English Terms)" : "English"}</dd></div>
              <div className={row}><dt className="font-semibold">Schedule</dt><dd className="whitespace-pre-line text-muted-foreground">{session.details || "This Weekend (Exact Day & Time Shared in Community)"}</dd></div>
              <div className={row}><dt className="font-semibold">Fee</dt><dd className="text-muted-foreground">Free Registration</dd></div>
          </Reveal>
        </div>
        <Reveal delay={100} className="lg:col-span-6 lg:flex lg:flex-col">
          <div id="apply" className="flex scroll-mt-24 flex-col rounded-3xl border border-border bg-card p-6 shadow-soft md:p-10 lg:flex-1">
            <SeatsBadge />
            <h3 className="mt-5 text-2xl font-semibold tracking-tight md:text-3xl">{closed ? "Get Notified for the Next Webinar" : RESERVE}</h3>
            <p className="mt-2 text-muted-foreground md:text-lg">{closed ? "Seats for this session are full. Leave your details and we'll tell you first on WhatsApp when the next date is announced." : <><strong className="font-bold text-primary-strong">Free to attend.</strong> Takes less than a minute, just your name, WhatsApp number and where you are in your design journey.</>}</p>
            <SessionFacts className="mt-6" />
            <ul className="mt-6 space-y-3 text-base">
              {["Live, mentor-led session", "Open Q&A with the mentors", "Session updates in our WhatsApp community"].map((x) => <li key={x} className="flex gap-3"><CheckCircle2 className="mt-0.5 size-5 shrink-0 text-primary-strong" aria-hidden />{x}</li>)}
            </ul>
            <div className="mt-8 lg:mt-auto lg:pt-8">
              <Cta href={APPLY} onClick={openApply} arrow className="w-full">{closed ? NOTIFY : RESERVE}</Cta>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function Testimonials() {
  return (
    <section className="border-t border-border bg-card py-16 md:py-24">
      <div className="container-page">
        <Reveal><h2 className={h2}>What participants are saying</h2></Reveal>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {testimonials.slice(0, 3).map((t) => (
            <Reveal as="figure" key={t.name} className="flex flex-col justify-between rounded-2xl border border-border bg-background p-6">
              <blockquote className="text-base leading-relaxed">“{t.quote}”</blockquote>
              <figcaption className="mt-6 flex items-center gap-3">
                {t.photo && <img src={t.photo} alt="" loading="lazy" decoding="async" className="size-11 rounded-full object-cover" />}
                <span><span className="block font-semibold">{t.name}</span>{t.role && <span className="text-sm text-muted-foreground">{t.role}</span>}</span>
              </figcaption>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function Faqs() {
  const { seatCap } = useSession();
  const faqs = webinarFaqsFor(seatCap);
  return (
    <section id="faqs" className="scroll-mt-24 border-t border-border py-16 md:py-24">
      <div className="container-page grid items-start gap-10 lg:grid-cols-12">
        <div className="lg:sticky lg:top-28 lg:col-span-4"><h2 className={h2}>Frequently Asked Questions</h2><p className="mt-4 text-lg text-muted-foreground">Everything you need to know before you register. Still unsure? Ask us in the WhatsApp community.</p></div>
        <Reveal delay={60} className="lg:col-span-8">
          <Accordion type="single" collapsible defaultValue="f0" className="space-y-3">
            {faqs.map((f, i) => (
              <AccordionItem key={f.id} value={`f${i}`} className="rounded-2xl border border-editorial-border bg-card px-5 transition-colors hover:border-muted-foreground/40">
                <AccordionTrigger className="group min-h-14 gap-4 text-left text-base font-semibold hover:no-underline focus-visible:ring-2 focus-visible:ring-primary" indicator={<span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-editorial-border text-muted-foreground"><Plus className="size-4 transition-transform group-data-[state=open]:hidden" aria-hidden /><Minus className="hidden size-4 group-data-[state=open]:block" aria-hidden /></span>}>{f.q}</AccordionTrigger>
                <AccordionContent className="text-base leading-relaxed text-muted-foreground">{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </Reveal>
      </div>
    </section>
  );
}

function FinalCta() {
  const { openApply, closed } = useSeats();
  return (
    <section className="px-2 pb-2">
      <div className="rounded-[28px] bg-spotlight py-16 text-center text-spotlight-foreground md:py-24">
        <div className="container-page max-w-3xl">
          <Reveal><h2 className={h2}>Ready to rethink how you design with AI?</h2></Reveal>
          <Reveal delay={60}><p className="mx-auto mt-5 max-w-xl text-lg text-spotlight-muted">Join Craft to Career for a practical conversation about UX thinking, product decisions and AI-assisted design workflows.</p></Reveal>
          <Reveal delay={100}><SeatsBadge className="mt-6 items-center" /></Reveal>
          <Reveal delay={140} className="mt-6 flex justify-center"><Cta href={APPLY} onClick={openApply} arrow className="w-full sm:w-auto">{closed ? NOTIFY : RESERVE}</Cta></Reveal>
        </div>
      </div>
    </section>
  );
}

function Footer({ onPolicy, whatsappUrl }: { onPolicy: (k: PolicyKey) => void; whatsappUrl: string }) {
  const link = "inline-flex min-h-11 items-center transition-colors hover:text-primary";
  return (
    <footer className="mx-2 mb-2 rounded-[28px] bg-ink py-16 text-ink-foreground">
      <div className="container-page grid gap-10 md:grid-cols-12">
        <div className="md:col-span-6">
          <img src={logo} alt="Craft to Career" loading="lazy" decoding="async" className="h-14 w-auto" />
          <p className="mt-5 max-w-sm text-ink-foreground/70">Craft to Career helps aspiring and growing designers develop practical skills, strengthen their design thinking and move towards meaningful career opportunities.</p>
          <SocialLinks />
        </div>
        <nav aria-label="Footer" className="md:col-span-3">
          <p className="text-ink-foreground/50">Webinar</p>
          <ul className="mt-2">{navLinks.map(([l, id]) => <li key={id}><a href={`#${id}`} className={link}>{l}</a></li>)}<li><a href={APPLY} onClick={useSeats().openApply} className={link}>{useSeats().closed ? NOTIFY : RESERVE}</a></li></ul>
        </nav>
        <div className="md:col-span-3">
          <p className="text-ink-foreground/50">Craft to Career</p>
          <ul className="mt-2">
            <li><a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className={link}>WhatsApp community</a></li>
            <li><button type="button" onClick={() => onPolicy("privacy")} className={link}>Privacy Policy</button></li>
            <li><button type="button" onClick={() => onPolicy("terms")} className={link}>Terms &amp; Conditions</button></li>
          </ul>
        </div>
      </div>
      <div className="container-page mt-12 border-t border-ink-foreground/10 pt-6 text-sm text-ink-foreground/55">© {new Date().getFullYear()} Craft to Career. All rights reserved.</div>
    </footer>
  );
}

function MobileCtaBar() {
  const session = useSession();
  const { seatsLeft, openApply, closed, loading } = useSeats();
  const dateShort = session.date ? new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" }).format(new Date(`${session.date}T00:00:00Z`)) : "";
  const [heroVisible, setHeroVisible] = useState(true);
  useEffect(() => {
    const el = document.getElementById("tamil-hero-cta");
    if (!el) return setHeroVisible(false);
    const io = new IntersectionObserver(([e]) => setHeroVisible(!!e && (e.isIntersecting || e.boundingClientRect.top > 0)));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const short = [dateShort, session.startTime ? session.time.replace(/ IST$/, "") : ""].filter(Boolean).join(" • ") || "Free live webinar";
  return (
    <div className={`fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-12px_color-mix(in_oklab,var(--foreground)_25%,transparent)] md:hidden transition-all duration-300 ${heroVisible ? "pointer-events-none translate-y-full opacity-0" : "translate-y-0 opacity-100"}`} aria-hidden={heroVisible ? true : undefined}>
      <div className="container-page flex h-[84px] items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-lg font-semibold leading-tight">{short}</p>
          <p className="text-sm text-muted-foreground">{loading ? <SeatShimmer w="8em" /> : seatsLeft === null ? `${session.seatCap} seats in total` : closed ? CLOSED_NOTE : `${seatsLeft}/${session.seatCap} seats left`}</p>
        </div>
        <a href={APPLY} onClick={openApply} aria-label={closed ? "Get notified about the next webinar" : `Apply now for the ${session.label} webinar`} className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-xl bg-primary px-6 text-base font-semibold text-primary-foreground shadow-[0_6px_20px_-6px_var(--primary)] transition-colors hover:bg-primary-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">{closed ? NOTIFY : RESERVE}<ArrowRight className="size-4" aria-hidden /></a>
      </div>
    </div>
  );
}
