// Opt-in connected-service check: creates a draft addressed only to support, never emails a student.
import { describe, expect, it, vi } from 'vitest';
import { writeFile } from 'node:fs/promises';
vi.mock('@/styles.css?raw', async () => ({ default: await (await import('node:fs/promises')).readFile(`${process.cwd()}/src/styles.css`, 'utf8') }));
import { sampleReceipt } from './welcome-fixture';
import { welcomeEmail, emailMime } from '@/lib/welcome-email';
import { welcomeReceiptPdf } from '@/lib/welcome-pdf.server';
import { enrollmentEmailBenefits } from '@/data/enrollment-email';
import { GMAIL_API_BASE, gmailHeaders } from '@/lib/gmail.server';

const run = process.env['CHECK_WELCOME_DRAFT'] === '1';
describe.skipIf(!run)('Connected Gmail welcome draft', () => {
  it('accepts the actual branded email with its generated PDF attachment', async () => {
    const headers = await gmailHeaders();
    const template = welcomeEmail(sampleReceipt, 'https://crafttocareer.site/receipt-preview');
    const pdf = await welcomeReceiptPdf(sampleReceipt);
    const raw = emailMime({ to: enrollmentEmailBenefits.supportEmail, ...template, subject: `PREVIEW ONLY: ${template.subject}`, messageId: `preview.${crypto.randomUUID()}@crafttocareer.site`, filename: 'SAMPLE-receipt.pdf', pdf });
    await writeFile('/tmp/browser/email/welcome.html', template.html);
    await writeFile('/tmp/browser/email/sample-receipt.pdf', pdf);
    const res = await fetch(`${GMAIL_API_BASE}/drafts`, { method: 'POST', headers, body: JSON.stringify({ message: { raw } }) });
    if (!res.ok) throw new Error(`Gmail draft failed [${res.status}]: ${await res.text()}`);
    const draft = await res.json() as { id?: string; message?: { id?: string } };
    expect(draft.id).toBeTruthy();
    await writeFile('/tmp/browser/email/draft.json', JSON.stringify(draft));
  }, 60000);
});
