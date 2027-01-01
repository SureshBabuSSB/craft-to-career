import { useEffect, useState, type ChangeEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, RefreshCw, Upload, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  approveUpiAdminFn,
  getPaymentAdminDataFn,
  rejectUpiAdminFn,
  savePaymentSettingsAdminFn,
} from "@/lib/upi-payments.functions";
import {
  programLabelForKey,
  type PaymentMode,
  type PaymentModeSetting,
  type PaymentProgramKey,
  type UpiSubmissionRow,
  type UpiSubmissionStatus,
} from "@/lib/upi-payments";
import { DeleteTestButton, ShowTestToggle, TestEntryBadge } from "./TestEntryControls";

const modeOptions: ReadonlyArray<{ value: PaymentMode; label: string }> = [
  { value: "razorpay", label: "Razorpay" },
  { value: "direct_upi", label: "Direct UPI" },
  { value: "both", label: "Both" },
];

const statusFilters: ReadonlyArray<{ value: UpiSubmissionStatus | "all"; label: string }> = [
  { value: "pending_verification", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "all", label: "All" },
];

const rupees = (paise: number) => `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;
const dateIst = (iso: string) => `${new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST`;
const inputCls =
  "mt-1.5 h-10 w-full rounded-md border border-border bg-card px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

function statusBadge(row: UpiSubmissionRow) {
  if (row.status === "approved") {
    if (row.verification_method === "auto_hdfc_email") {
      return {
        label: "Auto Matched",
        cls: "border-primary/40 bg-primary/10 text-foreground",
      };
    }
    return {
      label: "Manual",
      cls: "border-border bg-secondary text-foreground",
    };
  }
  if (row.status === "rejected") {
    return {
      label: "Rejected",
      cls: "border-destructive/30 bg-destructive/10 text-destructive",
    };
  }
  return {
    label: "Pending",
    cls: "border-border bg-secondary/60 text-muted-foreground",
  };
}

export function PaymentsUpiAdmin() {
  const [statusFilter, setStatusFilter] = useState<UpiSubmissionStatus | "all">("pending_verification");
  const [showTest, setShowTest] = useState(false);

  const [modes, setModes] = useState<PaymentModeSetting[]>([]);
  const [upiId, setUpiId] = useState("");
  const [payeeName, setPayeeName] = useState("Craft to Career");
  const [qrImageUrl, setQrImageUrl] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [savedNotice, setSavedNotice] = useState("");

  const [approveTarget, setApproveTarget] = useState<UpiSubmissionRow | null>(null);
  const [rejectTarget, setRejectTarget] = useState<UpiSubmissionRow | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const queryClient = useQueryClient();
  const fetchAdminData = useServerFn(getPaymentAdminDataFn);
  const saveSettingsFn = useServerFn(savePaymentSettingsAdminFn);
  const approveFn = useServerFn(approveUpiAdminFn);
  const rejectFn = useServerFn(rejectUpiAdminFn);

  const query = useQuery({
    queryKey: ["admin-payments-upi", statusFilter, showTest],
    queryFn: () => fetchAdminData({ data: { status: statusFilter, showTest } }),
  });

  useEffect(() => {
    if (query.data && !hydrated) {
      setModes(query.data.modes);
      setUpiId(query.data.upiConfig.upiId);
      setPayeeName(query.data.upiConfig.payeeName || "Craft to Career");
      setQrImageUrl(query.data.upiConfig.qrImageUrl);
      setHydrated(true);
    }
  }, [query.data, hydrated]);

  const saveMutation = useMutation({
    mutationFn: () =>
      saveSettingsFn({
        data: {
          modes: modes.map((m) => ({
            program_key: m.program_key,
            payment_mode: m.payment_mode,
          })),
          upiConfig: {
            upiId: upiId.trim(),
            payeeName: payeeName.trim() || "Craft to Career",
            qrImageUrl: qrImageUrl.trim(),
          },
        },
      }),
    onSuccess: () => {
      toast.success("Payment mode & UPI settings saved");
      setSavedNotice("Settings saved.");
      void queryClient.invalidateQueries({ queryKey: ["admin-payments-upi"] });
      void queryClient.invalidateQueries({ queryKey: ["public-payment-config"] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Could not save payment settings.");
    },
  });

  const approveMutation = useMutation({
    mutationFn: (submissionId: string) => approveFn({ data: { submissionId } }),
    onSuccess: (res) => {
      toast.success(`Approved · Receipt ${res.receipt.receiptNo} sent to ${res.receipt.email}`);
      setApproveTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-payments-upi"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-enrollments"] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Approval failed.");
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ submissionId, reason }: { submissionId: string; reason: string }) =>
      rejectFn({ data: { submissionId, reason } }),
    onSuccess: () => {
      toast.success("UPI submission rejected");
      setRejectTarget(null);
      setRejectReason("");
      void queryClient.invalidateQueries({ queryKey: ["admin-payments-upi"] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Could not reject submission.");
    },
  });

  const handleQrFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
      toast.error("Upload a PNG, JPEG, or WebP QR image.");
      return;
    }
    if (file.size > 300 * 1024) {
      toast.error("Please choose a QR image under 300 KB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setQrImageUrl(reader.result);
        setSavedNotice("");
      }
    };
    reader.readAsDataURL(file);
  };

  const setProgramMode = (programKey: PaymentProgramKey, nextMode: PaymentMode) => {
    setModes((prev) => prev.map((m) => (m.program_key === programKey ? { ...m, payment_mode: nextMode } : m)));
    setSavedNotice("");
  };

  if (query.isPending && !hydrated) {
    return (
      <div aria-busy="true" className="space-y-4">
        <div className="h-44 rounded-xl bg-card p-5 shimmer" />
        <div className="h-64 rounded-xl bg-card p-5 shimmer" />
      </div>
    );
  }

  if (query.isError && !hydrated) {
    return (
      <div role="alert" className="rounded-xl border border-border bg-card p-6">
        <p className="text-sm font-semibold text-foreground">Unable to load Payments & UPI settings.</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {query.error instanceof Error ? query.error.message : "Please refresh and try again."}
        </p>
        <Button type="button" variant="outline" className="mt-4" onClick={() => void query.refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  const submissions = query.data?.submissions ?? [];

  return (
    <div className="space-y-6">
      {/* Program Payment Modes & UPI Details */}
      <section className="rounded-xl bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
          <div>
            <h2 className="font-semibold">Program Payment Modes</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Choose whether each program uses Razorpay, Direct UPI, or both on checkout.
            </p>
          </div>
          {savedNotice && <span className="text-xs font-medium text-foreground">{savedNotice}</span>}
        </div>

        <div className="divide-y divide-border">
          {modes.map((m) => (
            <div key={m.program_key} className="flex flex-wrap items-center justify-between gap-4 py-4">
              <p className="text-sm font-medium text-foreground">{m.program_label}</p>
              <div
                role="radiogroup"
                aria-label={`${m.program_label} payment mode`}
                className="inline-flex gap-1 rounded-lg bg-secondary p-1"
              >
                {modeOptions.map((opt) => {
                  const active = m.payment_mode === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setProgramMode(m.program_key, opt.value)}
                      className={`h-9 rounded-md px-3 text-sm font-medium transition ${
                        active
                          ? "bg-ink text-ink-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 border-t border-border pt-5">
          <h3 className="text-sm font-semibold">UPI Receiving Details</h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="admin-upi-id" className="block text-sm font-medium">
                UPI ID
              </label>
              <input
                id="admin-upi-id"
                type="text"
                value={upiId}
                onChange={(e) => {
                  setUpiId(e.target.value);
                  setSavedNotice("");
                }}
                placeholder="crafttocareer@hdfcbank"
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor="admin-payee-name" className="block text-sm font-medium">
                Payee Name
              </label>
              <input
                id="admin-payee-name"
                type="text"
                value={payeeName}
                onChange={(e) => {
                  setPayeeName(e.target.value);
                  setSavedNotice("");
                }}
                placeholder="Craft to Career"
                className={inputCls}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="admin-qr-url" className="block text-sm font-medium">
                Static QR Code Image fallback <span className="font-normal text-muted-foreground">(optional)</span>
              </label>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <input
                  id="admin-qr-url"
                  type="text"
                  value={qrImageUrl}
                  onChange={(e) => {
                    setQrImageUrl(e.target.value);
                    setSavedNotice("");
                  }}
                  placeholder="https://... or upload an image"
                  className="h-10 min-w-[240px] flex-1 rounded-md border border-border bg-card px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
                <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium transition hover:bg-secondary/60">
                  <Upload strokeWidth={1.5} className="size-4" aria-hidden />
                  <span>Upload QR</span>
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleQrFile} className="sr-only" />
                </label>
                {qrImageUrl && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setQrImageUrl("");
                      setSavedNotice("");
                    }}
                  >
                    Clear
                  </Button>
                )}
              </div>
              {qrImageUrl && (
                <div className="mt-3 flex items-center gap-3">
                  <img
                    src={qrImageUrl}
                    alt="Static QR preview"
                    className="size-20 rounded-lg border border-border bg-card p-1 object-contain"
                  />
                  <span className="text-xs text-muted-foreground">Static fallback QR preview</span>
                </div>
              )}
            </div>
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              disabled={saveMutation.isPending}
              onClick={() => saveMutation.mutate()}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-ink px-4 text-sm font-medium text-ink-foreground transition hover:bg-ink-soft disabled:opacity-50"
            >
              {saveMutation.isPending ? "Saving…" : "Save Settings"}
            </button>
          </div>
        </div>
      </section>

      {/* UPI Verifications Table */}
      <section className="rounded-xl bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">Direct UPI Verifications</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Auto-matched via HDFC credit emails or approve pending 12-digit UTR references in 1 click.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ShowTestToggle checked={showTest} onChange={setShowTest} />
            <Button
              type="button"
              variant="outline"
              disabled={query.isFetching}
              onClick={() => void query.refetch()}
              className="gap-2"
            >
              <RefreshCw strokeWidth={1.5} className={`size-4 ${query.isFetching ? "animate-spin" : ""}`} aria-hidden />
              <span>Refresh</span>
            </Button>
          </div>
        </div>

        <div className="mt-4 inline-flex flex-wrap gap-1 rounded-lg bg-secondary p-1">
          {statusFilters.map((f) => {
            const active = statusFilter === f.value;
            return (
              <button
                key={f.value}
                type="button"
                onClick={() => setStatusFilter(f.value)}
                className={`h-9 rounded-md px-3 text-sm font-medium transition ${
                  active
                    ? "bg-ink text-ink-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        <div className="mt-4 overflow-x-auto">
          {query.isPending ? (
            <p role="status" className="py-8 text-sm text-muted-foreground">
              Loading UPI submissions…
            </p>
          ) : submissions.length === 0 ? (
            <p className="rounded-lg border border-border bg-secondary/40 p-6 text-sm text-muted-foreground">
              No Direct UPI submissions in this view.
            </p>
          ) : (
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs font-medium text-muted-foreground">
                  <th className="p-3">Date</th>
                  <th className="p-3">Student & Program</th>
                  <th className="p-3">Amount</th>
                  <th className="p-3">12-Digit UTR</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {submissions.map((row) => {
                  const badge = statusBadge(row);
                  return (
                    <tr key={row.id}>
                      <td className="p-3 text-xs text-muted-foreground">{dateIst(row.created_at)}</td>
                      <td className="p-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-foreground">{row.student_name}</span>
                          {row.is_test && <TestEntryBadge />}
                        </div>
                        <p className="text-xs text-muted-foreground">{programLabelForKey(row.program_key)}</p>
                        <p className="text-xs text-muted-foreground">
                          {row.student_email} · {row.student_whatsapp}
                        </p>
                      </td>
                      <td className="p-3 font-semibold tabular-nums text-foreground">
                        {rupees(row.expected_amount_paise)}
                        <span className="block text-xs font-normal text-muted-foreground">{row.payment_kind}</span>
                      </td>
                      <td className="p-3 font-mono text-xs text-foreground">
                        {row.utr}
                        {row.receipt_number && (
                          <span className="mt-1 block font-sans text-xs text-muted-foreground">{row.receipt_number}</span>
                        )}
                      </td>
                      <td className="p-3">
                        <span
                          className={`inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-medium ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                        {row.rejected_reason && (
                          <p className="mt-1 text-xs text-muted-foreground">{row.rejected_reason}</p>
                        )}
                      </td>
                      <td className="p-3">
                        <div className="flex flex-wrap items-center gap-2">
                          {row.status === "pending_verification" && (
                            <>
                              <button
                                type="button"
                                onClick={() => setApproveTarget(row)}
                                className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground transition hover:bg-primary-strong"
                              >
                                <CheckCircle2 strokeWidth={1.5} className="size-4" aria-hidden />
                                <span>Approve & Send Receipt</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectTarget(row);
                                  setRejectReason("");
                                }}
                                className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition hover:bg-secondary/60"
                              >
                                <XCircle strokeWidth={1.5} className="size-4" aria-hidden />
                                <span>Reject</span>
                              </button>
                            </>
                          )}
                          {row.is_test && (
                            <DeleteTestButton
                              kind="upi_submission"
                              id={row.id}
                              name={row.student_name}
                              onDeleted={() => void query.refetch()}
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Approve Confirmation Dialog */}
      <Dialog open={!!approveTarget} onOpenChange={(o) => !o && !approveMutation.isPending && setApproveTarget(null)}>
        <DialogContent className="flex max-h-[88dvh] flex-col p-6 sm:max-w-md">
          {approveTarget && (
            <>
              <DialogTitle className="text-lg font-semibold">Approve Direct UPI Payment</DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                Confirm receipt of {rupees(approveTarget.expected_amount_paise)} (UTR {approveTarget.utr}) from{" "}
                {approveTarget.student_name}. This allocates a receipt number, emails the PDF receipt, and syncs the CRM.
              </DialogDescription>
              <div className="mt-4 flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={approveMutation.isPending}
                  onClick={() => setApproveTarget(null)}
                >
                  Cancel
                </Button>
                <button
                  type="button"
                  disabled={approveMutation.isPending}
                  onClick={() => approveMutation.mutate(approveTarget.id)}
                  className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary-strong disabled:opacity-60"
                >
                  {approveMutation.isPending ? "Approving…" : "Approve & Send Receipt"}
                </button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={!!rejectTarget} onOpenChange={(o) => !o && !rejectMutation.isPending && setRejectTarget(null)}>
        <DialogContent className="flex max-h-[88dvh] flex-col p-6 sm:max-w-md">
          {rejectTarget && (
            <>
              <DialogTitle className="text-lg font-semibold">Reject UPI Reference</DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                Mark UTR {rejectTarget.utr} ({rupees(rejectTarget.expected_amount_paise)}) from{" "}
                {rejectTarget.student_name} as rejected. No receipt number will be allocated.
              </DialogDescription>
              <label className="mt-3 block text-sm font-medium">
                Reason <span className="font-normal text-muted-foreground">(optional)</span>
                <input
                  type="text"
                  maxLength={240}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="e.g. No matching HDFC bank credit"
                  className={inputCls}
                />
              </label>
              <div className="mt-4 flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={rejectMutation.isPending}
                  onClick={() => setRejectTarget(null)}
                >
                  Cancel
                </Button>
                <button
                  type="button"
                  disabled={rejectMutation.isPending}
                  onClick={() => rejectMutation.mutate({ submissionId: rejectTarget.id, reason: rejectReason })}
                  className="inline-flex h-10 items-center rounded-lg bg-ink px-4 text-sm font-medium text-ink-foreground transition hover:bg-ink-soft disabled:opacity-50"
                >
                  {rejectMutation.isPending ? "Rejecting…" : "Confirm Reject"}
                </button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
