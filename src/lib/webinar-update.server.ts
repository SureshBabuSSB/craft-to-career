import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { requireWelcomeAdmin } from './welcome-admin.server';
import { gmailHeaders, GmailRejected, sendGmail } from './gmail.server';
import { emailMime } from './welcome-email';
import { webinarUpdateEmail } from './webinar-email';

/** Separate, explicitly confirmed announcements. Never reset the Meet reminder history. */
export async function sendWebinarUpdateEmails(client: SupabaseClient<Database>, userId: string, i: {
  language: 'Tamil' | 'English'; requestId: string; ids: string[]; subject: string; message: string; cancelReminders: boolean; confirmed: true;
}) {
  await requireWelcomeAdmin(client, userId);
  if (i.confirmed !== true) throw new Error('Confirm the selected recipients before sending.');
  const ids = [...new Set(i.ids)];
  if (!ids.length || ids.length > 50) throw new Error('Select between 1 and 50 people.');
  const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
  const { data: rows, error } = await db.from('webinar_registrations').select('id,name,email').in('id', ids).eq('ad_language', i.language).not('email', 'is', null);
  if (error) throw new Error('Unable to load selected recipients.');
  const eligible = (rows ?? []).filter(r => !!r.email);
  let cancelled = 0, inProgress = 0;
  if (i.cancelReminders && eligible.length) {
    const { data, error: ce } = await db.from('webinar_meet_deliveries').update({ status: 'cancelled', error: 'Cancelled by the administrator when sending a webinar update.' }).in('registration_id', eligible.map(r => r.id)).in('status', ['pending','scheduled']).select('id');
    if (ce) throw new Error('Unable to cancel reminders. No update emails have been sent.');
    cancelled = data?.length ?? 0;
    const { count, error: pe } = await db.from('webinar_meet_deliveries').select('id', { count: 'exact', head: true }).in('registration_id', eligible.map(r => r.id)).eq('status','sending');
    if (pe) throw new Error('Unable to check reminders already being sent.');
    inProgress = count ?? 0;
  }
  // Check the sender before claiming any deliveries, so configuration failures remain safe to retry.
  const headers = eligible.length ? await gmailHeaders() : {};
  const results: Array<{ name: string; status: string }> = [];
  for (let offset = 0; offset < eligible.length; offset += 5) {
    results.push(...await Promise.all(eligible.slice(offset, offset + 5).map(async row => {
      const { data: claim, error: ce } = await db.from('webinar_update_emails').insert({ request_id: i.requestId, registration_id: row.id, created_by: userId, subject: i.subject, message: i.message }).select('id').single();
      if (ce || !claim) {
        if (ce?.code === '23505') {
          const { data: previous } = await db.from('webinar_update_emails').select('status').eq('request_id',i.requestId).eq('registration_id',row.id).maybeSingle();
          return { name: row.name, status: previous?.status ?? 'uncertain' };
        }
        return { name: row.name, status: 'failed' };
      }
      let submitted = false;
      try {
        const mail = webinarUpdateEmail({ name: row.name, subject: i.subject, message: i.message });
        const raw = emailMime({ to: row.email!, ...mail, messageId: `update.${claim.id}@crafttocareer.site` });
        submitted = true;
        await sendGmail(headers, raw);
        const { error: mark } = await db.from('webinar_update_emails').update({ status:'sent',sent_at:new Date().toISOString() }).eq('id',claim.id);
        if (mark) throw new Error('Delivery status not confirmed.');
        return { name: row.name, status: 'sent' };
      } catch(e) {
        const status = submitted && !(e instanceof GmailRejected) ? 'uncertain' : 'failed';
        await db.from('webinar_update_emails').update({ status }).eq('id',claim.id).eq('status','sending');
        return { name: row.name, status };
      }
    })));
  }
  return { sent: results.filter(r => r.status === 'sent').length, failed: results.filter(r => r.status === 'failed').map(r => r.name), uncertain: results.filter(r => ['sending','uncertain'].includes(r.status)).map(r => r.name), skipped: ids.length - eligible.length, cancelled, inProgress };
}