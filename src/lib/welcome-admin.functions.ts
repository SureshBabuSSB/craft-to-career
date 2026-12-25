import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

export const getWelcomeDeliveries = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ page: z.number().int().min(0).max(100000) }).parse(input))
  .handler(async ({ data, context }) => {
    const { listWelcomeDeliveries } = await import('./welcome-admin.server');
    return listWelcomeDeliveries(context.supabase, context.userId, data.page);
  });

export const retryWelcomeEmail = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ enrollmentId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { retryWelcomeDelivery } = await import('./welcome-admin.server');
    return retryWelcomeDelivery(context.supabase, context.userId, data.enrollmentId);
  });