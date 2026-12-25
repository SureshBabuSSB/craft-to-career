import { useEffect, useRef, useState } from "react";
import suresh from "@/assets/suresh-babu-portrait.webp";
import nitya from "@/assets/nitya-portrait.webp";

const presenters = [
  { name: "Suresh Babu", role: "Senior UI/UX Designer", photo: suresh, bio: "Guides aspiring and working designers to move beyond copying UI tools, focusing on product thinking, practical AI-assisted UX workflows and interview-ready portfolio storytelling." },
  { name: "Nitya", role: "UX / Product Designer", photo: nitya, bio: "Works across end-to-end product design, user research and structured UX workflows, helping bridge user needs with clear, scalable digital product experiences." },
] as const;

export const PRESENTER_DELAY_MS = 5000;

export function Presenters() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [touching, setTouching] = useState(false);
  const [visible, setVisible] = useState(false);
  const [stopped, setStopped] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);
  const startX = useRef<number | null>(null);
  const go = (direction: number) => setIndex((current) => (current + direction + presenters.length) % presenters.length);
  // Rotation waits until visitors actually reach the section, so they always see Suresh first for the full delay.
  useEffect(() => {
    const node = sectionRef.current;
    if (!node || typeof IntersectionObserver === "undefined") { setVisible(true); return; }
    const observer = new IntersectionObserver(([entry]) => setVisible(!!entry?.isIntersecting), { threshold: 0.5 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!visible || stopped || paused || touching || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const interval = window.setInterval(() => setIndex((current) => (current + 1) % presenters.length), PRESENTER_DELAY_MS);
    return () => window.clearInterval(interval);
  }, [visible, stopped, paused, touching, index]);

  return (
    <section ref={sectionRef} id="mentors" aria-label="Webinar presenters" aria-roledescription="carousel" className="scroll-mt-24 bg-webinar-host py-16 text-spotlight-foreground md:py-20"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false); }}
      onTouchStart={(event) => { setTouching(true); startX.current = event.touches[0]?.clientX ?? null; }}
      onTouchEnd={(event) => { const end = event.changedTouches[0]?.clientX; if (startX.current !== null && end !== undefined && Math.abs(end - startX.current) > 40) { setStopped(true); go(end < startX.current ? 1 : -1); } startX.current = null; setTouching(false); }}
      onTouchCancel={() => { startX.current = null; setTouching(false); }}>
      <div className="container-page">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">Your hosts &amp; presenters</p>
          <h2 className="mt-3 text-3xl font-semibold md:text-4xl">Learn live from working designers</h2>
        </div>
        <div className="mt-8 flex justify-center">
          <div className="inline-flex gap-1 rounded-full border border-spotlight-foreground/15 bg-webinar-avatar p-1.5">
            {presenters.map((presenter, slide) => (
              <button key={presenter.name} type="button" aria-label={`Show ${presenter.name}`} aria-pressed={slide === index}
                onClick={() => { setStopped(true); setIndex(slide); }}
                className={`flex min-h-11 items-center gap-2 rounded-full py-1 pl-1 pr-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${slide === index ? "bg-primary text-primary-foreground" : "text-spotlight-muted hover:text-spotlight-foreground"}`}>
                <img src={presenter.photo} alt="" width={36} height={36} loading="lazy" decoding="async" className="size-9 rounded-full object-cover object-top" />
                {presenter.name}
              </button>
            ))}
          </div>
        </div>
        <div className="mx-auto mt-10 grid max-w-5xl">
          {presenters.map((presenter, slide) => (
            <article key={presenter.name} aria-hidden={slide !== index} aria-label={`${slide + 1} of 2, ${presenter.name}`} className={`col-start-1 row-start-1 grid items-center gap-8 rounded-3xl border border-spotlight-foreground/10 bg-webinar-avatar/60 p-6 text-center transition-opacity duration-700 motion-reduce:transition-none md:grid-cols-12 md:gap-12 md:p-10 md:text-left ${slide === index ? "opacity-100" : "pointer-events-none opacity-0"}`}>
              <div className="md:col-span-5">
                <div className="relative mx-auto aspect-[4/5] w-full max-w-sm overflow-hidden rounded-2xl bg-webinar-avatar shadow-2xl ring-2 ring-primary/40">
                  <img src={presenter.photo} alt={presenter.name} width={640} height={800} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                </div>
              </div>
              <div className="md:col-span-7">
                <h3 className="text-4xl font-bold tracking-tight md:text-5xl">{presenter.name}</h3>
                <p className="mt-3 inline-flex rounded-full bg-primary/15 px-4 py-1.5 text-base font-semibold text-primary">{presenter.role}</p>
                <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-spotlight-muted md:mx-0">{presenter.bio}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}