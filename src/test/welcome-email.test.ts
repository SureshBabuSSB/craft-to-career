import { describe, expect, it, vi } from 'vitest';
vi.mock('@/styles.css?raw', async () => ({ default: await (await import('node:fs/promises')).readFile(`${process.cwd()}/src/styles.css`, 'utf8') }));
import { welcomeEmail, emailMime } from '@/lib/welcome-email';
import { receiptEmailUrl } from '@/lib/welcome-email.server';
import { sampleReceipt } from './welcome-fixture';

describe('Enrollment welcome payment rules', () => {
  it('reports the actual Rs. 1,500 payment, not the Rs. 10,000 program fee', () => {
    expect(welcomeEmail(sampleReceipt, 'https://crafttocareer.site/checkout').text).toContain('Advance paid: Rs. 1,500');
  });
  it('reports the remaining Rs. 8,500', () => {
    expect(welcomeEmail(sampleReceipt, 'https://crafttocareer.site/checkout').text).toContain('Remaining balance: Rs. 8,500');
  });
  it('uses the stored 6 December 2026 deadline', () => {
    expect(welcomeEmail(sampleReceipt, 'https://crafttocareer.site/checkout').text).toContain('Payment due date: 6 December 2026');
  });
  it('uses the personalized payment ID', () => {
    expect(welcomeEmail(sampleReceipt, 'https://crafttocareer.site/checkout').text).toContain('Payment ID: pay_SAMPLE');
  });
  it('uses discounted stored amounts for UI/UX rather than current default prices', () => {
    const mail = welcomeEmail({ ...sampleReceipt, courseTitle: 'UI/UX + AI Design', total: 7999, balance: 6499 }, 'https://crafttocareer.site/checkout');
    expect(mail.text).toContain('Course: UI/UX + AI Design');
    expect(mail.text).toContain('Total program fee: Rs. 7,999');
    expect(mail.text).toContain('Remaining balance: Rs. 6,499');
  });
  it('does not ask a fully paid student for another payment', () => {
    const mail = welcomeEmail({ ...sampleReceipt, kind: 'full', current: 10000, totalPaid: 10000, balance: 0, balanceLinkUrl: null, balanceDueAt: null }, 'https://crafttocareer.site/checkout');
    expect(mail.text).toContain('There is no remaining balance');
    expect(mail.text).not.toContain('Payment due date:');
    expect(mail.text).not.toContain('Your personal payment link:');
  });
  it('generates a payer-specific signed receipt URL on the trusted site', () => {
    const url = new URL(receiptEmailUrl({ linkId: 'plink_SAMPLE', referenceId: 'enrollment-1', paymentId: 'pay_SAMPLE', course: 'comm' }, 'test-secret'));
    expect(url.origin).toBe('https://crafttocareer.site');
    expect(url.searchParams.get('razorpay_payment_id')).toBe('pay_SAMPLE');
    expect(url.searchParams.get('razorpay_signature')).toMatch(/^[a-f0-9]{64}$/);
  });
  it('prevents recipient header injection', () => {
    expect(() => emailMime({ to: 'student@example.com\r\nBcc: attacker@example.com', subject: 'Welcome', text: 'Hello', html: '<p>Hello</p>', messageId: 'sample@crafttocareer.site', filename: 'receipt.pdf', pdf: new Uint8Array() })).toThrow('Invalid email header');
  });
});
