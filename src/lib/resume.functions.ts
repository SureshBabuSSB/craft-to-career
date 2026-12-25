import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { resumeDetailsSchema, resumeFileError, isPdfSignature, type ResumeRow } from './resume';

export const uploadResume = createServerFn({ method: 'POST' })
  .inputValidator((input: FormData) => {
    if (!(input instanceof FormData)) throw new Error('Invalid upload.');
    return input;
  })
  .handler(async ({ data }) => {
    const details = resumeDetailsSchema.parse({ name: data.get('name'), phone: data.get('phone') });
    if (data.get('consent') !== 'yes') throw new Error('Please agree to the resume review terms.');
    const file = data.get('file');
    if (!(file instanceof File)) throw new Error('Please select your resume.');
    const invalid = resumeFileError(file.name, file.type, file.size);
    if (invalid) throw new Error(invalid);
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!isPdfSignature(bytes)) throw new Error('This is not a valid PDF file.');
    const { PDFDocument } = await import('pdf-lib');
    try { const pdf = await PDFDocument.load(bytes); if (pdf.getPageCount() < 1) throw new Error(); }
    catch { throw new Error('Please upload a readable PDF without a password.'); }
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const id = crypto.randomUUID();
    const filename = file.name.replace(/[\x00-\x1f\/\\]/g, '_').slice(0, 200);
    const { data: reserved, error: reserveError } = await supabaseAdmin.rpc('reserve_resume_submission', {
      _id: id, _name: details.name, _phone: details.phone, _file_name: filename, _file_size: file.size,
    });
    if (reserveError) throw new Error('Unable to accept your resume. Please try again.');
    if (!reserved) throw new Error('Too many uploads. Please try again in an hour.');
    const path = `${id}/resume.pdf`;
    const { error } = await supabaseAdmin.storage.from('webinar-resumes').upload(path, bytes, { contentType: 'application/pdf', upsert: false });
    if (error) {
      await supabaseAdmin.from('resume_submissions').delete().eq('id', id);
      throw new Error('Upload failed. Please try again.');
    }
    return { id };
  });

export const getResumes = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { page: number }) => z.object({ page: z.number().int().min(0).max(10000) }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: accessError } = await context.supabase.rpc('can_review_resumes');
    if (accessError || allowed !== true) throw new Error('This account does not have resume reviewer access.');
    const { data: rows, error, count } = await context.supabase.from('resume_submissions')
      .select('id,name,phone,file_name,file_path,file_size,created_at', { count: 'exact' })
      .order('created_at', { ascending: false }).order('id').range(data.page * 25, data.page * 25 + 24);
    if (error) throw new Error('Unable to load resumes.');
    return { rows: (rows ?? []) as ResumeRow[], total: count ?? 0 };
  });
