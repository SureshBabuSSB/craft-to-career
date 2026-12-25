import { describe, expect, it } from 'vitest';
import { resumeDetailsSchema, resumeFileError, isPdfSignature } from '../lib/resume';
describe('Webinar resume rules', () => {
  it('accepts a PDF at the 5 MB limit', () => { expect(resumeFileError('resume.pdf', 'application/pdf', 5242880)).toBeNull(); });
  it('rejects a file over 5 MB', () => { expect(resumeFileError('resume.pdf', 'application/pdf', 5242881)).not.toBeNull(); });
  it('rejects Word files', () => { expect(resumeFileError('resume.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 100)).not.toBeNull(); });
  it('rejects disguised non PDF content', () => { expect(isPdfSignature(new TextEncoder().encode('<html>'))).toBe(false); });
  it('accepts the PDF signature', () => { expect(isPdfSignature(new TextEncoder().encode('%PDF-1.7'))).toBe(true); });
  it('requires a name and mobile number', () => { expect(resumeDetailsSchema.safeParse({ name: '', phone: '' }).success).toBe(false); });
});
