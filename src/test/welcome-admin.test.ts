import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { sampleReceipt } from './welcome-fixture';
import { welcomeCanRetry } from '@/lib/welcome-admin';

const mocks = vi.hoisted(() => {
  const release = { update: vi.fn(), eq: vi.fn() };
  return { receipt: vi.fn(), send: vi.fn(), release, adminFrom: vi.fn(() => release) };
});
vi.mock('@/lib/payments.server', () => ({ recordLinkPayment: mocks.receipt }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { from: mocks.adminFrom } }));
vi.mock('@/lib/welcome-email.server', () => ({ sendEnrollmentWelcome: mocks.send }));
import { listWelcomeDeliveries, retryWelcomeDelivery } from '@/lib/welcome-admin.server';

function clientFor(status: string, amountPaid = 1500, admin = true) {
  const result = { data: null as unknown, error: null };
  const enrollment = { id: 'enrollment-1', course: 'comm', name: 'Student', email: 'student@example.com', amount_paid: amountPaid, delivery: { status } };
  const query = {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), in: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(),
    range: vi.fn().mockResolvedValue({ data: [enrollment], count: 1, error: null }),
    limit: vi.fn().mockResolvedValue({ data: [{ razorpay_payment_id: 'pay_VERIFIED', payment_link_id: 'plink_VERIFIED' }], error: null }),
    maybeSingle: vi.fn().mockImplementation(() => Promise.resolve(result)),
  };
  const raw = {
    rpc: vi.fn().mockResolvedValue({ data: admin, error: null }),
    from: vi.fn((table: string) => {
      result.data = table === 'enrollments' ? enrollment : { status: 'sent', last_error: null };
      return query;
    }),
  };
  return { client: raw as unknown as SupabaseClient<Database>, raw, query };
}

beforeEach(() => {
  mocks.receipt.mockReset().mockResolvedValue(sampleReceipt);
  mocks.send.mockReset().mockResolvedValue(undefined);
  mocks.adminFrom.mockClear();
  mocks.release.update.mockReset().mockReturnValue(mocks.release);
  let eqCalls = 0;
  mocks.release.eq.mockReset().mockImplementation(() => (++eqCalls % 2 === 0 ? Promise.resolve({ error: null }) : mocks.release));
});

describe('Admin welcome email delivery access', () => {
  it('denies monitoring to a signed-in non-admin before reading enrollments', async () => {
    const { client, raw } = clientFor('failed', 1500, false);
    await expect(listWelcomeDeliveries(client, 'user-1', 0)).rejects.toThrow('Admin access required');
    expect(raw.from).not.toHaveBeenCalled();
  });
  it('denies retries to non-admins before accessing payment or sending email', async () => {
    const { client, raw } = clientFor('failed', 1500, false);
    await expect(retryWelcomeDelivery(client, 'user-1', 'enrollment-1')).rejects.toThrow('Admin access required');
    expect(raw.from).not.toHaveBeenCalled();
    expect(mocks.send).not.toHaveBeenCalled();
  });
  it('reads a page of enrollment delivery statuses for an admin', async () => {
    const { client, query } = clientFor('failed');
    const result = await listWelcomeDeliveries(client, 'admin-1', 1);
    expect(query.range).toHaveBeenCalledWith(25, 49);
    expect(result.rows[0]?.status).toBe('failed');
    expect(result.total).toBe(1);
  });
});

describe('Safe admin welcome retries', () => {
  it.each(['sent', 'sending', 'uncertain'])('blocks %s deliveries without sending another email', async status => {
    const { client } = clientFor(status);
    await expect(retryWelcomeDelivery(client, 'admin-1', 'enrollment-1')).rejects.toThrow('cannot be retried safely');
    expect(mocks.send).not.toHaveBeenCalled();
  });
  it('blocks unpaid enrollments', async () => {
    const { client } = clientFor('pending', 0);
    await expect(retryWelcomeDelivery(client, 'admin-1', 'enrollment-1')).rejects.toThrow('cannot be retried safely');
    expect(mocks.send).not.toHaveBeenCalled();
  });
  it.each(['failed', 'pending'])('retries %s using the verified payment receipt and existing delivery claim', async status => {
    const { client } = clientFor(status);
    const result = await retryWelcomeDelivery(client, 'admin-1', 'enrollment-1');
    expect(mocks.receipt).toHaveBeenCalledWith('plink_VERIFIED', 'pay_VERIFIED', 'https://crafttocareer.site', false);
    expect(mocks.send).toHaveBeenCalledWith('enrollment-1', sampleReceipt, 'plink_VERIFIED', 'enrollment-1', 'comm');
    expect(result.status).toBe('sent');
  });
  it('lets an admin send a skipped paid enrollment by releasing only a still-skipped row', async () => {
    const { client } = clientFor('skipped');
    const result = await retryWelcomeDelivery(client, 'admin-1', 'enrollment-1');
    expect(mocks.release.update).toHaveBeenCalledWith(expect.objectContaining({ status: 'pending' }));
    expect(mocks.release.eq).toHaveBeenCalledWith('enrollment_id', 'enrollment-1');
    expect(mocks.release.eq).toHaveBeenCalledWith('status', 'skipped');
    expect(mocks.send).toHaveBeenCalledWith('enrollment-1', sampleReceipt, 'plink_VERIFIED', 'enrollment-1', 'comm');
    expect(result.status).toBe('sent');
  });
  it('does not release failed deliveries, leaving the existing claim to guard them', async () => {
    const { client } = clientFor('failed');
    await retryWelcomeDelivery(client, 'admin-1', 'enrollment-1');
    expect(mocks.adminFrom).not.toHaveBeenCalled();
  });
  it('blocks skipped unpaid enrollments', async () => {
    const { client } = clientFor('skipped', 0);
    await expect(retryWelcomeDelivery(client, 'admin-1', 'enrollment-1')).rejects.toThrow('cannot be retried safely');
    expect(mocks.send).not.toHaveBeenCalled();
  });
  it('requires a verified reservation or full payment', async () => {
    const { client, query } = clientFor('failed');
    query.limit.mockResolvedValue({ data: [], error: null });
    await expect(retryWelcomeDelivery(client, 'admin-1', 'enrollment-1')).rejects.toThrow('No verified enrollment payment');
    expect(mocks.send).not.toHaveBeenCalled();
  });
  it('allows the send control only for paid pending, failed or skipped deliveries', () => {
    expect(welcomeCanRetry('failed', 1500)).toBe(true);
    expect(welcomeCanRetry('pending', 1500)).toBe(true);
    expect(welcomeCanRetry('failed', 0)).toBe(false);
    expect(welcomeCanRetry('skipped', 1500)).toBe(true);
    expect(welcomeCanRetry('uncertain', 1500)).toBe(false);
    expect(welcomeCanRetry('sent', 1500)).toBe(false);
  });
});