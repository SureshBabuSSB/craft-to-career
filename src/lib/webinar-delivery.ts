export const MEET_SELECTION_LIMIT = 500;

export function webinarSendTime(date: string | null, time: string | null) {
  if (!date || !time) throw new Error('Save the webinar date and start time first.');
  const sessionStart = Date.parse(`${date}T${time}+05:30`);
  if (!Number.isFinite(sessionStart)) throw new Error('The webinar date or time is invalid.');
  return { sessionStart, sendAt: sessionStart - 60 * 60 * 1000 };
}

export function needsLateConfirmation(sendAt: number, now: number) { return now >= sendAt; }

export function runIsOpen(status: string) { return !['completed','failed','cancelled','skipped'].includes(status); }

/** Bulk sends stay on the current session; an explicit resend may use the current link for a previous-date registration. */
export function deliveryEligible(row: { webinar_date: string; status: string; email: string | null; meet_sent_at: string | null }, date: string, resend = false) {
  return (resend || row.webinar_date === date) && row.status === 'Registered' && !!row.email && (resend || !row.meet_sent_at);
}

/** Resend is offered only to people who already received a Meet link, including previous-date registrations in Everyone. */
export function canResendMeet(row: { webinar_date: string; status: string; email: string | null; meet_sent_at: string | null }, date: string, deliveryStatus: string | null) {
  if (!deliveryEligible(row, date, true)) return false;
  return deliveryStatus === 'sent' || (!!row.meet_sent_at && !['sending','uncertain'].includes(deliveryStatus ?? ''));
}

export function formatSendTime(value: string | number) {
  return new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(value)) + ' IST';
}

export function summarizeDeliveryStatuses(statuses: Array<'sent' | 'failed' | 'uncertain' | 'skipped'>) {
  let sent = 0, failed = 0, uncertain = 0, skipped = 0;
  for (const status of statuses) {
    if (status === 'sent') sent++;
    else if (status === 'failed') failed++;
    else if (status === 'uncertain') uncertain++;
    else skipped++;
  }
  return { sent, failed, uncertain, skipped };
}