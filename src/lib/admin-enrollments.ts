export function enrollmentPaymentSummary(total: number, paid: number) {
  return { balance: Math.max(0, total - paid), status: paid <= 0 ? 'Awaiting payment' : paid >= total ? 'Paid in full' : 'Balance due' };
}

/** A reserved student is overdue once the balance due date has passed and money is still owed. */
export function isBalanceOverdue(balance: number, dueAt: string | null, now = new Date()) {
  return balance > 0 && !!dueAt && new Date(dueAt).getTime() < now.getTime();
}

/** wa.me link with a ready reminder for the student's balance payment. */
export function balanceReminderLink(p: { name: string; phone: string; course: string; balance: number; url: string; dueAt: string | null }) {
  const amount = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(p.balance);
  const due = p.dueAt ? ` by ${new Date(p.dueAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' })}` : '';
  const text = `Hi ${p.name}, this is a friendly reminder from Craft to Career. Your balance of Rs. ${amount} for ${p.course} is pending. Please complete it${due} using this link: ${p.url}`;
  const digits = p.phone.replace(/\D/g, '');
  return `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}?text=${encodeURIComponent(text)}`;
}

type ReminderRow = { kind: string; status: string; due_at: string; updated_at: string };
const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' });

/** Admin notes on the automatic emails for the student's current due date (older due dates are ignored). */
export function reminderNotes(rows: ReminderRow[], dueAt: string) {
  const due = new Date(dueAt).getTime();
  return rows.filter(r => new Date(r.due_at).getTime() === due).map(r => {
    const what = r.kind === 'student_reminder' ? 'Reminder email to student' : 'Overdue alert to you';
    return r.status === 'sent' ? `${what}: sent ${shortDate(r.updated_at)}` : r.status === 'failed' ? `${what}: failed, will retry tomorrow` : `${what}: sending`;
  });
}
