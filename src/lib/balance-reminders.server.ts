// Daily job: emails students the day before their balance is due and alerts the owner once it is overdue.
import { courseTitles, type CourseKey } from '@/data/course';
import { emailMime } from './welcome-email';
import { gmailHeaders, GmailRejected, sendGmail } from './gmail.server';
import { ownerOverdueEmail, reminderFor, studentReminderEmail, type ReminderKind, type ReminderStudent } from './balance-reminders';

type Result = { enrollmentId: string; kind: ReminderKind; status: 'sent' | 'failed' | 'skipped'; error?: string };

export async function runBalanceReminders(now = new Date()) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data, error } = await supabaseAdmin.from('enrollments')
    .select('id,name,email,phone,course,total,amount_paid,balance_due_at,balance_link_url')
    .gt('amount_paid', 0).not('balance_due_at', 'is', null);
  if (error) throw new Error(`Loading balances failed: ${error.message}`);

  const due = (data ?? []).flatMap(e => {
    const balance = e.total - e.amount_paid;
    const kind = reminderFor({ balance, dueAt: e.balance_due_at, linkUrl: e.balance_link_url }, now);
    if (!kind || !e.balance_due_at) return [];
    const student: ReminderStudent = { name: e.name, email: e.email, phone: e.phone, courseTitle: courseTitles[(e.course === 'comm' ? 'comm' : 'uiux') as CourseKey], balance, dueAt: e.balance_due_at, linkUrl: e.balance_link_url };
    return [{ id: e.id, kind, student }];
  });
  if (due.length === 0) return [] as Result[];

  const headers = await gmailHeaders();
  const results: Result[] = [];
  for (const item of due) {
    // One message per student, due date and kind: a new due date (new balance link) allows one new reminder.
    const key = { enrollment_id: item.id, due_at: item.student.dueAt, kind: item.kind };
    const claim = await supabaseAdmin.from('balance_reminders').insert({ ...key, status: 'sending' }).select('id').maybeSingle();
    let rowId = claim.data?.id;
    if (claim.error) {
      if (claim.error.code !== '23505') { results.push({ enrollmentId: item.id, kind: item.kind, status: 'failed', error: claim.error.message }); continue; }
      // Retry only a send that Gmail refused earlier; sent or in-flight rows are never resent.
      const retry = await supabaseAdmin.from('balance_reminders').update({ status: 'sending', updated_at: now.toISOString() })
        .match(key).eq('status', 'failed').select('id').maybeSingle();
      rowId = retry.data?.id;
    }
    if (!rowId) { results.push({ enrollmentId: item.id, kind: item.kind, status: 'skipped' }); continue; }

    const mail = item.kind === 'student_reminder' ? studentReminderEmail(item.student, now) : ownerOverdueEmail(item.student);
    try {
      const messageId = await sendGmail(headers, emailMime({ ...mail, messageId: `${item.kind}.${rowId}@crafttocareer.site` }));
      await supabaseAdmin.from('balance_reminders').update({ status: 'sent', message_id: messageId, last_error: null, updated_at: new Date().toISOString() }).eq('id', rowId);
      results.push({ enrollmentId: item.id, kind: item.kind, status: 'sent' });
    } catch (e) {
      const message = (e instanceof Error ? e.message : 'Reminder failed').slice(0, 1500);
      console.error(message);
      // A timeout after sending is ambiguous: leave it "sending" so it is never sent twice.
      if (e instanceof GmailRejected) await supabaseAdmin.from('balance_reminders').update({ status: 'failed', last_error: message, updated_at: new Date().toISOString() }).eq('id', rowId);
      else await supabaseAdmin.from('balance_reminders').update({ last_error: message, updated_at: new Date().toISOString() }).eq('id', rowId);
      results.push({ enrollmentId: item.id, kind: item.kind, status: 'failed', error: message });
    }
  }
  return results;
}
