import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { canResendMeet, deliveryEligible, needsLateConfirmation, summarizeDeliveryStatuses, webinarSendTime } from './webinar-delivery';
import { requireWelcomeAdmin } from './welcome-admin.server';
import { gmailHeaders, GmailRejected, sendGmail } from './gmail.server';
import { emailMime } from './welcome-email';
import { webinarMeetEmail } from './webinar-email';
import { sessionInfo } from './webinar-email.server';

type Lang = 'English' | 'Tamil';
export async function scheduleMeetLinks(client: SupabaseClient<Database>, userId: string, i: { language: Lang; ids: string[]; meetLink: string; note: string; confirmLate: boolean; resend?: boolean; sendNow?: boolean }) {
  await requireWelcomeAdmin(client, userId);
  const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
  const { data: session, error: se } = await db.from('webinar_settings').select('webinar_date,start_time').eq('id', i.language === 'Tamil' ? 2 : 1).single();
  if (se || !session) throw new Error('Unable to load webinar timing.');
  const timing = webinarSendTime(session.webinar_date, session.start_time);
  const late = needsLateConfirmation(timing.sendAt, Date.now());
  const resend = i.resend === true;
  // Sending now is only offered for an explicit resend; it is the administrator's confirmed choice.
  const now = late || (resend && i.sendNow === true);
  if (late && !i.confirmLate && !(resend && i.sendNow === true)) return { needsConfirmation: true, scheduled: 0, sent: 0, failed: [] as string[], skipped: 0, sendAt: new Date(timing.sendAt).toISOString() };
  const { data: rows, error } = await db.from('webinar_registrations').select('id,name,email,status,webinar_date,meet_sent_at').in('id', i.ids).eq('ad_language', i.language);
  if (error) throw new Error('Unable to load selected people.');
  let scheduled = 0, sent = 0, skipped = i.ids.length - (rows?.length ?? 0);
  const failed: string[] = [];
  for (const row of rows ?? []) {
    if (!deliveryEligible(row, session.webinar_date, resend)) { skipped++; continue; }
    const { data: old, error: oe } = await db.from('webinar_meet_deliveries').select('*').eq('registration_id', row.id).eq('webinar_date', session.webinar_date).maybeSingle();
    if (oe) { failed.push(row.name); continue; }
    if (resend ? !canResendMeet(row, session.webinar_date, old?.status ?? null) : !!old && ['sending', 'sent', 'uncertain'].includes(old.status)) { skipped++; continue; }
    // A resend of a finished reminder gets a new attempt, so its earlier completed run is never reused.
    const again = resend && old?.status === 'sent';
    const sendAt = now ? (old && Date.parse(old.session_start) === timing.sessionStart && old.status === 'pending' && !i.sendNow ? old.send_at : new Date().toISOString()) : new Date(timing.sendAt).toISOString();
    const values = { registration_id: row.id, webinar_date: session.webinar_date, language: i.language, session_start: new Date(timing.sessionStart).toISOString(), send_at: sendAt, meet_link: i.meetLink, note: i.note, status: 'pending', error: null, resend, ...(again ? { attempt: old.attempt + 1, run_id: null } : {}) };
    if (again && !row.meet_sent_at) {
      // Keep the earlier send on record before this row leaves the sent state, so bulk selection never picks this person again.
      const { error: keep } = await db.from('webinar_registrations').update({ meet_sent_at: old.sent_at ?? new Date().toISOString() }).eq('id', row.id).is('meet_sent_at', null);
      if (keep) { failed.push(row.name); continue; }
    }
    // A resend only replaces the exact finished attempt it read, so two requests cannot both send.
    const q = old ? (again ? db.from('webinar_meet_deliveries').update(values).eq('id', old.id).eq('status', 'sent').eq('attempt', old.attempt) : db.from('webinar_meet_deliveries').update(values).eq('id', old.id).in('status', ['pending','scheduled','failed','cancelled'])) : db.from('webinar_meet_deliveries').insert(values);
    const { data: delivery, error: de } = await q.select('*').maybeSingle();
    if (de || !delivery) { failed.push(row.name); continue; }
    if (now) {
      const result = await deliverMeetEmail(delivery.id, Date.parse(delivery.send_at));
      if (result === 'sent') sent++; else if (result === 'skipped') skipped++; else failed.push(row.name);
      continue;
    }
    try {
      const epoch = Date.parse(delivery.send_at);
      const runId = `cron:${delivery.id}:${Math.floor(epoch / 1000)}:${delivery.attempt}`;
      const { error: ue } = await db.from('webinar_meet_deliveries').update({ run_id: runId, status: 'scheduled', error: null }).eq('id', delivery.id).eq('status', 'pending');
      if (ue) throw new Error('Unable to save reminder status.');
      scheduled++;
    } catch (e) {
      await db.from('webinar_meet_deliveries').update({ error: 'Scheduling not confirmed. Select this attendee and schedule again.' }).eq('id', delivery.id).eq('status', 'pending');
      console.error(e instanceof Error ? e.message : 'Meet reminder schedule failed');
      failed.push(row.name);
    }
  }
  return { needsConfirmation: false, scheduled, sent, failed, skipped, sendAt: new Date(timing.sendAt).toISOString() };
}

/** Delivers any scheduled webinar Meet emails whose send_at timestamp has passed. */
export async function runScheduledMeetDeliveries() {
  const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
  const { data: due, error } = await db
    .from('webinar_meet_deliveries')
    .select('id,send_at')
    .eq('status', 'scheduled')
    .lte('send_at', new Date().toISOString())
    .order('send_at', { ascending: true })
    .limit(200);
  if (error) throw new Error('Unable to load scheduled webinar reminders.');
  const results: Array<'sent' | 'failed' | 'uncertain' | 'skipped'> = [];
  for (const row of due ?? []) {
    results.push(await deliverMeetEmail(row.id, Date.parse(row.send_at)));
  }
  return summarizeDeliveryStatuses(results);
}

export async function deliverMeetEmail(id: string, expected: number): Promise<'sent' | 'failed' | 'uncertain' | 'skipped'> {
  const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
  const { data: d, error: de } = await db.from('webinar_meet_deliveries').select('*').eq('id',id).single();
  if (de || !d) throw new Error('Unable to load reminder.');
  if (!['pending','scheduled'].includes(d.status) || Date.parse(d.send_at) !== expected || Date.now() < expected) return 'skipped';
  const { data: session, error: se } = await db.from('webinar_settings').select('webinar_date,start_time').eq('id', d.language === 'Tamil' ? 2 : 1).single();
  const { data: row, error: re } = await db.from('webinar_registrations').select('name,email,status,webinar_date,meet_sent_at').eq('id',d.registration_id).single();
  if (se || re || !session || !row) throw new Error('Unable to check reminder recipient.');
  if (!deliveryEligible(row, session.webinar_date, d.resend) || session.webinar_date !== d.webinar_date || webinarSendTime(session.webinar_date,session.start_time).sessionStart !== Date.parse(d.session_start)) {
    await db.from('webinar_meet_deliveries').update({ status:'cancelled',error:'Session changed or attendee is no longer eligible.' }).eq('id',id).in('status',['pending','scheduled']);
    return 'skipped';
  }
  const { data: claim, error: ce } = await db.from('webinar_meet_deliveries').update({status:'sending',error:null}).eq('id',id).eq('send_at',d.send_at).in('status',['pending','scheduled']).select('id').maybeSingle();
  if (ce) throw new Error('Unable to claim reminder.');
  if (!claim) return 'skipped';
  let submitted = false;
  try {
    const info = await sessionInfo(d.language === 'Tamil' ? 'Tamil' : 'English');
    const headers = await gmailHeaders();
    const mail = webinarMeetEmail({ ...info, name:row.name,date:d.webinar_date,meetLink:d.meet_link,note:d.note });
    submitted = true;
    await sendGmail(headers,emailMime({to:row.email!,...mail,messageId:`meet.${id}${d.attempt ? `.${d.attempt}` : ''}@crafttocareer.site`}));
    const sentAt = new Date().toISOString();
    const { error: mark } = await db.from('webinar_meet_deliveries').update({status:'sent',sent_at:sentAt,error:null}).eq('id',id);
    if (mark) throw new Error('Email accepted but delivery status could not be saved.');
    await db.from('webinar_registrations').update({meet_sent_at:sentAt,email_error:null}).eq('id',d.registration_id).is('meet_sent_at',null);
    return 'sent';
  } catch(e) {
    const status = submitted && !(e instanceof GmailRejected) ? 'uncertain' : 'failed';
    const message = e instanceof Error ? e.message : 'Email delivery failed';
    await db.from('webinar_meet_deliveries').update({status,error:message.slice(0,500)}).eq('id',id).eq('status','sending');
    return status;
  }
}