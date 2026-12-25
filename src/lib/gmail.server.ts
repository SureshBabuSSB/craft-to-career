// Sends mail from the approved Craft to Career support Gmail account via the Gmail REST API.
import { enrollmentEmailBenefits } from '@/data/enrollment-email';
import { getGmailAccessToken } from './google-auth.server';

export const GMAIL_API_BASE = 'https://gmail.googleapis.com/gmail/v1/users/me';
export class GmailRejected extends Error {}

/** Returns authorised headers after checking the connected account is the support address. */
export async function gmailHeaders() {
  const accessToken = await getGmailAccessToken();
  const headers = { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' };
  const profile = await fetch(`${GMAIL_API_BASE}/profile`, { headers, signal: AbortSignal.timeout(15000) });
  if (!profile.ok) throw new Error(`Gmail profile failed [${profile.status}]: ${await profile.text()}`);
  const address = (await profile.json() as { emailAddress?: string }).emailAddress;
  if (address?.toLowerCase() !== enrollmentEmailBenefits.supportEmail) throw new Error('Gmail sender does not match Craft to Career support');
  return headers;
}

/** Sends a base64url MIME message; GmailRejected means Gmail refused it, so nothing was sent. */
export async function sendGmail(headers: Record<string, string>, raw: string) {
  const res = await fetch(`${GMAIL_API_BASE}/messages/send`, { method: 'POST', headers, body: JSON.stringify({ raw }), signal: AbortSignal.timeout(25000) });
  if (!res.ok) throw new GmailRejected(`Gmail send failed [${res.status}]: ${(await res.text()).slice(0, 300)}`);
  const message = await res.json() as { id?: string };
  if (!message.id) throw new Error('Gmail returned no delivery reference');
  return message.id;
}
