import { useEffect, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { callInviteSchema, defaultCallInviteMessage } from "@/data/call-request";
import { sendCallInvite } from "@/lib/call.functions";

export type CallLeadForInvite = {
  id: string;
  name: string;
  phone: string;
  background: string;
  email?: string | null;
};

const inputCls =
  "mt-1 h-10 w-full rounded-md border border-border bg-card px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

/** Admin dialog to craft and send a personalized 15-minute Google Meet invite email to any 1:1 call lead. */
export function CallInviteDialog({
  lead,
  onClose,
  onSent,
}: {
  lead: CallLeadForInvite | null;
  onClose: () => void;
  onSent: (callId: string, toEmail: string) => void;
}) {
  const send = useServerFn(sendCallInvite);
  const [to, setTo] = useState("");
  const [schedule, setSchedule] = useState("");
  const [meetLink, setMeetLink] = useState("");
  const [subject, setSubject] = useState("Your 15-Min 1:1 Call with Craft to Career");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!lead) return;
    setTo(lead.email ?? "");
    setSchedule("");
    setMeetLink("");
    setSubject("Your 15-Min 1:1 Call with Craft to Career");
    setMessage(defaultCallInviteMessage(lead.name));
    setError("");
  }, [lead]);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!lead) return;
    const parsed = callInviteSchema.safeParse({
      callId: lead.id,
      name: lead.name,
      to,
      schedule,
      meetLink,
      subject,
      message,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please check the invite details.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await send({ data: parsed.data });
      toast.success(`15-min call invite sent to ${parsed.data.to}`);
      onSent(lead.id, parsed.data.to);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send invite email.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={!!lead} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] w-[calc(100%-1.5rem)] max-w-[540px] overflow-y-auto rounded-2xl bg-card p-6">
        {lead && (
          <form onSubmit={submit} noValidate className="space-y-4">
            <div>
              <DialogTitle className="pr-8 text-xl font-semibold">Send 15-Min Call Email</DialogTitle>
              <DialogDescription className="mt-1 text-sm">
                {lead.name} ({lead.background}) · {lead.phone}
              </DialogDescription>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-medium text-foreground">
                Recipient Email
                <input
                  type="email"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  placeholder="lead@example.com"
                  required
                  className={inputCls}
                />
              </label>
              <label className="block text-xs font-medium text-foreground">
                Date &amp; Time (IST)
                <input
                  value={schedule}
                  onChange={(e) => setSchedule(e.target.value)}
                  placeholder="e.g. Tomorrow, 4:00 PM IST"
                  required
                  className={inputCls}
                />
              </label>
            </div>

            <label className="block text-xs font-medium text-foreground">
              15-Min Google Meet Link
              <input
                type="url"
                value={meetLink}
                onChange={(e) => setMeetLink(e.target.value)}
                placeholder="https://meet.google.com/abc-defg-hij"
                required
                className={inputCls}
              />
            </label>

            <label className="block text-xs font-medium text-foreground">
              Email Subject
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                maxLength={150}
                required
                className={inputCls}
              />
            </label>

            <label className="block text-xs font-medium text-foreground">
              Welcome Message (editable)
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={8}
                maxLength={2500}
                required
                className="mt-1 w-full rounded-md border border-border bg-card p-3 text-sm leading-relaxed outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
              <span className="mt-1 block text-[11px] font-normal text-muted-foreground">
                Tip: Wrap words in **double asterisks** to bold them, and start lines with &quot;- &quot; for bullets.
              </span>
            </label>

            {error && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {error}
              </p>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy} className="gap-2 bg-primary text-primary-foreground hover:bg-primary-strong">
                <Send className="size-4" aria-hidden />
                {busy ? "Sending..." : "Send 15-Min Invite"}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
