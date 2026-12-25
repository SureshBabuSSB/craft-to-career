import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sampleReceipt } from './welcome-fixture';
vi.mock('@/styles.css?raw', async () => ({ default: await (await import('node:fs/promises')).readFile(`${process.cwd()}/src/styles.css`, 'utf8') }));

const mock = vi.hoisted(() => ({ rpc: vi.fn(), update: vi.fn(), eq: vi.fn() }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { rpc: mock.rpc, from: () => ({ update: mock.update }) } }));
vi.mock('@/lib/welcome-pdf.server', () => ({ welcomeReceiptPdf: async () => new TextEncoder().encode('%PDF-1.7 sample') }));
import { sendEnrollmentWelcome } from '@/lib/welcome-email.server';
import { clearGoogleTokenCache } from '@/lib/google-auth.server';

beforeEach(() => {
  vi.restoreAllMocks(); mock.rpc.mockReset(); mock.update.mockReset(); mock.eq.mockReset();
  clearGoogleTokenCache();
  mock.rpc.mockResolvedValue({ data: true, error: null }); mock.update.mockReturnValue({ eq: mock.eq }); mock.eq.mockResolvedValue({ error: null });
  vi.stubEnv('GOOGLE_CLIENT_ID', 'test-client-id');
  vi.stubEnv('GOOGLE_CLIENT_SECRET', 'test-client-secret');
  vi.stubEnv('GOOGLE_REFRESH_TOKEN', 'test-refresh-token');
  vi.stubEnv('RAZORPAY_KEY_SECRET', 'test-signing');
});

describe('Durable enrollment welcome delivery', () => {
  it('sends one personalized welcome from the support account and saves the delivery ID', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ access_token: 'tok-1', expires_in: 3600 }))
      .mockResolvedValueOnce(Response.json({ emailAddress: 'support.crafttocareer@gmail.com' }))
      .mockResolvedValueOnce(Response.json({ id: 'gmail-1' }));
    vi.stubGlobal('fetch', fetchMock);
    await sendEnrollmentWelcome('enrollment-1', sampleReceipt, 'plink_SAMPLE', 'enrollment-1', 'comm');
    expect(mock.rpc).toHaveBeenCalledWith('claim_enrollment_welcome', { _enrollment_id: 'enrollment-1' });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(mock.update).toHaveBeenCalledWith(expect.objectContaining({ status: 'sent', message_id: 'gmail-1' }));
    const sent = fetchMock.mock.calls[2];
    if (!sent) throw new Error('Missing send call');
    const body = JSON.parse(sent[1].body as string) as { raw: string };
    const mime = Buffer.from(body.raw, 'base64url').toString();
    expect(mime).toContain('To: student@example.com');
    expect(mime).toContain('Content-Type: application/pdf;');
  });
  it('skips previously sent or previously paid students when the durable claim is denied', async () => {
    mock.rpc.mockResolvedValue({ data: false, error: null });
    const fetchMock = vi.fn(); vi.stubGlobal('fetch', fetchMock);
    await sendEnrollmentWelcome('enrollment-1', sampleReceipt, 'plink_SAMPLE', 'enrollment-1', 'comm');
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('does not send another welcome on a balance payment', async () => {
    await sendEnrollmentWelcome('enrollment-1', { ...sampleReceipt, kind: 'balance' }, 'plink_BALANCE', 'enrollment-1-B', 'comm');
    expect(mock.rpc).not.toHaveBeenCalled();
  });
  it('refuses to send from a different connected Gmail address', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ access_token: 'tok-1', expires_in: 3600 }))
      .mockResolvedValueOnce(Response.json({ emailAddress: 'other@example.com' }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(sendEnrollmentWelcome('enrollment-1', sampleReceipt, 'plink_SAMPLE', 'enrollment-1', 'comm')).rejects.toThrow('Gmail sender does not match');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(mock.update).toHaveBeenCalledWith(expect.objectContaining({ status: 'failed' }));
  });
  it('records a send timeout as uncertain so retries cannot send a duplicate', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(Response.json({ access_token: 'tok-1', expires_in: 3600 }))
      .mockResolvedValueOnce(Response.json({ emailAddress: 'support.crafttocareer@gmail.com' }))
      .mockRejectedValueOnce(new Error('timeout')));
    await expect(sendEnrollmentWelcome('enrollment-1', sampleReceipt, 'plink_SAMPLE', 'enrollment-1', 'comm')).rejects.toThrow('timeout');
    expect(mock.update).toHaveBeenCalledWith(expect.objectContaining({ status: 'uncertain' }));
  });
});
