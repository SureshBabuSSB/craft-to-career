import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, CheckCircle2, ChevronDown, Copy, Lock, MessageCircle, X, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import {
  MAX_INVITE_RUPEES,
  MIN_INVITE_RUPEES,
  ONE_TO_ONE_FEE_RUPEES,
  computeInvitePricing,
  createInviteSchema,
  effectiveInviteExpiryDate,
  type AdminInviteSummary,
  type InviteCouponOption,
} from "@/lib/private-invites";
import {
  createCallInviteAdmin,
  listInviteCouponsAdminFn,
  revokeCallInviteAdmin,
} from "@/lib/private-invites.functions";
import { SITE_ORIGIN } from "@/lib/safe-values";
import type { CallLeadForInvite } from "./CallInviteDialog";

const inputCls =
  "mt-2 min-h-[44px] w-full rounded-[8px] border border-[#EFEAE2] bg-[#FFFFFF] px-4 text-sm font-normal text-[#111827] shadow-none outline-none transition-colors focus-visible:border-[#111827]/50 focus-visible:ring-2 focus-visible:ring-[#111827]/15";

const triggerCls =
  "group mt-2 flex min-h-[44px] h-auto w-full items-center justify-between gap-2 rounded-[8px] border border-[#EFEAE2] bg-[#FFFFFF] px-4 py-2 text-left text-sm font-normal text-[#111827] shadow-none outline-none transition-colors hover:border-[#111827]/30 focus:ring-0 focus-visible:border-[#111827]/50 focus-visible:ring-2 focus-visible:ring-[#111827]/15 disabled:cursor-not-allowed disabled:bg-[#FAF7F2] disabled:text-[#4B5563] [&>svg]:hidden";

const dropdownContentCls =
  "z-[60] w-[var(--radix-select-trigger-width)] rounded-[8px] border border-[#EFEAE2] bg-[#FFFFFF] p-1 text-[#111827] shadow-none [&_[data-radix-select-viewport]]:!h-auto [&_[data-radix-select-viewport]]:max-h-[260px] [&_svg]:stroke-[1.5]";

const dropdownItemCls =
  "min-h-[44px] w-full cursor-pointer rounded-[8px] py-2 pl-4 pr-10 text-sm font-normal text-[#111827] outline-none focus:bg-[#FAF7F2] focus:text-[#111827] data-[state=checked]:bg-[#FFF7ED] data-[state=checked]:text-[#111827]";

const NONE_COUPON_VALUE = "__none__";

const rupees = (paise: number) => `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;
const rupeesNum = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

function formatDigitsInput(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  const capped = Math.min(MAX_INVITE_RUPEES, Number(digits));
  return capped.toLocaleString("en-IN");
}

function parseFormattedRupees(raw: string): number {
  const digits = raw.replace(/\D/g, "");
  return digits ? Number(digits) : 0;
}

function formatShortDate(d: Date | string) {
  return new Date(d).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

function formatMonthDay(d: Date | string) {
  return new Date(d).toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

function couponCourseLabel(course: string): string {
  if (course === "comm") return "Career Communication";
  if (course === "uiux") return "UI/UX + AI Design";
  if (course === "one-to-one") return "1:1 Mentorship";
  return "All courses";
}

function isAuthError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /unauthorized|invalid token|jwt|session|admin access required/i.test(msg);
}

async function ensureFreshSession(): Promise<boolean> {
  const { data } = await supabase.auth.getSession();
  const session = data.session;
  if (!session) return false;
  const expiresAtMs = (session.expires_at ?? 0) * 1000;
  if (expiresAtMs && expiresAtMs - Date.now() < 60_000) {
    const { data: refreshed, error } = await supabase.auth.refreshSession();
    return !error && Boolean(refreshed.session);
  }
  return true;
}

type CouponLoadState = "loading" | "ready" | "error";

export function CreatePaymentModal({
  lead,
  existingInvite,
  onClose,
  onInviteUpdated,
  onOpenCouponsTab,
}: {
  lead: CallLeadForInvite | null;
  existingInvite: AdminInviteSummary | null;
  onClose: () => void;
  onInviteUpdated: (invite: AdminInviteSummary) => void;
  onOpenCouponsTab?: () => void;
}) {
  const createInvite = useServerFn(createCallInviteAdmin);
  const revokeInvite = useServerFn(revokeCallInviteAdmin);
  const loadCoupons = useServerFn(listInviteCouponsAdminFn);
  const loadCouponsRef = useRef(loadCoupons);
  loadCouponsRef.current = loadCoupons;

  const [step, setStep] = useState<1 | 2>(1);
  const [studentName, setStudentName] = useState("");
  const [studentEmail, setStudentEmail] = useState("");
  const [studentWhatsapp, setStudentWhatsapp] = useState("");

  const [coupons, setCoupons] = useState<InviteCouponOption[]>([]);
  const [couponState, setCouponState] = useState<CouponLoadState>("loading");
  const [couponError, setCouponError] = useState("");
  const [selectedCouponCode, setSelectedCouponCode] = useState("");

  const [pricingMode, setPricingMode] = useState<"standard" | "custom">("standard");
  const [customFeeText, setCustomFeeText] = useState(ONE_TO_ONE_FEE_RUPEES.toLocaleString("en-IN"));
  const [acceptPartial, setAcceptPartial] = useState(false);
  const [firstPaymentText, setFirstPaymentText] = useState("5,000");
  const [expiryDays, setExpiryDays] = useState<3 | 7 | 14>(7);

  const [busy, setBusy] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [sessionExpired, setSessionExpired] = useState(false);
  const [generatedInvite, setGeneratedInvite] = useState<AdminInviteSummary | null>(null);

  const fetchActiveCoupons = useCallback(async () => {
    setCouponState("loading");
    setCouponError("");
    try {
      const hasSession = await ensureFreshSession();
      if (!hasSession) {
        setSessionExpired(true);
        setCouponState("error");
        setCouponError("Admin session expired. Sign in again to load codes.");
        setCoupons([]);
        return;
      }
      const rows = await loadCouponsRef.current();
      setCoupons(rows);
      setCouponState("ready");
      setSessionExpired(false);
    } catch (err) {
      setCoupons([]);
      setCouponState("error");
      if (isAuthError(err)) {
        setSessionExpired(true);
        setCouponError("Admin session could not be verified. Sign in again or retry.");
      } else {
        setCouponError(err instanceof Error ? err.message : "Could not load discount codes.");
      }
    }
  }, []);

  useEffect(() => {
    if (!lead) return;
    setStep(1);
    setStudentName(lead.name);
    setStudentEmail(lead.email ?? "");
    setStudentWhatsapp(lead.phone ?? "");
    setSelectedCouponCode("");
    setPricingMode("standard");
    setCustomFeeText(ONE_TO_ONE_FEE_RUPEES.toLocaleString("en-IN"));
    setAcceptPartial(false);
    setFirstPaymentText("5,000");
    setExpiryDays(7);
    setError("");
    setSessionExpired(false);
    setCopied(false);
    setGeneratedInvite(existingInvite && existingInvite.effectiveStatus === "pending" ? existingInvite : null);
    void fetchActiveCoupons();
  }, [lead?.id, existingInvite?.id, fetchActiveCoupons]);

  const activeOrigin = typeof window !== "undefined" ? window.location.origin : SITE_ORIGIN;
  const inviteUrl = generatedInvite ? `${activeOrigin}/enroll?invite=${generatedInvite.token}` : "";
  const prodUrl = generatedInvite ? `${SITE_ORIGIN}/enroll?invite=${generatedInvite.token}` : "";

  const isCustomMode = pricingMode === "custom";
  const selectedCoupon = !isCustomMode ? (coupons.find((c) => c.code === selectedCouponCode) ?? null) : null;
  const customFeeNum = parseFormattedRupees(customFeeText);
  const firstPaymentNum = parseFormattedRupees(firstPaymentText);

  const pricing = computeInvitePricing({
    baseRupees: ONE_TO_ONE_FEE_RUPEES,
    customAmountEnabled: isCustomMode,
    customRupees: customFeeNum >= MIN_INVITE_RUPEES ? customFeeNum : ONE_TO_ONE_FEE_RUPEES,
    coupon: selectedCoupon
      ? {
          code: selectedCoupon.code,
          discountType: selectedCoupon.discountType,
          discountValue: selectedCoupon.discountValue,
        }
      : null,
  });

  const feeDiffFromBase = pricing.finalRupees - ONE_TO_ONE_FEE_RUPEES;
  const effectiveExpiry = effectiveInviteExpiryDate({
    expiryDays,
    couponExpiresAt: selectedCoupon?.expiresAt ?? null,
  });
  const couponCapsExpiry = Boolean(
    selectedCoupon?.expiresAt &&
      new Date(selectedCoupon.expiresAt).getTime() < Date.now() + expiryDays * 24 * 60 * 60 * 1000,
  );

  const clearErrors = () => {
    if (error) setError("");
  };

  const validateStep1 = () => {
    const partial = createInviteSchema.safeParse({
      callRequestId: lead?.id ?? "00000000-0000-4000-8000-000000000000",
      studentName,
      studentEmail,
      studentWhatsapp,
      couponCode: null,
      customAmountEnabled: false,
      amountRupees: ONE_TO_ONE_FEE_RUPEES,
      acceptPartial: false,
      expiryDays,
    });
    if (!partial.success) {
      setError(partial.error.issues[0]?.message ?? "Please check the student details.");
      return false;
    }
    const digits = studentWhatsapp.replace(/\D/g, "");
    if (digits.length > 0 && digits.length < 10) {
      setError("Enter a valid 10-digit WhatsApp number or leave blank.");
      return false;
    }
    setError("");
    return true;
  };

  const handleStepSwitch = (target: 1 | 2) => {
    if (generatedInvite) return;
    if (target === 1) {
      clearErrors();
      setStep(1);
      return;
    }
    if (validateStep1()) setStep(2);
  };

  const handleReauth = async () => {
    await supabase.auth.signOut();
    onClose();
  };

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    if (!lead || generatedInvite) return;
    if (step === 1) {
      handleStepSwitch(2);
      return;
    }
    if (!validateStep1()) {
      setStep(1);
      return;
    }

    if (isCustomMode) {
      if (customFeeNum < MIN_INVITE_RUPEES || customFeeNum > MAX_INVITE_RUPEES) {
        setError(`Enter a custom fee between ₹${MIN_INVITE_RUPEES} and ₹${MAX_INVITE_RUPEES.toLocaleString("en-IN")}.`);
        return;
      }
      if (acceptPartial && (firstPaymentNum < MIN_INVITE_RUPEES || firstPaymentNum >= customFeeNum)) {
        setError(`First payment must be between ₹${MIN_INVITE_RUPEES} and ₹${(customFeeNum - 1).toLocaleString("en-IN")}.`);
        return;
      }
    }

    const parsed = createInviteSchema.safeParse({
      callRequestId: lead.id,
      studentName,
      studentEmail,
      studentWhatsapp,
      couponCode: !isCustomMode && selectedCoupon ? selectedCoupon.code : null,
      customAmountEnabled: isCustomMode,
      amountRupees: isCustomMode ? customFeeNum : ONE_TO_ONE_FEE_RUPEES,
      acceptPartial: isCustomMode ? acceptPartial : false,
      expiryDays,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please verify the invite fields.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const hasSession = await ensureFreshSession();
      if (!hasSession) {
        setSessionExpired(true);
        setError("Your admin session has expired. Sign in again to generate this invite.");
        setBusy(false);
        return;
      }
      const created = await createInvite({ data: parsed.data });
      setGeneratedInvite(created);
      onInviteUpdated(created);
      toast.success("Private payment invite generated");
    } catch (err) {
      if (isAuthError(err)) {
        setSessionExpired(true);
        setError("Your admin session could not be verified. Sign in again and retry.");
      } else {
        setError(err instanceof Error ? err.message : "Could not create payment invite.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      toast.success("Invite link copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy automatically. Please copy the link manually.");
    }
  };

  const handleRevoke = async () => {
    if (!generatedInvite) return;
    setRevoking(true);
    try {
      const hasSession = await ensureFreshSession();
      if (!hasSession) {
        setSessionExpired(true);
        setError("Your admin session expired. Sign in again to revoke this invite.");
        setRevoking(false);
        return;
      }
      const updated = await revokeInvite({ data: { inviteId: generatedInvite.id } });
      onInviteUpdated(updated);
      setGeneratedInvite(null);
      setStep(2);
      toast.success("Payment invite revoked");
    } catch (err) {
      if (isAuthError(err)) {
        setSessionExpired(true);
        toast.error("Admin session expired. Please sign in again.");
      } else {
        toast.error(err instanceof Error ? err.message : "Could not revoke invite.");
      }
    } finally {
      setRevoking(false);
    }
  };

  const whatsappDigits = (generatedInvite?.student_whatsapp || studentWhatsapp).replace(/\D/g, "");
  const whatsappTarget = whatsappDigits.length === 10 ? `91${whatsappDigits}` : whatsappDigits;
  const whatsappShareUrl = inviteUrl
    ? `https://wa.me/${whatsappTarget}?text=${encodeURIComponent(
        `Hi ${studentName.split(" ")[0] || "there"}, here is your private enrollment link for the Craft to Career 1:1 Mentorship Program: ${inviteUrl}`,
      )}`
    : "#";

  const step1State: "completed" | "active" = step === 2 || generatedInvite ? "completed" : "active";
  const step2State: "completed" | "active" | "upcoming" = generatedInvite
    ? "completed"
    : step === 2
      ? "active"
      : "upcoming";

  const expiryOptions: ReadonlyArray<{ days: 3 | 7 | 14; subtitle: string }> = [
    { days: 3, subtitle: "Short booking window" },
    { days: 7, subtitle: "Default" },
    { days: 14, subtitle: "Extended window" },
  ];

  const expirySummarySubtitle = (days: 3 | 7 | 14, defaultSub: string) => {
    if (!selectedCoupon?.expiresAt) return defaultSub;
    const cappedDate = effectiveInviteExpiryDate({ expiryDays: days, couponExpiresAt: selectedCoupon.expiresAt });
    const rawDate = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    if (cappedDate.getTime() < rawDate.getTime()) {
      return `Capped to coupon expiry (${formatMonthDay(cappedDate)})`;
    }
    return defaultSub;
  };

  const couponTriggerLabel =
    couponState === "loading"
      ? "Loading codes…"
      : selectedCoupon
        ? `${selectedCoupon.code} · ${rupeesNum(selectedCoupon.discountValue)} off`
        : "No discount code";

  return (
    <Dialog open={!!lead} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[min(94dvh,760px)] w-[calc(100%-1.5rem)] max-w-[460px] flex-col gap-0 overflow-hidden rounded-[16px] border border-[#EFEAE2] bg-[#FFFFFF] p-0 text-[#111827] shadow-none [&>button]:hidden">
        {lead && (
          <form onSubmit={handleGenerate} noValidate className="flex min-h-0 flex-1 flex-col">
            {/* Pinned Header + Bidirectional Step Progress */}
            <div className="shrink-0 border-b border-[#EFEAE2] px-6 pb-2 pt-4">
              <div className="flex items-center justify-between gap-4">
                <DialogTitle className="text-lg font-semibold leading-[1.3] text-[#111827]">
                  Create 1:1 Payment Invite
                </DialogTitle>
                <DialogDescription className="sr-only">
                  Configure and generate a private 1:1 Mentorship enrollment link for {lead.name}.
                </DialogDescription>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close modal"
                  className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[8px] text-[#4B5563] transition-colors hover:bg-[#FAF7F2] hover:text-[#111827] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827]/15"
                >
                  <X strokeWidth={1.5} className="size-5" aria-hidden />
                </button>
              </div>

              {!generatedInvite ? (
                <div className="grid grid-cols-2 gap-2" aria-label="Invite steps">
                  <button
                    type="button"
                    onClick={() => handleStepSwitch(1)}
                    aria-current={step1State === "active" ? "step" : undefined}
                    className="group flex min-h-[44px] flex-col justify-center rounded-[8px] px-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827]/15"
                  >
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs ${
                        step1State === "active"
                          ? "font-semibold text-[#111827]"
                          : "font-normal text-[#4B5563] group-hover:text-[#111827]"
                      }`}
                    >
                      {step1State === "completed" && (
                        <Check strokeWidth={1.5} className="size-3.5 shrink-0 text-[#111827]" aria-hidden />
                      )}
                      <span>1 Student</span>
                    </span>
                    <span
                      className={`mt-2 block h-1 w-full rounded-[8px] transition-colors ${
                        step1State === "active"
                          ? "bg-[#F97316]"
                          : "bg-[#111827]/25 group-hover:bg-[#111827]/45"
                      }`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleStepSwitch(2)}
                    aria-current={step2State === "active" ? "step" : undefined}
                    className="group flex min-h-[44px] flex-col justify-center rounded-[8px] px-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827]/15"
                  >
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs ${
                        step2State === "active"
                          ? "font-semibold text-[#111827]"
                          : "font-normal text-[#4B5563] group-hover:text-[#111827]"
                      }`}
                    >
                      <span>2 Fee & Link</span>
                    </span>
                    <span
                      className={`mt-2 block h-1 w-full rounded-[8px] transition-colors ${
                        step2State === "active" ? "bg-[#F97316]" : "bg-[#EFEAE2]"
                      }`}
                    />
                  </button>
                </div>
              ) : (
                <div className="mt-2 flex items-center gap-2 text-xs font-semibold text-[#111827]">
                  <span className="h-1 flex-1 rounded-[8px] bg-[#F97316]" />
                  <span>Ready to share</span>
                </div>
              )}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 py-4">
              {generatedInvite ? (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-4 rounded-[8px] border border-[#EFEAE2] bg-[#FAF7F2] p-4">
                    <div className="flex items-start gap-2">
                      <CheckCircle2 strokeWidth={1.5} className="mt-0.5 size-5 shrink-0 text-[#111827]" aria-hidden />
                      <div>
                        <p className="text-sm font-semibold text-[#111827]">Private link ready</p>
                        <p className="mt-1 text-xs font-normal text-[#4B5563]">
                          Valid until {formatShortDate(generatedInvite.expires_at)}
                          {generatedInvite.coupon_code ? ` · Code ${generatedInvite.coupon_code}` : ""}
                        </p>
                      </div>
                    </div>
                    <span className="text-base font-semibold tabular-nums text-[#111827]">
                      {rupees(generatedInvite.amount_paise)}
                    </span>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-[#4B5563]">Private Enrollment URL</p>
                    <p className="mt-2 break-all rounded-[8px] border border-[#EFEAE2] bg-[#FAF7F2] p-4 text-xs font-normal text-[#111827] select-all">
                      {inviteUrl}
                    </p>
                    {activeOrigin !== SITE_ORIGIN && (
                      <p className="mt-2 break-all text-xs font-normal text-[#4B5563]">
                        Production URL: {prodUrl}
                      </p>
                    )}
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[8px] bg-[#F97316] px-4 text-sm font-semibold text-[#111827] transition-colors hover:bg-[#EA580C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827]/25"
                    >
                      {copied ? (
                        <Check strokeWidth={1.5} className="size-4" aria-hidden />
                      ) : (
                        <Copy strokeWidth={1.5} className="size-4" aria-hidden />
                      )}
                      <span>{copied ? "Copied" : "Copy Link"}</span>
                    </button>

                    <a
                      href={whatsappShareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[8px] border border-[#EFEAE2] bg-[#FFFFFF] px-4 text-sm font-semibold text-[#111827] transition-colors hover:bg-[#FAF7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827]/15"
                    >
                      <MessageCircle strokeWidth={1.5} className="size-4" aria-hidden />
                      <span>Share on WhatsApp</span>
                    </a>
                  </div>

                  <div className="border-t border-[#EFEAE2] pt-2">
                    <button
                      type="button"
                      disabled={revoking}
                      onClick={handleRevoke}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-[8px] px-2 text-sm font-semibold text-[#4B5563] transition-colors hover:text-[#111827] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827]/15 disabled:opacity-50"
                    >
                      <XCircle strokeWidth={1.5} className="size-4" aria-hidden />
                      <span>{revoking ? "Revoking…" : "Revoke Link"}</span>
                    </button>
                  </div>
                </div>
              ) : step === 1 ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 border-b border-[#EFEAE2] pb-4 text-xs font-normal text-[#4B5563]">
                    <Lock strokeWidth={1.5} className="size-4 shrink-0 text-[#F97316]" aria-hidden />
                    <span>1:1 Mentorship · 8 Weeks · 48 Guided Days</span>
                  </div>

                  <label className="block text-sm font-semibold text-[#111827]">
                    Student Name
                    <input
                      value={studentName}
                      onChange={(e) => {
                        setStudentName(e.target.value);
                        clearErrors();
                      }}
                      required
                      placeholder="Full name"
                      className={inputCls}
                    />
                  </label>

                  <div>
                    <label className="block text-sm font-semibold text-[#111827]" htmlFor="invite-modal-email">
                      Email Address <span className="font-normal text-[#4B5563]">(optional)</span>
                    </label>
                    <input
                      id="invite-modal-email"
                      type="email"
                      value={studentEmail}
                      onChange={(e) => {
                        setStudentEmail(e.target.value);
                        clearErrors();
                      }}
                      placeholder="student@example.com"
                      className={inputCls}
                    />
                    <p className="mt-2 text-xs font-normal text-[#4B5563]">
                      Leave blank to collect on checkout.
                    </p>
                  </div>

                  <label className="block text-sm font-semibold text-[#111827]">
                    WhatsApp Number
                    <input
                      type="tel"
                      value={studentWhatsapp}
                      onChange={(e) => {
                        setStudentWhatsapp(e.target.value);
                        clearErrors();
                      }}
                      placeholder="+91 98765 43210"
                      className={inputCls}
                    />
                  </label>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Clean Fee Summary Strip */}
                  <div className="rounded-[8px] border border-[#EFEAE2] bg-[#FAF7F2] px-4 py-2">
                    <div className="flex items-center justify-between text-sm text-[#4B5563]">
                      <span>Base fee</span>
                      <span className="tabular-nums text-[#111827]">{rupeesNum(ONE_TO_ONE_FEE_RUPEES)}</span>
                    </div>

                    {selectedCoupon && pricing.discountRupees > 0 && !isCustomMode && (
                      <div className="mt-2 flex items-center justify-between text-sm text-[#4B5563]">
                        <span>Discount ({selectedCoupon.code})</span>
                        <span className="font-semibold tabular-nums text-[#111827]">
                          -{rupeesNum(pricing.discountRupees)}
                        </span>
                      </div>
                    )}

                    {isCustomMode && feeDiffFromBase !== 0 && (
                      <div className="mt-2 flex items-center justify-between text-sm text-[#4B5563]">
                        <span>Fee adjustment</span>
                        <span className="font-semibold tabular-nums text-[#111827]">
                          {feeDiffFromBase < 0
                            ? `-${rupeesNum(Math.abs(feeDiffFromBase))}`
                            : `+${rupeesNum(feeDiffFromBase)}`}
                        </span>
                      </div>
                    )}

                    <div className="mt-2 flex items-center justify-between border-t border-[#EFEAE2] pt-2">
                      <span className="text-sm font-semibold text-[#111827]">
                        Total payable
                        {isCustomMode && acceptPartial && (
                          <span className="ml-2 text-xs font-normal tabular-nums text-[#4B5563]">
                            (Min advance {rupeesNum(firstPaymentNum || MIN_INVITE_RUPEES)})
                          </span>
                        )}
                      </span>
                      <span className="text-lg font-semibold tabular-nums text-[#111827]">
                        {rupeesNum(pricing.finalRupees)}
                      </span>
                    </div>
                  </div>

                  {/* Single 2-Option Segmented Switch */}
                  <div>
                    <p className="text-sm font-semibold text-[#111827]">Pricing mode</p>
                    <div
                      role="tablist"
                      aria-label="Pricing mode"
                      className="mt-2 grid grid-cols-2 gap-1 rounded-[8px] border border-[#EFEAE2] bg-[#FAF7F2] p-1"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={pricingMode === "standard"}
                        onClick={() => {
                          setPricingMode("standard");
                          setAcceptPartial(false);
                          clearErrors();
                        }}
                        className={`min-h-[44px] rounded-[8px] px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827]/15 ${
                          pricingMode === "standard"
                            ? "border border-[#EFEAE2] bg-[#FFFFFF] text-[#111827]"
                            : "text-[#4B5563] hover:text-[#111827]"
                        }`}
                      >
                        Standard / Coupon
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={pricingMode === "custom"}
                        onClick={() => {
                          setPricingMode("custom");
                          setSelectedCouponCode("");
                          clearErrors();
                        }}
                        className={`min-h-[44px] rounded-[8px] px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827]/15 ${
                          pricingMode === "custom"
                            ? "border border-[#EFEAE2] bg-[#FFFFFF] text-[#111827]"
                            : "text-[#4B5563] hover:text-[#111827]"
                        }`}
                      >
                        Custom fee
                      </button>
                    </div>
                  </div>

                  {/* In-Place Swappable Mode Panel */}
                  {pricingMode === "standard" ? (
                    <div className="space-y-4">
                      <div>
                        <label htmlFor="invite-coupon-trigger" className="block text-sm font-semibold text-[#111827]">
                          Discount Code
                        </label>
                        {couponState === "error" ? (
                          <div className="mt-2 flex items-center justify-between gap-2 rounded-[8px] border border-[#EFEAE2] bg-[#FAF7F2] px-4 py-2">
                            <p className="text-xs font-normal text-[#4B5563]">{couponError}</p>
                            <button
                              type="button"
                              onClick={() => void fetchActiveCoupons()}
                              className="inline-flex min-h-[44px] shrink-0 items-center rounded-[8px] border border-[#EFEAE2] bg-[#FFFFFF] px-4 text-xs font-semibold text-[#111827] hover:bg-[#FAF7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827]/15"
                            >
                              Retry
                            </button>
                          </div>
                        ) : (
                          <Select
                            disabled={couponState === "loading"}
                            value={selectedCouponCode || NONE_COUPON_VALUE}
                            onValueChange={(val) => {
                              setSelectedCouponCode(val === NONE_COUPON_VALUE ? "" : val);
                              clearErrors();
                            }}
                          >
                            <SelectTrigger id="invite-coupon-trigger" className={triggerCls}>
                              <span className="sr-only">
                                <SelectValue />
                              </span>
                              <span className="truncate font-normal text-[#111827]">{couponTriggerLabel}</span>
                              <span
                                aria-hidden
                                className="inline-flex shrink-0 items-center text-[#4B5563] transition-transform duration-150 group-data-[state=open]:rotate-180"
                              >
                                <ChevronDown strokeWidth={1.5} className="size-4" />
                              </span>
                            </SelectTrigger>
                            <SelectContent position="popper" sideOffset={4} className={dropdownContentCls}>
                              <SelectItem value={NONE_COUPON_VALUE} className={dropdownItemCls}>
                                <div className="flex flex-col">
                                  <span className="font-semibold text-[#111827]">No discount code</span>
                                  <span className="text-xs font-normal text-[#4B5563]">
                                    Standard 1:1 fee {rupeesNum(ONE_TO_ONE_FEE_RUPEES)}
                                  </span>
                                </div>
                              </SelectItem>
                              {coupons.map((c) => (
                                <SelectItem key={c.id} value={c.code} className={dropdownItemCls}>
                                  <div className="flex flex-col">
                                    <span className="font-semibold tabular-nums text-[#111827]">
                                      {c.code} · {rupeesNum(c.discountValue)} off
                                    </span>
                                    <span className="text-xs font-normal text-[#4B5563]">
                                      {couponCourseLabel(c.course)}
                                      {c.expiresAt ? ` · Expires ${formatMonthDay(c.expiresAt)}` : ""}
                                    </span>
                                  </div>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                        {couponState === "ready" && coupons.length === 0 && (
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs font-normal text-[#4B5563]">No active codes for 1:1 yet.</p>
                            {onOpenCouponsTab && (
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onOpenCouponsTab();
                                }}
                                className="min-h-[44px] rounded-[8px] px-2 text-xs font-semibold text-[#111827] underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827]/15"
                              >
                                Manage Discount codes
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      <div>
                        <label htmlFor="invite-expiry-trigger" className="block text-sm font-semibold text-[#111827]">
                          Link Expiry
                        </label>
                        <Select
                          value={String(expiryDays)}
                          onValueChange={(val) => setExpiryDays(Number(val) as 3 | 7 | 14)}
                        >
                          <SelectTrigger id="invite-expiry-trigger" className={triggerCls}>
                            <span className="sr-only">
                              <SelectValue />
                            </span>
                            <span className="truncate font-normal text-[#111827]">{expiryDays} days</span>
                            <span
                              aria-hidden
                              className="inline-flex shrink-0 items-center text-[#4B5563] transition-transform duration-150 group-data-[state=open]:rotate-180"
                            >
                              <ChevronDown strokeWidth={1.5} className="size-4" />
                            </span>
                          </SelectTrigger>
                          <SelectContent position="popper" sideOffset={4} className={dropdownContentCls}>
                            {expiryOptions.map((opt) => (
                              <SelectItem key={opt.days} value={String(opt.days)} className={dropdownItemCls}>
                                <div className="flex flex-col">
                                  <span className="font-semibold text-[#111827]">{opt.days} days</span>
                                  <span className="text-xs font-normal text-[#4B5563]">
                                    {expirySummarySubtitle(opt.days, opt.subtitle)}
                                  </span>
                                </div>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <p className="mt-2 text-xs font-normal text-[#4B5563]">
                          {couponCapsExpiry
                            ? `Capped to coupon expiry (${formatShortDate(effectiveExpiry)}).`
                            : "Auto expires to protect mentor availability."}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className={acceptPartial ? "grid grid-cols-1 gap-4 sm:grid-cols-2" : "grid grid-cols-1"}>
                        <div>
                          <label htmlFor="custom-fee-input" className="block text-sm font-semibold text-[#111827]">
                            Custom fee (₹)
                          </label>
                          <div className="relative mt-2">
                            <span
                              aria-hidden
                              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#4B5563]"
                            >
                              ₹
                            </span>
                            <input
                              id="custom-fee-input"
                              type="text"
                              inputMode="numeric"
                              value={customFeeText}
                              onChange={(e) => {
                                setCustomFeeText(formatDigitsInput(e.target.value));
                                clearErrors();
                              }}
                              placeholder="20,000"
                              className="min-h-[44px] w-full rounded-[8px] border border-[#EFEAE2] bg-[#FFFFFF] pl-8 pr-4 text-sm font-normal tabular-nums text-[#111827] shadow-none outline-none transition-colors focus-visible:border-[#111827]/50 focus-visible:ring-2 focus-visible:ring-[#111827]/15"
                            />
                          </div>
                        </div>

                        {acceptPartial && (
                          <div>
                            <label htmlFor="first-payment-input" className="block text-sm font-semibold text-[#111827]">
                              First payment (₹)
                            </label>
                            <div className="relative mt-2">
                              <span
                                aria-hidden
                                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#4B5563]"
                              >
                                ₹
                              </span>
                              <input
                                id="first-payment-input"
                                type="text"
                                inputMode="numeric"
                                value={firstPaymentText}
                                onChange={(e) => {
                                  setFirstPaymentText(formatDigitsInput(e.target.value));
                                  clearErrors();
                                }}
                                placeholder="5,000"
                                className="min-h-[44px] w-full rounded-[8px] border border-[#EFEAE2] bg-[#FFFFFF] pl-8 pr-4 text-sm font-normal tabular-nums text-[#111827] shadow-none outline-none transition-colors focus-visible:border-[#111827]/50 focus-visible:ring-2 focus-visible:ring-[#111827]/15"
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm font-normal text-[#111827]">
                        <input
                          type="checkbox"
                          checked={acceptPartial}
                          onChange={(e) => {
                            setAcceptPartial(e.target.checked);
                            clearErrors();
                          }}
                          className="size-4 accent-[#F97316]"
                        />
                        <span>Allow partial advance payment</span>
                      </label>

                      <div>
                        <label htmlFor="invite-expiry-custom-trigger" className="block text-sm font-semibold text-[#111827]">
                          Link Expiry
                        </label>
                        <Select
                          value={String(expiryDays)}
                          onValueChange={(val) => setExpiryDays(Number(val) as 3 | 7 | 14)}
                        >
                          <SelectTrigger id="invite-expiry-custom-trigger" className={triggerCls}>
                            <span className="sr-only">
                              <SelectValue />
                            </span>
                            <span className="truncate font-normal text-[#111827]">{expiryDays} days</span>
                            <span
                              aria-hidden
                              className="inline-flex shrink-0 items-center text-[#4B5563] transition-transform duration-150 group-data-[state=open]:rotate-180"
                            >
                              <ChevronDown strokeWidth={1.5} className="size-4" />
                            </span>
                          </SelectTrigger>
                          <SelectContent position="popper" sideOffset={4} className={dropdownContentCls}>
                            {expiryOptions.map((opt) => (
                              <SelectItem key={opt.days} value={String(opt.days)} className={dropdownItemCls}>
                                <div className="flex flex-col">
                                  <span className="font-semibold text-[#111827]">{opt.days} days</span>
                                  <span className="text-xs font-normal text-[#4B5563]">{opt.subtitle}</span>
                                </div>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="mt-4 rounded-[8px] border border-destructive/30 bg-[#FFF7ED] px-4 py-2 text-sm font-normal text-[#111827]"
                >
                  <p>{error}</p>
                  {sessionExpired && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void handleReauth()}
                        className="inline-flex min-h-[44px] items-center rounded-[8px] bg-[#111827] px-4 text-xs font-semibold text-[#FFFDF9]"
                      >
                        Sign in again
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Pinned Footer */}
            <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[#EFEAE2] bg-[#FFFDF9] px-6 py-2">
              {generatedInvite ? (
                <>
                  <button
                    key="ready-another"
                    type="button"
                    onClick={() => {
                      setGeneratedInvite(null);
                      setStep(2);
                    }}
                    className="inline-flex min-h-[44px] items-center rounded-[8px] px-2 text-sm font-semibold text-[#4B5563] hover:text-[#111827] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827]/15"
                  >
                    Create another
                  </button>
                  <button
                    key="ready-close"
                    type="button"
                    onClick={onClose}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-[8px] bg-[#F97316] px-4 text-sm font-semibold text-[#111827] transition-colors hover:bg-[#EA580C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827]/25"
                  >
                    Close
                  </button>
                </>
              ) : step === 1 ? (
                <>
                  <button
                    key="step1-cancel"
                    type="button"
                    onClick={onClose}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-[8px] border border-[#EFEAE2] bg-[#FFFFFF] px-4 text-sm font-semibold text-[#111827] transition-colors hover:bg-[#FAF7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827]/15"
                  >
                    Cancel
                  </button>
                  <button
                    key="step1-continue"
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      handleStepSwitch(2);
                    }}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-[8px] bg-[#F97316] px-6 text-sm font-semibold text-[#111827] transition-colors hover:bg-[#EA580C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827]/25"
                  >
                    Continue
                  </button>
                </>
              ) : (
                <>
                  <button
                    key="step2-back"
                    type="button"
                    onClick={() => handleStepSwitch(1)}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-[8px] border border-[#EFEAE2] bg-[#FFFFFF] px-4 text-sm font-semibold text-[#111827] transition-colors hover:bg-[#FAF7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827]/15"
                  >
                    Back
                  </button>
                  <button
                    key="step2-submit"
                    type="submit"
                    disabled={busy}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-[8px] bg-[#F97316] px-6 text-sm font-semibold text-[#111827] transition-colors hover:bg-[#EA580C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827]/25 disabled:opacity-60"
                  >
                    {busy ? "Generating Link…" : "Generate Payment Link"}
                  </button>
                </>
              )}
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
