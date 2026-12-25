import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { RefreshCw, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getPaidAttendees, resendPaidConfirmation, sendPaidMeetLink } from "@/lib/paid-webinar.functions";
import { paidMeetAllowed, paidReceiptNumber, paidSendTime, type PaidTrack } from "@/lib/paid-webinar";
import { MEET_LINK } from "@/lib/webinar-meet";
import { formatSendTime, MEET_SELECTION_LIMIT } from "@/lib/webinar-delivery";

/** Paid attendees: who got the confirmation email with receipt, and scheduling the Google Meet link for the people selected. */
export function PaidWebinarEmails() {
  const [track, setTrack] = useState<PaidTrack>("tamil");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [meetLink, setMeetLink] = useState("");
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const fetchList = useServerFn(getPaidAttendees);
  const send = useServerFn(sendPaidMeetLink);
  const retry = useServerFn(resendPaidConfirmation);
  const query = useQuery({ queryKey: ["paid-webinar-admin", "attendees", track], queryFn: () => fetchList({ data: { track } }) });
  // Prefill the saved link once per language only; later refreshes must never overwrite what the admin is typing.
  const seeded = useRef<PaidTrack | null>(null);
  useEffect(() => {
    if (!query.data || query.isPlaceholderData || seeded.current === track) return;
    seeded.current = track;
    const latest = query.data.deliveries[0];
    setMeetLink(latest?.meet_link ?? "");
    setNote(latest?.note ?? "");
  }, [track, query.data, query.isPlaceholderData]);
  const deliveries = new Map((query.data?.deliveries ?? []).map((d) => [d.registration_id, d]));
  type Row = NonNullable<typeof query.data>["rows"][number];
  let sendAt: number | null = null;
  try {
    sendAt = paidSendTime(query.data?.sessionStart ?? null).sendAt;
  } catch {
    /* Missing timing disables scheduling. */
  }
  const rows = query.data?.rows ?? [];
  const canPick = (r: Row) => paidMeetAllowed(deliveries.get(r.id)?.status ?? null, false);
  const eligible = rows.filter(canPick);
  const selected = eligible.filter((r) => picked.has(r.id));
  const allOn = eligible.length > 0 && selected.length === Math.min(eligible.length, MEET_SELECTION_LIMIT);
  const linkOk = MEET_LINK.test(meetLink.trim());
  const toggle = (id: string) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const submit = async () => {
    if (!linkOk) return void toast.error("Enter a Google Meet link like https://meet.google.com/abc-defg-hij");
    if (!selected.length || sendAt === null) return;
    if (!window.confirm(`Schedule the Google Meet link for ${selected.length} selected paid attendees at ${formatSendTime(sendAt)}? If that time has passed, you will be asked before sending now.`)) return;
    setSending(true);
    try {
      const data = { track, ids: selected.map((s) => s.id), meetLink: meetLink.trim(), note, confirmLate: false };
      let r = await send({ data });
      if (r.needsConfirmation) {
        if (!window.confirm(`The one-hour reminder time (${formatSendTime(r.sendAt)}) has passed. Send now to these ${selected.length} selected people only?`)) return;
        r = await send({ data: { ...data, confirmLate: true } });
      }
      if (r.scheduled) toast.success(`Scheduled for ${formatSendTime(r.sendAt)} for ${r.scheduled} selected people`);
      if (r.sent) toast.success(`Sent to ${r.sent}`);
      if (r.failed.length) toast.error(`Could not confirm delivery or scheduling for: ${r.failed.join(", ")}`);
      if (r.skipped) toast.info(`${r.skipped} already sent or ineligible people skipped`);
      setPicked(new Set());
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Sending failed");
    } finally {
      setSending(false);
      void query.refetch();
    }
  };
  const resend = async (r: Row) => {
    if (!linkOk) return void toast.error("Enter the Google Meet link above before resending.");
    if (!window.confirm(`Send this Google Meet link to ${r.name} (${r.email}) right now?\n\n${meetLink.trim()}\n\n They have already received a link once.`)) return;
    setSending(true);
    try {
      const res = await send({ data: { track, ids: [r.id], meetLink: meetLink.trim(), note, confirmLate: true, resend: true, sendNow: true } });
      if (res.sent) toast.success(`Meet link sent again to ${r.name}`);
      else if (res.failed.length) toast.error(`Could not confirm the resend for ${r.name}. Check Gmail before trying again.`);
      else toast.info(`${r.name} was skipped. Refresh and check their status.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Resend failed");
    } finally {
      setSending(false);
      void query.refetch();
    }
  };
  const retryConfirmation = async (r: Row) => {
    if (!window.confirm(`Send the confirmation email with receipt again to ${r.name} (${r.email})? The last attempt failed.`)) return;
    setSending(true);
    try {
      const res = await retry({ data: { id: r.id } });
      if (res.sent) toast.success(`Confirmation sent to ${r.name}`);
      else toast.error(res.skipped ? "Nothing to resend. Refresh and check the status." : "The confirmation failed again.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Resend failed");
    } finally {
      setSending(false);
      void query.refetch();
    }
  };
  const meetStatus = (r: Row) => {
    const d = deliveries.get(r.id);
    if (!d) return <div className="text-muted-foreground">Meet link not sent</div>;
    const label =
      d.status === "sent" ? `Meet link sent${d.sent_at ? `: ${formatSendTime(d.sent_at)}` : ""}`
      : d.status === "scheduled" ? `Meet link scheduled: ${formatSendTime(d.send_at)}`
      : d.status === "pending" ? "Scheduling not confirmed"
      : d.status === "sending" ? "Meet link is being sent"
      : d.status === "uncertain" ? "Meet link delivery uncertain. Check Gmail before retrying."
      : d.status === "cancelled" ? "Meet link cancelled"
      : "Meet link failed";
    return (
      <>
        <div className={d.status === "sent" ? "font-semibold text-primary-strong" : ""}>{label}</div>
        {d.error ? <div className="text-destructive">{d.error}</div> : null}
        {d.status === "sent" ? (
          <Button size="sm" variant="outline" className="mt-1.5 h-7 px-2 text-xs" disabled={sending} aria-label={`Resend Meet link to ${r.name} now`} onClick={() => void resend(r)}>
            Resend now
          </Button>
        ) : null}
      </>
    );
  };
  const tab = (on: boolean) => `rounded-lg border px-3 py-1.5 text-sm font-medium ${on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`;
  return (
    <section aria-label="Paid webinar emails" className="space-y-4 rounded-xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold">Paid webinar emails</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Every paid attendee automatically gets a confirmation email with the receipt and the WhatsApp community link. Select people here to
            schedule the Google Meet link for one hour before the session.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
          <RefreshCw className="mr-1 size-4" />
          Refresh
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        {(["tamil", "english"] as const).map((t) => (
          <button key={t} type="button" disabled={sending} className={tab(track === t)} onClick={() => { if (t !== track) { setTrack(t); setPicked(new Set()); setMeetLink(""); setNote(""); } }}>
            {t === "tamil" ? "Tamil" : "English"}
          </button>
        ))}
      </div>
      <div className="grid gap-3 rounded-xl border border-border bg-background p-4">
        <label className="text-sm font-semibold" htmlFor="paid-meet-link">Google Meet link</label>
        <input id="paid-meet-link" className="h-11 rounded-lg border border-border bg-card px-3" placeholder="https://meet.google.com/abc-defg-hij" value={meetLink} onChange={(e) => setMeetLink(e.target.value)} />
        <label className="text-sm font-semibold" htmlFor="paid-meet-note">Extra note (optional)</label>
        <textarea id="paid-meet-note" maxLength={1000} rows={2} className="rounded-lg border border-border bg-card px-3 py-2" placeholder="For example, please keep your resume ready for Day 2." value={note} onChange={(e) => setNote(e.target.value)} />
        <p className="text-sm text-muted-foreground">
          {sendAt === null ? "Save the webinar date and start time above before scheduling." : `Reminder time: ${formatSendTime(sendAt)}. After this time, sending now requires confirmation.`}
        </p>
        <p className="text-xs text-muted-foreground">
          Only the people you select receive the link. People who already received it are not selected here. Use Resend now beside their name to
          send the link above again, for example a new link for Day 2.
        </p>
        <Button onClick={() => void submit()} disabled={sending || !selected.length || !linkOk || sendAt === null} className="justify-self-start">
          <Send className="mr-1 size-4" />
          {sending ? "Saving…" : `Schedule Meet link for ${selected.length} selected`}
        </Button>
      </div>
      {query.error ? <p role="alert" className="text-sm text-destructive">{query.error.message}</p> : null}
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-secondary text-left">
            <tr>
              <th className="p-3">
                <input type="checkbox" aria-label="Select eligible paid attendees" disabled={sending || !eligible.length} checked={allOn} onChange={() => setPicked(allOn ? new Set() : new Set(eligible.slice(0, MEET_SELECTION_LIMIT).map((r) => r.id)))} />
              </th>
              <th className="p-3">Name</th>
              <th className="p-3">Contact</th>
              <th className="p-3">Receipt</th>
              <th className="p-3">Emails</th>
            </tr>
          </thead>
          <tbody>
            {query.isLoading ? (
              <tr><td colSpan={5} className="p-4 text-muted-foreground">Loading…</td></tr>
            ) : !rows.length ? (
              <tr><td colSpan={5} className="p-4 text-muted-foreground">No paid attendees for this language yet.</td></tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id} className="border-t border-border align-top">
                  <td className="p-3">
                    <input type="checkbox" aria-label={`Select ${r.name}`} disabled={sending || !canPick(r)} checked={picked.has(r.id)} onChange={() => toggle(r.id)} />
                  </td>
                  <td className="p-3 font-medium">{r.name}</td>
                  <td className="p-3">
                    <span className="block">{r.email}</span>
                    {r.whatsapp_e164}
                  </td>
                  <td className="p-3 text-xs">{r.receipt_no && r.receipt_fy ? paidReceiptNumber(r.receipt_no, r.receipt_fy) : "Pending"}</td>
                  <td className="p-3 text-xs">
                    {r.email_error ? (
                      <>
                        <div className="text-destructive">Confirmation failed</div>
                        <Button size="sm" variant="outline" className="my-1.5 h-7 px-2 text-xs" disabled={sending} aria-label={`Resend confirmation to ${r.name}`} onClick={() => void retryConfirmation(r)}>
                          Resend confirmation
                        </Button>
                      </>
                    ) : (
                      <div>{r.confirmation_email_sent_at ? "Confirmation and receipt sent" : "Confirmation not sent yet"}</div>
                    )}
                    {meetStatus(r)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
