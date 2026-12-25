import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import logoAsset from "@/assets/logo-dark.svg";
import { Receipt } from "@/components/checkout/Receipt";
import { courseTitles, type CourseKey } from "@/data/course";
import { financialYear, receiptNumber, receiptTotals, referenceCode, type Receipt as ReceiptData } from "@/lib/receipt";
import { siteSettingsQuery, termsFor } from "@/lib/site";

export const Route = createFileRoute("/receipt-preview")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Sample Receipt Preview - Craft to Career" },
      { name: "description", content: "Sample Craft to Career payment receipts for the seat reservation and the balance payment." },
      { property: "og:title", content: "Sample Receipt Preview - Craft to Career" },
      { property: "og:description", content: "See how Craft to Career receipts look after each payment." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(siteSettingsQuery),
  component: ReceiptPreview,
});

type Step = "reservation" | "balance";

/** Builds a sample receipt from live course prices with the same helpers real receipts use. */
function sample(course: CourseKey, fee: number, reservation: number, dueDays: number, step: Step): ReceiptData {
  const reservedAt = new Date("2026-11-22T05:30:00Z");
  const paidAt = step === "reservation" ? reservedAt : new Date("2026-11-25T06:15:00Z");
  const amounts = [reservation, fee - reservation];
  const index = step === "reservation" ? 0 : 1;
  return {
    receiptNo: receiptNumber(1, financialYear(reservedAt), step),
    kind: step,
    paidAt: paidAt.toISOString(),
    name: "Sample Student",
    email: "student@example.com",
    whatsapp: "+91 98765 43210",
    paymentId: step === "reservation" ? "pay_SAMPLE1RESERVE" : "pay_SAMPLE2BALANCE",
    reference: referenceCode(course, reservedAt, "a1b2c3d4-0000-0000-0000-000000000000"),
    courseTitle: courseTitles[course],
    total: fee,
    ...receiptTotals(fee, amounts, index),
    balanceLinkUrl: null,
    balanceDueAt: new Date(reservedAt.getTime() + dueDays * 86_400_000).toISOString(),
  };
}

function ReceiptPreview() {
  const { data: settings } = useSuspenseQuery(siteSettingsQuery);
  const [course, setCourse] = useState<CourseKey>("uiux");
  const [step, setStep] = useState<Step>("reservation");
  const t = termsFor(settings, course);
  const r = sample(course, t.fee, t.reservation, t.balanceDueDays, step);
  const tab = (on: boolean) => `rounded-md px-3 py-1.5 text-sm font-medium transition ${on ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`;

  return (
    <div className="min-h-screen bg-secondary/40 px-5 py-8 md:px-12 print:bg-card print:p-0">
      <div className="mx-auto max-w-3xl space-y-5 print:hidden">
        <Link to="/" className="inline-block"><img src={logoAsset} alt="Craft to Career" className="h-8" /></Link>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Sample receipt preview</h1>
          <p className="mt-1 text-muted-foreground">This is what students see after paying. Details are sample data; prices and numbers follow your live settings.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <div role="tablist" aria-label="Program" className="inline-flex gap-1 rounded-lg bg-secondary p-1">
            {(Object.keys(courseTitles) as CourseKey[]).map((c) => <button key={c} role="tab" aria-selected={c === course} onClick={() => setCourse(c)} className={tab(c === course)}>{courseTitles[c]}</button>)}
          </div>
          <div role="tablist" aria-label="Payment" className="inline-flex gap-1 rounded-lg bg-secondary p-1">
            <button role="tab" aria-selected={step === "reservation"} onClick={() => setStep("reservation")} className={tab(step === "reservation")}>1. Seat reservation</button>
            <button role="tab" aria-selected={step === "balance"} onClick={() => setStep("balance")} className={tab(step === "balance")}>2. Balance payment</button>
          </div>
        </div>
      </div>
      <div className="mt-6"><Receipt r={r} issuedAt={r.paidAt} /></div>
    </div>
  );
}
