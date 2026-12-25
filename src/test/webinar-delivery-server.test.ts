import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ from: vi.fn(), send: vi.fn(), headers: vi.fn(), admin: vi.fn(), replies: [] as Array<{ data: unknown; error: unknown }> }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { from: mocks.from } }));
vi.mock('@/lib/welcome-admin.server', () => ({ requireWelcomeAdmin: mocks.admin }));
vi.mock('@/lib/webinar-email.server', () => ({ sessionInfo: vi.fn(async () => ({ title: 'Craft to Career Live Webinar', time: '6:30 PM IST', community: 'https://chat.whatsapp.com/test', language: 'Tamil' })) }));
vi.mock('@/lib/welcome-email', () => ({ emailMime: vi.fn(() => 'raw-mime') }));
vi.mock('@/lib/webinar-email', () => ({ webinarMeetEmail: vi.fn(() => ({ subject: 'Meet link', text: 'Join', html: '<p>Join</p>' })) }));
vi.mock('@/lib/gmail.server', () => ({ sendGmail: mocks.send, gmailHeaders: mocks.headers, GmailRejected: class extends Error {} }));
import { scheduleMeetLinks, deliverMeetEmail, runScheduledMeetDeliveries } from '@/lib/webinar-delivery.server';
import { schedulePaidMeet, runScheduledPaidMeetDeliveries } from '@/lib/paid-webinar-meet.server';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';

const client = {} as SupabaseClient<Database>;
const input = { language: 'Tamil' as const, ids: ['selected'], meetLink: 'https://meet.google.com/abc-defg-hij', note: 'Session note', confirmLate: false };
const delivery = { id: 'delivery', status: 'pending', send_at: '2026-12-19T12:00:00Z', session_start: '2026-12-19T13:00:00Z', webinar_date: '2026-12-19', registration_id: 'selected', language: 'Tamil', attempt: 0 };
function reply(data: unknown, error: unknown = null) { mocks.replies.push({ data, error }); }
beforeEach(() => {
  vi.clearAllMocks(); mocks.replies.length = 0;
  mocks.headers.mockResolvedValue({});
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-19T07:00:00Z'));
  mocks.from.mockImplementation(() => {
    const response = mocks.replies.shift();
    if (!response) throw new Error('Unexpected database call');
    const chain: Record<string, unknown> = {};
    for (const method of ['select','eq','in','lte','order','limit','insert','update','is']) chain[method] = vi.fn(() => chain);
    chain['single'] = chain['maybeSingle'] = () => Promise.resolve(response);
    chain['then'] = (resolve: (v: unknown) => unknown) => Promise.resolve(response).then(resolve);
    return chain;
  });
});

describe('Meet delivery enforcement', () => {
  it('schedules selected people without sending any mail before cutoff', async () => {
    reply({ webinar_date: '2026-12-19', start_time: '18:30:00' });
    reply([{ id: 'selected', name: 'Selected', email: 'person@example.com', status: 'Registered', webinar_date: '2026-12-19', meet_sent_at: null }]);
    reply(null); reply(delivery); reply(null);
    const result = await scheduleMeetLinks(client, 'admin', input);
    expect(result.scheduled).toBe(1);
    expect(mocks.send).not.toHaveBeenCalled();
    expect(mocks.admin).toHaveBeenCalledWith(client, 'admin');
  });
  it('does not read recipients or send anything after cutoff without confirmation', async () => {
    vi.mocked(Date.now).mockReturnValue(Date.parse('2026-12-19T12:01:00Z'));
    reply({ webinar_date: '2026-12-19', start_time: '18:30:00' });
    const result = await scheduleMeetLinks(client, 'admin', input);
    expect(result.needsConfirmation).toBe(true);
    expect(mocks.from).toHaveBeenCalledTimes(1);
    expect(mocks.send).not.toHaveBeenCalled();
  });
  it('does not call mail for previously sent reminders', async () => {
    reply({ ...delivery, status: 'sent' });
    expect(await deliverMeetEmail('delivery', Date.parse(delivery.send_at))).toBe('skipped');
    expect(mocks.from).toHaveBeenCalledTimes(1); expect(mocks.send).not.toHaveBeenCalled();
  });
  it('does not deliver before the saved due time', async () => {
    reply(delivery);
    expect(await deliverMeetEmail('delivery', Date.parse(delivery.send_at))).toBe('skipped');
    expect(mocks.send).not.toHaveBeenCalled();
  });
  it('skips an already emailed person unless a resend is asked for', async () => {
    reply({ webinar_date: '2026-12-19', start_time: '18:30:00' });
    reply([{ id:'selected', name:'Selected', email:'person@example.com', status:'Registered', webinar_date:'2026-12-19', meet_sent_at:'2026-12-19T06:00:00Z' }]);
    const result = await scheduleMeetLinks(client, 'admin', input);
    expect(result.skipped).toBe(1); expect(result.scheduled).toBe(0);
    expect(mocks.send).not.toHaveBeenCalled();
  });
  it('schedules a requested resend for a previous-date registration with a new attempt', async () => {
    reply({ webinar_date: '2026-12-19', start_time: '18:30:00' });
    reply([{ id:'selected', name:'Selected', email:'person@example.com', status:'Registered', webinar_date:'2026-12-12', meet_sent_at:'2026-12-19T06:00:00Z' }]);
    reply({ ...delivery, status: 'sent' }); reply({ ...delivery, attempt: 1, resend: true }); reply(null);
    const result = await scheduleMeetLinks(client, 'admin', { ...input, resend: true });
    expect(result.scheduled).toBe(1);
    expect(mocks.send).not.toHaveBeenCalled();
  });
  it('does not resend to someone who never received the link', async () => {
    reply({ webinar_date: '2026-12-19', start_time: '18:30:00' });
    reply([{ id:'selected', name:'Selected', email:'person@example.com', status:'Registered', webinar_date:'2026-12-19', meet_sent_at:null }]);
    reply(null);
    const result = await scheduleMeetLinks(client, 'admin', { ...input, resend: true, sendNow: true });
    expect(result.skipped).toBe(1); expect(mocks.send).not.toHaveBeenCalled();
  });
  it('marks reminder failed when saving scheduled state fails', async () => {
    reply({ webinar_date: '2026-12-19', start_time: '18:30:00' });
    reply([{ id:'selected', name:'Selected', email:'person@example.com', status:'Registered', webinar_date:'2026-12-19', meet_sent_at:null }]);
    reply(delivery); reply(delivery); reply(null, new Error('db write failed')); reply(null);
    const result = await scheduleMeetLinks(client, 'admin', input);
    expect(result.scheduled).toBe(0); expect(result.failed).toEqual(['Selected']);
    expect(mocks.send).not.toHaveBeenCalled();
  });
  it('delivers due scheduled webinar reminders via cron runner', async () => {
    vi.mocked(Date.now).mockReturnValue(Date.parse('2026-12-19T12:05:00Z'));
    reply([{ id: 'delivery', send_at: delivery.send_at }]);
    reply({ ...delivery, status: 'scheduled', resend: false });
    reply({ webinar_date: '2026-12-19', start_time: '18:30:00' });
    reply({ name: 'Selected', email: 'person@example.com', status: 'Registered', webinar_date: '2026-12-19', meet_sent_at: null });
    reply({ id: 'delivery' });
    reply(null);
    reply(null);
    const result = await runScheduledMeetDeliveries();
    expect(result).toEqual({ sent: 1, failed: 0, uncertain: 0, skipped: 0 });
    expect(mocks.send).toHaveBeenCalledTimes(1);
  });
  it('schedules and delivers paid webinar Meet reminders via cron runner', async () => {
    reply({ session_start: '2026-12-19T13:00:00Z' });
    reply([{ id: 'paid-reg', name: 'Paid User' }]);
    reply(null);
    reply({ id: 'paid-delivery', send_at: '2026-12-19T12:00:00Z', attempt: 0 });
    reply(null);
    const scheduled = await schedulePaidMeet(client, 'admin', {
      track: 'tamil', ids: ['paid-reg'], meetLink: 'https://meet.google.com/abc-defg-hij', note: 'Bring notebook', confirmLate: false, resend: false, sendNow: false,
    });
    expect(scheduled.scheduled).toBe(1);
    expect(mocks.send).not.toHaveBeenCalled();

    vi.mocked(Date.now).mockReturnValue(Date.parse('2026-12-19T12:05:00Z'));
    reply([{ id: 'paid-delivery', send_at: '2026-12-19T12:00:00Z', attempt: 0 }]);
    reply({ id: 'paid-delivery', registration_id: 'paid-reg', track: 'tamil', status: 'scheduled', attempt: 0, send_at: '2026-12-19T12:00:00Z', session_start: '2026-12-19T13:00:00Z', meet_link: 'https://meet.google.com/abc-defg-hij', note: 'Bring notebook' });
    reply({ session_start: '2026-12-19T13:00:00Z', paid_whatsapp_group_url: 'https://chat.whatsapp.com/paid' });
    reply({ name: 'Paid User', email: 'paid@example.com', payment_status: 'paid' });
    reply({ id: 'paid-delivery' });
    reply(null);
    const runResult = await runScheduledPaidMeetDeliveries();
    expect(runResult).toEqual({ sent: 1, failed: 0, uncertain: 0, skipped: 0 });
    expect(mocks.send).toHaveBeenCalledTimes(1);
  });
});
