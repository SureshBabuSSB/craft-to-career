import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { RefreshCw, Send, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { addWebinarAttendee, getWebinarAttendees, sendWebinarMeetLink, sendWebinarUpdate } from '@/lib/webinar-admin.functions';
import { MEET_LINK } from '@/lib/webinar-meet';
import { canResendMeet, deliveryEligible, formatSendTime, MEET_SELECTION_LIMIT, webinarSendTime } from '@/lib/webinar-delivery';
import { isTestLeadName } from '@/lib/test-lead';
import { DeleteTestButton, ShowTestToggle, TestEntryBadge } from './TestEntryControls';

type Lang = 'English' | 'Tamil';
type Who = 'upcoming' | 'all';

/** Pick webinar sign-ups (upcoming session or everyone) and email them the Google Meet link. */
export function WebinarEmails() {
  const [language, setLanguage] = useState<Lang>('Tamil');
  const [who, setWho] = useState<Who>('upcoming');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [meetLink, setMeetLink] = useState('');
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [mode, setMode] = useState<'reminder' | 'update'>('reminder');
  const [subject, setSubject] = useState('Webinar update');
  const [message, setMessage] = useState('');
  const [cancelReminders, setCancelReminders] = useState(false);
  const [updateRequest, setUpdateRequest] = useState<string | null>(null);
  const [updateResult, setUpdateResult] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualEmail, setManualEmail] = useState('');
  const [addingManual, setAddingManual] = useState(false);
  const [showTest, setShowTest] = useState(false);
  const fetchList = useServerFn(getWebinarAttendees);
  const send = useServerFn(sendWebinarMeetLink);
  const sendUpdate = useServerFn(sendWebinarUpdate);
  const addAttendee = useServerFn(addWebinarAttendee);
  const query = useQuery({ queryKey: ['admin-webinar-attendees', language, showTest], queryFn: () => fetchList({ data: { language, showTest } }) });
  useEffect(() => {
    const latest = query.data?.deliveries[0];
    setMeetLink(latest?.meet_link ?? ''); setNote(latest?.note ?? '');
  }, [language, query.data?.currentDate, query.data?.deliveries]);
  const deliveries = new Map((query.data?.deliveries ?? []).map(d => [d.registration_id, d]));
  const updates = new Map((query.data?.updates ?? []).slice().reverse().map(d => [d.registration_id, d]));
  const canPick = (r: NonNullable<typeof query.data>['rows'][number]) => mode === 'update' ? !!r.email : deliveryEligible(r, query.data?.currentDate ?? '') && !['sent','sending','uncertain'].includes(deliveries.get(r.id)?.status ?? '');
  let sendAt: number | null = null;
  try { sendAt = webinarSendTime(query.data?.currentDate ?? null, query.data?.startTime ?? null).sendAt; } catch { /* Missing timing disables scheduling. */ }
  const rows = useMemo(() => (query.data?.rows ?? []).filter(r => who === 'all' || (r.webinar_date === query.data?.currentDate && r.status === 'Registered')), [query.data, who]);
  const withEmail = rows.filter(canPick);
  const selected = withEmail.filter(r => picked.has(r.id));
  const selectionLimit = mode === 'update' ? 50 : MEET_SELECTION_LIMIT;
  const allOn = withEmail.length > 0 && selected.length === Math.min(withEmail.length, selectionLimit);
  const linkOk = MEET_LINK.test(meetLink.trim());
  const toggle = (id: string) => { setUpdateRequest(null); setPicked(p => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; }); };

  const submitUpdate = async () => {
    if (!selected.length || selected.length > 50 || !subject.trim() || !message.trim()) return;
    if (!window.confirm(`Send this update now to ${selected.length} selected people, including those already emailed?${cancelReminders ? ' Also cancel their pending Meet reminders. Emails already being sent cannot be recalled.' : ' Existing Meet reminders will remain unchanged.'}\n\n${selected.map(r => r.name).join(', ')}\n\nSubject: ${subject}\n\n${message}`)) return;
    setSending(true);
    const requestId = updateRequest ?? crypto.randomUUID();
    setUpdateRequest(requestId);
    try {
      const r = await sendUpdate({ data: { language, requestId, ids: selected.map(r => r.id), subject, message, cancelReminders, confirmed: true } });
      setUpdateResult(`${r.sent} update emails sent. ${r.skipped} skipped. ${r.cancelled} pending reminders cancelled.${r.inProgress ? ` ${r.inProgress} reminders are already being sent and cannot be recalled.` : ''}${r.failed.length ? ` Failed: ${r.failed.join(', ')}.` : ''}${r.uncertain.length ? ` Delivery uncertain: ${r.uncertain.join(', ')}. Check Gmail before sending another update.` : ''}`);
      setPicked(new Set());
      setUpdateRequest(null);
    } catch(e) { toast.error(e instanceof Error ? e.message : 'Delivery not confirmed. Retry without changing the selection or message to avoid duplicates.'); }
    finally { setSending(false); void query.refetch(); }
  };

  const submit = async () => {
    if (!linkOk) { toast.error('Enter a Google Meet link like https://meet.google.com/abc-defg-hij'); return; }
    if (!selected.length || sendAt === null) return;
    if (selected.length > MEET_SELECTION_LIMIT) { toast.error(`Select at most ${MEET_SELECTION_LIMIT} people at a time.`); return; }
    if (!window.confirm(`Schedule the Google Meet link for ${selected.length} selected people at ${formatSendTime(sendAt)}? If that time has passed, you will be asked before sending now.`)) return;
    setSending(true);
    try {
      const data = { language, ids: selected.map(s => s.id), meetLink: meetLink.trim(), note, confirmLate: false };
      let r = await send({ data });
      if (r.needsConfirmation) {
        if (!window.confirm(`The one-hour reminder time (${formatSendTime(r.sendAt)}) has passed. Send now to these ${selected.length} selected people only?`)) return;
        r = await send({ data: { ...data, confirmLate: true } });
      }
      if (r.scheduled) toast.success(`Scheduled for ${formatSendTime(r.sendAt)} for ${r.scheduled} selected people`);
      if (r.sent) toast.success(`Sent to ${r.sent}`);
      if (r.failed.length) toast.error(`Could not confirm delivery or scheduling for: ${r.failed.join(', ')}`);
      if (r.skipped) toast.info(`${r.skipped} already sent or ineligible people skipped`);
      setPicked(new Set());
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Sending failed'); }
    finally { setSending(false); void query.refetch(); }
  };

  const submitManual = async () => {
    const name = manualName.trim();
    const email = manualEmail.trim().toLowerCase();
    if (name.length < 2) { toast.error('Enter the attendee name (at least 2 characters).'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { toast.error('Enter a valid email address.'); return; }
    setAddingManual(true);
    try {
      const res = await addAttendee({ data: { language, name, email } });
      setManualName('');
      setManualEmail('');
      await query.refetch();
      setPicked(p => new Set(p).add(res.row.id));
      toast.success(res.alreadyExists ? `${res.row.name} is already listed — selected` : `Added ${res.row.name} and selected`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Unable to add attendee');
    } finally {
      setAddingManual(false);
    }
  };

  type Row = NonNullable<typeof query.data>['rows'][number];
  const resend = async (r: Row, sendNow: boolean) => {
    if (!linkOk) { toast.error('Enter the Google Meet link above before resending.'); return; }
    if (sendAt === null) return;
    const late = Date.now() >= sendAt;
    const nowText = `Send the Google Meet link again to ${r.name} (${r.email}) right now? They have already received it once.`;
    if (!window.confirm(sendNow || late ? nowText : `Send the Google Meet link again to ${r.name} (${r.email}) at ${formatSendTime(sendAt)}? They have already received it once.`)) return;
    setSending(true);
    try {
      const data = { language, ids: [r.id], meetLink: meetLink.trim(), note, confirmLate: late, resend: true, sendNow: sendNow || late };
      let res = await send({ data });
      if (res.needsConfirmation) {
        if (!window.confirm(`The one-hour reminder time (${formatSendTime(res.sendAt)}) has passed. ${nowText}`)) return;
        res = await send({ data: { ...data, confirmLate: true, sendNow: true } });
      }
      if (res.scheduled) toast.success(`Resend scheduled for ${formatSendTime(res.sendAt)} to ${r.name}`);
      else if (res.sent) toast.success(`Meet link sent again to ${r.name}`);
      else if (res.failed.length) toast.error(`Could not confirm the resend for ${r.name}. Check Gmail before trying again.`);
      else toast.info(`${r.name} was skipped. Refresh and check their status.`);
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Resend failed'); }
    finally { setSending(false); void query.refetch(); }
  };
  const resendCell = (r: Row) => {
    const d = deliveries.get(r.id);
    if (mode !== 'reminder') return null;
    if (d?.resend && d.status === 'scheduled') return <div className="font-semibold">Resend scheduled: {formatSendTime(d.send_at)}</div>;
    if (!canResendMeet(r, query.data?.currentDate ?? '', d?.status ?? null) || sendAt === null) return null;
    const late = Date.now() >= sendAt;
    return <div className="mt-1.5">
      {d?.resend && d.status === 'sent' && d.sent_at ? <div>Resent: {formatSendTime(d.sent_at)}</div> : null}
      <div className="mt-1 flex flex-wrap gap-1.5">
        {late ? null : <Button size="sm" variant="outline" className="h-7 px-2 text-xs" disabled={sending} aria-label={`Resend Meet link to ${r.name} at the reminder time`} onClick={() => void resend(r, false)}>Resend at {formatSendTime(sendAt).split(', ').pop()}</Button>}
        <Button size="sm" variant="outline" className="h-7 px-2 text-xs" disabled={sending} aria-label={`Resend Meet link to ${r.name} now`} onClick={() => void resend(r, true)}>Resend now</Button>
      </div>
    </div>;
  };

  const tab = (on: boolean) => `rounded-lg border px-3 py-1.5 text-sm font-medium ${on ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card'}`;
  return <section aria-label="Webinar emails" className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-lg font-semibold">Webinar emails</h2><p className="text-sm text-muted-foreground">Schedule the Meet reminder, or send a separate update about timing, cancellation or another reminder. Only selected people receive emails.</p></div>
      <div className="flex flex-wrap items-center gap-2">
        <ShowTestToggle checked={showTest} onChange={(next) => { setShowTest(next); setPicked(new Set()); }} />
        <Button variant="outline" className="min-h-[44px]" onClick={() => void query.refetch()}><RefreshCw strokeWidth={1.5} className="mr-1 size-4" />Refresh</Button>
      </div>
    </div>
    <div className="flex flex-wrap gap-2">
      {(['Tamil', 'English'] as const).map(l => <button key={l} type="button" disabled={sending} className={tab(language === l)} onClick={() => { setLanguage(l); setPicked(new Set()); setUpdateRequest(null); setUpdateResult(''); }}>{l}</button>)}
      <span className="mx-1 w-px bg-border" />
      <button type="button" disabled={sending} className={tab(who === 'upcoming')} onClick={() => { setWho('upcoming'); setPicked(new Set()); setUpdateRequest(null); }}>Upcoming webinar</button>
      <button type="button" disabled={sending} className={tab(who === 'all')} onClick={() => { setWho('all'); setPicked(new Set()); setUpdateRequest(null); }}>Everyone</button>
    </div>
    <div className="flex flex-wrap gap-2">
      <Button variant={mode === 'reminder' ? 'default' : 'outline'} disabled={sending} onClick={() => { setMode('reminder'); setPicked(new Set()); setUpdateRequest(null); }}>Scheduled Meet reminder</Button>
      <Button variant={mode === 'update' ? 'default' : 'outline'} disabled={sending} onClick={() => { setMode('update'); setPicked(new Set()); setUpdateRequest(null); }}>Send webinar update</Button>
    </div>
    {mode === 'update' ? <div className="grid gap-3 rounded-xl border border-border bg-card p-4">
      <p className="text-sm text-muted-foreground">Send now, even to people who already received a Meet link. For a time change, update the webinar settings separately. You can include a Meet link in your message.</p>
      <label htmlFor="update-subject" className="text-sm font-semibold">Email subject</label>
      <input id="update-subject" disabled={sending} maxLength={150} className="h-11 rounded-lg border border-border bg-background px-3" value={subject} onChange={e => { setSubject(e.target.value); setUpdateRequest(null); }} />
      <label htmlFor="update-message" className="text-sm font-semibold">Update message</label>
      <textarea id="update-message" disabled={sending} rows={5} maxLength={3000} className="rounded-lg border border-border bg-background px-3 py-2" value={message} onChange={e => { setMessage(e.target.value); setUpdateRequest(null); }} placeholder="Explain the new time, cancellation or reminder here." />
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" disabled={sending} checked={cancelReminders} onChange={e => { setCancelReminders(e.target.checked); setUpdateRequest(null); }} />Cancel pending Meet reminders for these selected people</label>
      <p className="text-xs text-muted-foreground">Up to 50 recipients per update. Previous email history is kept. Confirm the recipients and message before sending.</p>
      <Button className="justify-self-start" disabled={sending || !selected.length || selected.length > 50 || !subject.trim() || !message.trim()} onClick={() => void submitUpdate()}>{sending ? 'Sending update…' : `Send update now to ${selected.length} selected`}</Button>
      {updateResult ? <p role="status" className="text-sm">{updateResult}</p> : null}
    </div> : <div className="grid gap-3 rounded-xl border border-border bg-card p-4">
      <label className="text-sm font-semibold" htmlFor="meet-link">Google Meet link</label>
      <input id="meet-link" className="h-11 rounded-lg border border-border bg-background px-3" placeholder="https://meet.google.com/abc-defg-hij" value={meetLink} onChange={e => setMeetLink(e.target.value)} />
      <label className="text-sm font-semibold" htmlFor="meet-note">Extra note (optional)</label>
      <textarea id="meet-note" maxLength={1000} rows={2} className="rounded-lg border border-border bg-background px-3 py-2" placeholder="For example, the session starts at 7 PM." value={note} onChange={e => setNote(e.target.value)} />
      <p className="text-sm text-muted-foreground">{sendAt === null ? 'Save the webinar date and start time before scheduling.' : `Reminder time: ${formatSendTime(sendAt)}. After this time, sending now requires confirmation.`}</p>
      <p className="text-xs text-muted-foreground">The link and note are saved with scheduled recipients. Up to {MEET_SELECTION_LIMIT} recipients per selection. People who already received the link are not selected here. Use Resend beside their name to send it again. In Everyone, this also works for previous-date registrations using the current webinar timing.</p>
      <Button onClick={() => void submit()} disabled={sending || !selected.length || !linkOk || sendAt === null || selected.length > MEET_SELECTION_LIMIT} className="justify-self-start"><Send className="mr-1 size-4" />{sending ? 'Saving…' : `Schedule Meet link for ${selected.length} selected`}</Button>
      <div className="mt-2 border-t border-border pt-4">
        <p className="text-sm font-semibold">Add attendee manually</p>
        <p className="mt-0.5 text-xs text-muted-foreground">Add someone by name and email for this {language} webinar ({query.data?.currentDate ?? 'no date saved'}). They will be added and selected immediately.</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_1.2fr_auto]">
          <input aria-label="Manual attendee name" disabled={sending || addingManual} maxLength={120} className="h-10 rounded-lg border border-border bg-background px-3 text-sm" placeholder="Full name" value={manualName} onChange={e => setManualName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void submitManual(); } }} />
          <input aria-label="Manual attendee email" type="email" disabled={sending || addingManual} maxLength={160} className="h-10 rounded-lg border border-border bg-background px-3 text-sm" placeholder="Email address" value={manualEmail} onChange={e => setManualEmail(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void submitManual(); } }} />
          <Button type="button" variant="outline" className="h-10" disabled={sending || addingManual || !manualName.trim() || !manualEmail.trim()} onClick={() => void submitManual()}><UserPlus className="mr-1 size-4" />{addingManual ? 'Adding…' : 'Add & select'}</Button>
        </div>
      </div>
    </div>}
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="bg-secondary text-left"><tr>
          <th className="p-3"><input type="checkbox" aria-label="Select eligible attendees" disabled={sending || !withEmail.length} checked={allOn} onChange={() => { setUpdateRequest(null); setPicked(allOn ? new Set() : new Set(withEmail.slice(0,selectionLimit).map(r => r.id))); }} /></th>
          <th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">WhatsApp</th><th className="p-3">Webinar</th><th className="p-3">Emails</th>{showTest ? <th className="p-3">Actions</th> : null}
        </tr></thead>
        <tbody>
          {query.isLoading ? <tr><td colSpan={showTest ? 7 : 6} className="p-4 text-muted-foreground">Loading…</td></tr>
            : !rows.length ? <tr><td colSpan={showTest ? 7 : 6} className="p-4 text-muted-foreground">No sign-ups yet.</td></tr>
            : rows.map(r => {
              const isTestRow = Boolean((r as { is_test?: boolean }).is_test) || isTestLeadName(r.name);
              return <tr key={r.id} className="border-t border-border">
              <td className="p-3"><input type="checkbox" aria-label={`Select ${r.name}`} disabled={sending || !canPick(r)} checked={picked.has(r.id)} onChange={() => toggle(r.id)} /></td>
              <td className="p-3 font-medium"><div className="flex flex-wrap items-center gap-2"><span>{r.name}</span>{isTestRow && <TestEntryBadge />}</div><div className="text-xs text-muted-foreground">{r.status}</div></td>
              <td className="p-3">{r.email ?? <span className="text-muted-foreground">No email</span>}</td>
              <td className="p-3">{r.phone}</td>
              <td className="p-3">{r.webinar_date}</td>
              {updates.get(r.id) ? <td className="p-3 text-xs">{r.meet_sent_at ? <div>Meet link sent</div> : <div>Meet reminder: {deliveries.get(r.id)?.status ?? 'Not sent'}</div>}<div>Latest listed update: {updates.get(r.id)?.status}</div><div className="text-muted-foreground">{updates.get(r.id)?.subject}</div>{resendCell(r)}</td> :
              <td className="p-3 text-xs">{r.greeting_sent_at ? 'Thank-you sent' : 'Not sent'}{r.meet_sent_at || deliveries.get(r.id)?.status === 'sent' ? <div className="font-semibold text-primary-strong">Meet link sent</div> : deliveries.get(r.id) ? <div>{deliveries.get(r.id)?.status === 'scheduled' ? `Scheduled: ${formatSendTime(deliveries.get(r.id)!.send_at)}` : deliveries.get(r.id)?.status === 'pending' ? 'Scheduling not confirmed' : deliveries.get(r.id)?.status === 'uncertain' ? 'Delivery uncertain. Check Gmail before retrying.' : deliveries.get(r.id)?.status}</div> : null}{r.email_error || deliveries.get(r.id)?.error ? <div className="text-destructive">{deliveries.get(r.id)?.error ?? 'Last send failed'}</div> : null}{resendCell(r)}</td>
              }
              {showTest ? <td className="p-3">{isTestRow ? <DeleteTestButton kind="webinar" id={r.id} name={r.name} onDeleted={() => void query.refetch()} /> : null}</td> : null}
            </tr>; })}
        </tbody>
      </table>
    </div>
  </section>;
}
