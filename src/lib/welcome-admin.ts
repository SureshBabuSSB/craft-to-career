/** Paid deliveries an admin may send: automatic pending/failed retries, or a manual send for a skipped older enrollment. */
export function welcomeCanRetry(status: string, amountPaid: number) {
  return amountPaid > 0 && (status === 'pending' || status === 'failed' || status === 'skipped');
}

export const welcomeStatusLabels: Record<string, string> = {
  awaiting_payment: 'Awaiting payment', pending: 'Pending', sending: 'Sending',
  sent: 'Sent', failed: 'Failed', uncertain: 'Needs review', skipped: 'Skipped',
};