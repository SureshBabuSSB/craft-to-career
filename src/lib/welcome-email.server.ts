import { createHmac } from 'crypto';
import type { Receipt } from './receipt';
import { SITE_ORIGIN } from './safe-values';
import { welcomeEmail, emailMime } from './welcome-email';
import { welcomeReceiptPdf } from './welcome-pdf.server';
import { gmailHeaders, GmailRejected, sendGmail } from './gmail.server';

export function receiptEmailUrl(i: { linkId: string; referenceId: string; paymentId: string; course: string }, keySecret: string) {
  const signature = createHmac('sha256', keySecret).update(`${i.linkId}|${i.referenceId}|paid|${i.paymentId}`).digest('hex');
  const url = new URL('/checkout', SITE_ORIGIN);
  url.search = new URLSearchParams({ course: i.course, razorpay_payment_id: i.paymentId, razorpay_payment_link_id: i.linkId, razorpay_payment_link_reference_id: i.referenceId, razorpay_payment_link_status: 'paid', razorpay_signature: signature }).toString();
  return url.href;
}

/** Called only after a server-verified payment. A durable claim deduplicates webhook/redirect races. */
export async function sendEnrollmentWelcome(enrollmentId: string, r: Receipt, linkId: string, referenceId: string, course: string) {
  if (r.kind === 'balance') return;
  if (r.balance > 0 && (!r.balanceLinkUrl || !r.balanceDueAt)) throw new Error('Welcome email waiting for balance link');
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data: claimed, error } = await supabaseAdmin.rpc('claim_enrollment_welcome', { _enrollment_id: enrollmentId });
  if (error) throw new Error(`Email claim failed: ${error.message}`);
  if (!claimed) return;
  let sending = false;
  try {
    const signingKey = process.env['RAZORPAY_KEY_SECRET'];
    if (!signingKey) throw new Error('Enrollment email connection is not configured');
    const headers = await gmailHeaders();
    const url = receiptEmailUrl({ linkId, referenceId, paymentId: r.paymentId, course }, signingKey);
    const template = welcomeEmail(r, url); const pdf = await welcomeReceiptPdf(r);
    const messageId = `welcome.${enrollmentId}@crafttocareer.site`;
    const raw = emailMime({ to: r.email, ...template, messageId, filename: `${r.receiptNo}.pdf`, pdf });
    sending = true;
    const messageIdRef = await sendGmail(headers, raw);
    const { error: saveError } = await supabaseAdmin.from('enrollment_welcome_emails').update({ status: 'sent', message_id: messageIdRef, updated_at: new Date().toISOString(), last_error: null }).eq('enrollment_id', enrollmentId);
    if (saveError) throw new Error(`Saving email delivery failed: ${saveError.message}`);
  } catch (e) {
    // A timeout after sending is ambiguous. Never automatically resend and risk a duplicate.
    const status = sending && !(e instanceof GmailRejected) ? 'uncertain' : 'failed';
    const message = e instanceof Error ? e.message : 'Enrollment email failed';
    console.error(message);
    await supabaseAdmin.from('enrollment_welcome_emails').update({ status, last_error: message.slice(0, 1500), updated_at: new Date().toISOString() }).eq('enrollment_id', enrollmentId);
    throw e;
  }
}
