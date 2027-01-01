import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';

export type EnrollmentFilters = { page: number; course: 'all' | 'uiux' | 'comm'; payment: 'paid' | 'unpaid' | 'all'; showTest?: boolean };

export async function listAdminEnrollments(client: SupabaseClient<Database>, userId: string, filters: EnrollmentFilters) {
  const { data: admin, error: roleError } = await client.rpc('has_role', { _user_id: userId, _role: 'admin' });
  if (roleError || admin !== true) throw new Error('Admin access required');
  const countPaid = async (course?: 'uiux' | 'comm') => {
    let q = client.from('enrollments').select('id', { count: 'exact', head: true }).gt('amount_paid', 0).eq('is_test' as never, false as never);
    if (course) q = q.eq('course', course);
    const result = await q;
    if (result.error) throw new Error('Unable to load enrollment counts');
    return result.count ?? 0;
  };
  const cols = 'id,name,email,phone,course,created_at,total,discount,amount_paid,balance_due_at,balance_link_url,is_test,payments:enrollment_payments(amount,kind,paid_at,razorpay_payment_id),reminders:balance_reminders(kind,status,due_at,updated_at)' as 'id,name,email,phone,course,created_at,total,discount,amount_paid,balance_due_at,balance_link_url,payments:enrollment_payments(amount,kind,paid_at,razorpay_payment_id),reminders:balance_reminders(kind,status,due_at,updated_at)';
  let query = client.from('enrollments').select(cols, { count: 'exact' });
  if (filters.course !== 'all') query = query.eq('course', filters.course);
  if (filters.payment === 'paid') query = query.gt('amount_paid', 0);
  else if (filters.payment === 'unpaid') query = query.lte('amount_paid', 0);
  if (!filters.showTest) query = query.eq('is_test' as never, false as never);
  const [result, total, uiux, comm] = await Promise.all([
    query.order('created_at', { ascending: false }).order('id').range(filters.page * 25, filters.page * 25 + 24),
    countPaid(), countPaid('uiux'), countPaid('comm'),
  ]);
  if (result.error) throw new Error('Unable to load enrollments');
  return { rows: result.data ?? [], total: result.count ?? 0, counts: { total, uiux, comm } };
}