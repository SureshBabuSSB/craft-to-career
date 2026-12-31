import type { CallRequest } from "@/data/call-request";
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
        `<tr><td style="padding:10px 0;border-bottom:1px solid ${theme.border};color:${theme.muted};width:40%;vertical-align:top">${escapeHtml(label)}</td><td style="padding:10px 0;border-bottom:1px solid ${theme.border};overflow-wrap:anywhere"><strong>${escapeHtml(value)}</strong></td></tr>`,
    )
    .join("")}</table>
<p style="margin:0 0 12px"><a href="${escapeHtml(whatsappUrl)}" style="display:inline-block;background:${theme.accent};color:#ffffff;text-decoration:none;font-weight:bold;padding:10px 18px;border-radius:8px">Message on WhatsApp</a></p>
<p style="margin:0;font-size:13px;color:${theme.muted}">Or call <a href="tel:${escapeHtml(phoneDisplay)}" style="color:${theme.accent}">${escapeHtml(phoneDisplay)}</a> &middot; <a href="${escapeHtml(adminUrl)}" style="color:${theme.accent}">Open Admin</a></p>
</div></body></html>`;

  return { subject, text, html };
}
