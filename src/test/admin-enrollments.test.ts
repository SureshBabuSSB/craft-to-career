import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { enrollmentPaymentSummary } from '@/lib/admin-enrollments';
import { listAdminEnrollments } from '@/lib/admin-enrollments.server';

function fixture(admin = true) {
  const q = { select: vi.fn().mockReturnThis(), gt: vi.fn().mockReturnThis(), lte: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(), range: vi.fn().mockResolvedValue({ data: [{ name: 'New Student', amount_paid: 1500 }], count: 1, error: null }), then: (resolve: (value: unknown) => unknown) => Promise.resolve({ count: 1, error: null }).then(resolve) };
  const raw = { rpc: vi.fn().mockResolvedValue({ data: admin, error: null }), from: vi.fn((_table: string) => q) };
  return { client: raw as unknown as SupabaseClient<Database>, raw, q };
}

describe('Enrollment admin access and counting', () => {
  it('denies a non-admin before reading student contact or payment details', async () => {
    const { client, raw } = fixture(false);
    await expect(listAdminEnrollments(client, 'user', { page: 0, course: 'all', payment: 'paid' })).rejects.toThrow('Admin access required');
    expect(raw.from).not.toHaveBeenCalled();
  });
  it('counts paid website enrollments, not unpaid checkouts', async () => {
    const { client, q, raw } = fixture();
    const result = await listAdminEnrollments(client, 'admin', { page: 0, course: 'all', payment: 'paid' });
    expect(q.gt).toHaveBeenCalledTimes(4);
    expect(q.gt).toHaveBeenCalledWith('amount_paid', 0);
    expect(result.counts).toEqual({ total: 1, comm: 1, uiux: 1 });
    expect(raw.from.mock.calls.every(([table]) => table === 'enrollments')).toBe(true);
  });
  it('filters Career Communication and paginates by 25 records', async () => {
    const { client, q } = fixture();
    await listAdminEnrollments(client, 'admin', { page: 1, course: 'comm', payment: 'paid' });
    expect(q.eq).toHaveBeenCalledWith('course', 'comm');
    expect(q.range).toHaveBeenCalledWith(25, 49);
  });
  it('shows unpaid registrations separately', async () => {
    const { client, q } = fixture();
    await listAdminEnrollments(client, 'admin', { page: 0, course: 'all', payment: 'unpaid' });
    expect(q.lte).toHaveBeenCalledWith('amount_paid', 0);
  });
  it('shows a 1500 advance against the stored discounted 10000 fee as 8500 balance', () => {
    expect(enrollmentPaymentSummary(10000, 1500)).toEqual({ balance: 8500, status: 'Balance due' });
  });
  it('shows full upfront payment as zero balance', () => {
    expect(enrollmentPaymentSummary(10000, 10000)).toEqual({ balance: 0, status: 'Paid in full' });
  });
  it('does not call a zero-payment registration enrolled', () => {
    expect(enrollmentPaymentSummary(10000, 0)).toEqual({ balance: 10000, status: 'Awaiting payment' });
  });
});
import { balanceReminderLink, isBalanceOverdue } from '@/lib/admin-enrollments';
describe('Balance follow-up', () => {
  const now = new Date('2026-12-06T12:00:00Z');
  it('flags a reserved student whose due date has passed', () => {
    expect(isBalanceOverdue(8500, '2026-12-06T06:32:00Z', now)).toBe(true);
  });
  it('does not flag before the due date or once fully paid', () => {
    expect(isBalanceOverdue(8500, '2026-12-10T00:00:00Z', now)).toBe(false);
    expect(isBalanceOverdue(0, '2026-12-01T00:00:00Z', now)).toBe(false);
  });
  it('builds a WhatsApp reminder with balance and link', () => {
    const link = balanceReminderLink({ name: 'Muniraj', phone: '9876543210', course: 'Career Communication', balance: 8500, url: 'https://rzp.io/x', dueAt: null });
    expect(link.startsWith('https://wa.me/919876543210?text=')).toBe(true);
    expect(decodeURIComponent(link)).toContain('Rs. 8,500');
    expect(decodeURIComponent(link)).toContain('https://rzp.io/x');
  });
});
