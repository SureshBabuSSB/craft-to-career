import { describe, expect, it, vi } from 'vitest';
vi.mock('@/styles.css?raw', async () => ({ default: await (await import('node:fs/promises')).readFile(`${process.cwd()}/src/styles.css`, 'utf8') }));
import { daysUntilDue, ownerOverdueEmail, reminderFor, studentReminderEmail } from '@/lib/balance-reminders';
import { reminderNotes } from '@/lib/admin-enrollments';

// Muniraj example: due 6 December (paid 29 Nov 06:32 UTC + 7 days); the job runs at 9:30 India time.
const dueAt = '2026-12-06T06:32:00.000Z';
const at = (istDay: number) => new Date(`2026-12-${String(istDay).padStart(2, '0')}T04:00:00.000Z`);
const open = { balance: 8500, dueAt, linkUrl: 'https://rzp.io/l/sample' };
const student = { name: 'Muniraj', email: 'student@example.com', phone: '9876543210', courseTitle: 'Career Communication', balance: 8500, dueAt, linkUrl: open.linkUrl };

describe('Automatic balance reminders', () => {
  it('reminds the student on 5 December, the day before the 6 December due date', () => {
    expect(reminderFor(open, at(5))).toBe('student_reminder');
  });
  it('sends nothing two days before the due date', () => {
    expect(reminderFor(open, at(4))).toBeNull();
  });
  it('still reminds the student on the due date if the day-before reminder was missed', () => {
    expect(reminderFor(open, at(6))).toBe('student_reminder');
  });
  it('alerts the owner once the due date has passed', () => {
    expect(reminderFor(open, at(7))).toBe('owner_overdue_alert');
  });
  it('never reminds a student who has paid in full', () => {
    expect(reminderFor({ ...open, balance: 0 }, at(5))).toBeNull();
  });
  it('uses India dates, so a late-evening due time counts as that India day', () => {
    expect(daysUntilDue('2026-12-06T17:00:00.000Z', at(5))).toBe(1); // 10:30 pm IST on 6 Dec
  });
  it('tells the student the exact balance, due date and payment link', () => {
    const mail = studentReminderEmail(student, at(5));
    expect(mail.text).toContain('Rs. 8,500');
    expect(mail.text).toContain('due tomorrow, 6 December 2026');
    expect(mail.text).toContain(open.linkUrl);
  });
  it('sends the overdue alert to the support inbox, not the student', () => {
    expect(ownerOverdueEmail(student).to).toBe('support.crafttocareer@gmail.com');
  });
  it('shows admin notes only for the current due date', () => {
    const notes = reminderNotes([
      { kind: 'student_reminder', status: 'sent', due_at: dueAt, updated_at: '2026-12-05T04:00:05.000Z' },
      { kind: 'student_reminder', status: 'sent', due_at: '2026-11-30T00:00:00.000Z', updated_at: '2026-11-29T04:00:00.000Z' },
    ], dueAt);
    expect(notes).toEqual(['Reminder email to student: sent 5 Dec 2026']);
  });
});
