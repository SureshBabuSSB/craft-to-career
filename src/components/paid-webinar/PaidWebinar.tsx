import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useHydrated } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronsRight,
  Clock3,
  FileCheck2,
  Gift,
  HeartHandshake,
  HeartPulse,
  Languages,
  Lightbulb,
  Lock,
  MessagesSquare,
  PanelsTopLeft,
  Pause,
  Play,
  Plus,
  Presentation,
  ShoppingBag,
  Sparkles,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { PolicyDialog, type PolicyKey } from "@/components/PolicyDialog";
import { SmoothScroll } from "@/components/landing/SmoothScroll";
import { SocialLinks } from "@/components/site/SocialLinks";
import {
  getPaidWebinar,
  joinPaidWaitlist,
  payForPaidWebinar,
  getPaidPaymentStatus,
} from "@/lib/paid-webinar.functions";
import {
  paidAction,
  paidPrice,
  paidWaitlistSchema,
  paidBackgrounds,
  paidCountryCodes,
  type PaidTrack,
  type PublicPaidSettings,
} from "@/lib/paid-webinar";
import logoDark from "@/assets/logo-dark.svg";
import logoLight from "@/assets/logo.svg";
import suresh from "@/assets/suresh-babu-portrait.webp";
import nitya from "@/assets/nitya-portrait.webp";
import roadmapCover from "@/assets/resource-roadmap.webp";
import resumeCover from "@/assets/resource-resume.webp";
import caseStudyCover from "@/assets/resource-case-study.webp";
import narenFace from "@/assets/naren-footer-face.webp";
import srideviFace from "@/assets/sridevi-footer-face.webp";
import karthikPhoto from "@/assets/karthik-avatar.webp";
import divyaAvatar from "@/assets/divya-avatar.webp";
import saminathanAvatar from "@/assets/saminathan-avatar.webp";
import seelamHariniAvatar from "@/assets/seelam-harini-avatar.webp";
import s from "./PaidWebinar.module.css";

export const paidWebinarOptions = (track: PaidTrack) =>
  queryOptions({
    queryKey: ["paid-webinar", track],
    queryFn: () => getPaidWebinar({ data: { track } }),
    staleTime: 0,
    refetchInterval: 30000,
  });

export type WebinarMode = "free-day1" | "paid-day2";

export type FreeWebinarData = {
  dayLabel: string;
  dateLabel: string;
  dateShort: string;
  timeLabel: string;
  coreDuration: string;
  qaLabel: string;
  durationLabel: string;
  seatCap: number;
  seatsLeft: number | null;
  closed: boolean;
  loading: boolean;
  whatsappUrl: string;
  onApply: () => void;
};

const SUPPORT = "https://wa.me/message/5JFEZAVCMX5MB1";
const navBase = [
  ["Overview", "overview"],
  ["What You’ll Learn", "what-youll-learn"],
  ["Schedule", "weekend-flow"],
  ["Resources", "exclusive-resources"],
  ["Presenters", "presenters"],
  ["Reviews", "reviews"],
  ["FAQs", "faqs"],
] as const;
// The top bar keeps a short list so it never feels crowded; the footer lists every section.
const headerNavBase = [
  ["Overview", "overview"],
  ["Learn", "what-youll-learn"],
  ["Schedule", "weekend-flow"],
  ["Mentors", "presenters"],
  ["FAQs", "faqs"],
] as const;

const resources = [
  {
    cover: roadmapCover,
    short: "Roadmap",
    title: "UI/UX + AI Designer Roadmap",
    text: "Where to start, what to learn and how AI fits into a designer’s path.",
  },
  {
    cover: resumeCover,
    short: "Resume Script",
    title: "ATS-Ready Resume Script",
    text: "The structure and wording we use in the live resume rebuild.",
  },
  {
    cover: caseStudyCover,
    short: "Case Study",
    title: "Decision-Led Portfolio & Case Study Structure",
    text: "A clear order for telling the story behind your design decisions.",
  },
];

const people = [
  {
    name: "Suresh Babu",
    photo: suresh,
    role: "Senior UI/UX Designer",
    bio: "Guides aspiring and working designers beyond copying tools, focusing on product thinking, practical AI assisted UX workflows and interview ready portfolio storytelling.",
  },
  {
    name: "Nitya",
    photo: nitya,
    role: "UX / Product Designer",
    bio: "Works across product design, user research and structured UX workflows, helping connect user needs with clear, scalable digital experiences.",
  },
];

const reviews = [
  {
    name: "Naren",
    role: "Joined Cohort via Webinar",
    photo: narenFace,
    quote:
      "I had already completed a UI/UX course elsewhere, yet I still lacked clarity. Attending this webinar changed everything for me, and that is why I enrolled in the full program. Learning real time UX problem solving gave me complete confidence.",
  },
  {
    name: "Sridevi",
    role: "Returning After Career Gap",
    photo: srideviFace,
    quote:
      "Coming back after a career gap, I had lost my confidence as a designer. This session helped me return to UX with clarity, showing why product thinking and design decisions matter far more than just screens.",
  },
  {
    name: "Karthik",
    role: "Ex Animator to UI/UX Designer",
    photo: karthikPhoto,
    quote:
      "Moving from animation into modern UI/UX felt overwhelming at first. The webinar gave me a clear direction on learning current UX workflows, structuring case studies with storytelling, and presenting my decisions clearly.",
  },
  {
    name: "Divya",
    role: "Aspiring Product Designer",
    photo: divyaAvatar,
    quote:
      "I used to focus only on making screens look neat. Watching how real user problems are broken down before opening any design tool gave me a practical structure I could apply immediately.",
  },
  {
    name: "Saminathan",
    role: "Webinar Attendee",
    photo: saminathanAvatar,
    quote:
      "This webinar felt completely different from every other session I have attended. Instead of rushing through slides, you actually built and demonstrated everything live on screen step by step.",
  },
  {
    name: "Seelam Harini",
    role: "Webinar Attendee",
    photo: seelamHariniAvatar,
    quote:
      "Unlike typical webinars that stay on theory, you genuinely showed us how the workflow works in real time. Seeing the resume and portfolio approach built live made the entire session worth it.",
  },
];

export function PaidWebinar({ track, paymentRef }: { track: PaidTrack; paymentRef?: string }) {
  const { data: settings } = useSuspenseQuery(paidWebinarOptions(track));
  return (
    <WebinarLanding
      mode="paid-day2"
      track={track}
      paid={settings}
      {...(paymentRef ? { paymentRef } : {})}
    />
  );
}

export function FreeWebinar({ track, free }: { track: PaidTrack; free: FreeWebinarData }) {
  return <WebinarLanding mode="free-day1" track={track} free={free} />;
}

export function WebinarLanding({
  mode,
  track,
  paid,
  free,
  paymentRef,
}: {
  mode: WebinarMode;
  track: PaidTrack;
  paid?: PublicPaidSettings;
  free?: FreeWebinarData;
  paymentRef?: string;
}) {
  const hydrated = useHydrated();
  const [modal, setModal] = useState(false);
  const [policy, setPolicy] = useState<PolicyKey | null>(null);
  // The floating bar hides while any button on the page itself is on screen, and before the first one is passed.
  const [heroVisible, setHeroVisible] = useState(true);
  const heroRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const hero = heroRef.current;
    const root = pageRef.current;
    if (!hero || !root) return;
    // Watch the buttons themselves, not their boxes, so the bar returns as soon as the button is gone.
    const zones = Array.from(root.querySelectorAll<HTMLElement>("[data-cta-zone] button"));
    const heroButton = hero.querySelector("button");
    const onScreen = new Set<Element>();
    let beforeHero = true;
    const observer = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) onScreen.add(e.target);
        else onScreen.delete(e.target);
        if (e.target === heroButton) beforeHero = e.boundingClientRect.top > 0;
      }
      setHeroVisible(beforeHero || onScreen.size > 0);
    });
    for (const zone of zones) observer.observe(zone);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const root = pageRef.current;
    if (!root) return;
    const items = Array.from(root.querySelectorAll<HTMLElement>("[data-reveal]"));
    if (!items.length) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      for (const item of items) item.dataset["revealed"] = "true";
      return;
    }
    for (const item of items) {
      const rect = item.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.96) {
        item.dataset["revealed"] = "true";
      }
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            (entry.target as HTMLElement).dataset["revealed"] = "true";
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.02, rootMargin: "0px 0px -24px 0px" },
    );
    for (const item of items) {
      if (item.dataset["revealed"] !== "true") observer.observe(item);
    }
    return () => observer.disconnect();
  }, []);
  const scrollTo = (id: string) => (event: React.MouseEvent<HTMLAnchorElement>) => {
    const target = document.getElementById(id);
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    window.history.replaceState(null, "", `#${id}`);
  };
  const isFree = mode === "free-day1";
  const lang = track === "tamil" ? "Tamil" : "English";
  const defaultLanguageBadge =
    track === "tamil" ? "Live in Tamil (with Industry English Terms)" : "Live in English";
  const languageBadge = isFree
    ? defaultLanguageBadge
    : paid?.language_badge_label.trim() || defaultLanguageBadge;

  // Paid mode values
  const action = paid ? paidAction(paid) : "waitlist";
  const waitlist = isFree ? !!free?.closed : action === "waitlist";
  const price = paid ? paidPrice(paid.ticket_price_paise) : "";
  const paidDate = paid?.webinar_date_label || "Sunday";
  const paidStart = paid?.session_start
    ? new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "numeric",
        minute: "2-digit",
      }).format(new Date(paid.session_start)) + " IST"
    : "11:00 AM IST";
  const total = isFree
    ? free?.coreDuration || "45 Mins"
    : paid?.core_duration_label || "90 Minutes";
  const qa = isFree ? free?.qaLabel || "15 Mins Q&A" : paid?.qa_label || "15 min Q&A";
  const day1When = isFree
    ? `${free?.dayLabel || "Saturday"}, ${free?.dateLabel || "Upcoming"} · ${free?.timeLabel || "6:30 PM IST"}`
    : "Saturday · 6:30 PM IST";
  const day2When = paid?.webinar_date_label
    ? `${paidDate} · ${paidStart}`
    : paid?.sunday_followup_label || "Sunday · 11:00 AM IST";

  const freeSeatsText = free
    ? free.closed
      ? "Seats full • Join waitlist"
      : free.loading
        ? `${free.seatCap} seats in total`
        : free.seatsLeft === null
          ? `${free.seatCap} seats in total`
          : `${free.seatsLeft}/${free.seatCap} seats left`
    : "Limited seats";
  const paidSeatsText = paid
    ? `${paid.seats_left}/${paid.seat_capacity} seats left`
    : "Limited seats";
  const seats = isFree ? freeSeatsText : paidSeatsText;

  const label = isFree
    ? free?.closed
      ? "Get Notified"
      : "Reserve Free Seat"
    : action === "pay"
      ? `Reserve Seat • ${price}`
      : waitlist
        ? "Get Notified"
        : "Payments are not set up yet";

  const handleCtaClick = () => {
    if (isFree) free?.onApply();
    else setModal(true);
  };

  const cta = (outline = false) => (
    <button
      type="button"
      className={`${s["cta"]} ${outline ? s["ctaOutline"] : ""}`}
      disabled={!isFree && action === "unavailable"}
      onClick={handleCtaClick}
    >
      <span>{label}</span>
      <span className={s["ctaIcon"]} aria-hidden>
        <ChevronsRight size={16} />
      </span>
    </button>
  );

  const nav = navBase.map(([name, id]) =>
    id === "weekend-flow"
      ? ([isFree ? "Day 1" : "Day 1 vs Day 2", id] as const)
      : ([name, id] as const),
  );
  const headerNav = headerNavBase.map(([name, id]) =>
    id === "weekend-flow" ? ([isFree ? "Day 1" : "Schedule", id] as const) : ([name, id] as const),
  );

  const faqs = isFree
    ? [
        {
          id: "who",
          q: "Who should attend this live Day 1 session?",
          a: "Beginners, career switchers, students, and practicing designers who want to think clearly about user problems and apply modern AI workflows without relying on generic templates.",
        },
        {
          id: "learn",
          q: "What will we cover in Day 1?",
          a: `Across ${total} + ${qa}, we walk through Product Thinking, Human-Centric UX, and how real apps across E-Commerce, Quick Commerce, and Healthcare integrate AI, followed by live open Q&A and a peek at Day 2.`,
        },
        {
          id: "resource",
          q: "How do I receive Resource 01 and join the session?",
          a: "Once you register, you are guided straight into our WhatsApp community where the live joining link is shared. Stay live until Q&A to receive Resource 01 (UI/UX + AI Designer Roadmap) free.",
        },
        {
          id: "language",
          q: "What language is the webinar conducted in?",
          a: `${languageBadge}. Real product examples and UX concepts are explained in clear, everyday language.`,
        },
        {
          id: "seats",
          q: "How many seats are available?",
          a: `Each live batch is kept small at ${free?.seatCap ?? 20} seats so we can interact and answer questions properly during live Q&A.`,
        },
      ]
    : [
        {
          id: "day1-prep",
          q: "Do I need to review Saturday’s session before joining Day 2?",
          a: "We open Sunday morning with a concise recap of the Day 1 product thinking lens so everyone follows the hands-on build smoothly.",
        },
        {
          id: "covered",
          q: "What will we build live on Day 2?",
          a: "You will watch us build an ATS-ready UX resume draft in about 10 minutes with AI, shape design storytelling around decisions, and map your portfolio landing live, followed by Q&A.",
        },
        {
          id: "fee",
          q: `What happens to the ${price} fee if I join the cohort?`,
          a: `Your ${price} commitment seat is fully adjusted against your cohort fee if you choose to enroll later.`,
        },
        {
          id: "joining",
          q: "How do I get the joining details and all 3 career resources?",
          a: "Once your payment is verified, you immediately unlock the dedicated Paid WhatsApp Group for your language where Sunday joining updates are shared. All 3 Career Resources are delivered to live attendees during Day 2.",
        },
        {
          id: "language",
          q: "What language is Day 2 taught in?",
          a: `${languageBadge}. Focused on practical live walkthroughs, clear decision reasoning, and real hiring expectations.`,
        },
      ];

  const heroScheduleDisplay = isFree ? day1When : day2When;
  const mobileBarTitle = isFree
    ? `FREE · ${free?.timeLabel || "6:30 PM IST"}`
    : `${price} · Day 2 Live`;
  const mobileBarSub = isFree
    ? `${free?.dateShort || "Saturday"} · ${seats}`
    : `${paid?.webinar_date_label ? paidDate : "Sun 11 AM"} · ${seats}`;
  const supportHref = isFree ? free?.whatsappUrl || SUPPORT : SUPPORT;

  return (
    <>
      <SmoothScroll />
      <div
        ref={pageRef}
        className={s["page"]}
        data-mode={mode}
        data-testid={
          isFree
            ? hydrated
              ? "free-webinar-ready"
              : "free-webinar-loading"
            : hydrated
              ? "paid-webinar-ready"
              : "paid-webinar-loading"
        }
      >
        <header className={s["nav"]}>
          <div className={s["navInner"]}>
            <button
              type="button"
              aria-label="Back to top"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            >
              <img
                className={s["logo"]}
                src={logoDark}
                width={124}
                height={40}
                alt="Craft to Career"
              />
            </button>
            <nav
              className={s["links"]}
              aria-label={isFree ? "Webinar sections" : "Paid webinar sections"}
            >
              {headerNav.map(([name, id]) => (
                <a key={id} href={`#${id}`} onClick={scrollTo(id)}>
                  {name}
                </a>
              ))}
            </nav>
            {cta(true)}
          </div>
        </header>
        <main>
          <section id="overview" className={`${s["hero"]} ${s["mesh"]}`}>
            <div className={s["container"]}>
              <div className={s["badge"]}>
                <span className={s["dot"]} />
                {isFree
                  ? `FREE LIVE IN ${track === "tamil" ? "TAMIL" : "ENGLISH"} · DAY 1 · ${total}`
                  : `PAID LIVE WORKSHOP · ${price} · DAY 2`}
              </div>
              <h1>
                <span>
                  <i>Design Better.</i> <i>Think Better.</i>
                </span>
                <strong>Use AI Smarter.</strong>
              </h1>
              <p className={s["sub"]}>
                {isFree
                  ? `Join Saturday’s free live Day 1 session on product thinking, human-centric UX, real-world AI workflows, and open Q&A, plus a peek at our next-step hands-on build.`
                  : `You finished Day 1 clarity on Saturday. On Sunday morning, watch us build an ATS-ready UX resume draft in about 10 minutes with AI, shape design storytelling, and map your portfolio landing live.`}
              </p>
              <div className={s["actions"]} ref={heroRef} data-cta-zone="">
                {cta()}
                <a
                  className={s["heroSecondaryCta"]}
                  href="#what-youll-learn"
                  onClick={scrollTo("what-youll-learn")}
                >
                  {isFree ? "View Day 1 Agenda" : "View Day 2 Agenda"}
                </a>
              </div>
              {!isFree && (
                <p className={s["heroMicro"]}>
                  {price} commitment seat · Fully adjusted against your cohort fee if you choose to
                  join later.
                </p>
              )}
              <ul className={s["meta"]}>
                <li>
                  <CalendarDays size={15} />
                  {heroScheduleDisplay}
                </li>
                <li>
                  <Languages size={15} />
                  {languageBadge}
                </li>
                <li>
                  <Users size={15} />
                  {seats}
                </li>
                {!isFree && (
                  <li>
                    <Sparkles size={15} />
                    {price} Entry
                  </li>
                )}
              </ul>

              {!isFree && (
                <div className={s["stepper"]} aria-label="2-step weekend progress">
                  <div className={s["stepItem"]}>
                    <div className={s["stepNodeCol"]} aria-hidden>
                      <span className={s["stepNodeDone"]}>
                        <Check size={14} strokeWidth={2.6} />
                      </span>
                      <i className={s["stepConnector"]} />
                    </div>
                    <div className={`${s["stepCard"]} ${s["stepMuted"]}`}>
                      <div className={s["stepHeadLine"]}>
                        <span className={s["stepKicker"]}>Day 1</span>
                        <h3>Think Before You Design</h3>
                        <span className={s["stepPillDone"]}>
                          <Check size={11} strokeWidth={2.5} aria-hidden />
                          Completed
                        </span>
                      </div>
                      <p>
                        Saturday · 6:30 PM IST · Product thinking, human-centric UX, and real-world
                        product AI.
                      </p>
                    </div>
                  </div>
                  <div className={s["stepItem"]}>
                    <div className={s["stepNodeCol"]} aria-hidden>
                      <span className={s["stepNodeActive"]}>2</span>
                    </div>
                    <div className={`${s["stepCard"]} ${s["stepActive"]}`}>
                      <div className={s["stepHeadLine"]}>
                        <span className={s["stepKicker"]}>Day 2</span>
                        <h3>Build It Live with AI</h3>
                        <span className={s["stepPillNext"]}>YOUR NEXT STEP</span>
                      </div>
                      <p>
                        {day2When} · ATS-ready UX resume (~10 mins with AI), storytelling, and
                        portfolio.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className={s["hostedBy"]}>
                <span className={s["avatars"]}>
                  {people.map((p) => (
                    <img key={p.name} src={p.photo} alt="" width={36} height={36} />
                  ))}
                </span>
                Hosted live by Suresh Babu and Nitya
              </div>
              <div className={s["floats"]} aria-hidden>
                {isFree ? (
                  <>
                    <div className={`${s["float"]} ${s["floatLeft"]}`}>
                      <small>Live Session</small>
                      <strong>{total}</strong>
                      <small>Plus {qa}</small>
                    </div>
                    <div className={`${s["float"]} ${s["floatRight"]}`}>
                      <small>Day 1 Format</small>
                      <strong>FREE</strong>
                      <span className={s["legend"]}>
                        <i /> Thinking <i /> AI UX
                      </span>
                      <div className={s["bars"]}>
                        {[28, 42, 36, 54, 44, 60].map((h, i) => (
                          <b key={i} style={{ height: h }} data-alt={i > 2 ? "" : undefined} />
                        ))}
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className={`${s["float"]} ${s["floatLeft"]}`}>
                      <small>ATS Score</small>
                      <Ring value={92} size={96} />
                      <small>Resume, rebuilt live</small>
                    </div>
                    <div className={`${s["float"]} ${s["floatRight"]}`}>
                      <small>Live Time</small>
                      <strong>{total}</strong>
                      <span className={s["legend"]}>
                        <i /> Day 1 <i /> Day 2
                      </span>
                      <div className={s["bars"]}>
                        {[30, 44, 36, 52, 40, 58, 46, 62].map((h, i) => (
                          <b key={i} style={{ height: h }} data-alt={i > 3 ? "" : undefined} />
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </section>

          <section id="what-youll-learn" className={s["section"]}>
            <div className={s["container"]}>
              <div className={s["reveal"]} data-reveal="">
                <p className={s["eyebrow"]}>Less screens. More clarity.</p>
                <h2>What You’ll Learn in {total}</h2>
                <p className={`${s["sectionSub"]} ${s["learnSub"]}`}>
                  {isFree
                    ? "Focused live clarity on Saturday covering product thinking, human-centric UX, real-world AI, and open Q&A."
                    : "Day 2 turns Saturday’s thinking lens into a live AI resume and portfolio build."}
                </p>
              </div>

              {!isFree && (
                <div className={s["dayWrapNextTop"]}>
                  <DayHead
                    n={2}
                    when={day2When}
                    length={total}
                    title="Build it live with AI"
                    badge="YOUR NEXT STEP"
                    badgeTone="next"
                  />
                  <div className={`${s["bento"]} ${s["dayGridTight"]}`}>
                    <article
                      className={`${s["card"]} ${s["wide"]} ${s["dayNextCard"]} ${s["reveal"]}`}
                      data-reveal=""
                    >
                      <div className={s["cardText"]}>
                        <IconTile icon={FileCheck2} />
                        <h3>ATS-Ready UX Resume Draft (~10 Mins with AI)</h3>
                        <p>
                          Watch an existing UX resume get rebuilt step by step in about 10 minutes
                          with AI, with the ATS score shown before and after.
                        </p>
                        <span className={s["tool"]}>
                          <Sparkles size={13} /> Built with AI
                        </span>
                      </div>
                      <div className={s["visual"]} aria-hidden>
                        <div className={s["atsEditorialCard"]}>
                          <div className={s["atsRingsRow"]}>
                            <div className={s["atsGauge"]}>
                              <Ring value={41} size={76} muted />
                              <span className={s["atsLabelMuted"]}>Before</span>
                            </div>
                            <ArrowRight size={16} className={s["atsArrow"]} />
                            <div className={s["atsGauge"]}>
                              <Ring value={92} size={84} />
                              <span className={s["atsLabelHot"]}>After</span>
                            </div>
                          </div>
                          <p className={s["atsCaption"]}>Example scores</p>
                        </div>
                      </div>
                    </article>
                    <article
                      className={`${s["card"]} ${s["reveal"]}`}
                      data-reveal=""
                      data-delay="1"
                    >
                      <div className={s["cardText"]}>
                        <IconTile icon={Presentation} />
                        <h3>Design Storytelling</h3>
                        <p>
                          Present your work so hiring teams understand the product decision, not
                          just the final screen.
                        </p>
                      </div>
                      <div className={s["visual"]} aria-hidden>
                        <div className={s["storyFlow"]}>
                          {[
                            { label: "Context", hot: false },
                            { label: "Decision", hot: true },
                            { label: "Impact", hot: false },
                          ].map((step, i) => (
                            <div key={step.label} className={s["storyStepWrap"]}>
                              <div className={s["storyTile"]}>
                                <div className={s["storyTileTop"]}>
                                  <em>0{i + 1}</em>
                                  <span
                                    className={`${s["storyDot"]} ${step.hot ? s["storyDotHot"] : ""}`}
                                  />
                                </div>
                                <strong>{step.label}</strong>
                                <i className={s["shimmer"]} />
                              </div>
                              {i < 2 && <ArrowRight size={13} className={s["storyArrow"]} />}
                            </div>
                          ))}
                        </div>
                      </div>
                    </article>
                    <article
                      className={`${s["card"]} ${s["full"]} ${s["wide"]} ${s["reveal"]}`}
                      data-reveal=""
                    >
                      <div className={s["cardText"]}>
                        <IconTile icon={PanelsTopLeft} />
                        <h3>Portfolio Landing with Agentic AI</h3>
                        <p>
                          Take the same resume and structure a clean portfolio landing page live
                          with Agentic AI tools.
                        </p>
                        <span className={s["tool"]}>
                          <Sparkles size={13} /> Built with Agentic AI
                        </span>
                      </div>
                      <div className={s["visual"]} aria-hidden>
                        <div className={s["browser"]}>
                          <div className={s["browserBar"]}>
                            <i />
                            <i />
                            <i />
                            <span className={s["browserUrl"]} />
                          </div>
                          <div className={s["browserBody"]}>
                            <div className={s["browserHeroRow"]}>
                              <div className={s["browserHeroText"]}>
                                <b className={s["shimmer"]} />
                                <span className={s["shimmer"]} />
                              </div>
                              <em className={s["browserCtaPill"]} />
                            </div>
                            <div className={s["browserCardsGrid"]}>
                              <i className={s["shimmer"]} />
                              <i className={s["shimmer"]} />
                              <i className={s["shimmer"]} />
                            </div>
                          </div>
                        </div>
                      </div>
                    </article>
                    <article
                      className={`${s["card"]} ${s["full"]} ${s["strip"]} ${s["reveal"]}`}
                      data-reveal=""
                    >
                      <IconTile icon={Gift} />
                      <div>
                        <h3>All 3 career resources, unlocked on Day 2</h3>
                        <p>
                          Shared with live attendees during Day 2, right after the resume build.
                        </p>
                      </div>
                      <a
                        className={s["darkCta"]}
                        href="#exclusive-resources"
                        onClick={scrollTo("exclusive-resources")}
                      >
                        See the resources
                      </a>
                    </article>
                  </div>
                </div>
              )}

              <div className={!isFree ? s["dayWrapMutedBottom"] : undefined}>
                <DayHead
                  n={1}
                  when={day1When}
                  length={isFree ? `${total} + ${qa}` : `45 min + ${qa}`}
                  title="Think before you design"
                  {...(!isFree ? { badge: "Completed", badgeTone: "done" as const } : {})}
                />
                <div className={!isFree ? s["day1OverlayWrap"] : undefined}>
                  <div className={`${s["bento"]} ${s["dayGridTight"]}`}>
                    <article className={`${s["card"]} ${s["reveal"]}`} data-reveal="">
                      <div className={s["cardText"]}>
                        <IconTile icon={Lightbulb} />
                        <h3>Product Thinking</h3>
                        <p>
                          Start from the problem, the user and the business, not from the screen.
                        </p>
                      </div>
                      <div className={s["visual"]} aria-hidden>
                        <div className={s["board"]}>
                          <span className={s["boardTitle"]}>Problem first, screen later</span>
                          {["Who is it for?", "What is the problem?", "Why does it matter?"].map(
                            (t, i) => (
                              <div key={t} className={s["boardRow"]}>
                                <em>{i + 1}</em>
                                <span>{t}</span>
                                <i className={s["shimmer"]} />
                              </div>
                            ),
                          )}
                        </div>
                      </div>
                    </article>
                    <article
                      className={`${s["card"]} ${s["reveal"]}`}
                      data-reveal=""
                      data-delay="1"
                    >
                      <div className={s["cardText"]}>
                        <IconTile icon={HeartHandshake} />
                        <h3>Human Centric UX</h3>
                        <p>Design for how people actually feel and behave while using a product.</p>
                      </div>
                      <div className={s["visual"]} aria-hidden>
                        <div className={s["board"]}>
                          {[
                            ["Effort", 28],
                            ["Clarity", 86],
                            ["Trust", 74],
                          ].map(([name, v]) => (
                            <div key={name} className={s["meter"]}>
                              <span>{name}</span>
                              <i>
                                <b style={{ width: `${v}%` }} />
                              </i>
                            </div>
                          ))}
                        </div>
                      </div>
                    </article>
                    <article
                      className={`${s["card"]} ${s["reveal"]}`}
                      data-reveal=""
                      data-delay="2"
                    >
                      <div className={s["cardText"]}>
                        <IconTile icon={Sparkles} />
                        <h3>Real-World Product AI</h3>
                        <p>
                          See how real apps across E-Commerce, Quick Commerce &amp; Healthcare apply
                          AI.
                        </p>
                      </div>
                      <div className={s["visual"]} aria-hidden>
                        <div className={s["industryStack"]}>
                          {[
                            {
                              num: "01",
                              title: "E-Com",
                              hint: "Smart discovery",
                              Icon: ShoppingBag,
                            },
                            {
                              num: "02",
                              title: "Quick Com",
                              hint: "Fast reorder",
                              Icon: Zap,
                            },
                            {
                              num: "03",
                              title: "Healthcare",
                              hint: "Symptom triage",
                              Icon: HeartPulse,
                            },
                          ].map(({ num, title, hint, Icon }) => (
                            <div key={title} className={s["industryPill"]}>
                              <span className={s["industryIconBadge"]}>
                                <Icon size={13} strokeWidth={2} />
                              </span>
                              <div className={s["industryText"]}>
                                <em>{num}</em>
                                <strong>{title}</strong>
                              </div>
                              <span className={s["industryHint"]}>{hint}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </article>
                    <article
                      className={`${s["card"]} ${s["full"]} ${s["strip"]} ${s["reveal"]}`}
                      data-reveal=""
                    >
                      <IconTile icon={MessagesSquare} />
                      <div>
                        <h3>{qa}, live</h3>
                        <p>
                          {isFree
                            ? "Ask your questions directly, claim Resource 01 free, and get a peek at Day 2."
                            : "Saturday clarity wrapped up. Everything we build live on Day 2 starts right from here."}
                        </p>
                      </div>
                    </article>
                  </div>
                  {!isFree && (
                    <div className={s["day1CompletedVeil"]}>
                      <div className={s["day1CompletedBadgeCard"]}>
                        <span className={s["day1CheckCircle"]} aria-hidden>
                          <Check size={18} strokeWidth={2.5} />
                        </span>
                        <strong>It’s Completed</strong>
                        <span>Saturday · 6:30 PM IST • Covered in Day 1</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {isFree && (
                <div style={{ marginTop: 24 }}>
                  <div className={s["blurredZone"]}>
                    <div className={s["blurredInner"]} aria-hidden="true">
                      <div className={s["blurredGrid"]}>
                        <div className={s["blurDummyCard"]}>
                          <div className={s["blurRings"]}>
                            <svg viewBox="0 0 60 60">
                              <circle cx="30" cy="30" r="22" className={s["blurTrack"]} />
                              <circle cx="30" cy="30" r="22" className={s["blurArcMuted"]} />
                            </svg>
                            <svg viewBox="0 0 60 60">
                              <circle cx="30" cy="30" r="22" className={s["blurTrack"]} />
                              <circle cx="30" cy="30" r="22" className={s["blurArcHot"]} />
                            </svg>
                          </div>
                          <span className={s["blurBarLg"]} />
                          <span className={s["blurBarSm"]} />
                        </div>
                        <div className={s["blurDummyCard"]}>
                          <div className={s["blurMiniPills"]}>
                            <i />
                            <i />
                            <i />
                          </div>
                          <span className={s["blurBarLg"]} />
                          <span className={s["blurBarMd"]} />
                        </div>
                        <div className={s["blurDummyCard"]}>
                          <div className={s["blurBrowser"]}>
                            <div className={s["blurChrome"]}>
                              <i />
                              <i />
                              <i />
                            </div>
                            <span className={s["blurCtaBar"]} />
                            <div className={s["blurBoxGrid"]}>
                              <i />
                              <i />
                              <i />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className={s["lockOverlay"]}>
                      <div className={s["lockCard"]}>
                        <span className={s["lockIconSquare"]} aria-hidden>
                          <Lock size={18} strokeWidth={2.2} />
                        </span>
                        <strong>Hands-On AI Build</strong>
                        <span className={s["lockSchedule"]}>Day 2 · Sunday, 11:00 AM IST</span>
                        <span>Details shared live at the end of Day 1.</span>
                      </div>
                    </div>
                    <p className={s["srOnly"]}>
                      Day 2 is a hands-on AI build scheduled for Sunday at 11:00 AM IST. Full
                      details are revealed live at the end of Saturday’s Day 1 session.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </section>

          <section id="weekend-flow" className={`${s["section"]} ${s["reveal"]}`} data-reveal="">
            <div className={s["container"]}>
              <div className={s["compare"]}>
                {isFree ? (
                  <>
                    <h2>Day&nbsp;1, at&nbsp;a&nbsp;glance</h2>
                    <div className={s["day1SingleGrid"]}>
                      <div className={s["day1Fact"]}>
                        <small>When</small>
                        <p>{day1When}</p>
                      </div>
                      <div className={s["day1Fact"]}>
                        <small>Length</small>
                        <p>
                          {total} + {qa}
                        </p>
                      </div>
                      <div className={s["day1Fact"]}>
                        <small>You learn</small>
                        <p>Product thinking, human-centric UX &amp; real-world product AI flows</p>
                      </div>
                      <div className={s["day1Fact"]}>
                        <small>You leave with</small>
                        <p>Clear UX decision frameworks + Resource 01 included free</p>
                      </div>
                    </div>
                    <div className={s["day2NextCard"]}>
                      <div className={s["day2NextFlow"]} aria-hidden="true">
                        <span className={s["day2DotDone"]} />
                        <i className={s["day2FlowLine"]} />
                        <span className={s["day2DotNext"]}>2</span>
                      </div>
                      <div className={s["day2NextBody"]}>
                        <small>Follow-Up Session · Sunday, 11:00 AM IST</small>
                        <strong>Weekend Hands-On Workshop</strong>
                        <p>
                          Where Saturday’s thinking turns into a live weekend build. Details are
                          shared directly with Day 1 attendees.
                        </p>
                      </div>
                      <span className={s["day2NextTag"]}>Shared live on Saturday</span>
                    </div>
                  </>
                ) : (
                  <>
                    <h2>Day&nbsp;1 vs Day&nbsp;2, at&nbsp;a&nbsp;glance</h2>
                    <div
                      className={s["table"]}
                      role="table"
                      aria-label="Day 1 and Day 2 comparison"
                    >
                      <div role="row" className={s["tableHead"]}>
                        <span role="columnheader" />
                        <span role="columnheader">
                          <b className={s["tableBadgeDone"]}>Completed</b>
                          Day 1 · Think
                        </span>
                        <span role="columnheader">
                          <b className={s["tableBadgeNext"]}>YOUR NEXT STEP · {price}</b>
                          Day 2 · Build
                        </span>
                      </div>
                      {[
                        ["When", "Saturday · 6:30 PM IST", day2When],
                        ["Length", "45 min + Q&A", total],
                        [
                          "You learn",
                          "Product thinking, human-centric UX & real-world product AI",
                          "ATS-ready resume draft (~10 mins with AI), design storytelling, and AI portfolio landing",
                        ],
                        [
                          "You leave with",
                          "Clearer UX thinking + Resource 01",
                          "Resume & portfolio structure + all 3 Career Resources unlocked",
                        ],
                      ].map(([k, a, b]) => (
                        <div role="row" key={k}>
                          <span role="rowheader">{k}</span>
                          <span role="cell" style={{ color: "#6b7280" }}>
                            {a}
                          </span>
                          <span role="cell" style={{ fontWeight: 500 }}>
                            {b}
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          </section>

          <section
            id="exclusive-resources"
            className={`${s["section"]} ${s["mesh"]} ${s["reveal"]}`}
            data-reveal=""
          >
            <div className={s["container"]}>
              <p className={s["eyebrow"]}>
                {isFree ? "Included with Day 1 & beyond" : "Included with your seat"}
              </p>
              <h2>3 Career Resources You Take Home</h2>
              <p className={s["sectionSub"]}>
                {isFree
                  ? "Attend Day 1 live to receive Resource 01 free and learn how to unlock Resources 02 and 03."
                  : "Practical guides you keep using after the session. All 3 resources are unlocked for Day 2 attendees."}
              </p>
              <ResourceStack isFree={isFree} price={price} />
            </div>
          </section>

          <section id="presenters" className={`${s["section"]} ${s["reveal"]}`} data-reveal="">
            <div className={s["container"]}>
              <p className={s["eyebrow"]}>Your hosts and presenters</p>
              <h2>Learn live from working designers.</h2>
              <Hosts />
            </div>
          </section>

          <section
            id="reviews"
            className={`${s["section"]} ${s["mesh"]} ${s["reveal"]}`}
            data-reveal=""
          >
            <div className={s["container"]}>
              <p className={s["eyebrow"]}>Attendee stories</p>
              <h2>What Past Attendees Say</h2>
              <p className={s["sectionSub"]}>
                Real takeaways from designers and career switchers who learned live with us.
              </p>
            </div>
            <ReviewsCarousel />
          </section>

          <section id="webinar-details" className={`${s["section"]} ${s["reveal"]}`} data-reveal="">
            <div className={`${s["container"]} ${s["details"]}`}>
              <div>
                <p className={`${s["eyebrow"]} ${s["left"]}`}>Your seat</p>
                <h2 className={s["left"]}>
                  {isFree
                    ? "A focused live session. Zero cost to join."
                    : "A small commitment. Hands-on execution."}
                </h2>
                <dl>
                  {(isFree
                    ? ([
                        [CalendarDays, "Day 1", day1When],
                        [Clock3, "Length", `${total} + ${qa}`],
                        [Languages, "Language", languageBadge],
                        [Users, "Seats", seats],
                      ] as [LucideIcon, string, string][])
                    : ([
                        [CalendarDays, "Day 1", "Saturday · 6:30 PM IST (Completed / Recap)"],
                        [CalendarDays, "Day 2", day2When],
                        [Clock3, "Length", `${total} + ${qa}`],
                        [Languages, "Language", languageBadge],
                        [Users, "Seats", seats],
                      ] as [LucideIcon, string, string][])
                  ).map(([Icon, k, v]) => (
                    <div key={k}>
                      <Icon size={18} />
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <aside className={s["plan"]}>
                <div className={s["planBox"]} data-cta-zone="">
                  <span>{isFree ? "Free seat registration" : "Day 2 live workshop"}</span>
                  {isFree ? (
                    <strong>
                      FREE
                      <small> zero cost to join</small>
                    </strong>
                  ) : (
                    <strong>
                      {price}
                      <small> for Day 2 seat</small>
                    </strong>
                  )}
                  <p>
                    {isFree
                      ? "Reserve your spot in under a minute and join our WhatsApp community for session updates."
                      : "Fully adjusted against your cohort fee if you choose to enroll later."}
                  </p>
                  {cta()}
                </div>
                <ul>
                  {(isFree
                    ? [
                        `Day 1 live session (${day1When})`,
                        `Product thinking, UX & real-world AI + ${qa}`,
                        "Resource 01 (UI/UX + AI Designer Roadmap) included free",
                        "Free WhatsApp community updates",
                      ]
                    : [
                        `Day 2 hands-on build (${day2When})`,
                        "ATS-Ready UX Resume Draft (~10 mins with AI) & AI Portfolio",
                        "All 3 career resources unlocked",
                        "Private Paid WhatsApp Group after payment",
                      ]
                  ).map((t) => (
                    <li key={t}>
                      <Check size={17} />
                      {t}
                    </li>
                  ))}
                </ul>
                {waitlist && (
                  <p className={s["note"]}>
                    {isFree
                      ? "Seats are full. Leave your details to get notified first on WhatsApp."
                      : "No payment is taken for the interest list."}
                  </p>
                )}
              </aside>
            </div>
          </section>

          <section
            id="faqs"
            className={`${s["section"]} ${s["mesh"]} ${s["reveal"]}`}
            data-reveal=""
          >
            <div className={s["container"]}>
              <h2>Everything You Need to Know</h2>
              <p className={s["sectionSub"]}>The essentials, before you save a seat.</p>
              <div className={s["faq"]}>
                {faqs.map((f, i) => (
                  <details key={f.id} open={i === 0}>
                    <summary>
                      <span>{f.q}</span>
                      <span className={s["faqIcon"]} aria-hidden>
                        <Plus size={16} strokeWidth={2.2} />
                      </span>
                    </summary>
                    <p>{f.a}</p>
                  </details>
                ))}
              </div>
              <div className={s["bottom"]} data-cta-zone="">
                <BadgeCheck size={28} />
                <h3>
                  {isFree
                    ? "Ready to rethink how you design with AI?"
                    : "Ready for your next step? Build it live on Day 2."}
                </h3>
                <p>
                  {seats} • {languageBadge}
                </p>
                {cta()}
              </div>
            </div>
          </section>
        </main>

        <footer className="mx-2 mb-2 rounded-[24px] bg-ink py-12 text-ink-foreground">
          <div className="container-page grid gap-8 md:grid-cols-12">
            <div className="md:col-span-6">
              <img
                src={logoLight}
                alt="Craft to Career"
                loading="lazy"
                decoding="async"
                className="h-12 w-auto"
              />
              <p className="mt-4 max-w-sm text-ink-foreground/70">
                Craft to Career helps aspiring and growing designers develop practical skills,
                strengthen their design thinking and move towards meaningful career opportunities.
              </p>
              <SocialLinks />
            </div>
            <nav aria-label="Footer" className="md:col-span-3">
              <p className="text-ink-foreground/50">Webinar</p>
              <ul className="mt-2">
                {nav.map(([name, id]) => (
                  <li key={id}>
                    <a href={`#${id}`} onClick={scrollTo(id)} className={footerLink}>
                      {name}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
            <div className="md:col-span-3">
              <p className="text-ink-foreground/50">Craft to Career</p>
              <ul className="mt-2">
                <li>
                  <a
                    href={supportHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={footerLink}
                  >
                    {isFree ? "WhatsApp community" : "WhatsApp support"}
                  </a>
                </li>
                <li>
                  <button type="button" onClick={() => setPolicy("privacy")} className={footerLink}>
                    Privacy Policy
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => setPolicy("terms")} className={footerLink}>
                    Terms &amp; Conditions
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => setPolicy("refund")} className={footerLink}>
                    Refund Policy
                  </button>
                </li>
              </ul>
            </div>
          </div>
          <div className="container-page mt-8 border-t border-ink-foreground/10 pt-5 text-sm text-ink-foreground/55">
            © {new Date().getFullYear()} Craft to Career. All rights reserved.
          </div>
        </footer>
        <div className={s["barSpace"]} />
        <PolicyDialog policy={policy} onClose={() => setPolicy(null)} />

        <div
          className={`${s["mobileBar"]} ${heroVisible ? s["hiddenBar"] : ""}`}
          aria-hidden={heroVisible}
          inert={heroVisible}
        >
          <div>
            <strong>{mobileBarTitle}</strong>
            <small>{mobileBarSub}</small>
          </div>
          {cta()}
        </div>
        {!isFree && paid && (
          <>
            <Registration
              open={modal}
              onOpenChange={setModal}
              settings={paid}
              date={paidDate}
              start={paidStart}
              day2When={day2When}
            />
            {paymentRef && <PaymentReturn paymentRef={paymentRef} track={track} />}
          </>
        )}
      </div>
    </>
  );
}

const footerLink = "inline-flex min-h-11 items-center transition-colors hover:text-primary";

function IconTile({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className={s["iconTile"]} aria-hidden>
      <Icon size={20} strokeWidth={1.75} />
    </span>
  );
}

function DayHead({
  n,
  when,
  length,
  title,
  badge,
  badgeTone,
}: {
  n: number;
  when: string;
  length: string;
  title: string;
  badge?: string;
  badgeTone?: "done" | "next";
}) {
  return (
    <div className={s["dayHead"]}>
      <div className={s["dayHeadMain"]}>
        <span className={badgeTone === "next" ? s["dayNoNext"] : s["dayNo"]}>Day {n}</span>
        <h3>{title}</h3>
        {badge && (
          <span className={badgeTone === "done" ? s["stepPillDone"] : s["stepPillNext"]}>
            {badgeTone === "done" && <Check size={11} strokeWidth={2.5} aria-hidden />}
            {badge}
          </span>
        )}
      </div>
      <p>
        <span>
          <CalendarDays size={14} /> {when}
        </span>
        <span>
          <Clock3 size={14} /> {length}
        </span>
      </p>
    </div>
  );
}

function Ring({ value, size, muted = false }: { value: number; size: number; muted?: boolean }) {
  const c = 2 * Math.PI * 42;
  return (
    <span
      className={`${s["ring"]} ${muted ? s["ringMuted"] : ""}`}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="42" pathLength={c} />
        <circle cx="50" cy="50" r="42" strokeDasharray={`${(c * value) / 100} ${c}`} />
      </svg>
      <b>{value}%</b>
    </span>
  );
}

function ResourceStack({ isFree, price }: { isFree: boolean; price: string }) {
  const [active, setActive] = useState(0);
  const swipeStart = useRef<number | null>(null);
  const n = resources.length;
  const current = resources[active] ?? resources[0]!;
  const prev = () => setActive((c) => (c - 1 + n) % n);
  const next = () => setActive((c) => (c + 1) % n);
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      prev();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      next();
    }
  };
  const activeLocked = isFree && active > 0;
  return (
    <div
      className={s["stackWrap"]}
      role="region"
      aria-roledescription="carousel"
      aria-label="3 Career Resources"
      tabIndex={0}
      onKeyDown={onKeyDown}
    >
      <div
        className={s["stack"]}
        onTouchStart={(e) => {
          swipeStart.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          const end = e.changedTouches[0]?.clientX;
          if (
            swipeStart.current !== null &&
            end !== undefined &&
            Math.abs(end - swipeStart.current) > 40
          ) {
            if (end < swipeStart.current) next();
            else prev();
          }
          swipeStart.current = null;
        }}
      >
        {resources.map((r, i) => {
          const k = (i - active + n) % n;
          const locked = isFree && i > 0;
          const badgeText = isFree
            ? "Included Free · Day 1"
            : i === 0
              ? "Included (Recap from Day 1)"
              : `Unlocked in Day 2 · ${price}`;
          return (
            <article
              key={r.title}
              className={s["sheet"]}
              aria-hidden={k !== 0}
              data-active-slide={k === 0 ? "true" : "false"}
              style={{ zIndex: n - k, "--k": k } as CSSProperties}
              onClick={k !== 0 ? () => setActive(i) : undefined}
            >
              <div className={locked ? s["resourceBlurred"] : undefined} aria-hidden={locked}>
                <img
                  src={r.cover}
                  alt={locked ? "" : `Preview of ${r.title}`}
                  width={600}
                  height={849}
                  loading="lazy"
                  decoding="async"
                />
                <div className={s["sheetMetaRow"]}>
                  <span
                    className={`${s["resourceBadge"]} ${!isFree && i === 0 ? s["resourceBadgeNeutral"] : ""}`}
                  >
                    0{i + 1} · {locked ? "Locked Preview" : badgeText}
                  </span>
                </div>
                <h3>{locked ? `Career Resource 0${i + 1}` : r.title}</h3>
                <p>
                  {locked
                    ? "Guided framework template unlocked with next-step details shared live on Saturday."
                    : r.text}
                </p>
              </div>
              {locked && k === 0 && (
                <>
                  <div className={s["resourceLockOverlay"]}>
                    <div className={s["lockCard"]}>
                      <span className={s["lockIconCircle"]} aria-hidden>
                        <Lock size={19} strokeWidth={2.2} />
                      </span>
                      <strong>Locked Resource 0{i + 1}</strong>
                      <span>Unlock details shared live on Saturday</span>
                    </div>
                  </div>
                  <p className={s["srOnly"]}>
                    Locked Resource 0{i + 1}. Unlock details are shared live on Saturday.
                  </p>
                </>
              )}
            </article>
          );
        })}
      </div>
      <p className={s["srOnly"]} aria-live="polite">
        Showing {activeLocked ? `Locked Resource 0${active + 1}` : current.title} (
        {String(active + 1).padStart(2, "0")} of 0{n})
      </p>
      <div className={s["arrows"]}>
        <button type="button" aria-label="Previous resource" onClick={prev}>
          <ArrowLeft size={18} />
        </button>
        <span className={s["stackCount"]}>
          0{active + 1} / 0{n}
        </span>
        <button type="button" aria-label="Next resource" onClick={next}>
          <ArrowRight size={18} />
        </button>
      </div>
    </div>
  );
}

function Hosts() {
  const ref = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const go = (to: number) => {
    const el = ref.current;
    const card = el?.children[to];
    if (!el || !(card instanceof HTMLElement)) return;
    el.scrollTo({
      left: card.offsetLeft - (el.clientWidth - card.offsetWidth) / 2,
      behavior: "smooth",
    });
  };
  const onScroll = () => {
    const el = ref.current;
    if (!el) return;
    const middle = el.scrollLeft + el.clientWidth / 2;
    let nearest = 0;
    let best = Infinity;
    Array.from(el.children).forEach((child, i) => {
      if (!(child instanceof HTMLElement)) return;
      const distance = Math.abs(child.offsetLeft + child.offsetWidth / 2 - middle);
      if (distance < best) {
        best = distance;
        nearest = i;
      }
    });
    setIndex(nearest);
  };
  return (
    <>
      <div className={s["hosts"]} ref={ref} onScroll={onScroll}>
        {people.map((p) => (
          <article key={p.name} className={s["host"]}>
            <img
              src={p.photo}
              width={220}
              height={220}
              alt={p.name}
              loading="lazy"
              decoding="async"
            />
            <div>
              <h3>{p.name}</h3>
              <p className={s["role"]}>{p.role}</p>
              <p>{p.bio}</p>
            </div>
          </article>
        ))}
      </div>
      <div className={`${s["arrows"]} ${s["hostArrows"]}`}>
        <span aria-live="polite">
          {index + 1} / {people.length}
        </span>
        <button
          type="button"
          aria-label="Previous presenter"
          disabled={index === 0}
          onClick={() => go(index - 1)}
        >
          <ArrowLeft size={18} />
        </button>
        <button
          type="button"
          aria-label="Next presenter"
          disabled={index === people.length - 1}
          onClick={() => go(index + 1)}
        >
          <ArrowRight size={18} />
        </button>
      </div>
    </>
  );
}

function ReviewsCarousel() {
  const ref = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const held = useRef(false);
  const resumeAt = useRef(0);
  const drag = useRef<{ x: number; left: number } | null>(null);

  // Decided after mount: the server cannot read the visitor's motion setting.
  useEffect(() => {
    setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!playing || !el) return;
    let frame = 0;
    let last = performance.now();
    let pos = el.scrollLeft;
    const tick = (now: number) => {
      const dt = Math.min(now - last, 64);
      last = now;
      const cards = el.firstElementChild?.children;
      const first = cards?.[0];
      const repeat = cards?.[reviews.length];
      const period =
        first instanceof HTMLElement && repeat instanceof HTMLElement
          ? repeat.offsetLeft - first.offsetLeft
          : 0;
      if (held.current || now < resumeAt.current || period <= 0) {
        pos = el.scrollLeft;
      } else {
        pos += dt * 0.035;
        while (pos >= period) pos -= period;
        el.scrollLeft = pos;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const hold = () => {
    held.current = true;
  };
  const release = () => {
    held.current = false;
    drag.current = null;
    resumeAt.current = performance.now() + 2500;
  };
  return (
    <>
      <div
        ref={ref}
        className={s["reviewsCarousel"]}
        aria-label="Past attendee testimonials"
        onTouchStart={hold}
        onTouchEnd={release}
        onTouchCancel={release}
        onWheel={release}
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse") return;
          hold();
          drag.current = { x: e.clientX, left: e.currentTarget.scrollLeft };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          e.currentTarget.scrollLeft = drag.current.left - (e.clientX - drag.current.x);
        }}
        onPointerUp={(e) => e.pointerType === "mouse" && release()}
        onPointerCancel={(e) => e.pointerType === "mouse" && release()}
      >
        <div className={s["reviewsTrack"]}>
          {[0, 1, 2].map((copy) =>
            reviews.map((r) => (
              <article
                key={`${copy}-${r.name}`}
                className={s["reviewCard"]}
                aria-hidden={copy > 0 || undefined}
              >
                <p className={s["reviewQuote"]}>“{r.quote}”</p>
                <div className={s["reviewAuthor"]}>
                  <img
                    src={r.photo}
                    alt={copy > 0 ? "" : r.name}
                    width={44}
                    height={44}
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                  />
                  <div>
                    <strong>{r.name}</strong>
                    <span>{r.role}</span>
                  </div>
                </div>
              </article>
            )),
          )}
        </div>
      </div>
      <div className={s["reviewsControls"]}>
        <span>Swipe to read more</span>
        <button type="button" onClick={() => setPlaying((p) => !p)}>
          {playing ? <Pause size={14} /> : <Play size={14} />}
          {playing ? "Pause testimonials" : "Play testimonials"}
        </button>
      </div>
    </>
  );
}

function Registration({
  open,
  onOpenChange,
  settings,
  date,
  start,
  day2When,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  settings: PublicPaidSettings;
  date: string;
  start: string;
  day2When: string;
}) {
  const [values, setValues] = useState({
    name: "",
    countryCode: "+91",
    phone: "",
    email: "",
    background: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const requestId = useRef<string | null>(null);
  const client = useQueryClient();
  const pay = paidAction(settings) === "pay";
  const price = paidPrice(settings.ticket_price_paise);
  const join = useServerFn(joinPaidWaitlist);
  const startPay = useServerFn(payForPaidWebinar);
  const mutation = useMutation({
    mutationFn: join,
    onSuccess: () => client.invalidateQueries({ queryKey: ["paid-webinar-admin"] }),
  });
  // The payment page opens on Razorpay; the seat is confirmed only after Razorpay reports it paid.
  const payment = useMutation({
    mutationFn: startPay,
    onSuccess: (r) => window.location.assign(r.paymentUrl),
  });
  const busy = mutation.isPending || payment.isPending || payment.isSuccess;
  const failure = mutation.error ?? payment.error;
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    requestId.current ??= crypto.randomUUID();
    const parsed = paidWaitlistSchema.safeParse({
      ...values,
      track: settings.track,
      requestId: requestId.current,
    });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) next[String(issue.path[0])] = issue.message;
      setErrors(next);
      return;
    }
    setErrors({});
    if (pay) payment.mutate({ data: parsed.data });
    else mutation.mutate({ data: parsed.data });
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={s["modal"]}>
        <div className={s["modalTop"]}>
          <div className={s["modalHandle"]} aria-hidden />
          <div className={s["modalHead"]}>
            <DialogTitle className={s["modalTitle"]}>
              {mutation.isSuccess
                ? "You’re on the interest list!"
                : pay
                  ? "Reserve your seat"
                  : "Get notified when seats open"}
            </DialogTitle>
            <DialogDescription className={s["modalDesc"]}>
              {pay
                ? `Fill in your details, then pay ${price} securely with UPI, card or net banking.`
                : "Leave your details and we will notify you when registration opens. No payment is taken now."}
            </DialogDescription>
          </div>
        </div>
        {mutation.isSuccess ? (
          <div className={s["success"]}>
            <CheckCircle2 size={45} />
            <p>
              Your details are saved with Craft to Career. We will contact you when registration
              opens. This does not reserve a paid seat.
            </p>
            <button className={s["secondary"]} onClick={() => onOpenChange(false)}>
              Done
            </button>
          </div>
        ) : (
          <form className={s["modalFormWrap"]} noValidate onSubmit={submit}>
            <div className={s["modalBody"]}>
              <div className={s["modalPills"]}>
                <span className={s["pill"]}>
                  <CalendarDays size={14} />
                  {day2When || (settings.webinar_date_label ? `${date} • ${start}` : date)}
                </span>
                <span className={s["pill"]}>
                  <Users size={14} />
                  {settings.seats_left}/{settings.seat_capacity} seats left
                </span>
              </div>
              <p className={s["modalNote"]}>
                Day 2 Live Hands-On Workshop. {paidPrice(settings.ticket_price_paise)} adjusted if
                joining the cohort.
              </p>
              <div className={s["modalForm"]}>
                <div className={s["modalField"]}>
                  <label htmlFor="paid-name">Full Name</label>
                  <input
                    id="paid-name"
                    type="text"
                    placeholder="Enter your full name"
                    autoComplete="name"
                    maxLength={100}
                    value={values.name}
                    onChange={(e) => setValues({ ...values, name: e.target.value })}
                    aria-invalid={!!errors["name"]}
                    aria-describedby={errors["name"] ? "error-name" : undefined}
                  />
                  {errors["name"] && (
                    <p className={s["error"]} id="error-name">
                      {errors["name"]}
                    </p>
                  )}
                </div>
                <div className={s["modalField"]}>
                  <label htmlFor="paid-phone">WhatsApp Number</label>
                  <div className={s["phoneRow"]}>
                    <Select
                      value={values.countryCode}
                      onValueChange={(countryCode) => setValues({ ...values, countryCode })}
                    >
                      <SelectTrigger
                        id="paid-country"
                        className={s["countrySelect"]}
                        aria-label="Country code"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {paidCountryCodes.map((c) => (
                          <SelectItem value={c.code} key={c.code}>
                            {c.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <input
                      id="paid-phone"
                      type="tel"
                      inputMode="tel"
                      placeholder={values.countryCode === "+91" ? "98765 43210" : "WhatsApp number"}
                      autoComplete="tel-national"
                      maxLength={values.countryCode === "+91" ? 10 : 15}
                      value={values.phone}
                      onChange={(e) => setValues({ ...values, phone: e.target.value })}
                      aria-invalid={!!errors["phone"]}
                      aria-describedby={errors["phone"] ? "error-phone" : undefined}
                    />
                  </div>
                  {errors["phone"] && (
                    <p className={s["error"]} id="error-phone">
                      {errors["phone"]}
                    </p>
                  )}
                </div>
                <div className={s["modalField"]}>
                  <label htmlFor="paid-email">Email Address</label>
                  <input
                    id="paid-email"
                    type="email"
                    placeholder="you@example.com"
                    autoComplete="email"
                    maxLength={254}
                    value={values.email}
                    onChange={(e) => setValues({ ...values, email: e.target.value })}
                    aria-invalid={!!errors["email"]}
                    aria-describedby={errors["email"] ? "error-email" : undefined}
                  />
                  {errors["email"] && (
                    <p className={s["error"]} id="error-email">
                      {errors["email"]}
                    </p>
                  )}
                </div>
                <div className={s["modalField"]}>
                  <label htmlFor="paid-background">Current Profession / Background</label>
                  <Select
                    value={values.background}
                    onValueChange={(background) => setValues({ ...values, background })}
                  >
                    <SelectTrigger
                      id="paid-background"
                      className={s["bgSelect"]}
                      aria-invalid={!!errors["background"]}
                      aria-describedby={errors["background"] ? "error-background" : undefined}
                    >
                      <SelectValue placeholder="Choose your background" />
                    </SelectTrigger>
                    <SelectContent>
                      {paidBackgrounds.map((b) => (
                        <SelectItem value={b} key={b}>
                          {b}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors["background"] && (
                    <p className={s["error"]} id="error-background">
                      {errors["background"]}
                    </p>
                  )}
                </div>
                {failure && (
                  <p className={s["error"]} role="alert">
                    {failure.message}
                  </p>
                )}
              </div>
            </div>
            <div className={s["modalFooter"]}>
              <button type="submit" className={s["cta"]} disabled={busy}>
                <span>
                  {pay
                    ? busy
                      ? "Opening secure payment…"
                      : `Proceed to Pay ${price}`
                    : busy
                      ? "Saving your request…"
                      : "Get Notified"}
                </span>
                <span className={s["ctaIcon"]} aria-hidden>
                  <ChevronsRight size={17} />
                </span>
              </button>
              <p className={s["modalFoot"]}>
                {pay
                  ? "Your seat is confirmed after Razorpay verification. Terms, Privacy & Refund Policy apply."
                  : "We use your details only to contact you about the webinar."}
              </p>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Shown when Razorpay sends the payer back: the server asks Razorpay, the address bar is never trusted. */
function PaymentReturn({ paymentRef, track }: { paymentRef: string; track: PaidTrack }) {
  const [open, setOpen] = useState(true);
  const check = useServerFn(getPaidPaymentStatus);
  const valid = /^[0-9a-f-]{36}$/i.test(paymentRef);
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setTimedOut(true), 30000);
    return () => window.clearTimeout(timer);
  }, []);
  const query = useQuery({
    queryKey: ["paid-webinar-payment", paymentRef],
    queryFn: () => check({ data: { ref: paymentRef } }),
    enabled: valid,
    retry: false,
    refetchOnWindowFocus: false,
    refetchInterval: (q) =>
      timedOut || q.state.data?.status === "paid" || q.state.data?.status === "unpaid"
        ? false
        : 3000,
  });
  const status = query.data?.status;
  const waiting = valid && status !== "paid" && status !== "unpaid" && !timedOut && !query.isError;
  const lang = track === "tamil" ? "Tamil" : "English";
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className={s["modal"]}>
        <div className={s["modalTop"]}>
          <div className={s["modalHandle"]} aria-hidden />
          <div className={s["modalHead"]}>
            <DialogTitle className={s["modalTitle"]}>
              {status === "paid"
                ? "Your seat is confirmed!"
                : waiting
                  ? "Verifying your payment…"
                  : "Payment not confirmed yet"}
            </DialogTitle>
            <DialogDescription className={s["modalDesc"]}>
              {status === "paid"
                ? `Welcome to the Craft to Career ${lang} live webinar. A confirmation email is on its way.`
                : waiting
                  ? "This takes a few seconds. Please keep this page open."
                  : "We could not confirm a payment for this link. If money was deducted, it is safe, contact us and we will sort it out."}
            </DialogDescription>
          </div>
        </div>
        <div className={s["success"]} role="status">
          {status === "paid" ? (
            <>
              <CheckCircle2 size={45} />
              {query.data?.paymentId && <p>Payment reference: {query.data.paymentId}</p>}
              {query.data?.whatsappUrl ? (
                <a
                  className={s["cta"]}
                  href={query.data.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span>Join Paid WhatsApp Group</span>
                  <span className={s["ctaIcon"]} aria-hidden>
                    <ChevronsRight size={17} />
                  </span>
                </a>
              ) : (
                <p>We will send the WhatsApp group link to your email shortly.</p>
              )}
            </>
          ) : waiting ? (
            <p>Checking with Razorpay…</p>
          ) : (
            <>
              {query.data?.retryUrl && (
                <a className={s["cta"]} href={query.data.retryUrl}>
                  <span>Complete payment</span>
                  <span className={s["ctaIcon"]} aria-hidden>
                    <ChevronsRight size={17} />
                  </span>
                </a>
              )}
              <p>
                <button className={s["secondary"]} onClick={() => query.refetch()}>
                  Check again
                </button>
              </p>
              <p>
                <a href={SUPPORT}>Contact Craft to Career support</a>
              </p>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
