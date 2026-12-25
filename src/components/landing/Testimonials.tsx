import { Quote } from "lucide-react";
import { testimonials } from "@/data/course";
import { Reveal, Pill } from "./Reveal";

export function Testimonials() {
  return (
    <section id="testimonials" aria-labelledby="stories-title" className="pb-20 md:pb-28">
      <div className="container-page">
        <Reveal className="mx-auto max-w-2xl text-center">
          <Pill>Cohort Student Stories</Pill>
          <h2 id="stories-title" className="mt-5 text-[clamp(2rem,3.6vw,2.75rem)] font-semibold tracking-[-0.03em]">Hear From Cohort Learners</h2>
          <p className="mt-4 text-lg text-muted-foreground">Real outcomes from designers who transitioned from tool learners to structured thinkers.</p>
        </Reveal>
        <div className="mt-16 grid gap-5 md:grid-cols-3">
          {testimonials.map((t, k) => (
            <Reveal as="figure" key={t.name} delay={k * 90} className="flex flex-col rounded-2xl bg-card p-7">
              <Quote aria-hidden className="size-8 text-primary" />
              <blockquote className="mt-4 flex-1 text-lg leading-relaxed">"{t.quote}"</blockquote>
              <figcaption className="mt-6 flex items-center gap-3 border-t border-border pt-5"><img src={t.photo} alt={t.name} width={48} height={48} loading="lazy" decoding="async" className="size-12 shrink-0 rounded-full bg-secondary object-cover" /><span><span className="block font-semibold">{t.name}</span><span className="text-sm text-muted-foreground">{t.role}</span></span></figcaption>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
