import type { CallInvite, CallRequest } from "@/data/call-request";
import { enrollmentEmailBenefits as benefits } from "@/data/enrollment-email";
import { SITE_ORIGIN } from "./safe-values";
import { escapeHtml, theme } from "./welcome-email";

export type CallEmailInput = {
  req: CallRequest;
  submittedAt: string;
  leadId?: string | undefined;
};

/** Recipient inbox for 1:1 call alerts; defaults to the authenticated support Gmail account. */
export function callNotifyRecipient(envValue?: string | undefined): string {
  const cleaned = (envValue ?? "").trim();
  return /^[^\s@<>"]+@[^\s@<>"]+$/.test(cleaned) ? cleaned : benefits.supportEmail;
}

/** Builds subject, plain text, and inline HTML for a new "Book a 1:1 Call" admin alert email. */
export function callRequestEmail({ req, submittedAt, leadId }: CallEmailInput) {
  const phoneDisplay = `+91${req.phone}`;
  const whatsappUrl = `https://wa.me/91${req.phone}`;
  const adminUrl = `${SITE_ORIGIN}/admin`;
  const leadTag = leadId ? ` [${leadId}]` : "";
  const safeName = req.name.replace(/[\r\n]+/g, " ").trim();
  const subject = `New 1:1 Call Request: ${safeName} (${req.background})${leadTag}`;

  const rows: readonly (readonly [string, string])[] = [
    ["Name", safeName],
    ...(req.email ? ([["Email", req.email]] as const) : []),
    ["WhatsApp", phoneDisplay],
    ["Background", req.background],
    ...(leadId ? ([["Lead ID", leadId]] as const) : []),
    ["Submitted (IST)", submittedAt],
  ];

  const text = [
    "New 1:1 Call Request received on Craft to Career.",
    "",
    ...rows.map(([label, value]) => `${label}: ${value}`),
    "",
    `Message on WhatsApp: ${whatsappUrl}`,
    `View in Admin: ${adminUrl}`,
  ].join("\n");

  const html = `<!doctype html><html><body style="margin:0;background:${theme.paper};color:${theme.ink};font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6"><div style="max-width:560px;margin:0 auto;padding:28px 20px">
<h2 style="margin:0 0 8px;font-size:20px;color:${theme.ink}">New 1:1 Call Request</h2>
<p style="margin:0 0 20px;color:${theme.muted}">Someone requested a 1:1 mentoring call on Craft to Career.</p>
<table role="presentation" style="width:100%;border-collapse:collapse;margin:0 0 24px">${rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:10px 0;border-bottom:1px solid ${theme.border};color:${theme.muted};width:40%;vertical-align:top">${escapeHtml(label)}</td><td style="padding:10px 0;border-bottom:1px solid ${theme.border};overflow-wrap:anywhere"><strong>${label === "Email" ? `<a href="mailto:${escapeHtml(value)}" style="color:${theme.accent}">${escapeHtml(value)}</a>` : escapeHtml(value)}</strong></td></tr>`,
    )
    .join("")}</table>
<p style="margin:0 0 12px"><a href="${escapeHtml(whatsappUrl)}" style="display:inline-block;background:${theme.accent};color:#ffffff;text-decoration:none;font-weight:bold;padding:10px 18px;border-radius:8px">Message on WhatsApp</a></p>
<p style="margin:0;font-size:13px;color:${theme.muted}">Or call <a href="tel:${escapeHtml(phoneDisplay)}" style="color:${theme.accent}">${escapeHtml(phoneDisplay)}</a> &middot; <a href="${escapeHtml(adminUrl)}" style="color:${theme.accent}">Open Admin</a></p>
</div></body></html>`;

  return { subject, text, html };
}

/** Builds subject, plain text, and inline HTML for a 15-minute 1:1 call Google Meet invite email. */
export function callInviteEmail(invite: CallInvite) {
  const safeSubject = invite.subject.replace(/[\r\n]+/g, " ").trim();
  const messageHtml = escapeHtml(invite.message).replace(/\r?\n/g, "<br>");
  const text = [
    invite.message,
    "",
    `When: ${invite.schedule} (15 minutes)`,
    `Google Meet Link: ${invite.meetLink}`,
    "",
    "Warm regards,",
    "Craft to Career Team",
    `Website: ${SITE_ORIGIN}`,
    `WhatsApp: ${benefits.whatsapp}`,
    `Email: ${benefits.supportEmail}`,
  ].join("\n");

  const html = `<!doctype html><html><body style="margin:0;background:${theme.paper};color:${theme.ink};font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.7"><div style="max-width:600px;margin:0 auto;padding:28px 20px">
<p style="margin:0 0 16px">${messageHtml}</p>
<table role="presentation" style="width:100%;border-collapse:collapse;margin:24px 0;background:#fff8f3;border:1px solid #fed7aa;border-radius:10px">
<tr><td style="padding:14px 18px;border-bottom:1px solid #fed7aa;color:${theme.muted};width:34%;vertical-align:top">Scheduled Time</td><td style="padding:14px 18px;border-bottom:1px solid #fed7aa"><strong>${escapeHtml(invite.schedule)}</strong> (15 minutes)</td></tr>
<tr><td style="padding:14px 18px;color:${theme.muted};vertical-align:top">Google Meet</td><td style="padding:14px 18px;overflow-wrap:anywhere"><a href="${escapeHtml(invite.meetLink)}" style="color:${theme.accent};text-decoration:underline">${escapeHtml(invite.meetLink)}</a></td></tr>
</table>
<p style="margin:0 0 24px"><a href="${escapeHtml(invite.meetLink)}" style="display:inline-block;background:${theme.accent};color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:8px">Join Google Meet (15 Mins)</a></p>
<div style="border-top:1px solid ${theme.border};padding-top:18px;font-size:14px;color:${theme.muted}">
<p style="margin:0">Warm regards,<br><strong style="color:${theme.ink}">Craft to Career Team</strong><br>Website: <a href="${escapeHtml(SITE_ORIGIN)}" style="color:${theme.accent}">crafttocareer.site</a> &middot; WhatsApp: ${escapeHtml(benefits.whatsapp)}</p>
</div></div></body></html>`;

  return { subject: safeSubject, text, html };
}
