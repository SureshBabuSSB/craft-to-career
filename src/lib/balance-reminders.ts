// Pure rules and email copy for automatic balance reminders (no server imports, so tests can run them).
import { enrollmentEmailBenefits as benefits } from '@/data/enrollment-email';
import { SITE_ORIGIN } from './safe-values';
import { dateForEmail, escapeHtml, rupeesForEmail, theme } from './welcome-email';

export type ReminderKind = 'student_reminder' | 'owner_overdue_alert';
export type ReminderStudent = { name: string; email: string; phone: string; courseTitle: string; balance: number; dueAt: string; linkUrl: string | null };

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const istDay = (d: Date) => Math.floor((d.getTime() + IST_OFFSET_MS) / 86_400_000);

/** Calendar days (India time) from today until the due date: 1 = due tomorrow, 0 = due today, -1 = due yesterday. */
export function daysUntilDue(dueAt: string, now = new Date()) {
  return istDay(new Date(dueAt)) - istDay(now);
}

/**
 * Which message a student with an unpaid balance needs today.
 * The student is reminded the day before the due date (or on the day itself if the reminder was missed);
 * the owner is alerted once the due date has passed. Fully paid students get nothing.
 */
export function reminderFor(s: { balance: number; dueAt: string | null; linkUrl: string | null }, now = new Date()): ReminderKind | null {
  if (s.balance <= 0 || !s.dueAt) return null;
  const days = daysUntilDue(s.dueAt, now);
  if (days < 0) return 'owner_overdue_alert';
  if (days <= 1 && s.linkUrl) return 'student_reminder';
  return null;
}

const signatureText = `Warm regards,\nCraft to Career Team\nWebsite: ${SITE_ORIGIN}\nEmail: ${benefits.supportEmail}\nWhatsApp: ${benefits.whatsapp}`;
const wrapHtml = (body: string) => `<!doctype html><html><body style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.7;background:${theme.paper};color:${theme.ink}"><div style="max-width:600px;margin:0 auto;padding:28px 20px">${body}<p style="margin-top:28px">Warm regards,<br><strong>Craft to Career Team</strong><br>Website: <a href="${SITE_ORIGIN}">crafttocareer.site</a><br>Email: ${escapeHtml(benefits.supportEmail)}<br>WhatsApp: ${escapeHtml(benefits.whatsapp)}</p></div></body></html>`;

export function studentReminderEmail(s: ReminderStudent, now = new Date()) {
  const due = dateForEmail(s.dueAt);
  const when = daysUntilDue(s.dueAt, now) <= 0 ? 'today' : 'tomorrow';
  const link = s.linkUrl ?? '';
  const subject = `Reminder: your ${s.courseTitle} balance is due ${when}, ${due}`;
  const text = `Hi ${s.name},\n\nThis is a friendly reminder that your remaining balance of ${rupeesForEmail(s.balance)} for the ${s.courseTitle} program is due ${when}, ${due}.\n\nPay securely with your personal link: ${link}\n\nIf you have already paid, please ignore this email. If you need more time, reply to this email or message us on WhatsApp (${benefits.whatsapp}) and we will help you.\n\n${signatureText}`;
  const html = wrapHtml(`<p>Hi <strong>${escapeHtml(s.name)}</strong>,</p><p>This is a friendly reminder that your remaining balance of <strong>${rupeesForEmail(s.balance)}</strong> for the <strong>${escapeHtml(s.courseTitle)}</strong> program is due <strong>${when}, ${escapeHtml(due)}</strong>.</p><p><a href="${escapeHtml(link)}" style="display:inline-block;background:${theme.accent};color:${theme.paper};padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold">Pay ${rupeesForEmail(s.balance)} now</a></p><p style="overflow-wrap:anywhere">Or open this link: <a href="${escapeHtml(link)}">${escapeHtml(link)}</a></p><p>If you have already paid, please ignore this email. If you need more time, reply to this email or message us on WhatsApp (${escapeHtml(benefits.whatsapp)}) and we will help you.</p>`);
  return { to: s.email, subject, text, html };
}

export function ownerOverdueEmail(s: ReminderStudent) {
  const due = dateForEmail(s.dueAt);
  const rows: [string, string][] = [['Student', s.name], ['Course', s.courseTitle], ['Balance owed', rupeesForEmail(s.balance)], ['Due date', due], ['Email', s.email], ['Phone', s.phone], ['Payment link', s.linkUrl ?? 'No link yet']];
  const subject = `Balance overdue: ${s.name}, ${s.courseTitle}`;
  const text = `${s.name} has not paid the remaining balance that was due on ${due}.\n\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nOpen Admin, Enrollments to send a WhatsApp reminder or create a new balance link with a later date: ${SITE_ORIGIN}/admin`;
  const html = wrapHtml(`<p><strong>${escapeHtml(s.name)}</strong> has not paid the remaining balance that was due on <strong>${escapeHtml(due)}</strong>.</p><table role="presentation" style="width:100%;border-collapse:collapse">${rows.map(([k, v]) => `<tr><td style="padding:8px 0;border-bottom:1px solid ${theme.border};color:${theme.muted};width:40%">${escapeHtml(k)}</td><td style="padding:8px 0;border-bottom:1px solid ${theme.border};overflow-wrap:anywhere"><strong>${escapeHtml(v)}</strong></td></tr>`).join('')}</table><p>Open <a href="${SITE_ORIGIN}/admin">Admin, Enrollments</a> to send a WhatsApp reminder or create a new balance link with a later date.</p>`);
  return { to: benefits.supportEmail, subject, text, html };
}
