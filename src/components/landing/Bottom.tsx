import { useState } from "react";
import { Plus, Minus, PenTool, Layers, Sparkles, Search, Target, BriefcaseBusiness, Users } from "lucide-react";
import hepto from "@/assets/hepto.webp";
import hitasoft from "@/assets/hitasoft.webp";
import shinewoods from "@/assets/shinewoods.webp";
import vayalVimaani from "@/assets/vayal-vimaani.webp";
import logo from "@/assets/logo.svg";
import { SocialLinks } from "@/components/site/SocialLinks";
import liveCourseSession from "@/assets/live-video-course-session.webp";
import narenFooter from "@/assets/naren-footer-face.webp";
import srideviFooter from "@/assets/sridevi-footer-face.webp";
import { mentors, enrollUrl } from "@/data/course";
import { SegmentedTabs } from "./SegmentedTabs";
import { Reveal, Portrait, Cta, Pill } from "./Reveal";
import { BookCallCta } from "./BookCall";
import { reservationTerms } from "@/lib/site";
import { useHomeSettings } from "@/lib/use-home-settings";

export function Mentors() {
  const [i, setI] = useState(0);
  const m = mentors[i] ?? mentors[0];
  if (!m) return null;
  return (
    <section id="mentors" className="mx-2 rounded-[28px] bg-ink py-20 text-ink-foreground md:py-24">
      <div className="container-page">
        <Reveal className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <div><Pill>Mentors</Pill><h2 className="mt-5 text-[clamp(2rem,3.6vw,2.75rem)] font-semibold tracking-[-0.03em]">Meet Your Mentors</h2><p className="mt-3 max-w-xl text-lg text-ink-foreground/70">Learn from designers who bring different perspectives across UI, UX and Product Design.</p></div>
          <SegmentedTabs label="Choose mentor" controls="mentor-panel" items={mentors.map((x, k) => [String(k), x.name] as const)} value={String(i)} onChange={(v) => setI(Number(v))} />
        </Reveal>
        <div id="mentor-panel" role="tabpanel" key={m.name} className="tab-swap mt-12 grid items-center gap-10 lg:grid-cols-2">
          <Reveal className="group aspect-[4/4.4] overflow-hidden rounded-2xl"><div className="h-full transition-transform duration-1000 group-hover:scale-105"><Portrait name={m.name} initials={m.initials} photo={m.photo} /></div></Reveal>
          <Reveal delay={120}>
            {i === 0 ? <>
              <h3 className="text-3xl font-semibold md:text-4xl">Meet Suresh Babu</h3>
              <p className="mt-5 text-lg leading-relaxed text-ink-foreground/80">Suresh Babu is a Senior UI/UX &amp; Product Designer with 6+ years of industry experience building scalable design systems, intuitive web and mobile products, and AI-assisted design workflows.</p>
              <p className="mt-4 leading-relaxed text-ink-foreground/70">Through Craft to Career, he mentors aspiring and working designers to move beyond copying UI tools - focusing on real-world UX problem solving, structured portfolio storytelling, and interview readiness.</p>
              <ul className="mt-7 space-y-5">
                {[[BriefcaseBusiness, "Senior UI/UX & AI Workflow Lead • 6+ Yrs Experience"], [Users, "20+ Designers Mentored"], [Layers, "2 Career-Focused Programs (UI/UX + AI & Career Communication)"]].map(([Icon, text]) => {
                  const StatIcon = Icon as typeof Layers;
                  return <li key={String(text)} className="flex items-start gap-3"><StatIcon aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" /><span>{String(text)}</span></li>;
                })}
              </ul>
              <div className="mt-7 border-t border-ink-foreground/15 pt-6">
                <p className="text-xs font-medium uppercase text-ink-foreground/50">Companies &amp; Products Worked With</p>
                <ul className="mt-5 flex flex-wrap items-center gap-x-8 gap-y-5">{[["Hepto", hepto], ["Hitasoft", hitasoft], ["ShineWoods", shinewoods], ["Vayal Vimaani", vayalVimaani]].map(([name, url]) => <li key={name} className="flex h-8 items-center"><img src={url} alt={name} loading="lazy" className="mentor-company-logo h-8 w-auto max-w-28 object-contain" /></li>)}</ul>
              </div>
            </> : <><h3 className="text-[clamp(1.75rem,3vw,2.5rem)] font-semibold tracking-[-0.02em]">Meet {m.name}</h3>
            <p className="mt-2 text-lg font-medium text-primary">{m.role}</p>
            <p className="mt-5 text-lg leading-relaxed text-ink-foreground/80">{m.intro}</p>
            <p className="mt-4 leading-relaxed text-ink-foreground/70">Focus: {m.focus}.</p>
            <div className="mt-10 border-t border-ink-foreground/10 pt-6">
              <p className="text-xs uppercase tracking-[0.18em] text-ink-foreground/50">Expertise</p>
              <ul className="mt-4 flex flex-wrap gap-2">{m.expertise.map((e) => <li key={e} className="rounded-lg border border-ink-foreground/15 px-4 py-2 text-sm">{e}</li>)}</ul>
            </div>
            </>}
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function MockWindow({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-56 items-end justify-center overflow-hidden rounded-xl bg-ink px-6 pt-6">
      <div className="h-full w-full rounded-t-xl bg-card p-3 transition-transform duration-500 group-hover:-translate-y-1.5">
        <div className="flex gap-1.5"><span className="size-2.5 rounded-full bg-destructive" /><span className="size-2.5 rounded-full bg-primary" /><span className="size-2.5 rounded-full bg-chart-2" /></div>
        <div className="mt-3">{children}</div>
      </div>
    </div>
  );
}

export function EnrollCTA() {
  const cards = [
    { t: "Live Video Courses", d: "Learn through guided video-based learning.", mock: (
      <div className="h-36 overflow-hidden rounded-lg bg-ink"><img src={liveCourseSession} alt="Live Craft to Career design class with a shared Figma project and participants" className="h-full w-full object-cover object-center" loading="lazy" /></div>) },
    { t: "Zero to Hero Learning Journey", d: "Start with foundational concepts and progressively develop practical design skills.", mock: (
      <div className="space-y-2.5">{["Foundations", "Practice", "Projects", "Portfolio"].map((s, k) => <div key={s} className="flex items-center gap-2"><span className={`h-2 rounded-full ${k < 3 ? "bg-primary" : "bg-secondary"}`} style={{ width: `${30 + k * 18}%` }} /><span className="text-[11px] text-muted-foreground">{s}</span></div>)}</div>) },
    { t: "Thriving Design Community", d: "Connect with other aspiring designers, discuss challenges and share learning progress.", mock: (
      <div className="space-y-3">
        <div className="flex gap-2"><span className="size-6 shrink-0 rounded-full bg-primary" /><div><p className="text-xs font-semibold">Learner</p><p className="text-[11px] text-muted-foreground">Can someone review my wireframes?</p></div></div>
        <div className="flex gap-2"><span className="size-6 shrink-0 rounded-full bg-ink" /><div><p className="text-xs font-semibold">Mentor</p><p className="text-[11px] text-muted-foreground">Sure - share the link, let's discuss!</p></div></div>
      </div>) },
  ];
  const stats = [["6", "modules"], ["150+", "lessons"], ["30+", "exercises"], ["8 weeks", "access"]];
  return (
    <section id="program" className="py-20 md:py-28">
      <div className="container-page">
        <Reveal className="mx-auto max-w-2xl text-center">
          <h2 className="text-[clamp(2rem,3.6vw,2.75rem)] font-semibold leading-[1.1] tracking-[-0.03em]">Book a Call and Plan Your UI/UX Design Career</h2>
          <p className="mt-4 text-lg text-muted-foreground">Talk to a mentor about your background and goals, and find out how the program can help you take your next step in UI/UX and Product Design.</p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row"><BookCallCta /><Cta href="#curriculum" variant="white">View Curriculum</Cta></div>
        </Reveal>
        <div className="mt-14 grid gap-4 md:grid-cols-3">
          {cards.map((c, k) => (
            <Reveal key={c.t} delay={k * 100} className="group rounded-2xl bg-card p-2 transition-shadow duration-300 hover:shadow-soft">
              <MockWindow>{c.mock}</MockWindow>
              <div className="p-4"><h3 className="text-lg font-semibold">{c.t}</h3><p className="mt-2 text-muted-foreground">{c.d}</p></div>
            </Reveal>
          ))}
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {stats.map(([v, l], k) => (
            <Reveal key={l} delay={k * 80} className="rounded-2xl bg-card p-6"><dt className="sr-only">{l}</dt><dd><span className="block text-4xl font-semibold tracking-tight">{v}</span><span className="mt-2 block text-muted-foreground">{l}</span></dd></Reveal>
          ))}
        </dl>
      </div>
    </section>
  );
}

const faqs = [
  ["Who is this 8-week program built for?", "Students, working designers and career switchers who want to move beyond tools and build real UI/UX and product design thinking. No design degree or prior UX experience is needed."],
  ["How are the live sessions and Figma mentor critiques conducted?", "Each week includes live online sessions with your mentors, plus Figma reviews where mentors give direct feedback on your exercises and projects."],
  ["Will I graduate with real, interview-ready portfolio case studies?", "Yes. Through 30+ exercises and guided projects, you build case studies that show your process, decisions and outcomes, and learn how to present them."],
  ["How is AI integrated into the UI/UX design process?", "You learn practical AI-assisted workflows for research, ideation, exploration and documentation, while keeping design judgement and user needs at the centre."],
] as const;

export function FAQ() {
  const [open, setOpen] = useState<number | null>(null);
  const settings = useHomeSettings();
  const terms = settings ? reservationTerms(settings, "uiux") : null;
  const rupees = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;
  // The fee answer appears once published prices arrive; it never shows a guessed fee.
  const items: (readonly [string, string])[] = terms ? [...faqs, [
    `What is the program fee (${rupees(terms.fee)}) and how does seat reservation work?`,
    `The full program fee is ${rupees(terms.fee)}. You reserve your seat by paying ${rupees(terms.reservation)} now, and the remaining balance is due within ${terms.balanceDueDays} days through a secure payment link.`,
  ] as const] : [...faqs];
  return (
    <section id="faqs" className="pb-20 md:pb-28">
      <div className="container-page">
        <Reveal className="mx-auto max-w-2xl text-center">
          <h2 className="text-[clamp(2rem,3.6vw,2.75rem)] font-semibold tracking-[-0.03em]">Frequently Asked Questions</h2>
          <p className="mt-4 text-lg text-muted-foreground">Everything you need to know about the UI/UX + AI Design Course before you start.</p>
        </Reveal>
        <div className="mx-auto mt-14 max-w-3xl space-y-3">
          {items.map(([q, a], k) => {
            const isOpen = open === k;
            return (
              <div key={q} className={`rounded-xl bg-card px-5 transition-shadow duration-300 ${isOpen ? "shadow-soft ring-1 ring-primary/40" : "hover:shadow-soft"}`}>
                <h3><button id={`faq-h-${k}`} aria-expanded={isOpen} aria-controls={`faq-p-${k}`} onClick={() => setOpen(isOpen ? null : k)} className="flex w-full items-center gap-4 py-5 text-left font-semibold transition-colors hover:text-primary-strong focus-visible:outline-2 focus-visible:outline-primary">
                  <span className="flex-1">{q}</span><span className={`flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors ${isOpen ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>{isOpen ? <Minus aria-hidden className="size-4" /> : <Plus aria-hidden className="size-4" />}</span>
                </button></h3>
                <div id={`faq-p-${k}`} role="region" aria-labelledby={`faq-h-${k}`} className={`grid transition-[grid-template-rows] duration-500 ease-out ${isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                  <div className="overflow-hidden"><p className="pb-5 text-muted-foreground">{a}</p></div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function FinalCTA() {
  const bubbles = [
    { Icon: PenTool, pos: "left-[6%] top-[12%] size-14" }, { Icon: Layers, pos: "right-[8%] top-[8%] size-12" },
    { Icon: Sparkles, pos: "left-[44%] top-[4%] size-12 max-sm:hidden" }, { Icon: Search, pos: "right-[4%] bottom-[18%] size-14 max-sm:hidden" },
    { Icon: Target, pos: "left-[2%] bottom-[10%] size-12" },
  ];
  return (
    <section className="mx-2 overflow-hidden rounded-[28px] bg-primary text-primary-foreground">
      <div className="container-page grid items-center gap-10 py-16 md:py-20 lg:grid-cols-2">
        <Reveal>
          <h2 className="text-[clamp(2rem,3.6vw,2.75rem)] font-semibold leading-[1.1] tracking-[-0.03em]">Start Your UI/UX Design Journey Today!</h2>
          <p className="mt-4 text-lg">Learn. Practice. Build. Move forward.</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row"><BookCallCta variant="white" /><Cta href={enrollUrl} variant="white">Enroll Now</Cta></div>
        </Reveal>
        <div className="relative h-80" aria-hidden>
          <span className="absolute -right-24 -top-24 size-96 rounded-full border-[28px] border-ink/10" />
          <span className="absolute left-[18%] top-[30%] size-56 rounded-full border-[20px] border-ink/10" />
          {[{ name: "Naren", photo: narenFooter }, { name: "Sridevi", photo: srideviFooter }].map((student, k) => <div key={student.name} className={`float-y absolute size-32 overflow-hidden rounded-full ring-4 ring-card sm:size-36 ${k === 0 ? "left-[24%] top-[4%] sm:left-[22%] sm:top-[18%]" : "right-[10%] top-[46%] sm:right-[22%] sm:top-[42%]"}`} style={{ animationDelay: `${k * 1.5}s` }}><img src={student.photo} alt={student.name} className="h-full w-full object-cover object-center" loading="lazy" /></div>)}
          {bubbles.map(({ Icon, pos }, k) => <span key={k} className={`float-y absolute flex items-center justify-center rounded-full bg-card ${pos}`} style={{ animationDelay: `${k * 0.8}s` }}><Icon className="size-5 text-primary-strong" /></span>)}
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="mx-2 mb-2 mt-2 rounded-[28px] bg-ink py-16 text-ink-foreground">
      <div className="container-page grid gap-10 md:grid-cols-12">
        <div className="md:col-span-6">
          <img src={logo} alt="Craft to Career" className="h-14 w-auto" />
          <p className="mt-5 max-w-sm text-ink-foreground/70">Craft to Career helps aspiring designers develop practical skills, build stronger portfolios and move towards meaningful design careers.</p>
          <SocialLinks />
        </div>
        <nav aria-label="Footer" className="md:col-span-3">
          <p className="text-ink-foreground/50">Links</p>
          <ul className="mt-4 space-y-3">{[["Overview", "overview"], ["Curriculum", "curriculum"], ["Mentors", "mentors"], ["Program", "program"], ["Testimonials", "testimonials"], ["FAQs", "faqs"]].map(([l, id]) => <li key={id}><a href={`#${id}`} className="transition-colors hover:text-primary">{l}</a></li>)}</ul>
        </nav>
        <div className="md:col-span-3">
          <p className="text-ink-foreground/50">Course</p>
          <ul className="mt-4 space-y-3"><li>UI/UX + AI Design Course</li><li>8 modules · 150+ lessons</li><li>30+ exercises</li><li>8 weeks access</li><li>Learning community</li></ul>
        </div>
      </div>
      <div className="container-page mt-12 border-t border-ink-foreground/10 pt-6 text-sm text-ink-foreground/55">© {new Date().getFullYear()} Craft to Career. All rights reserved.</div>
    </footer>
  );
}
