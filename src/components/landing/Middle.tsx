import { useState } from "react";
import { Plus, Minus, GraduationCap, UserCheck, Lightbulb, FolderOpen, Sparkles, Compass, CheckCircle2 } from "lucide-react";
import { modules, commModules, enrollUrl } from "@/data/course";
import { SegmentedTabs } from "./SegmentedTabs";
import { Reveal, Pill, Cta } from "./Reveal";
import { CourseInvestment } from "./CourseInvestment";

export function WhyUs() {
  const items = [
    [GraduationCap, "No Degree Required", "You don't need a specific degree to start learning UI/UX design. Focus on developing the right skills and practical knowledge."],
    [UserCheck, "Learn From Industry Practitioners", "Learn from mentors who understand UI/UX and Product Design workflows."],
    [Lightbulb, "Real-World Design Thinking", "Understand how to approach problems, research users and make meaningful design decisions."],
    [FolderOpen, "Portfolio Development", "Build practical work that helps communicate your design capabilities."],
    [Sparkles, "UI/UX + AI Design", "Learn how AI can support and improve modern design workflows."],
    [Compass, "Career-Oriented Learning", "Develop the knowledge and confidence to take your next step towards a design career."],
  ] as const;
  return (
    <section className="pb-20 md:pb-28">
      <div className="container-page">
        <Reveal className="mx-auto max-w-2xl text-center">
          <Pill>Why us?</Pill>
          <h2 className="mt-5 text-[clamp(2rem,3.6vw,2.75rem)] font-semibold tracking-[-0.03em]">Why Craft to Career?</h2>
          <p className="mt-4 text-lg text-muted-foreground">Learning UI/UX is only the beginning. Learn how to apply your knowledge, develop your thinking, build your portfolio and prepare for the real design industry.</p>
        </Reveal>
        <div className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(([Icon, t, d], k) => (
            <Reveal key={t} delay={(k % 3) * 90} className="group flex flex-col gap-5 rounded-2xl bg-card p-7 transition-all duration-300 hover:-translate-y-1 hover:shadow-soft">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-secondary transition-colors duration-300 group-hover:bg-primary"><Icon className="size-5 text-primary-strong group-hover:text-primary-foreground" /></span>
              <div><h3 className="text-lg font-semibold">{t}</h3><p className="mt-2 text-muted-foreground">{d}</p></div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Curriculum() {
  const [open, setOpen] = useState<number | null>(null);
  const [tab, setTab] = useState<"uiux" | "comm">("uiux");
  return (
    <section id="curriculum" className="mx-2 rounded-[28px] bg-ink py-20 text-ink-foreground md:py-28">
      <div className="container-page">
        <Reveal className="mx-auto max-w-2xl text-center">
          <Pill>Curriculum</Pill>
          <h2 className="mt-5 text-[clamp(2rem,3.6vw,2.75rem)] font-semibold tracking-[-0.03em]">What You'll Learn in This Course</h2>
          <p className="mt-4 text-lg text-ink-foreground/70">An 8-week journey from foundations to career - Discover, Define, Design and Launch - with a real project milestone every week.</p>
        </Reveal>
        <SegmentedTabs label="Courses" className="mx-auto mt-10 w-fit" items={[["uiux", "UI/UX + AI Design"], ["comm", "Career Communication"]] as const} value={tab} onChange={(t) => { setTab(t); setOpen(null); }} />
        <div key={tab} className="tab-swap">
                <div className="mt-14 grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-6">
            {(tab === "comm" ? commModules : modules).map((m, k) => {
              const isOpen = open === k;
              const meta = [m.duration, `${m.lessons.length} topics`].filter(Boolean).join(" · ");
              return (
                <Reveal key={k} delay={k * 60} className={`rounded-xl bg-ink-soft transition-colors duration-300 ${isOpen ? "ring-1 ring-primary/60" : "hover:bg-ink-soft/80"}`}>
                  <h3>
                    <button id={`mod-h-${k}`} aria-expanded={isOpen} aria-controls={`mod-p-${k}`} onClick={() => setOpen(isOpen ? null : k)} className="flex w-full items-center gap-4 rounded-xl px-5 py-5 text-left focus-visible:outline-2 focus-visible:outline-primary">
                      <span className="flex-1"><span className="block text-lg font-medium">Module {k + 1}: {m.title}</span><span className="mt-1 block text-sm text-ink-foreground/65">{meta}</span></span>
                      {isOpen ? <Minus aria-hidden className="size-6 text-primary" /> : <Plus aria-hidden className="size-6" />}
                    </button>
                  </h3>
                  <div id={`mod-p-${k}`} role="region" aria-labelledby={`mod-h-${k}`} className={`grid transition-[grid-template-rows] duration-500 ease-out ${isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                    <div className="overflow-hidden">
                      <div className="px-5 pb-5">
                        <p className="text-ink-foreground/70">{m.description}</p>
                        {m.lessons.length > 0 ? (
                          <><ul className="mt-4 space-y-3">{m.lessons.map((l) => <li key={l} className="flex items-center gap-3"><CheckCircle2 className="size-5 fill-ink-foreground text-ink-soft" /><span className="flex-1">{l}</span></li>)}</ul>{m.milestone && <p className="mt-4 rounded-lg bg-primary/15 px-4 py-3 text-sm"><span className="font-semibold text-primary">Milestone:</span> {m.milestone}</p>}</>
                        ) : <p className="mt-3 flex items-center gap-3 text-sm text-ink-foreground/60"><CheckCircle2 className="size-5 fill-ink-foreground/40 text-ink-soft" />Lesson list will be published soon.</p>}
                      </div>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>
          <Reveal delay={120} className="scroll-mt-28 lg:col-span-6"><div id="enroll" className="scroll-mt-28" />
            {tab === "comm" ? <CourseInvestment course="comm" included={["Structured 8-week learning", "8 weekly modules", "2 mock interview rounds", "ATS resume & LinkedIn rewrite", "Case-study pitch practice", "Salary negotiation playbook", "Community support"]} /> : <CourseInvestment course="uiux" included={["Structured 8-week learning", "8 weekly modules", "150+ lessons · 30+ practical exercises", "Direct mentor critique", "Practical product work", "Case-study development", "Career direction", "Community support"]} />}
          </Reveal>
        </div>
        </div>
      </div>
    </section>
  );
}

export function Outcomes() {
  const skills = ["UI Design", "UX Research", "Wireframing", "Prototyping", "Design Systems", "Usability Evaluation", "Product Thinking", "AI-Assisted Design Workflows", "Portfolio Development", "Design Communication"];
  const half = Math.ceil(skills.length / 2);
  const rows = [skills.slice(0, half), skills.slice(half)];
  return (
    <section className="py-20 md:py-28">
      <Reveal className="container-page mx-auto max-w-2xl text-center">
        <Pill>Outcomes</Pill>
        <h2 className="mt-5 text-[clamp(2rem,3.6vw,2.75rem)] font-semibold leading-[1.1] tracking-[-0.03em]">Skills You'll Develop Throughout the Program</h2>
        <p className="mt-4 text-lg text-muted-foreground">Practical capabilities that build real career readiness - one module, one exercise at a time.</p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row"><Cta href={enrollUrl} arrow>Enroll Now</Cta><Cta href="#curriculum" variant="white">See Curriculum</Cta></div>
      </Reveal>
      <div className="mt-14 space-y-4">
        {rows.map((row, r) => (
          <div key={r} className="marquee-wrap mask-fade-x overflow-hidden">
            <ul className={`marquee gap-4 ${r === 1 ? "marquee-reverse" : ""}`}>
              {[...row, ...row, ...row, ...row].map((s, k) => <li key={k} aria-hidden={k >= row.length} className="shrink-0 rounded-xl bg-card px-6 py-4 text-lg font-semibold"><span className="mr-3 inline-block size-2 rounded-full bg-primary align-middle" />{s}</li>)}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
