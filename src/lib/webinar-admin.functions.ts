import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { MEET_LINK } from './webinar-meet';
import { MEET_SELECTION_LIMIT } from './webinar-delivery';
import { startsLikeFormula } from './safe-values';

const lang = z.enum(['English', 'Tamil']);

export const sendWebinarUpdate = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ language: lang, requestId: z.string().uuid(), ids: z.array(z.string().uuid()).min(1).max(50), subject: z.string().trim().min(1).max(150).refine(v => !/[\r\n]/.test(v)), message: z.string().trim().min(1).max(3000), cancelReminders: z.boolean(), confirmed: z.literal(true) }).parse(d))
  .handler(async ({ data, context }) => {
    const { sendWebinarUpdateEmails } = await import('./webinar-update.server');
    return sendWebinarUpdateEmails(context.supabase, context.userId, data);
  });

export const getWebinarAttendees = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ language: lang, showTest: z.boolean().optional().default(false) }).parse(d))
  .handler(async ({ data, context }) => {
    const { listWebinarAttendees } = await import('./webinar-email.server');
    return listWebinarAttendees(context.supabase, context.userId, data.language, data.showTest);
  });

export const sendWebinarMeetLink = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ language: lang, ids: z.array(z.string().uuid()).min(1).max(MEET_SELECTION_LIMIT), meetLink: z.string().trim().regex(MEET_LINK), note: z.string().max(1000), confirmLate: z.boolean().default(false), resend: z.boolean().default(false), sendNow: z.boolean().default(false) }).refine(v => v.resend ? v.ids.length === 1 : !v.sendNow).parse(d))
  .handler(async ({ data, context }) => {
    const { scheduleMeetLinks } = await import('./webinar-delivery.server');
    return scheduleMeetLinks(context.supabase, context.userId, data);
  });

export const addWebinarAttendee = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    language: lang,
    name: z.string().trim().min(2).max(120).refine(v => !startsLikeFormula(v), 'Invalid name'),
    email: z.string().trim().toLowerCase().email().max(160).refine(v => !startsLikeFormula(v), 'Invalid email'),
    phone: z.string().trim().max(30).optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { addManualWebinarAttendee } = await import('./webinar-email.server');
    return addManualWebinarAttendee(context.supabase, context.userId, data);
  });
