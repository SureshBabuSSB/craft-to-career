import type { Receipt } from './receipt';
import { enrollmentEmailBenefits as benefits } from '@/data/enrollment-email';
import { SITE_ORIGIN } from './safe-values';
import css from '@/styles.css?raw';

const SIGNATURE_LOGO_URL = '/images/signature-logo.png';

// Email clients need inline legacy colors rather than CSS variables or oklch.
const token = (name: string) => {
  const value = css.match(new RegExp(`--email-${name}:\\s*([^;]+);`))?.[1]?.trim();
  if (!value) throw new Error(`Missing email theme token: ${name}`);
  return value;
};
export const theme = { ink: token('ink'), muted: token('muted'), paper: token('paper'), accent: token('accent'), border: token('border') };
export const escapeHtml = (value: string) => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
export const rupeesForEmail = (n: number) => `Rs. ${n.toLocaleString('en-IN')}`;
export const dateForEmail = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });

export function welcomeEmail(r: Receipt, receiptUrl: string) {
  const due = r.balanceDueAt ? dateForEmail(r.balanceDueAt) : null;
  const paidLabel = r.kind === 'reservation' ? 'Advance paid' : 'Amount paid';
  const rows = [['Course', r.courseTitle], ['Total program fee', rupeesForEmail(r.total)], [paidLabel, rupeesForEmail(r.current)], ['Remaining balance', rupeesForEmail(r.balance)], ...(r.balance > 0 && due ? [['Payment due date', due]] : []), ['Payment ID', r.paymentId], ['Receipt number', r.receiptNo]];
  const balanceText = r.balance > 0 ? `Please pay your remaining ${rupeesForEmail(r.balance)}${due ? ` on or before ${due}` : ''}.${r.balanceLinkUrl ? `\nYour personal payment link: ${r.balanceLinkUrl}` : ''}` : 'Your full program fee has been received. There is no remaining balance.';
  const text = `Hi ${r.name},\n\nWelcome to Craft to Career! We are delighted to have you in the ${r.courseTitle} program.\n\nThank you for your payment of ${rupeesForEmail(r.current)}. Your payment receipt is attached. You can also view and download it here: ${receiptUrl}\n\n${rows.map(([label, value]) => `${label}: ${value}`).join('\n')}\n\n${balanceText}\n\nEnrollment bonuses for you\n\n1. LinkedIn Premium offer\nGet 2 months of LinkedIn Premium at Rs. 500: ${benefits.linkedinUrl}\nRedeem early to claim your benefits. Learn more: ${benefits.linkedinDetailsUrl}\n\n2. Paradev coupon code: ${benefits.paradevCode}\nWhile redeeming this, please connect with Suresh directly.\n\nFurther class details\nWe will communicate class details, session schedules and updates directly on WhatsApp (${benefits.whatsapp}). If you have questions, reply to this email or message us on WhatsApp.\n\nWarm regards,\nCraft to Career Team\nEmpowering Designers & Product Builders\nWebsite: ${SITE_ORIGIN}\nEmail: ${benefits.supportEmail}`;
  const link = (url: string, label: string) => `<a href="${escapeHtml(url)}" style="color:${theme.accent};text-decoration:underline;overflow-wrap:anywhere">${escapeHtml(label)}</a>`;
  const html = `<!doctype html><html><body style="margin:0;background:${theme.paper};color:${theme.ink};font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.7"><div style="max-width:600px;margin:0 auto;padding:28px 20px">
<p>Hi <strong>${escapeHtml(r.name)}</strong>,</p><p>Welcome to <strong>Craft to Career</strong>! We are delighted to have you in the <strong>${escapeHtml(r.courseTitle)}</strong> program.</p>
<p>Thank you for your payment of <strong>${rupeesForEmail(r.current)}</strong>. Your receipt is attached for your records.</p>
<table role="presentation" style="width:100%;border-collapse:collapse;margin:24px 0">${rows.map(([label, value]) => `<tr><td style="padding:10px 0;border-bottom:1px solid ${theme.border};color:${theme.muted};width:45%;vertical-align:top">${escapeHtml(label ?? '')}</td><td style="padding:10px 0;border-bottom:1px solid ${theme.border};overflow-wrap:anywhere"><strong>${escapeHtml(value ?? '')}</strong></td></tr>`).join('')}</table>
${r.balance > 0 ? `<p>Please complete your remaining balance of <strong>${rupeesForEmail(r.balance)}</strong>${due ? ` on or before <strong>${escapeHtml(due)}</strong>` : ''}.</p>${r.balanceLinkUrl ? `<p>${link(r.balanceLinkUrl, 'Pay your remaining balance')}</p>` : ''}` : '<p><strong>Your full program fee has been received.</strong> There is no remaining balance.</p>'}
<p>${link(receiptUrl, 'View and download your receipt')}</p><h2 style="font-size:18px;margin-top:28px">Enrollment bonuses for you</h2><p><strong>1. LinkedIn Premium offer</strong><br>Get <strong>2 months of LinkedIn Premium at Rs. 500</strong>.<br>${link(benefits.linkedinUrl, 'Redeem your LinkedIn Premium offer')}<br>Redeem early to claim your benefits. ${link(benefits.linkedinDetailsUrl, 'Learn more')}</p>
${benefits.paradevCode ? `<p><strong>2. Paradev coupon code</strong><br>Use <strong>${escapeHtml(benefits.paradevCode)}</strong> to redeem your Paradev benefit.<br>While redeeming this, please <strong>connect with Suresh directly</strong>.</p>` : ''}
<h2 style="font-size:18px;margin-top:28px">Further class details</h2><p>We will communicate class details, session schedules and updates directly on <strong>WhatsApp (${benefits.whatsapp})</strong>. If you have questions, reply to this email or message us on WhatsApp.</p>
<div style="border-top:1px solid ${theme.border};margin-top:28px;padding-top:20px"><p>Warm regards,</p><img src="${SITE_ORIGIN}${SIGNATURE_LOGO_URL}" width="147" alt="Craft to Career" style="display:block;max-width:100%;height:auto"><p><strong>Craft to Career Team</strong><br>Empowering Designers &amp; Product Builders<br>Website: ${link(SITE_ORIGIN, 'crafttocareer.site')}<br>Email: ${link(`mailto:${benefits.supportEmail}`, benefits.supportEmail)}</p></div></div></body></html>`;
  return { subject: `Welcome to ${r.courseTitle}, Enrollment Confirmation & Receipt`, text, html };
}

export function emailMime(i: { to: string; subject: string; text: string; html: string; messageId: string; filename?: string; pdf?: Uint8Array }) {
  if ([i.to, i.subject, i.messageId, i.filename ?? ''].some(s => /[\r\n]/.test(s))) throw new Error('Invalid email header');
  const b64 = (s: string | Uint8Array) => {
    const bytes = typeof s === 'string' ? new TextEncoder().encode(s) : s;
    let binary = ''; for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary);
  };
  const wrap = (s: string) => s.match(/.{1,76}/g)?.join('\r\n') ?? '';
  const mixed = 'ctc_mixed_' + crypto.randomUUID(); const alternative = 'ctc_alt_' + crypto.randomUUID();
  const raw = [`From: Craft to Career <${benefits.supportEmail}>`, `To: ${i.to}`, `Subject: =?UTF-8?B?${b64(i.subject)}?=`, `Message-ID: <${i.messageId}>`, 'MIME-Version: 1.0', `Content-Type: multipart/mixed; boundary="${mixed}"`, '', `--${mixed}`, `Content-Type: multipart/alternative; boundary="${alternative}"`, '', ...(['plain', 'html'] as const).flatMap(kind => [`--${alternative}`, `Content-Type: text/${kind}; charset=UTF-8`, 'Content-Transfer-Encoding: base64', '', wrap(b64(kind === 'plain' ? i.text : i.html))]), `--${alternative}--`, ...(i.pdf && i.filename ? [`--${mixed}`, `Content-Type: application/pdf; name="${i.filename}"`, `Content-Disposition: attachment; filename="${i.filename}"`, 'Content-Transfer-Encoding: base64', '', wrap(b64(i.pdf))] : []), `--${mixed}--`, ''].join('\r\n');
  return b64(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
