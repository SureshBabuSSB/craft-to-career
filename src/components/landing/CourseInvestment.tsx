import { CheckCircle2, Tag } from "lucide-react";
import { courseInvestments, mentors } from "@/data/course";
import { termsFor } from "@/lib/site";
import { useHomeSettings } from "@/lib/use-home-settings";
import { Cta, Portrait } from "./Reveal";

const rupees = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;

export function CourseInvestment({ course, included }: { course: keyof typeof courseInvestments; included: string[] }) {
  const settings = useHomeSettings();
  const title = course === "uiux" ? "UI/UX + AI Design Course" : "Career Communication";
  if (!settings) return <aside aria-label={`${title} investment`} aria-busy="true" className="sticky top-28 rounded-2xl bg-card p-2"><div className="h-48 animate-pulse rounded-xl bg-primary/70" /><div className="mt-2 h-24 animate-pulse rounded-xl bg-secondary" /><div className="h-72" /></aside>;
  const terms = termsFor(settings, course);
  return (
    <aside aria-label={`${title} investment`} className="sticky top-28 rounded-2xl bg-card p-2 text-foreground">
      <div className="rounded-xl bg-primary p-6 text-primary-foreground">
        <p className="text-lg font-medium">Program investment · 8 Weeks</p>
        <p className="mt-5 text-sm">Program value <s>{rupees(terms.value)}</s></p>
        <p className="mt-2 text-6xl font-semibold tracking-tight">{rupees(terms.fee)}</p>
        <p className="mt-3 text-sm">Special cohort fee</p>
      </div>
      {terms.note && (
        <p className="mx-2 mt-3 flex items-start gap-2 text-sm font-medium text-foreground"><Tag aria-hidden className="mt-0.5 size-4 shrink-0 text-primary-strong" />{terms.note}</p>
      )}
      <div className="mt-2 rounded-xl bg-secondary p-6">
        <h3 className="text-xl font-semibold">{title}</h3>
        {course === "uiux" && <div className="mt-4 flex items-center gap-3"><div className="flex -space-x-2">{mentors.map((m) => <div key={m.name} className="size-9 overflow-hidden rounded-full ring-2 ring-secondary"><Portrait name={m.name} initials={m.initials} photo={m.photo} /></div>)}</div><span className="text-sm text-muted-foreground">With {mentors.map((m) => m.name).join(" & ")}</span></div>}
      </div>
      <div className="px-4 pb-4 pt-6">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">What's included</p>
        <ul className="mt-4 space-y-3">{included.map((item) => <li key={item} className="flex items-center gap-3"><CheckCircle2 className="size-5 shrink-0 fill-primary text-card" /><span>{item}</span></li>)}</ul>
        <div className="mt-6 space-y-3">
          <Cta href={`/checkout?course=${course}`} arrow className="w-full rounded-xl">Enroll Now</Cta>
          <p className="text-center text-xs leading-relaxed text-muted-foreground">Start with a {rupees(terms.reservation)} seat reservation. Pay the balance within {terms.balanceDueDays} days.</p>
          {terms.curriculumPdf && <Cta href={terms.curriculumPdf} newTab variant="white" className="w-full border border-border">Explore Full Curriculum</Cta>}
        </div>
        {course === "comm" && <p className="mt-3 text-center text-xs text-muted-foreground">Provisional cohort access · Transparent reservation terms</p>}
      </div>
    </aside>
  );
}
