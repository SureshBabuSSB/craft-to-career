// Webinar emails (thank-you after sign-up, Google Meet link before the session). Pure templates, shared with tests.
import { enrollmentEmailBenefits as benefits } from '@/data/enrollment-email';
import { SITE_ORIGIN } from './safe-values';
import { escapeHtml, theme } from './welcome-email';

const SIGNATURE_LOGO_URL = '/images/signature-logo.png';


const dateLabel = (iso: string) => new Date(`${iso}T00:00:00+05:30`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
const button = (url: string, label: string) => `<p style="margin:24px 0"><a href="${escapeHtml(url)}" style="display:inline-block;background:${theme.accent};color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 24px;border-radius:10px">${escapeHtml(label)}</a></p>`;
const shell = (body: string) => `<!doctype html><html><body style="margin:0;background:${theme.paper};color:${theme.ink};font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.7"><div style="max-width:600px;margin:0 auto;padding:28px 20px">
<img src="${SITE_ORIGIN}${SIGNATURE_LOGO_URL}" width="147" alt="Craft to Career" style="display:block;max-width:100%;height:auto;margin-bottom:20px">${body}
<div style="border-top:1px solid ${theme.border};margin-top:28px;padding-top:20px"><p>Warm regards,<br><strong>Craft to Career Team</strong><br>Empowering Designers &amp; Product Builders<br>Website: <a href="${SITE_ORIGIN}" style="color:${theme.accent}">crafttocareer.site</a><br>Email: <a href="mailto:${benefits.supportEmail}" style="color:${theme.accent}">${benefits.supportEmail}</a></p></div></div></body></html>`;
const footer = `\n\nWarm regards,\nCraft to Career Team\nWebsite: ${SITE_ORIGIN}\nEmail: ${benefits.supportEmail}`;

export type WebinarMailInfo = { name: string; title: string; date: string; language: string; community: string; time?: string };

export function webinarUpdateEmail(w: { name: string; subject: string; message: string }) {
  return { subject: w.subject, text: `Hi ${w.name},\n\n${w.message.trim()}${footer}`,
    html: shell(`<p>Hi <strong>${escapeHtml(w.name)}</strong>,</p><p>${escapeHtml(w.message.trim()).replace(/\n/g, '<br>')}</p>`) };
}

export function webinarGreetingEmail(w: WebinarMailInfo) {
  const when = dateLabel(w.date);
  const time = w.time || 'Shared in the WhatsApp community';
  const text = `Hi ${w.name},\n\nThank you for registering for the Craft to Career webinar. Your seat is reserved.\n\nWebinar: ${w.title}\nDate: ${when}\nTime: ${time}\nLanguage: ${w.language}\n\nWhat happens next\nYou will get one more email 1 hour before the session with your Google Meet link.\n\nFor all updates, join our WhatsApp community: ${w.community}${footer}`;
  const html = shell(`<p>Hi <strong>${escapeHtml(w.name)}</strong>,</p><p>Thank you for registering for the <strong>Craft to Career</strong> webinar. Your seat is reserved.</p>
<table role="presentation" style="width:100%;border-collapse:collapse;margin:20px 0">${[['Webinar', w.title], ['Date', when], ['Time', time], ['Language', w.language]].map(([l, v]) => `<tr><td style="padding:10px 0;border-bottom:1px solid ${theme.border};color:${theme.muted};width:35%">${l}</td><td style="padding:10px 0;border-bottom:1px solid ${theme.border}"><strong>${escapeHtml(v ?? '')}</strong></td></tr>`).join('')}</table>
<p><strong>Note:</strong> You will get one more email <strong>1 hour before the session</strong> with your Google Meet link.</p>
<p>For all updates, join our WhatsApp community.</p>${button(w.community, 'Join WhatsApp Community')}`);
  return { subject: `You're registered! ${w.title}`, text, html };
}

export function webinarMeetEmail(w: WebinarMailInfo & { meetLink: string; note: string }) {
  const note = w.note.trim();
  const text = `Hi ${w.name},\n\nThe Craft to Career webinar starts in about 1 hour${w.time ? ` (${w.time})` : ''}.\n\nJoin on Google Meet: ${w.meetLink}${note ? `\n\n${note}` : ''}\n\nPlease join a few minutes early. For updates, join our WhatsApp community: ${w.community}${footer}`;
  const html = shell(`<p>Hi <strong>${escapeHtml(w.name)}</strong>,</p><p>The <strong>${escapeHtml(w.title)}</strong> webinar starts in about <strong>1 hour</strong>${w.time ? ` (<strong>${escapeHtml(w.time)}</strong>)` : ''}.</p>${button(w.meetLink, 'Join on Google Meet')}
<p style="overflow-wrap:anywhere">Or open this link: <a href="${escapeHtml(w.meetLink)}" style="color:${theme.accent}">${escapeHtml(w.meetLink)}</a></p>${note ? `<p>${escapeHtml(note).replace(/\n/g, '<br>')}</p>` : ''}
<p>Please join a few minutes early. For updates, join our <a href="${escapeHtml(w.community)}" style="color:${theme.accent}">WhatsApp community</a>.</p>`);
  return { subject: `Your Google Meet link: ${w.title}`, text, html };
}

/** Sent once after a verified ticket payment, with the receipt PDF attached. */
export function paidWebinarConfirmEmail(w: { name: string; language: string; day1: string; day2: string; amount: string; paymentId: string; receiptNo: string; community: string }) {
  const rows = [['Webinar', 'Craft to Career Paid Live Webinar'], ['Language', w.language], ...(w.day1 ? [['Day 1', w.day1]] : []), ...(w.day2 ? [['Day 2', w.day2]] : []), ['Amount paid', w.amount], ...(w.paymentId ? [['Payment ID', w.paymentId]] : []), ['Receipt number', w.receiptNo]];
  const join = w.community ? `Join our private WhatsApp community now. All webinar details and updates are shared there: ${w.community}` : 'All webinar details and updates will be shared with you by email.';
  const text = `Hi ${w.name},\n\nThank you for registering for the Craft to Career paid live webinar. We have received your payment of ${w.amount} and your seat is confirmed. Your payment receipt is attached to this email.\n\n${rows.map(([l, v]) => `${l}: ${v}`).join('\n')}\n\nWhat happens next\n1. ${join}\n2. You will get one more email 1 hour before the session with your Google Meet link.\n\nThe ticket amount is adjusted against your cohort fee if you choose to enroll later.${footer}`;
  const html = shell(`<p>Hi <strong>${escapeHtml(w.name)}</strong>,</p><p>Thank you for registering for the <strong>Craft to Career</strong> paid live webinar. We have received your payment of <strong>${escapeHtml(w.amount)}</strong> and your seat is confirmed.</p><p>Your payment receipt is attached to this email.</p>
<table role="presentation" style="width:100%;border-collapse:collapse;margin:20px 0">${rows.map(([l, v]) => `<tr><td style="padding:10px 0;border-bottom:1px solid ${theme.border};color:${theme.muted};width:35%;vertical-align:top">${escapeHtml(l ?? '')}</td><td style="padding:10px 0;border-bottom:1px solid ${theme.border};overflow-wrap:anywhere"><strong>${escapeHtml(v ?? '')}</strong></td></tr>`).join('')}</table>
<h2 style="font-size:18px;margin-top:24px">What happens next</h2>${w.community ? `<p>Join our private WhatsApp community now. All webinar details and updates are shared there.</p>${button(w.community, 'Join WhatsApp Community')}` : '<p>All webinar details and updates will be shared with you by email.</p>'}
<p><strong>Note:</strong> You will get one more email <strong>1 hour before the session</strong> with your Google Meet link.</p>
<p>The ticket amount is adjusted against your cohort fee if you choose to enroll later.</p>`);
  return { subject: 'Your seat is confirmed: Craft to Career Paid Live Webinar, Receipt attached', text, html };
}
