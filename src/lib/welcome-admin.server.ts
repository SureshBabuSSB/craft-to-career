import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { welcomeCanRetry } from './welcome-admin';
import { recordLinkPayment } from './payments.server';
import { sendEnrollmentWelcome } from './welcome-email.server';
import { SITE_ORIGIN } from './safe-values';

export async function requireWelcomeAdmin(client: SupabaseClient<Database>, userId: string) {
  const { data, error } = await client.rpc('has_role', { _user_id: userId, _role: 'admin' });
  if (error || data !== true) throw new Error('Admin access required');
}

export async function listWelcomeDeliveries(client: SupabaseClient<Database>, userId: string, page: number) {
  await requireWelcomeAdmin(client, userId);
  const { data, error, count } = await client.from('enrollments')
    .select('id,name,email,course,amount_paid,created_at,delivery:enrollment_welcome_emails(status,last_error,message_id,updated_at)', { count: 'exact' })
    .eq('is_test' as never, false as never)
    .order('created_at', { ascending: false }).order('id').range(page * 25, page * 25 + 24);
  if (error) throw new Error('Unable to load welcome email deliveries');
  return { rows: (data ?? []).map(row => ({
    id: row.id, name: row.name, email: row.email, course: row.course, amountPaid: row.amount_paid,
    status: row.delivery?.status ?? (row.amount_paid > 0 ? 'pending' : 'awaiting_payment'),
    lastError: row.delivery?.last_error ?? null, messageId: row.delivery?.message_id ?? null,
    updatedAt: row.delivery?.updated_at ?? null,
  })), total: count ?? 0 };
}

export async function retryWelcomeDelivery(client: SupabaseClient<Database>, userId: string, enrollmentId: string) {
  await requireWelcomeAdmin(client, userId);
  const { data: enrollment, error } = await client.from('enrollments')
    .select('id,course,amount_paid,delivery:enrollment_welcome_emails(status)').eq('id', enrollmentId).maybeSingle();
  if (error || !enrollment) throw new Error('Enrollment not found');
  if (!welcomeCanRetry(enrollment.delivery?.status ?? 'pending', enrollment.amount_paid)) {
    throw new Error('This delivery cannot be retried safely');
  }
  const { data: payments, error: paymentError } = await client.from('enrollment_payments')
    .select('razorpay_payment_id,payment_link_id').eq('enrollment_id', enrollmentId)
    .in('kind', ['reservation', 'full']).order('receipt_seq').limit(1);
  const payment = payments?.[0];
  if (paymentError || !payment) throw new Error('No verified enrollment payment found');
  // Reuse the stored payment receipt, never current fees or browser-supplied amounts.
  const receipt = await recordLinkPayment(payment.payment_link_id, payment.razorpay_payment_id, SITE_ORIGIN, false);
  if (!receipt) throw new Error('Payment receipt is unavailable');
  if (enrollment.delivery?.status === 'skipped') {
    // An admin explicitly chose to send to an enrollment excluded at launch. Release only a still-skipped
    // row, so the durable claim below remains the single duplicate guard for double clicks.
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { error: releaseError } = await supabaseAdmin.from('enrollment_welcome_emails')
      .update({ status: 'pending', updated_at: new Date().toISOString() })
      .eq('enrollment_id', enrollmentId).eq('status', 'skipped');
    if (releaseError) throw new Error('Unable to prepare this welcome email. Please refresh and try again.');
  }
  let failure: string | null = null;
  try {
    // The existing durable claim is the concurrency guard. Never reset delivery status here.
    await sendEnrollmentWelcome(enrollmentId, receipt, payment.payment_link_id, enrollmentId, enrollment.course);
  } catch (e) {
    failure = e instanceof Error ? e.message : 'Welcome email delivery failed';
  }
  const { data: delivery, error: deliveryError } = await client.from('enrollment_welcome_emails')
    .select('status,last_error').eq('enrollment_id', enrollmentId).maybeSingle();
  if (deliveryError) throw new Error('Unable to confirm delivery status. Refresh before retrying.');
  return { status: delivery?.status ?? 'pending', error: delivery?.last_error ?? failure };
}