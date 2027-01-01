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
import { startsLikeFormula } from "@/lib/safe-values";
import { PolicyDialog, policyTitle, type PolicyKey } from "@/components/PolicyDialog";
import { Toaster } from "@/components/ui/sonner";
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
    <div aria-busy="true" aria-label="Loading private enrollment invite" className="min-h-screen bg-[#FFFDF9] lg:grid lg:grid-cols-2">
      <section className="border-b border-[#EFEAE2] bg-[#FAF7F2] px-5 py-8 md:px-12 lg:min-h-screen lg:border-b-0 lg:border-r">
        <div className="mx-auto max-w-md space-y-6">
          <div className="shimmer h-8 w-28 rounded-lg" />
          <div className="shimmer h-6 w-52 rounded-full" />
          <div className="shimmer h-8 w-72 rounded-lg" />
          <div className="space-y-4">
            <div className="shimmer h-16 rounded-xl" />
            <div className="shimmer h-16 rounded-xl" />
            <div className="shimmer h-28 rounded-xl" />
          </div>
        </div>
      </section>
      <section className="bg-card px-5 py-8 md:px-12 lg:min-h-screen lg:py-20">
        <div className="mx-auto max-w-md space-y-4">
          <div className="shimmer h-11 rounded-lg" />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="shimmer h-11 rounded-lg" />
            <div className="shimmer h-11 rounded-lg" />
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
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FFFDF9] px-5 py-12">
      <div className="w-full max-w-lg rounded-2xl border border-[#EFEAE2] bg-card p-6 text-center shadow-none sm:p-8">
        <Link to="/" className="inline-block">
          <img src={logoAsset} alt="Craft to Career" className="mx-auto h-8" />
        </Link>

        <div className="mt-8 flex justify-center">
          {isPaid ? (
            <CheckCircle2 strokeWidth={1.5} className="size-12 text-[#F97316]" aria-hidden />
          ) : (
            <AlertCircle strokeWidth={1.5} className="size-12 text-[#4B5563]" aria-hidden />
          )}
        </div>

        <h1 className="mt-4 text-2xl font-semibold text-[#111827]">
          {isPaid
            ? "Payment Already Completed"
            : kind === "expired"
              ? "Private Invite Link Expired"
              : kind === "revoked"
                ? "Private Invite Link Revoked"
                : "Invalid Private Payment Link"}
        </h1>

        <p className="mt-3 text-base leading-[1.5] text-[#4B5563]">
          {isPaid
            ? `Your enrollment for ${invite?.programLabel ?? "1:1 Mentorship Program"} is already confirmed.${invite?.receiptNumber ? ` Receipt reference: ${invite.receiptNumber}.` : ""}`
            : "This private 1:1 mentorship link is no longer active. Request a fresh payment invite or speak with our team."}
        </p>

        {isPaid && invite?.paidAt && (
          <p className="mt-2 text-xs font-normal text-[#4B5563]">
            Confirmed on {formatValidUntil(invite.paidAt)}
          </p>
        )}

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            to="/"
            hash="program"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#F97316] px-6 text-sm font-semibold text-[#111827] transition-colors hover:bg-[#EA580C]"
          >
            Book a Call
          </Link>
          <a
            href="https://wa.me/917639568280"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#EFEAE2] bg-card px-6 text-sm font-semibold text-[#111827] transition-colors hover:bg-[#FAF7F2]"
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
  const { data: invite, isPending } = useQuery({
    queryKey: ["public-private-invite", token],
    queryFn: () => fetchInvite({ data: { token } }),
    staleTime: 0,
    retry: 0,
  });

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [hydratedToken, setHydratedToken] = useState("");
  const [paying, setPaying] = useState(false);
  const [policy, setPolicy] = useState<PolicyKey | null>(null);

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
    <div className="min-h-screen bg-[#FFFDF9] lg:grid lg:grid-cols-2">
      <section className="border-b border-[#EFEAE2] bg-[#FAF7F2] px-5 py-8 md:px-12 lg:min-h-screen lg:border-b-0 lg:border-r">
        <div className="mx-auto max-w-md">
          <Link to="/" className="inline-block">
            <img src={logoAsset} alt="Craft to Career" className="h-8" />
          </Link>

          <div className="mt-8 inline-flex items-center gap-2 rounded-full border border-[#F97316]/35 bg-[#FFF7ED] px-3 py-1.5 text-xs font-semibold text-[#111827]">
            <ShieldCheck strokeWidth={1.5} className="size-4 text-[#F97316]" aria-hidden />
            <span>Private 1:1 Invite · Valid until {formatValidUntil(invite.expiresAt)}</span>
          </div>

          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-[#111827]">
            Complete your 1:1 enrollment
          </h1>
          <p className="mt-2 text-base leading-[1.5] text-[#4B5563]">
            This private invite is locked to your personalized 1:1 Mentorship plan.
          </p>

          <div className="mt-8 space-y-4">
            {(["uiux", "comm"] as CourseKey[]).map((k) => (
              <div
                key={k}
                aria-disabled="true"
                className="pointer-events-none select-none rounded-xl border border-[#EFEAE2] bg-card px-4 py-4 opacity-50 shadow-none"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-base font-semibold text-[#111827]">{courseTitles[k]}</span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4B5563]">
                    <Lock strokeWidth={1.5} className="size-4" aria-hidden />
                    <span>Locked to your private invite</span>
                  </span>
                </div>
              </div>
            ))}

            <div className="rounded-xl border-2 border-[#F97316] bg-card p-5 shadow-none">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <CheckCircle2 strokeWidth={1.5} className="mt-0.5 size-5 shrink-0 text-[#F97316]" aria-hidden />
                  <div>
                    <p className="text-base font-semibold text-[#111827]">{invite.programLabel}</p>
                    <p className="mt-1 text-xs font-normal text-[#4B5563]">
                      8 Weeks · 48 Guided Days · Private 1:1 Room
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  {invite.couponCode && invite.discountRupees > 0 && (
                    <p className="text-xs font-normal tabular-nums text-[#4B5563] line-through">
                      {rupees(invite.baseAmountRupees)}
                    </p>
                  )}
                  <span className="text-xl font-semibold tabular-nums text-[#111827]">
                    {rupees(invite.amountRupees)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 rounded-xl border border-[#EFEAE2] bg-card p-5 shadow-none">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#4B5563]">How this enrollment works</p>
            <ul className="mt-3 space-y-2 text-sm leading-[1.5] text-[#4B5563]">
              <li className="flex items-start gap-2">
                <CheckCircle2 strokeWidth={1.5} className="mt-0.5 size-4 shrink-0 text-[#F97316]" aria-hidden />
                <span>Private 1:1 roadmap customized around your goals and weekly pace.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 strokeWidth={1.5} className="mt-0.5 size-4 shrink-0 text-[#F97316]" aria-hidden />
                <span>Instant PDF receipt and LMS onboarding details delivered by email after payment.</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      <section className="bg-card px-5 py-8 md:px-12 lg:min-h-screen lg:py-20">
        <form className="mx-auto max-w-md space-y-5" onSubmit={handleSubmit} noValidate>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-[#111827]" htmlFor="invite-email">
              Email Address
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
              <label className="mb-1.5 block text-sm font-semibold text-[#111827]" htmlFor="invite-name">
                Full Name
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
              <label className="mb-1.5 block text-sm font-semibold text-[#111827]" htmlFor="invite-phone">
                WhatsApp Number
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

          <div className="space-y-3 border-t border-[#EFEAE2] pt-5 text-sm">
            <CheckoutSummaryRow label="Program" value={invite.programLabel} />
            {invite.couponCode && invite.discountRupees > 0 ? (
              <>
                <div className="flex items-center justify-between px-3 text-sm text-[#4B5563]">
                  <span>Base fee</span>
                  <span className="tabular-nums line-through">{rupees(invite.baseAmountRupees)}</span>
                </div>
                <div className="flex items-center justify-between px-3 text-sm text-[#4B5563]">
                  <span>Applied code: {invite.couponCode}</span>
                  <span className="font-semibold tabular-nums text-[#111827]">
                    -{rupees(invite.discountRupees)}
                  </span>
                </div>
              </>
            ) : (
              <CheckoutSummaryRow label="Fixed 1:1 Fee" value={rupees(invite.amountRupees)} strong />
            )}
            <p className="px-3 text-xs font-normal text-[#4B5563]">
              {invite.acceptPartial
                ? "Custom split enabled on this invite · Automated PDF receipt & sheet sync"
                : "Full Payment · Automated PDF receipt & sheet sync"}
            </p>
            <div className="flex items-center justify-between rounded-lg bg-[#FFF7ED] px-3 py-3">
              <span className="font-semibold text-[#111827]">Total payable</span>
              <span className="text-lg font-semibold tabular-nums text-[#111827]">{rupees(invite.amountRupees)}</span>
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-sm text-[#4B5563]">
            <input type="checkbox" required className="mt-1 accent-[#F97316]" />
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

          <button
            type="submit"
            disabled={paying}
            className="min-h-[44px] w-full rounded-xl bg-[#F97316] px-6 py-3 text-[15px] font-semibold text-[#111827] transition-colors hover:bg-[#EA580C] disabled:opacity-60"
          >
            {paying ? "Opening secure payment…" : `Proceed to Pay ${rupees(invite.amountRupees)}`}
          </button>

          <p className="flex items-center justify-center gap-2 rounded-lg bg-[#FAF7F2] py-3 text-sm text-[#4B5563]">
            <Lock strokeWidth={1.5} className="size-4" aria-hidden />
            <span>Payments are secure and encrypted · Razorpay</span>
          </p>

          <p className="text-center text-xs text-[#4B5563]">
            {(["terms", "privacy", "refund"] as const).map((k, i) => (
              <span key={k}>
                {i > 0 && " · "}
                <button type="button" onClick={() => setPolicy(k)} className="hover:text-[#111827]">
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
