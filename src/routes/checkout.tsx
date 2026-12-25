import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Clock, Lock, Tag } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { checkCoupon, startEnrollment } from "@/lib/enroll.functions";
import logoAsset from "@/assets/logo-dark.svg";
import { checkoutSummary, courseTitles, type CourseKey } from "@/data/course";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { siteSettingsQuery, termsFor } from "@/lib/site";
import { PolicyDialog, policyTitle, type PolicyKey } from "@/components/PolicyDialog";
import { Toaster } from "@/components/ui/sonner";
import { confirmPayment } from "@/lib/payments.functions";
import { Receipt } from "@/components/checkout/Receipt";
import { Button } from "@/components/ui/button";
import { startsLikeFormula } from "@/lib/safe-values";

const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const courseInfo: Record<CourseKey, string> = {
  uiux: "8 weekly modules from UX foundations to portfolio and career preparation, with mentor critique and practical product work.",
  comm: "8 weeks of practice presenting design decisions, telling case-study stories and communicating clearly in interviews.",
};

export const Route = createFileRoute("/checkout")({
  staticData: { sitemap: false },
  validateSearch: (s: Record<string, unknown>): { course?: CourseKey } & Partial<Record<RzpParam, string>> => ({
    ...(s["course"] === "comm" || s["course"] === "uiux" ? { course: s["course"] } : {}),
    ...Object.fromEntries(rzpParams.filter((k) => typeof s[k] === "string").map((k) => [k, s[k] as string])),
  }),
  head: () => ({
    meta: [
      { title: "Reserve Your Seat - Craft to Career Checkout" },
      { name: "description", content: "Choose your Craft to Career program, apply your webinar code and reserve your cohort seat." },
      { property: "og:title", content: "Reserve Your Seat - Craft to Career" },
      { property: "og:description", content: "Reserve your Craft to Career cohort seat and pay the rest within 7 days." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loaderDeps: ({ search }) => ({ paymentReturn: Boolean(search.razorpay_payment_link_status && search.razorpay_payment_id && search.razorpay_payment_link_id && search.razorpay_signature) }),
  loader: ({ context, deps }) => deps.paymentReturn ? null : context.queryClient.ensureQueryData(siteSettingsQuery),
  component: Checkout,
});

const rzpParams = ["razorpay_payment_id", "razorpay_payment_link_id", "razorpay_payment_link_reference_id", "razorpay_payment_link_status", "razorpay_signature"] as const;
type RzpParam = (typeof rzpParams)[number];

const field = "h-11 w-full rounded-md border border-border bg-card px-3 text-sm outline-none transition placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/20";

function Checkout() {
  const search = Route.useSearch();
  if (search.razorpay_payment_link_status && search.razorpay_payment_id && search.razorpay_payment_link_id && search.razorpay_signature) {
    return <PaymentResult p={{ linkId: search.razorpay_payment_link_id, paymentId: search.razorpay_payment_id, referenceId: search.razorpay_payment_link_reference_id ?? "", status: search.razorpay_payment_link_status, signature: search.razorpay_signature }} />;
  }
  return <CheckoutForm />;
}

function CheckoutForm() {
  const search = Route.useSearch();
  const [course, setCourse] = useState<CourseKey>(search.course ?? "uiux");
  const [code, setCode] = useState("");
  const [discount, setDiscount] = useState(0);
  const [checking, setChecking] = useState(false);
  const [codeError, setCodeError] = useState("");
  const [policy, setPolicy] = useState<PolicyKey | null>(null);
  const [info, setInfo] = useState({ email: "", name: "", phone: "" });
  const [paying, setPaying] = useState(false);
  const [option, setOption] = useState<"reservation" | "full">("reservation");
  const enroll = useServerFn(startEnrollment);
  const couponCheck = useServerFn(checkCoupon);
  const { data: settings } = useSuspenseQuery(siteSettingsQuery);
  const terms = termsFor(settings, course);
  const sum = checkoutSummary(terms, discount, option);
  const reserveSum = checkoutSummary(terms, discount);
  const full = option === "full";

  const pay = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = info.phone.replace(/\D/g, "").slice(-10);
    if (digits.length !== 10) { toast.error("Please enter a 10-digit mobile number."); return; }
    if (startsLikeFormula(info.name.trim()) || startsLikeFormula(info.email.trim())) { toast.error("Please check your name and email."); return; }
    setPaying(true);
    try {
      const res = await enroll({ data: { course, name: info.name, email: info.email, phone: digits, code: sum.couponApplied ? code.trim() : undefined, paymentOption: option } });
      if (res.ok) { window.location.href = res.url; return; }
      toast.error(res.error);
    } catch { toast.error("Please check your details and try again."); }
    setPaying(false);
  };

  const pick = (c: CourseKey) => { setCourse(c); setDiscount(0); setCode(""); setCodeError(""); };
  const apply = async () => {
    if (!code.trim()) return;
    setChecking(true);
    const row = await couponCheck({ data: { code: code.trim(), course } }).catch(() => null);
    setChecking(false);
    if (!row) { setDiscount(0); setCodeError("Couldn't check the code. Please try again."); return; }
    if (row.reason === "ok") { setDiscount(row.discount); setCodeError(""); return; }
    setDiscount(0);
    setCodeError(row.reason === "expired" ? "This webinar offer has expired." : row.reason === "full" ? "This code has reached its limit." : "This code isn't valid.");
  };

  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-2">
      <section className="bg-secondary/60 px-5 py-8 md:px-12 lg:min-h-screen">
        <div className="mx-auto max-w-md">
          <Link to="/" className="inline-block"><img src={logoAsset} alt="Craft to Career" className="h-8" /></Link>
          <h1 className="mt-10 text-2xl font-semibold tracking-tight">Reserve your cohort seat</h1>
          <p className="mt-2 text-muted-foreground">Choose your program. Reserve your seat with a small payment today, or pay the full fee at once.</p>
          <div role="radiogroup" aria-label="Program" className="mt-8 space-y-3">
            {(Object.keys(courseTitles) as CourseKey[]).map((c) => {
              const on = c === course; const t = termsFor(settings, c);
              return (
                <button key={c} role="radio" aria-checked={on} onClick={() => pick(c)} className={`w-full overflow-hidden rounded-xl border bg-card text-left transition ${on ? "border-primary ring-2 ring-primary/30" : "border-border hover:border-foreground/30"}`}>
                  <div className="flex items-center gap-3 px-4 py-3.5">
                    <span className={`flex size-4 items-center justify-center rounded-full border-2 ${on ? "border-primary" : "border-muted-foreground/50"}`}>{on && <span className="size-2 rounded-full bg-primary" />}</span>
                    <span className="flex-1 font-medium">{courseTitles[c]}</span>
                    <span className="text-sm text-muted-foreground line-through">{rupees(t.value)}</span>
                    <span className="font-semibold">{rupees(t.fee)}</span>
                  </div>
                  <div className={`grid transition-[grid-template-rows] duration-300 ${on ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}><div className="overflow-hidden"><p className="border-t border-border px-4 py-3 text-sm text-muted-foreground">{courseInfo[c]}</p></div></div>
                </button>
              );
            })}
          </div>
          <div className="mt-6 rounded-xl bg-card p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">How payment works</p>
            <ul className="mt-3 space-y-2.5 text-sm">
              {full ? (
                <li className="flex gap-2.5"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary-strong" />Pay the full {rupees(sum.total)} today. Nothing left to pay later, no reminders.</li>
              ) : (<>
              <li className="flex gap-2.5"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary-strong" />Pay {rupees(reserveSum.payToday)} today to reserve your seat. It's adjusted against your total fee.</li>
              <li className="flex gap-2.5"><Clock className="mt-0.5 size-4 shrink-0 text-primary-strong" />Right after you reserve, we send a secure link for the remaining {rupees(reserveSum.balance)} by SMS and email. Pay it within {sum.dueDays} days; you'll get reminders.</li>
              </>)}
              <li className="flex gap-2.5"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary-strong" />You get provisional access from the cohort start date once you reserve.</li>
            </ul>
          </div>
          <p className="mt-6 text-sm"><span className="font-semibold">Refund policy:</span> <span className="italic text-muted-foreground">Enrolments are final once paid; voluntary cancellations aren't refundable.</span>{" "}<button onClick={() => setPolicy("refund")} className="font-medium text-primary-strong underline underline-offset-2">View more</button></p>
        </div>
      </section>

      <section className="bg-card px-5 py-8 md:px-12 lg:min-h-screen lg:py-20">
        <form className="mx-auto max-w-md space-y-5" onSubmit={pay}>
          <div><label className="mb-1.5 block text-sm font-medium" htmlFor="email">Email</label><input id="email" type="email" required value={info.email} onChange={(e) => setInfo({ ...info, email: e.target.value })} placeholder="you@example.com" className={field} /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="mb-1.5 block text-sm font-medium" htmlFor="name">Full name</label><input id="name" required minLength={2} value={info.name} onChange={(e) => setInfo({ ...info, name: e.target.value })} placeholder="First and last name" className={field} /></div>
            <div><label className="mb-1.5 block text-sm font-medium" htmlFor="phone">Mobile number</label><input id="phone" type="tel" required value={info.phone} onChange={(e) => setInfo({ ...info, phone: e.target.value })} placeholder="+91 98765 43210" className={field} /></div>
          </div>
          {terms.acceptsCoupons && (
            <div>
              <label className="mb-1.5 block text-sm font-medium" htmlFor="code">Discount code</label>
              <div className="flex gap-2"><input id="code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Webinar code" className={`${field} uppercase placeholder:normal-case`} /><button type="button" onClick={apply} disabled={checking} className="h-11 shrink-0 rounded-lg bg-ink px-5 text-sm font-medium text-ink-foreground hover:bg-ink-soft">{checking ? "Checking…" : "Apply"}</button></div>
              {sum.couponApplied && <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-primary-strong"><Tag className="size-4" />Webinar discount applied - {rupees(discount)} off</p>}
              {codeError && <p className="mt-2 text-sm text-destructive">{codeError}</p>}
            </div>
          )}
          <div className="space-y-2.5 border-t border-border pt-5 text-sm">
            <Row label="Program fee" value={rupees(terms.fee)} />
            {sum.couponApplied && <Row label="Webinar discount" value={`−${rupees(discount)}`} />}
            <Row label="Total program fee" value={rupees(sum.total)} strong />
            <div role="radiogroup" aria-label="Payment option" className="grid gap-2 px-0 sm:grid-cols-2">
              {([["reservation", "Seat reservation", reserveSum.payToday, `Balance ${rupees(reserveSum.balance)} later`], ["full", "Pay full amount", sum.total, "Nothing to pay later"]] as const).map(([k, label, amt, hint]) => {
                const on = option === k;
                return (
                  <button key={k} type="button" role="radio" aria-checked={on} onClick={() => setOption(k)} className={`flex items-start gap-2.5 rounded-lg border p-3 text-left transition ${on ? "border-primary bg-primary/10 ring-2 ring-primary/30" : "border-border hover:border-foreground/30"}`}>
                    <span className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-primary" : "border-muted-foreground/50"}`}>{on && <span className="size-2 rounded-full bg-primary" />}</span>
                    <span className="min-w-0"><span className="block font-medium text-foreground">{label}</span><span className="block text-lg font-semibold text-primary-strong">{rupees(amt)}</span><span className="block text-xs text-muted-foreground">{hint}</span></span>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between rounded-lg bg-primary/10 px-3 py-2.5"><span>Pay today</span><span className="text-lg font-semibold text-primary-strong">{rupees(sum.payToday)}</span></div>
            {!full && <Row label="Remaining balance" value={rupees(sum.balance)} />}
            {!full && <Row label="Payment window" value={`${sum.dueDays} days from reservation`} />}
          </div>
          <label className="flex items-start gap-2.5 text-sm text-muted-foreground"><input type="checkbox" required className="mt-1 accent-[var(--color-primary)]" /><span>I agree to the <button type="button" onClick={() => setPolicy("terms")} className="underline">Terms</button>, <button type="button" onClick={() => setPolicy("refund")} className="underline">Refund Policy</button> and <button type="button" onClick={() => setPolicy("privacy")} className="underline">Privacy Policy</button>.</span></label>
          <div className="max-sm:sticky max-sm:bottom-0 max-sm:z-20 max-sm:-mx-4 max-sm:border-t max-sm:border-border max-sm:bg-background/95 max-sm:px-4 max-sm:py-3 max-sm:backdrop-blur"><button type="submit" disabled={paying} className="h-12 w-full max-sm:shadow-lg rounded-lg bg-primary text-[15px] font-semibold text-primary-foreground transition hover:bg-primary-strong disabled:opacity-60">{paying ? "Opening secure payment…" : full ? `Pay ${rupees(sum.total)} & Enroll` : `Pay ${rupees(sum.payToday)} & Reserve Seat`}</button></div>
          <p className="flex items-center justify-center gap-2 rounded-lg bg-secondary py-3 text-sm text-muted-foreground"><Lock className="size-4" />Payments are secure and encrypted · Razorpay</p>
          <p className="text-center text-xs text-muted-foreground">{(["terms", "privacy", "refund"] as const).map((k, i) => <span key={k}>{i > 0 && " · "}<button type="button" onClick={() => setPolicy(k)} className="hover:text-foreground">{policyTitle[k]}</button></span>)}</p>
        </form>
      </section>

      <Toaster />
      <PolicyDialog policy={policy} onClose={() => setPolicy(null)} />
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return <div className={`flex items-center justify-between px-3 ${strong ? "font-semibold text-foreground" : "text-muted-foreground"}`}><span>{label}</span><span className={strong ? "" : "text-foreground"}>{value}</span></div>;
}

type ConfirmInput = { linkId: string; paymentId: string; referenceId: string; status: string; signature: string };

/** Shown when Razorpay sends the student back: confirms the payment on the server, then shows the receipt and the balance link. */
function PaymentResult({ p }: { p: ConfirmInput }) {
  const confirm = useServerFn(confirmPayment);
  const { data, isPending, refetch, isFetching } = useQuery({ queryKey: ["confirm-payment", p.paymentId], queryFn: () => confirm({ data: p }), staleTime: Infinity, retry: 1 });
  const [issuedAt] = useState(() => new Date().toISOString());
  return (
    <div className="min-h-screen bg-secondary/40 px-5 py-8 md:px-12 print:bg-card print:p-0">
      <div className="mx-auto max-w-3xl print:hidden">
        <Link to="/" className="inline-block"><img src={logoAsset} alt="Craft to Career" className="h-8" /></Link>
      </div>
      {isPending ? (
        <p role="status" className="mx-auto mt-16 max-w-md text-center text-muted-foreground">Confirming your payment…</p>
      ) : data?.ok ? (
        <>
          <div role="status" className="mx-auto mt-8 max-w-3xl space-y-3 text-center print:hidden">
            <CheckCircle2 className="mx-auto size-12 text-primary" aria-hidden />
            <h1 className="text-2xl font-semibold">{data.receipt.balance === 0 ? "You're enrolled!" : "Your seat is reserved!"}</h1>
            <p className="text-muted-foreground">Thank you for enrolling with Craft to Career, {data.receipt.name.split(" ")[0]}. A copy of this receipt will also reach your email.</p>
            {data.receipt.balance > 0 ? (
              <>
                <p className="text-muted-foreground">We've sent a link for the remaining {rupees(data.receipt.balance)} to your phone and email{data.receipt.balanceDueAt ? `. Please pay it by ${new Date(data.receipt.balanceDueAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })}` : ""}.</p>
                {data.receipt.balanceLinkUrl && <Button asChild size="lg"><a href={data.receipt.balanceLinkUrl}>Pay remaining {rupees(data.receipt.balance)} now</a></Button>}
              </>
            ) : <p className="text-muted-foreground">Your full program fee is received. See you in the cohort!</p>}
          </div>
          <div className="mt-8"><Receipt r={data.receipt} issuedAt={issuedAt} /></div>
        </>
      ) : (
        <div role="alert" className="mx-auto mt-16 max-w-md space-y-4 text-center">
          <p className="text-muted-foreground">{data?.error ?? "Your payment is still being confirmed. Please refresh in a minute."}</p>
          <p className="text-sm text-muted-foreground">Payment ID: {p.paymentId}</p>
          <Button onClick={() => refetch()} disabled={isFetching}>{isFetching ? "Checking…" : "Check again"}</Button>
        </div>
      )}
    </div>
  );
}
