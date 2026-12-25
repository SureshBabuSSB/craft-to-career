import { AnnouncementBanner } from "@/components/site/AnnouncementBanner";
import { useCallback, useEffect, useRef, useState } from "react";
import { Menu, X, Video, PenTool, FolderKanban, CheckCircle2, BookOpen, Sparkles, Users, Layers, ClipboardList, CalendarClock, MessagesSquare } from "lucide-react";
import logoDark from "@/assets/logo-dark.svg";
import learningImg from "@/assets/learning.webp";
import { students } from "@/data/course";
import { Reveal, Portrait, Cta } from "./Reveal";
import { BookCallCta } from "./BookCall";

const links = [["Overview", "overview"], ["Curriculum", "curriculum"], ["Mentors", "mentors"], ["Program", "program"], ["Testimonials", "testimonials"], ["FAQs", "faqs"]] as const;

export function Navbar() {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState("");
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 20);
      let cur = "";
      for (const [, id] of links) { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top < 220) cur = id; }
      setActive(cur);
    };
    onScroll(); window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 md:px-6 md:pt-4">
      <AnnouncementBanner />
      <nav aria-label="Main" className={`mx-auto flex max-w-[1200px] items-center justify-between rounded-xl bg-card py-2 pl-4 pr-2 transition-shadow duration-500 ${scrolled ? "shadow-soft" : ""}`}>
        <a href="#top" aria-label="Craft to Career home" className="flex items-center rounded-md focus-visible:outline-2 focus-visible:outline-primary">
          <img src={logoDark} alt="Craft to Career" className="h-8 w-auto sm:h-10" />
        </a>
        <ul className="hidden items-center gap-1 lg:flex">
          {links.map(([l, id]) => (
            <li key={id}>
              <a href={`#${id}`} aria-current={active === id ? "true" : undefined} className="relative block px-3.5 py-3 text-[15px] text-foreground transition-colors hover:text-primary-strong focus-visible:outline-2 focus-visible:outline-primary">
                {l}<span className={`absolute inset-x-3.5 bottom-1.5 h-[2px] origin-left rounded bg-primary transition-transform duration-300 ${active === id ? "scale-x-100" : "scale-x-0"}`} />
              </a>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-2">
          <BookCallCta className="hidden md:inline-flex" />
          <button aria-expanded={open} aria-controls="mobile-nav" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)} className="flex size-11 items-center justify-center rounded-lg bg-secondary sm:size-12 lg:hidden">{open ? <X className="size-5" /> : <Menu className="size-5" />}</button>
        </div>
      </nav>
      <div id="mobile-nav" className={`mx-auto mt-2 max-w-[1200px] overflow-hidden rounded-xl bg-card shadow-soft transition-all duration-500 lg:hidden ${open ? "max-h-[520px] opacity-100" : "pointer-events-none max-h-0 opacity-0"}`}>
        <ul className="p-2">
          {links.map(([l, id]) => <li key={id}><a onClick={() => setOpen(false)} href={`#${id}`} className="block rounded-lg px-4 py-3.5 text-base font-medium hover:bg-secondary">{l}</a></li>)}
          <li className="p-2"><BookCallCta className="w-full" onClick={() => setOpen(false)} /></li>
        </ul>
      </div>
    </header>
  );
}

const REPEAT = 9;
function StudentCarousel() {
  const n = students.length;
  const mid = n * 4;
  const [idx, setIdx] = useState(mid);
  const [animate, setAnimate] = useState(true);
  const [paused, setPaused] = useState(false);
  const startX = useRef<number | null>(null);
  const items = Array.from({ length: n * REPEAT }, (_, k) => students[k % n]!);
  const go = useCallback((d: number) => { setAnimate(true); setIdx((p) => p + d); }, []);
  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => go(1), 4500);
    return () => clearInterval(t);
  }, [paused, go]);
  const onEnd = () => {
    if (idx < n * 2 || idx > n * (REPEAT - 2)) {
      setAnimate(false); setIdx(mid + (idx % n));
      requestAnimationFrame(() => requestAnimationFrame(() => setAnimate(true)));
    }
  };
  const activeStudent = idx % n;
  return (
    <div aria-roledescription="carousel" aria-label="Our students" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
      onTouchStart={(e) => (startX.current = e.touches[0]?.clientX ?? 0)}
      onTouchEnd={(e) => { if (startX.current == null) return; const dx = (e.changedTouches[0]?.clientX ?? 0) - startX.current; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); startX.current = null; }}>
      <div className="overflow-hidden">
        <div onTransitionEnd={onEnd} className={`flex gap-3 ${animate ? "transition-transform duration-[900ms] ease-[cubic-bezier(.65,0,.25,1)]" : ""}`} style={{ transform: `translateX(calc(${-(idx - 1)} * (44% + 12px)))` }}>
          {items.map((m, k) => {
            const isActive = k === idx;
            return (
              <figure key={k} aria-hidden={!isActive} className={`relative h-[380px] shrink-0 basis-[44%] overflow-hidden rounded-2xl transition-opacity duration-700 sm:h-[460px] ${isActive ? "opacity-100" : "opacity-30"}`}>
                <Portrait name={m.name} initials={m.initials} photo={m.photo} />
                <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink via-ink/60 to-transparent px-5 pb-5 pt-16">
                  <p className="flex items-center gap-2 text-lg font-medium text-ink-foreground">{m.name}<span className="size-2 rounded-full bg-primary" /></p>
                  <p className="text-sm text-ink-foreground/75">{m.role}</p>
                  <p className="text-sm text-ink-foreground/60">{m.company}</p>
                </figcaption>
              </figure>
            );
          })}
        </div>
      </div>
      <p className="sr-only" aria-live="polite">Showing {students[activeStudent]!.name}</p>
      <div className="mt-5 flex items-center justify-between">
        <div className="flex gap-1">
          {students.map((m, k) => <button key={m.name} aria-label={`Show ${m.name}`} aria-current={activeStudent === k} onClick={() => go(((k - activeStudent) + n) % n || 0)} className="flex h-11 items-center px-1"><span className={`block h-1.5 rounded-full transition-all duration-500 ${activeStudent === k ? "w-8 bg-primary" : "w-3 bg-ink-foreground/30"}`} /></button>)}
        </div>
        <div className="flex gap-2">
          <button aria-label="Previous student" onClick={() => go(-1)} className="flex size-11 items-center justify-center rounded-lg border border-ink-foreground/20 text-ink-foreground transition-colors hover:bg-ink-foreground/10">‹</button>
          <button aria-label="Next student" onClick={() => go(1)} className="flex size-11 items-center justify-center rounded-lg border border-ink-foreground/20 text-ink-foreground transition-colors hover:bg-ink-foreground/10">›</button>
        </div>
      </div>
    </div>
  );
}

const glance = [[Layers, "8 Modules"], [BookOpen, "150+ Lessons"], [ClipboardList, "30+ Exercises"], [Video, "Live Video Learning"], [CalendarClock, "8 Weeks Access"], [MessagesSquare, "Learning Community"], [Sparkles, "AI Design Workflows"]] as const;

export function Hero() {
  return (
    <section id="top" className="overflow-hidden bg-ink pt-40 text-ink-foreground md:pt-44">
      <div className="container-page grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <div className="hero-in"><span className="inline-flex items-center gap-2 rounded-full border border-ink-foreground/20 bg-ink-soft py-1 pl-1 pr-4 text-sm"><span className="rounded-full bg-primary px-2.5 py-0.5 text-primary-foreground">New</span>UI/UX + AI Design Program</span></div>
          <div className="hero-in" style={{ "--d": "80ms" } as React.CSSProperties}><h1 className="mt-6 text-[clamp(2.5rem,5vw,4rem)] font-semibold leading-[1.05] tracking-[-0.035em]">Master UI/UX Design From Scratch.</h1></div>
          <div className="hero-in" style={{ "--d": "160ms" } as React.CSSProperties}><p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-foreground/80">Move beyond copying UI tools. Master real-world UX thinking, AI-assisted workflows, and portfolio storytelling with direct mentor feedback.</p></div>
          <div className="hero-in mt-8 flex flex-col gap-3 sm:flex-row" style={{ "--d": "240ms" } as React.CSSProperties}>
            <BookCallCta className="w-full rounded-xl sm:w-auto">Book a Call</BookCallCta>
            <Cta href="#curriculum" variant="white" className="w-full rounded-xl sm:w-auto">Explore Curriculum</Cta>
          </div>
          <div className="hero-in" style={{ "--d": "320ms" } as React.CSSProperties}><ul className="mt-10 flex flex-wrap gap-x-6 gap-y-3 text-sm uppercase tracking-wide">
            <li className="flex items-center gap-2"><PenTool className="size-4 text-primary" />Practical Learning</li>
            <li className="flex items-center gap-2"><Video className="size-4 text-primary" />Live Mentorship</li>
            <li className="flex items-center gap-2"><FolderKanban className="size-4 text-primary" />Real-World Projects</li>
          </ul></div>
        </div>
        <div className="hero-in min-w-0 lg:col-span-6" style={{ "--d": "200ms" } as React.CSSProperties}><StudentCarousel /></div>
      </div>
      <div className="container-page mt-16 pb-12">
        <p className="text-xs uppercase tracking-[0.18em] text-ink-foreground/50">Program at a glance</p>
        <div className="marquee-wrap mask-fade-x mt-6 overflow-hidden">
          <ul className="marquee gap-14">
            {[...glance, ...glance].map(([Icon, t], k) => <li key={k} aria-hidden={k >= glance.length} className="flex shrink-0 items-center gap-3 text-xl font-semibold text-ink-foreground/90"><Icon className="size-6 text-primary" />{t}</li>)}
          </ul>
        </div>
      </div>
    </section>
  );
}

export function LearningExperience() {
  const features = [
    [PenTool, "Practical Learning", "Understand design through practical application rather than passive tutorial consumption."],
    [FolderKanban, "Hands-on Projects", "Apply what you learn through exercises and design assignments."],
    [Sparkles, "AI-Powered Workflows", "Understand how AI can support research, ideation, exploration and design workflows."],
    [Users, "Dedicated Mentorship", "Learn through guidance, feedback and practical design discussions."],
  ] as const;
  const checks = ["Build the thinking behind real UI/UX decisions, not just tool skills.", "Practise through 30+ exercises across eight modules.", "Explore AI-supported research, ideation and design workflows.", "Get guidance and feedback from practising mentors."];
  return (
    <section id="overview" className="py-20 md:py-28">
      <div className="container-page grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <Reveal><h2 className="text-[clamp(2rem,3.6vw,2.75rem)] font-semibold leading-[1.1] tracking-[-0.03em]">The Only Design Course You Need to Move Beyond Learning Tools.</h2></Reveal>
          <ul className="mt-10 space-y-5">
            {checks.map((c, k) => <Reveal as="li" key={c} delay={k * 70} className="flex gap-3"><CheckCircle2 className="mt-0.5 size-5 shrink-0 fill-ink text-card" />{c}</Reveal>)}
          </ul>
        </div>
        <Reveal delay={100} className="group overflow-hidden rounded-2xl lg:col-span-4">
          <img src={learningImg} alt="Design student sketching wireframes beside a laptop" width={900} height={1125} loading="lazy" decoding="async" className="h-full max-h-[640px] w-full object-cover transition-transform duration-1000 group-hover:scale-105" />
        </Reveal>
        <div className="space-y-9 lg:col-span-4">
          {features.map(([Icon, t, d], k) => (
            <Reveal key={t} delay={k * 90} className="group flex items-start gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-card transition-transform duration-300 group-hover:-translate-y-1"><Icon className="size-5 text-foreground" /></span>
              <div className="min-w-0 pt-2">
                <h3 className="text-[22px] font-semibold leading-tight">{t}</h3>
                <p className="mt-2 text-base leading-relaxed text-muted-foreground md:text-[17px]">{d}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
