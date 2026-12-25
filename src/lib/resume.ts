import { z } from 'zod';

export const RESUME_MAX_BYTES = 5 * 1024 * 1024;
export const resumeDetailsSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name.').max(100),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter a valid 10 digit mobile number.'),
});
export function resumeFileError(name: string, type: string, size: number): string | null {
  if (!/\.pdf$/i.test(name) || (type !== '' && type !== 'application/pdf')) return 'Please select a PDF resume.';
  if (size < 1) return 'This file is empty.';
  if (size > RESUME_MAX_BYTES) return 'Your resume must be 5 MB or smaller.';
  return null;
}
export function isPdfSignature(bytes: Uint8Array) {
  return bytes.length >= 5 && new TextDecoder().decode(bytes.slice(0, 5)) === '%PDF-';
}
export type ResumeRow = { id: string; name: string; phone: string; file_name: string; file_path: string; file_size: number; created_at: string };
