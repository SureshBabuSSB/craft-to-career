// Google Meet link emails for paid (₹99) webinar attendees: only people the admin selects, one hour before the saved session start.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { paidMeetAllowed, paidSendTime, type PaidTrack } from './paid-webinar';
import { formatSendTime, needsLateConfirmation, summarizeDeliveryStatuses } from './webinar-delivery';
import { requireWelcomeAdmin } from './welcome-admin.server';
import { gmailHeaders, GmailRejected, sendGmail } from './gmail.server';
import { emailMime } from './welcome-email';
import { webinarMeetEmail } from './webinar-email';
import { SITE_ORIGIN } from './safe-values';

async function admin() { return (await import('@/integrations/supabase/client.server')).supabaseAdmin; }

export async function listPaidAttendees(client: SupabaseClient<Database>, userId: string, track: PaidTrack) {
  await requireWelcomeAdmin(client, userId);
  const { data: s, error: se } = await client.from('paid_webinar_settings').select('session_start').eq('track', track).single();
  if (se) throw new Error('Unable to load paid webinar timing.');
  const { data: rows, error } = await client.from('paid_webinar_registrations').select('id,name,email,whatsapp_e164,paid_at,confirmation_email_sent_at,email_error,receipt_no,receipt_fy')
    .eq('track', track).eq('payment_status', 'paid').eq('is_test' as never, false as never).order('paid_at', { ascending: false }).order('id').limit(1000);
  if (error) throw new Error('Unable to load paid attendees.');
  const { data: deliveries, error: de } = await client.from('paid_webinar_meet_deliveries').select('registration_id,status,send_at,meet_link,note,error,resend,sent_at').eq('track', track).order('created_at', { ascending: false }).limit(1000);
  if (de) throw new Error('Unable to load Meet email statuses.');
  return { sessionStart: s?.session_start ?? null, rows: rows ?? [], deliveries: deliveries ?? [] };
}

export async function schedulePaidMeet(client: SupabaseClient<Database>, userId: string, i: { track: PaidTrack; ids: string[]; meetLink: string; note: string; confirmLate: boolean; resend: boolean; sendNow: boolean }) {
  await requireWelcomeAdmin(client, userId);
  const db = await admin();
  const { data: s, error: se } = await db.from('paid_webinar_settings').select('session_start').eq('track', i.track).single();
  if (se || !s) throw new Error('Unable to load paid webinar timing.');
  const timing = paidSendTime(s.session_start);
  const dueAt = new Date(timing.sendAt).toISOString();
  const late = needsLateConfirmation(timing.sendAt, Date.now());
  // Sending now is the administrator's confirmed choice: either the reminder time has passed, or it is an explicit resend.
  const forced = i.resend && i.sendNow;
  if (late && !i.confirmLate && !forced) return { needsConfirmation: true, scheduled: 0, sent: 0, failed: [] as string[], skipped: 0, sendAt: dueAt };
  const now = late || forced;
  const { data: rows, error } = await db.from('paid_webinar_registrations').select('id,name').in('id', i.ids).eq('track', i.track).eq('payment_status', 'paid');
  if (error) throw new Error('Unable to load selected people.');
  let scheduled = 0, sent = 0, skipped = i.ids.length - (rows?.length ?? 0);
  const failed: string[] = [];
  for (const row of rows ?? []) {
    const { data: old, error: oe } = await db.from('paid_webinar_meet_deliveries').select('id,status,attempt').eq('registration_id', row.id).maybeSingle();
    if (oe) { failed.push(row.name); continue; }
    if (!paidMeetAllowed(old?.status ?? null, i.resend)) { skipped++; continue; }
    const values = { registration_id: row.id, track: i.track, session_start: new Date(timing.sessionStart).toISOString(), send_at: now ? new Date().toISOString() : dueAt, meet_link: i.meetLink, note: i.note, status: 'pending', error: null, run_id: null, resend: i.resend };
    // Every change gets a new attempt number, and only replaces the exact record it read, so an older waiting run or a double click can never send twice.
    const q = old ? db.from('paid_webinar_meet_deliveries').update({ ...values, attempt: old.attempt + 1 }).eq('id', old.id).eq('attempt', old.attempt).eq('status', old.status) : db.from('paid_webinar_meet_deliveries').insert(values);
    const { data: d, error: de } = await q.select('id,send_at,attempt').maybeSingle();
    if (de || !d) { failed.push(row.name); continue; }
    const epoch = Date.parse(d.send_at);
    if (now) {
      const result = await deliverPaidMeet(d.id, epoch, d.attempt);
      if (result === 'sent') sent++; else if (result === 'skipped') skipped++; else failed.push(row.name);
      continue;
    }
    try {
      const runId = `pmeet:${d.id}:${Math.floor(epoch / 1000)}:${d.attempt}`;
      const { error: ue } = await db.from('paid_webinar_meet_deliveries').update({ run_id: runId, status: 'scheduled', error: null }).eq('id', d.id).eq('attempt', d.attempt).eq('status', 'pending');
      if (ue) throw new Error('Unable to save reminder status.');
      scheduled++;
    } catch (e) {
      await db.from('paid_webinar_meet_deliveries').update({ error: 'Scheduling not confirmed. Select this attendee and schedule again.' }).eq('id', d.id).eq('attempt', d.attempt).eq('status', 'pending');
      console.error(e instanceof Error ? e.message : 'Paid Meet reminder schedule failed');
      failed.push(row.name);
    }
  }
  return { needsConfirmation: false, scheduled, sent, failed, skipped, sendAt: dueAt };
}

/** Delivers any scheduled paid-webinar Meet emails whose send_at timestamp has passed. */
export async function runScheduledPaidMeetDeliveries() {
  const db = await admin();
  const { data: due, error } = await db
    .from('paid_webinar_meet_deliveries')
    .select('id,send_at,attempt')
    .eq('status', 'scheduled')
    .lte('send_at', new Date().toISOString())
    .order('send_at', { ascending: true })
    .limit(200);
  if (error) throw new Error('Unable to load scheduled paid webinar reminders.');
  const results: Array<'sent' | 'failed' | 'uncertain' | 'skipped'> = [];
  for (const row of due ?? []) {
    results.push(await deliverPaidMeet(row.id, Date.parse(row.send_at), row.attempt));
  }
  return summarizeDeliveryStatuses(results);
}

/** Sends one saved Meet link. Skips unless this exact attempt is still waiting, the attendee is still paid and the session time is unchanged. */
export async function deliverPaidMeet(id: string, expected: number, attempt: number): Promise<'sent' | 'failed' | 'uncertain' | 'skipped'> {
  const db = await admin();
  const { data: d, error: de } = await db.from('paid_webinar_meet_deliveries').select('*').eq('id', id).single();
  if (de || !d) throw new Error('Unable to load reminder.');
  if (!['pending', 'scheduled'].includes(d.status) || d.attempt !== attempt || Date.parse(d.send_at) !== expected || Date.now() < expected) return 'skipped';
  const { data: s, error: se } = await db.from('paid_webinar_settings').select('session_start,paid_whatsapp_group_url').eq('track', d.track).single();
  const { data: row, error: re } = await db.from('paid_webinar_registrations').select('name,email,payment_status').eq('id', d.registration_id).single();
  if (se || re || !s || !row) throw new Error('Unable to check reminder recipient.');
  if (row.payment_status !== 'paid' || !s.session_start || Date.parse(s.session_start) !== Date.parse(d.session_start)) {
    await db.from('paid_webinar_meet_deliveries').update({ status: 'cancelled', error: 'Session time changed or attendee is no longer paid. Schedule again.' }).eq('id', id).eq('attempt', attempt).in('status', ['pending', 'scheduled']);
    return 'skipped';
  }
  const { data: claim, error: ce } = await db.from('paid_webinar_meet_deliveries').update({ status: 'sending', error: null }).eq('id', id).eq('attempt', attempt).in('status', ['pending', 'scheduled']).select('id').maybeSingle();
  if (ce) throw new Error('Unable to claim reminder.');
  if (!claim) return 'skipped';
  let submitted = false;
  try {
    const headers = await gmailHeaders();
    const mail = webinarMeetEmail({ name: row.name, title: 'Craft to Career Paid Live Webinar', date: '', language: d.track === 'tamil' ? 'Tamil' : 'English', time: formatSendTime(s.session_start), community: s.paid_whatsapp_group_url || SITE_ORIGIN, meetLink: d.meet_link, note: d.note });
    submitted = true;
    await sendGmail(headers, emailMime({ to: row.email, ...mail, messageId: `paid-meet.${id}.${attempt}@crafttocareer.site` }));
    const { error: mark } = await db.from('paid_webinar_meet_deliveries').update({ status: 'sent', sent_at: new Date().toISOString(), error: null }).eq('id', id);
    if (mark) throw new Error('Email accepted but delivery status could not be saved.');
    return 'sent';
  } catch (e) {
    const status = submitted && !(e instanceof GmailRejected) ? 'uncertain' : 'failed';
    const message = e instanceof Error ? e.message : 'Email delivery failed';
    await db.from('paid_webinar_meet_deliveries').update({ status, error: message.slice(0, 500) }).eq('id', id).eq('status', 'sending');
    return status;
  }
}
