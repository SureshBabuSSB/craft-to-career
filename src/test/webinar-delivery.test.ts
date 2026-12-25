import { describe, expect, it } from 'vitest';
import { canResendMeet, deliveryEligible, needsLateConfirmation, runIsOpen, webinarSendTime } from '@/lib/webinar-delivery';

describe('selected webinar reminders', () => {
  it('does not report a stopped workflow as scheduled', () => {
    expect(runIsOpen('failed')).toBe(false);
    expect(runIsOpen('cancelled')).toBe(false);
    expect(runIsOpen('completed')).toBe(false);
    expect(runIsOpen('skipped')).toBe(false);
    expect(runIsOpen('running')).toBe(true);
    expect(runIsOpen('unknown')).toBe(true);
  });
  it('sends one hour before the India webinar time', () => {
    const t = webinarSendTime('2026-12-19', '18:30:00');
    expect(t.sessionStart).toBe(Date.parse('2026-12-19T13:00:00Z'));
    expect(t.sendAt).toBe(Date.parse('2026-12-19T12:00:00Z'));
  });
  it('requires confirmation at and after the cutoff, not before', () => {
    const { sendAt } = webinarSendTime('2026-12-19', '18:30:00');
    expect(needsLateConfirmation(sendAt, sendAt - 1)).toBe(false);
    expect(needsLateConfirmation(sendAt, sendAt)).toBe(true);
    expect(needsLateConfirmation(sendAt, sendAt + 1)).toBe(true);
  });
  it('does not send again or send to waitlist or another session', () => {
    const row = { webinar_date: '2026-12-19', status: 'Registered', email: 'person@example.com', meet_sent_at: null };
    expect(deliveryEligible(row, '2026-12-19')).toBe(true);
    expect(deliveryEligible({ ...row, meet_sent_at: '2026-12-19T07:00:00Z' }, '2026-12-19')).toBe(false);
    expect(deliveryEligible({ ...row, status: 'Interested - Next Webinar' }, '2026-12-19')).toBe(false);
    expect(deliveryEligible(row, '2026-12-20')).toBe(false);
    expect(deliveryEligible({ ...row, email: null }, '2026-12-19')).toBe(false);
  });
  it('resends only when asked, including a current link for a previous-date registration', () => {
    const sent = { webinar_date: '2026-12-19', status: 'Registered', email: 'person@example.com', meet_sent_at: '2026-12-19T07:00:00Z' };
    expect(deliveryEligible(sent, '2026-12-19', true)).toBe(true);
    expect(canResendMeet(sent, '2026-12-19', null)).toBe(true);
    expect(canResendMeet(sent, '2026-12-19', 'sent')).toBe(true);
    expect(canResendMeet({ ...sent, meet_sent_at: null }, '2026-12-19', null)).toBe(false);
    expect(canResendMeet(sent, '2026-12-19', 'sending')).toBe(false);
    expect(canResendMeet(sent, '2026-12-19', 'uncertain')).toBe(false);
    expect(deliveryEligible(sent, '2026-12-20', true)).toBe(true);
    expect(canResendMeet(sent, '2026-12-20', 'sent')).toBe(true);
    expect(canResendMeet({ ...sent, email: null }, '2026-12-19', 'sent')).toBe(false);
    expect(canResendMeet({ ...sent, status: 'Interested - Next Webinar' }, '2026-12-19', 'sent')).toBe(false);
  });
  it('fails closed when session timing is missing', () => {
    expect(() => webinarSendTime(null, '18:30:00')).toThrow();
    expect(() => webinarSendTime('2026-12-19', null)).toThrow();
  });
});