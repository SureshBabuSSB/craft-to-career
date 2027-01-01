import { useEffect, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import QRCode from "qrcode";
import { Check, CheckCircle2, Clock, Copy, QrCode, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { getUpiSubmissionStatusFn, submitDirectUpiFn } from "@/lib/upi-payments.functions";
import {
  UTR_REGEX,
  buildUpiPaymentUri,
  type PaymentProgramKey,
  type PublicUpiConfig,
  type UpiPaymentKind,
} from "@/lib/upi-payments";

const rupees = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const POLL_INTERVAL_MS = 15_000;
const POLL_MAX_MS = 180_000;

export type DirectUpiLeadPayload = {
  name: string;
  email: string;
  phone: string;
  couponCode?: string | undefined;
  inviteToken?: string | undefined;
  paymentOption: UpiPaymentKind;
  partialAmountRupees?: number | undefined;
};

export function DirectUpiPanel({
  programKey,
  programLabel,
  amountRupees,
  upiConfig,
  onBeforeSubmit,
}: {
  programKey: PaymentProgramKey;
  programLabel: string;
  amountRupees: number;
  upiConfig: PublicUpiConfig | null;
  onBeforeSubmit: () => DirectUpiLeadPayload | null;
}) {
  const submitUpi = useServerFn(submitDirectUpiFn);
  const pollStatus = useServerFn(getUpiSubmissionStatusFn);

  const [utr, setUtr] = useState("");
  const [note, setNote] = useState("");
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState("");

  const [submissionId, setSubmissionId] = useState<string | null>(null);
  const [resultStatus, setResultStatus] = useState<"pending_verification" | "approved" | "rejected" | null>(null);
  const [receiptNumber, setReceiptNumber] = useState<string | null>(null);
  const [checkingNow, setCheckingNow] = useState(false);

  const upiId = upiConfig?.upiId?.trim() ?? "";
  const payeeName = upiConfig?.payeeName?.trim() || "Craft to Career";
  const staticQrUrl = upiConfig?.qrImageUrl?.trim() ?? "";
  const upiUri = buildUpiPaymentUri({
    upiId,
    payeeName,
    amountRupees,
    note: programLabel,
  });

  useEffect(() => {
    let active = true;
    if (!upiUri) {
      setQrDataUrl("");
      return;
    }
    QRCode.toDataURL(upiUri, { width: 220, margin: 1 })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [upiUri]);

  useEffect(() => {
    if (!submissionId || resultStatus !== "pending_verification") return;
    const startedAt = Date.now();
    const timer = window.setInterval(async () => {
      if (Date.now() - startedAt > POLL_MAX_MS) {
        window.clearInterval(timer);
        return;
      }
      try {
        const res = await pollStatus({ data: { submissionId } });
        if (!res) return;
        if (res.status === "approved") {
          setResultStatus("approved");
          setReceiptNumber(res.receiptNumber);
          window.clearInterval(timer);
        } else if (res.status === "rejected") {
          setResultStatus("rejected");
          window.clearInterval(timer);
        }
      } catch {
        // Silent retry on next poll tick
      }
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [submissionId, resultStatus, pollStatus]);

  const handleCopyUpi = async () => {
    if (!upiId) return;
    try {
      await navigator.clipboard.writeText(upiId);
      setCopied(true);
      toast.success("UPI ID copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy automatically. Please copy the UPI ID manually.");
    }
  };

  const handleCheckStatus = async () => {
    if (!submissionId) return;
    setCheckingNow(true);
    try {
      const res = await pollStatus({ data: { submissionId } });
      if (res?.status === "approved") {
        setResultStatus("approved");
        setReceiptNumber(res.receiptNumber);
      } else if (res?.status === "rejected") {
        setResultStatus("rejected");
      } else {
        toast.info("Still verifying your payment reference. Please check again shortly.");
      }
    } catch {
      toast.error("Could not check status right now.");
    } finally {
      setCheckingNow(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const lead = onBeforeSubmit();
    if (!lead) return;

    const cleanUtr = utr.replace(/\D/g, "");
    if (!UTR_REGEX.test(cleanUtr)) {
      setError("Enter the exact 12-digit UPI Reference Number (UTR).");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const res = await submitUpi({
        data: {
          programKey,
          inviteToken: lead.inviteToken,
          name: lead.name,
          email: lead.email,
          phone: lead.phone,
          couponCode: lead.couponCode,
          paymentOption: lead.paymentOption,
          partialAmountRupees: lead.partialAmountRupees,
          utr: cleanUtr,
          note: note.trim() || undefined,
        },
      });

      if (!res.ok) {
        setError(res.error);
        setSubmitting(false);
        return;
      }

      setSubmissionId(res.submissionId);
      if (res.status === "approved") {
        setResultStatus("approved");
        setReceiptNumber(res.receiptNumber);
      } else {
        setResultStatus("pending_verification");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit your UPI reference. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (resultStatus === "approved") {
    return (
      <div role="status" className="rounded-xl border border-border bg-card p-5">
        <div className="flex items-start gap-3">
          <CheckCircle2 strokeWidth={1.5} className="mt-0.5 size-6 shrink-0 text-primary-strong" aria-hidden />
          <div>
            <h3 className="text-base font-semibold text-foreground">Payment Verified & Receipt Sent</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Your Direct UPI payment has been confirmed. Your official PDF receipt and welcome email are on their way.
            </p>
          </div>
        </div>
        <dl className="mt-4 divide-y divide-border border-t border-border text-sm">
          {receiptNumber && (
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-muted-foreground">Receipt number</dt>
              <dd className="font-semibold tabular-nums text-foreground">{receiptNumber}</dd>
            </div>
          )}
          <div className="flex items-center justify-between py-2.5">
            <dt className="text-muted-foreground">Amount paid</dt>
            <dd className="font-semibold tabular-nums text-foreground">{rupees(amountRupees)}</dd>
          </div>
          <div className="flex items-center justify-between pt-2.5">
            <dt className="text-muted-foreground">Payment method</dt>
            <dd className="font-medium text-foreground">Direct UPI</dd>
          </div>
        </dl>
      </div>
    );
  }

  if (resultStatus === "pending_verification") {
    return (
      <div role="status" className="rounded-xl border border-border bg-card p-5">
        <div className="flex items-start gap-3">
          <Clock strokeWidth={1.5} className="mt-0.5 size-5 shrink-0 text-primary-strong" aria-hidden />
          <div>
            <h3 className="text-base font-semibold text-foreground">Reference Received, Verifying Payment</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              UTR <span className="font-semibold tabular-nums text-foreground">{utr}</span> for{" "}
              <span className="font-semibold tabular-nums text-foreground">{rupees(amountRupees)}</span> is queued for
              automatic verification. This page checks automatically every 15 seconds.
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={checkingNow}
            onClick={() => void handleCheckStatus()}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground transition hover:bg-secondary/60 disabled:opacity-60"
          >
            <RefreshCw strokeWidth={1.5} className={`size-4 ${checkingNow ? "animate-spin" : ""}`} aria-hidden />
            <span>{checkingNow ? "Checking…" : "Check status now"}</span>
          </button>
          <a
            href="https://wa.me/917639568280"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center px-1 text-sm font-medium text-primary-strong underline underline-offset-2"
          >
            Need help on WhatsApp?
          </a>
        </div>
      </div>
    );
  }

  if (resultStatus === "rejected") {
    return (
      <div role="alert" className="rounded-xl border border-destructive/30 bg-card p-5">
        <h3 className="text-base font-semibold text-foreground">Reference Could Not Be Verified</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          We could not confirm UTR {utr}. Please verify your 12-digit transaction reference or reach us on WhatsApp at
          +91 76395 68280.
        </p>
        <button
          type="button"
          onClick={() => {
            setResultStatus(null);
            setSubmissionId(null);
            setUtr("");
          }}
          className="mt-3 inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary-strong"
        >
          Try another UTR
        </button>
      </div>
    );
  }

  if (!upiId && !staticQrUrl) {
    return (
      <div className="rounded-xl border border-border bg-secondary/60 p-5 text-sm text-muted-foreground">
        Direct UPI receiving details are not configured yet. Please use Razorpay or contact support on WhatsApp.
      </div>
    );
  }

  const qrImgSrc = qrDataUrl || staticQrUrl;

  return (
    <div className="space-y-4 rounded-xl border border-border bg-secondary/60 p-5">
      <div className="flex flex-col items-center gap-4 border-b border-border pb-4 sm:flex-row sm:items-start">
        {qrImgSrc ? (
          <img
            src={qrImgSrc}
            alt="UPI Payment QR Code"
            className="size-40 shrink-0 rounded-lg border border-border bg-card p-2"
          />
        ) : (
          <div className="flex size-40 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground">
            <QrCode strokeWidth={1.5} className="size-10" aria-hidden />
          </div>
        )}

        <div className="min-w-0 flex-1 space-y-2 text-center sm:text-left">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Pay Exact Amount</p>
          <p className="text-2xl font-semibold tabular-nums text-foreground">{rupees(amountRupees)}</p>
          <p className="text-xs text-muted-foreground">Payee: {payeeName}</p>

          {upiId && (
            <div className="pt-1">
              <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                <span className="rounded-md border border-border bg-card px-3 py-2 text-xs font-medium text-foreground select-all">
                  {upiId}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyUpi()}
                  className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground transition hover:bg-secondary"
                >
                  {copied ? (
                    <Check strokeWidth={1.5} className="size-4 text-primary-strong" aria-hidden />
                  ) : (
                    <Copy strokeWidth={1.5} className="size-4" aria-hidden />
                  )}
                  <span>{copied ? "Copied" : "Copy UPI ID"}</span>
                </button>
              </div>
            </div>
          )}

          <p className="pt-1 text-xs leading-relaxed text-muted-foreground">
            Tip: Some UPI apps cap gallery QR scans at ₹2,000. Copy the UPI ID above to pay larger amounts directly.
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <div>
          <label htmlFor="upi-utr-input" className="block text-sm font-medium">
            12-digit UPI Reference Number (UTR)
          </label>
          <input
            id="upi-utr-input"
            type="text"
            inputMode="numeric"
            maxLength={12}
            value={utr}
            onChange={(e) => {
              setUtr(e.target.value.replace(/\D/g, "").slice(0, 12));
              if (error) setError("");
            }}
            placeholder="e.g. 736816520799"
            className="mt-1.5 h-11 w-full rounded-md border border-border bg-card px-3 text-sm tabular-nums outline-none transition placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
          <p className="mt-1 text-xs text-muted-foreground">
            Find the 12-digit UPI transaction reference ID inside GPay, PhonePe, or Paytm after paying.
          </p>
        </div>

        <div>
          <label htmlFor="upi-note-input" className="block text-sm font-medium">
            Short note <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <input
            id="upi-note-input"
            type="text"
            maxLength={240}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Paid via GPay"
            className="mt-1.5 h-11 w-full rounded-md border border-border bg-card px-3 text-sm outline-none transition placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
        </div>

        {error && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        )}

        <button
          type="button"
          disabled={submitting}
          onClick={handleSubmit}
          className="h-12 w-full rounded-lg bg-primary text-[15px] font-semibold text-primary-foreground transition hover:bg-primary-strong disabled:opacity-60"
        >
          {submitting ? "Verifying Reference…" : "Submit Payment Reference"}
        </button>
      </div>
    </div>
  );
}
