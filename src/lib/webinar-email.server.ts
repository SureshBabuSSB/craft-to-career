import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { whatsappFor } from '@/data/webinar';
import { webinarTime } from './site';
import { gmailHeaders, sendGmail } from './gmail.server';
import { emailMime } from './welcome-email';
import { webinarGreetingEmail } from './webinar-email';
import { requireWelcomeAdmin } from './welcome-admin.server';
import { isTestLeadName } from './test-lead';

type Lang = 'English' | 'Tamil';
export async function sessionInfo(lang: Lang) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data } = await supabaseAdmin.from('webinar_settings').select('title, whatsapp_url, start_time').eq('id', lang === 'Tamil' ? 2 : 1).maybeSingle();
  const community = whatsappFor({ language: lang, source: 'Website' } as Parameters<typeof whatsappFor>[0], { [lang]: data?.whatsapp_url ?? '' } as Parameters<typeof whatsappFor>[1]);
  return { title: data?.title || 'Craft to Career Live Webinar', time: webinarTime(data?.start_time ?? null), community, language: lang === 'Tamil' ? 'Tamil (with English terms)' : 'English' };
}

/** Thank-you email right after a sign-up. Runs once per sign-up, inside the one-time sheet copy step; failures are only recorded. */
export async function sendWebinarGreeting(id: string) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data: row } = await supabaseAdmin.from('webinar_registrations').update({ greeting_sent_at: new Date().toISOString() })
    .eq('id', id).is('greeting_sent_at', null).eq('status', 'Registered').not('email', 'is', null).select('name, email, webinar_date, ad_language').maybeSingle();
  if (!row?.email) return;
  try {
    const info = await sessionInfo(row.ad_language === 'Tamil' ? 'Tamil' : 'English');
    const mail = webinarGreetingEmail({ ...info, name: row.name, date: row.webinar_date });
    await sendGmail(await gmailHeaders(), emailMime({ to: row.email, ...mail, messageId: `webinar.${id}@crafttocareer.site` }));
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Greeting email failed';
    console.error(message);
    await supabaseAdmin.from('webinar_registrations').update({ email_error: message.slice(0, 500) }).eq('id', id);
  }
}

export async function listWebinarAttendees(client: SupabaseClient<Database>, userId: string, language: Lang, showTest = false) {
  await requireWelcomeAdmin(client, userId);
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data: s } = await supabaseAdmin.from('webinar_settings').select('webinar_date,start_time').eq('id', language === 'Tamil' ? 2 : 1).maybeSingle();
  const cols = 'id, name, email, phone, status, webinar_date, created_at, greeting_sent_at, meet_sent_at, email_error, is_test' as 'id, name, email, phone, status, webinar_date, created_at, greeting_sent_at, meet_sent_at, email_error';
  let attendeeQuery = client.from('webinar_registrations').select(cols)
    .eq('ad_language', language);
  if (!showTest) attendeeQuery = attendeeQuery.eq('is_test' as never, false as never);
  const { data, error } = await attendeeQuery.order('created_at', { ascending: false }).limit(1000);
  if (error) throw new Error('Unable to load webinar sign-ups');
  const { data: deliveries, error: deliveryError } = await client.from('webinar_meet_deliveries').select('registration_id,status,send_at,meet_link,note,error,resend,sent_at').eq('language',language).eq('webinar_date',s?.webinar_date ?? '').order('created_at',{ascending:false});
  if (deliveryError) throw new Error('Unable to load reminder statuses');
  // Filtered by language through the sign-up it belongs to; a list of every sign-up id would make the request too long to load.
  const { data: updates, error: updateError } = await client.from('webinar_update_emails').select('registration_id,status,subject,created_at,webinar_registrations!inner(ad_language)').eq('webinar_registrations.ad_language', language).order('created_at',{ascending:false}).limit(1000);
  if (updateError) throw new Error('Unable to load update statuses');
  return { currentDate: s?.webinar_date ?? null, startTime: s?.start_time ?? null, rows: data ?? [], deliveries: deliveries ?? [], updates: (updates ?? []).map(u => ({ registration_id: u.registration_id, status: u.status, subject: u.subject, created_at: u.created_at })) };
}

/** Manually adds an attendee by name and email for the active language's upcoming webinar session. */
export async function addManualWebinarAttendee(
  client: SupabaseClient<Database>,
  userId: string,
  i: { language: Lang; name: string; email: string; phone?: string | undefined },
) {
  await requireWelcomeAdmin(client, userId);
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data: s, error: se } = await supabaseAdmin
    .from('webinar_settings')
    .select('webinar_date')
    .eq('id', i.language === 'Tamil' ? 2 : 1)
    .single();
  if (se || !s?.webinar_date) throw new Error('Save the webinar date before adding attendees.');
  const email = i.email.trim().toLowerCase();
  const name = i.name.trim();
  const phone = i.phone?.trim() || 'Added manually';
  const { data: existing, error: ee } = await supabaseAdmin
    .from('webinar_registrations')
    .select('id, name, email, status, ad_language, webinar_date')
    .eq('webinar_date', s.webinar_date)
    .eq('email', email)
    .maybeSingle();
  if (ee) throw new Error('Unable to check existing registrations.');
  if (existing) {
    if ((existing.ad_language ?? 'English') !== i.language) {
      throw new Error(`This email is already registered for ${existing.ad_language ?? 'English'} on ${s.webinar_date}.`);
    }
    if (existing.status !== 'Registered') {
      const { data: promoted, error: pe } = await supabaseAdmin
        .from('webinar_registrations')
        .update({ status: 'Registered', name })
        .eq('id', existing.id)
        .select('id, name, email')
        .single();
      if (pe || !promoted) throw new Error('Unable to add attendee.');
      return { row: promoted, alreadyExists: false };
    }
    return { row: { id: existing.id, name: existing.name, email: existing.email }, alreadyExists: true };
  }
  const { data: created, error: ie } = await supabaseAdmin
    .from('webinar_registrations')
    .insert({
      name,
      email,
      phone,
      status: 'Registered',
      webinar_date: s.webinar_date,
      ad_language: i.language,
      source: 'Admin Manual',
      is_test: isTestLeadName(name),
    } as never)
    .select('id, name, email')
    .single();
  if (ie || !created) throw new Error('Unable to add attendee.');
  return { row: created, alreadyExists: false };
}
