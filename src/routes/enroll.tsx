import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertCircle, CheckCircle2, Lock, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import logoAsset from "@/assets/logo-dark.svg";
import { courseTitles, type CourseKey } from "@/data/course";
import { siteSettingsQuery } from "@/lib/site";
import { confirmPrivateInviteReturn, getPublicInvite, startPrivateInviteCheckout } from "@/lib/private-invites.functions";
import type { PublicInviteDto } from "@/lib/private-invites";
import { getPublicPaymentConfigFn } from "@/lib/upi-payments.functions";
import { startsLikeFormula } from "@/lib/safe-values";
import { PolicyDialog, policyTitle, type PolicyKey } from "@/components/PolicyDialog";
import { Toaster } from "@/components/ui/sonner";
import { DirectUpiPanel, type DirectUpiLeadPayload } from "@/components/checkout/DirectUpiPanel";
import {
  CheckoutPaymentResult,
  CheckoutSummaryRow,
  CohortCheckoutForm,
  checkoutFieldClass,
  rzpParams,
  type RzpParam,
} from "@/components/checkout/CohortCheckout";

const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

function formatValidUntil(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

export const Route = createFileRoute("/enroll")({
  staticData: { sitemap: false },
  validateSearch: (
    s: Record<string, unknown>,
  ): { course?: CourseKey; invite?: string } & Partial<Record<RzpParam, string>> => ({
    ...(s["course"] === "comm" || s["course"] === "uiux" ? { course: s["course"] } : {}),
    ...(typeof s["invite"] === "string" && s["invite"].trim() ? { invite: s["invite"].trim() } : {}),
    ...Object.fromEntries(rzpParams.filter((k) => typeof s[k] === "string").map((k) => [k, s[k] as string])),
  }),
  head: () => ({
    meta: [
      { title: "Program Enrollment · Craft to Career" },
      { name: "description", content: "Complete your Craft to Career program enrollment cleanly and securely." },
      { name: "robots", content: "noindex" },
    ],
  }),
  loaderDeps: ({ search }) => ({
    invite: search.invite,
    paymentReturn: Boolean(
      search.razorpay_payment_link_status &&
        search.razorpay_payment_id &&
        search.razorpay_payment_link_id &&
        search.razorpay_signature,
    ),
  }),
  loader: ({ context, deps }) => (deps.invite || deps.paymentReturn ? null : context.queryClient.ensureQueryData(siteSettingsQuery)),
  component: EnrollPage,
});

function EnrollPage() {
  const search = Route.useSearch();
  const confirmInvite = useServerFn(confirmPrivateInviteReturn);

  if (
    search.razorpay_payment_link_status &&
    search.razorpay_payment_id &&
    search.razorpay_payment_link_id &&
    search.razorpay_signature
  ) {
    return (
      <CheckoutPaymentResult
        p={{
          linkId: search.razorpay_payment_link_id,
          paymentId: search.razorpay_payment_id,
          referenceId: search.razorpay_payment_link_reference_id ?? "",
          status: search.razorpay_payment_link_status,
          signature: search.razorpay_signature,
        }}
        confirmFn={search.invite ? confirmInvite : undefined}
      />
    );
  }

  if (search.invite) {
    return <PrivateInviteEnroll token={search.invite} />;
  }

  return <CohortCheckoutForm initialCourse={search.course} />;
}

function InviteLoadingSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading private enrollment invite" className="min-h-screen bg-background lg:grid lg:grid-cols-2">
      <section className="bg-secondary/60 px-5 py-8 md:px-12 lg:min-h-screen">
        <div className="mx-auto max-w-md space-y-6">
          <div className="shimmer h-8 w-28 rounded-lg" />
          <div className="shimmer h-6 w-52 rounded-full" />
          <div className="shimmer h-8 w-72 rounded-lg" />
          <div className="space-y-4">
            <div className="shimmer h-14 rounded-xl" />
            <div className="shimmer h-14 rounded-xl" />
            <div className="shimmer h-28 rounded-xl" />
          </div>
        </div>
      </section>
      <section className="bg-card px-5 py-8 md:px-12 lg:min-h-screen lg:py-20">
        <div className="mx-auto max-w-md space-y-4">
          <div className="shimmer h-11 rounded-md" />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="shimmer h-11 rounded-md" />
            <div className="shimmer h-11 rounded-md" />
          </div>
          <div className="shimmer h-32 rounded-xl" />
          <div className="shimmer h-12 rounded-lg" />
        </div>
      </section>
    </div>
  );
}

function InviteStatusNotice({
  kind,
  invite,
}: {
  kind: "invalid" | "expired" | "revoked" | "paid";
  invite: PublicInviteDto | null;
}) {
  const isPaid = kind === "paid";
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-5 py-12">
      <div className="w-full max-w-lg rounded-xl border border-border bg-card p-6 text-center sm:p-8">
        <Link to="/" className="inline-block">
          <img src={logoAsset} alt="Craft to Career" className="mx-auto h-8" />
        </Link>

        <div className="mt-8 flex justify-center">
          {isPaid ? (
            <CheckCircle2 strokeWidth={1.5} className="size-12 text-primary-strong" aria-hidden />
          ) : (
            <AlertCircle strokeWidth={1.5} className="size-12 text-muted-foreground" aria-hidden />
          )}
        </div>

        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-foreground">
          {isPaid
            ? "Payment Already Completed"
            : kind === "expired"
              ? "Private Invite Link Expired"
              : kind === "revoked"
                ? "Private Invite Link Revoked"
                : "Invalid Private Payment Link"}
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          {isPaid
            ? `Your enrollment for ${invite?.programLabel ?? "1:1 Mentorship Program"} is already confirmed.${invite?.receiptNumber ? ` Receipt reference: ${invite.receiptNumber}.` : ""}`
            : "This private 1:1 mentorship link is no longer active. Request a fresh payment invite or speak with our team."}
        </p>

        {isPaid && invite?.paidAt && (
          <p className="mt-2 text-xs text-muted-foreground">
            Confirmed on {formatValidUntil(invite.paidAt)}
          </p>
        )}

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            to="/"
            hash="program"
            className="inline-flex h-11 items-center justify-center rounded-lg bg-primary px-6 text-sm font-semibold text-primary-foreground transition hover:bg-primary-strong"
          >
            Book a Call
          </Link>
          <a
            href="https://wa.me/917639568280"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center justify-center rounded-lg border border-border bg-card px-6 text-sm font-medium text-foreground transition hover:bg-secondary/60"
          >
            Message on WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
}

function PrivateInviteEnroll({ token }: { token: string }) {
  const fetchInvite = useServerFn(getPublicInvite);
  const startCheckout = useServerFn(startPrivateInviteCheckout);
  const fetchPaymentConfig = useServerFn(getPublicPaymentConfigFn);
  const { data: invite, isPending } = useQuery({
    queryKey: ["public-private-invite", token],
    queryFn: () => fetchInvite({ data: { token } }),
    staleTime: 0,
    retry: 0,
  });
  const { data: paymentConfig } = useQuery({
    queryKey: ["public-payment-config"],
    queryFn: () => fetchPaymentConfig(),
    staleTime: 15_000,
    refetchOnMount: "always",
  });

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [hydratedToken, setHydratedToken] = useState("");
  const [paying, setPaying] = useState(false);
  const [policy, setPolicy] = useState<PolicyKey | null>(null);
  const [methodChoice, setMethodChoice] = useState<"upi" | "razorpay">("upi");
  const [partialChoice, setPartialChoice] = useState<"full" | "partial">("full");
  const [partialAmountText, setPartialAmountText] = useState("5000");

  const activeMode = paymentConfig?.modes?.one_to_one ?? "razorpay";
  const showDirectUpi = activeMode === "direct_upi" || (activeMode === "both" && methodChoice === "upi");
  const showRazorpay = activeMode === "razorpay" || (activeMode === "both" && methodChoice === "razorpay");

  useEffect(() => {
    if (activeMode === "direct_upi") setMethodChoice("upi");
    else if (activeMode === "razorpay") setMethodChoice("razorpay");
  }, [activeMode]);

  useEffect(() => {
    if (invite && hydratedToken !== invite.token) {
      setName(invite.studentName ?? "");
      setEmail(invite.studentEmail ?? "");
      setPhone(invite.studentWhatsapp ?? "");
      setHydratedToken(invite.token);
    }
  }, [invite, hydratedToken]);

  if (isPending) return <InviteLoadingSkeleton />;
  if (!invite) return <InviteStatusNotice kind="invalid" invite={null} />;
  if (invite.status !== "pending") return <InviteStatusNotice kind={invite.status} invite={invite} />;

  const parsedPartialRupees = Number(partialAmountText.replace(/\D/g, "")) || 0;
  const upiPayableRupees =
    showDirectUpi && invite.acceptPartial && partialChoice === "partial"
      ? Math.min(invite.amountRupees, Math.max(100, parsedPartialRupees))
      : invite.amountRupees;

  const validateLeadForUpi = (): DirectUpiLeadPayload | null => {
    const digits = phone.replace(/\D/g, "").slice(-10);
    if (name.trim().length < 2 || startsLikeFormula(name.trim())) {
      toast.error("Please enter your valid full name.");
      return null;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || startsLikeFormula(email.trim())) {
      toast.error("Please enter your valid email address.");
      return null;
    }
    if (digits.length !== 10) {
      toast.error("Please enter a valid 10-digit mobile number.");
      return null;
    }
    if (!agreed) {
      toast.error("Please agree to the Terms, Refund Policy, and Privacy Policy.");
      return null;
    }
    if (invite.acceptPartial && partialChoice === "partial") {
      if (parsedPartialRupees < 100 || parsedPartialRupees > invite.amountRupees) {
        toast.error(`Enter a partial amount between ₹100 and ${rupees(invite.amountRupees)}.`);
        return null;
      }
      return {
        name: name.trim(),
        email: email.trim(),
        phone: digits,
        inviteToken: invite.token,
        paymentOption: parsedPartialRupees < invite.amountRupees ? "partial" : "full",
        partialAmountRupees: parsedPartialRupees,
      };
    }
    return {
      name: name.trim(),
      email: email.trim(),
      phone: digits,
      inviteToken: invite.token,
      paymentOption: "full",
    };
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const digits = phone.replace(/\D/g, "").slice(-10);
    if (name.trim().length < 2 || startsLikeFormula(name.trim())) {
      toast.error("Please enter your valid full name.");
      return;
    }
    if (!email.trim() || startsLikeFormula(email.trim())) {
      toast.error("Please enter your valid email address.");
      return;
    }
    if (digits.length !== 10) {
      toast.error("Please enter a valid 10-digit mobile number.");
      return;
    }

    setPaying(true);
    try {
      const res = await startCheckout({
        data: { token: invite.token, name: name.trim(), email: email.trim(), phone: digits },
      });
      if (res.ok) {
        window.location.href = res.url;
        return;
      }
      toast.error(res.error);
    } catch {
      toast.error("Could not start payment. Please check your details and try again.");
    }
    setPaying(false);
  };

  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-2">
      <section className="bg-secondary/60 px-5 py-8 md:px-12 lg:min-h-screen">
        <div className="mx-auto max-w-md">
          <Link to="/" className="inline-block">
            <img src={logoAsset} alt="Craft to Career" className="h-8" />
          </Link>

          <div className="mt-6">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
              <ShieldCheck strokeWidth={1.5} className="size-3.5 text-primary-strong" aria-hidden />
              <span>Private 1:1 Invite · Valid until {formatValidUntil(invite.expiresAt)}</span>
            </span>
          </div>

          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-foreground">
            Complete your 1:1 enrollment
          </h1>
          <p className="mt-2 text-muted-foreground">
            This private invite is locked to your personalized 1:1 Mentorship plan.
          </p>

          <div className="mt-8 space-y-3">
            {(["uiux", "comm"] as CourseKey[]).map((k) => (
              <div
                key={k}
                aria-disabled="true"
                className="pointer-events-none select-none rounded-xl border border-border bg-card/60 px-4 py-3.5 opacity-60"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-medium text-foreground">{courseTitles[k]}</span>
                  <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Lock strokeWidth={1.5} className="size-3.5" aria-hidden />
                    <span>Locked to your private invite</span>
                  </span>
                </div>
              </div>
            ))}

            <div className="w-full overflow-hidden rounded-xl border border-primary bg-card ring-2 ring-primary/30">
              <div className="flex items-center gap-3 px-4 py-3.5">
                <span className="flex size-4 shrink-0 items-center justify-center rounded-full border-2 border-primary">
                  <span className="size-2 rounded-full bg-primary" />
                </span>
                <span className="flex-1 font-medium text-foreground">{invite.programLabel}</span>
                {invite.couponCode && invite.discountRupees > 0 && (
                  <span className="text-sm tabular-nums text-muted-foreground line-through">
                    {rupees(invite.baseAmountRupees)}
                  </span>
                )}
                <span className="font-semibold tabular-nums text-foreground">{rupees(invite.amountRupees)}</span>
              </div>
              <p className="border-t border-border px-4 py-3 text-sm text-muted-foreground">
                8 Weeks · 48 Guided Days · Private 1:1 Mentorship
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-xl bg-card p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">How this enrollment works</p>
            <ul className="mt-3 space-y-2.5 text-sm">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 strokeWidth={1.5} className="mt-0.5 size-4 shrink-0 text-primary-strong" aria-hidden />
                <span>Private 1:1 roadmap customized around your goals and weekly pace.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 strokeWidth={1.5} className="mt-0.5 size-4 shrink-0 text-primary-strong" aria-hidden />
                <span>Instant PDF receipt and LMS onboarding details delivered by email after payment.</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      <section className="bg-card px-5 py-8 md:px-12 lg:min-h-screen lg:py-20">
        <form className="mx-auto max-w-md space-y-5" onSubmit={handleSubmit} noValidate>
          <div>
            <label className="mb-1.5 block text-sm font-medium" htmlFor="invite-email">
              Email
            </label>
            <input
              id="invite-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className={checkoutFieldClass}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium" htmlFor="invite-name">
                Full name
              </label>
              <input
                id="invite-name"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="First and last name"
                className={checkoutFieldClass}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium" htmlFor="invite-phone">
                WhatsApp number
              </label>
              <input
                id="invite-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className={checkoutFieldClass}
              />
            </div>
          </div>

          <div className="space-y-2.5 border-t border-border pt-5 text-sm">
            <CheckoutSummaryRow label="Program" value={invite.programLabel} />
            {invite.couponCode && invite.discountRupees > 0 ? (
              <>
                <div className="flex items-center justify-between px-3 text-muted-foreground">
                  <span>Base fee</span>
                  <span className="tabular-nums line-through text-foreground">{rupees(invite.baseAmountRupees)}</span>
                </div>
                <div className="flex items-center justify-between px-3 text-muted-foreground">
                  <span>Applied code: {invite.couponCode}</span>
                  <span className="font-medium tabular-nums text-foreground">
                    -{rupees(invite.discountRupees)}
                  </span>
                </div>
              </>
            ) : (
              <CheckoutSummaryRow label="Fixed 1:1 Fee" value={rupees(invite.amountRupees)} strong />
            )}
            <p className="px-3 text-xs text-muted-foreground">
              {invite.acceptPartial
                ? "Custom split enabled on this invite · Automated PDF receipt & sheet sync"
                : "Full Payment · Automated PDF receipt & sheet sync"}
            </p>
            <div className="flex items-center justify-between rounded-lg bg-primary/10 px-3 py-2.5">
              <span className="font-medium text-foreground">Pay today</span>
              <span className="text-lg font-semibold tabular-nums text-primary-strong">
                {rupees(showDirectUpi ? upiPayableRupees : invite.amountRupees)}
              </span>
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-sm text-muted-foreground">
            <input type="checkbox" required checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-1 accent-[var(--color-primary)]" />
            <span>
              I agree to the{" "}
              <button type="button" onClick={() => setPolicy("terms")} className="underline">
                Terms
              </button>
              ,{" "}
              <button type="button" onClick={() => setPolicy("refund")} className="underline">
                Refund Policy
              </button>{" "}
              and{" "}
              <button type="button" onClick={() => setPolicy("privacy")} className="underline">
                Privacy Policy
              </button>
              .
            </span>
          </label>

          {activeMode === "both" && (
            <div>
              <p className="mb-2 text-sm font-medium">Choose payment method</p>
              <div role="tablist" aria-label="Payment method" className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-secondary/60 p-1">
                <button
                  type="button"
                  role="tab"
                  aria-selected={methodChoice === "upi"}
                  onClick={() => setMethodChoice("upi")}
                  className={`min-h-[44px] rounded-lg px-3 text-sm font-medium transition-colors ${methodChoice === "upi" ? "border border-border bg-card text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                >
                  Pay via UPI
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={methodChoice === "razorpay"}
                  onClick={() => setMethodChoice("razorpay")}
                  className={`min-h-[44px] rounded-lg px-3 text-sm font-medium transition-colors ${methodChoice === "razorpay" ? "border border-border bg-card text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                >
                  Card or NetBanking
                </button>
              </div>
            </div>
          )}

          {showDirectUpi && invite.acceptPartial && (
            <div className="space-y-3 rounded-xl border border-border bg-secondary/60 p-4">
              <p className="text-sm font-medium">Payment split</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPartialChoice("full")}
                  className={`min-h-[44px] rounded-lg border px-3 text-sm font-medium transition ${partialChoice === "full" ? "border-primary bg-primary/10 text-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground"}`}
                >
                  Full {rupees(invite.amountRupees)}
                </button>
                <button
                  type="button"
                  onClick={() => setPartialChoice("partial")}
                  className={`min-h-[44px] rounded-lg border px-3 text-sm font-medium transition ${partialChoice === "partial" ? "border-primary bg-primary/10 text-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground"}`}
                >
                  Partial advance
                </button>
              </div>
              {partialChoice === "partial" && (
                <label className="block text-sm font-medium">
                  Advance amount (₹)
                  <input
                    type="text"
                    inputMode="numeric"
                    value={partialAmountText}
                    onChange={(e) => setPartialAmountText(e.target.value.replace(/\D/g, ""))}
                    className={`${checkoutFieldClass} mt-1.5`}
                  />
                </label>
              )}
            </div>
          )}

          {showDirectUpi && (
            <DirectUpiPanel
              programKey="one_to_one"
              programLabel={invite.programLabel}
              amountRupees={upiPayableRupees}
              upiConfig={paymentConfig?.upiConfig ?? null}
              onBeforeSubmit={validateLeadForUpi}
            />
          )}

          {showRazorpay && (
            <>
              <button
                type="submit"
                disabled={paying}
                className="h-12 w-full rounded-lg bg-primary text-[15px] font-semibold text-primary-foreground transition hover:bg-primary-strong disabled:opacity-60"
              >
                {paying ? "Opening secure payment…" : `Proceed to Pay ${rupees(invite.amountRupees)}`}
              </button>

              <p className="flex items-center justify-center gap-2 rounded-lg bg-secondary py-3 text-sm text-muted-foreground">
                <Lock strokeWidth={1.5} className="size-4" aria-hidden />
                <span>Payments are secure and encrypted · Razorpay</span>
              </p>
            </>
          )}

          <p className="text-center text-xs text-muted-foreground">
            {(["terms", "privacy", "refund"] as const).map((k, i) => (
              <span key={k}>
                {i > 0 && " · "}
                <button type="button" onClick={() => setPolicy(k)} className="hover:text-foreground">
                  {policyTitle[k]}
                </button>
              </span>
            ))}
          </p>
        </form>
      </section>

      <Toaster />
      <PolicyDialog policy={policy} onClose={() => setPolicy(null)} />
    </div>
  );
}
