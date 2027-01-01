import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

export const getAdminEnrollments = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ page: z.number().int().min(0).max(100000), course: z.enum(['all', 'uiux', 'comm']), payment: z.enum(['paid', 'unpaid', 'all']), showTest: z.boolean().optional().default(false) }).parse(input))
  .handler(async ({ data, context }) => {
    const { listAdminEnrollments } = await import('./admin-enrollments.server');
    return listAdminEnrollments(context.supabase, context.userId, data);
  });

export const regenerateEnrollmentBalanceLink = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ enrollmentId: z.string().uuid(), dueDays: z.number().int().min(1).max(60) }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: admin, error } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (error || admin !== true) throw new Error('Admin access required');
    const [{ regenerateBalanceLink }, { getRequest }, { trustedOrigin }] = await Promise.all([import('./payments.server'), import('@tanstack/react-start/server'), import('./safe-values')]);
    try {
      return await regenerateBalanceLink(data.enrollmentId, data.dueDays, trustedOrigin(getRequest().url));
    } catch (e) {
      console.error('Balance link regeneration failed', e);
      const msg = e instanceof Error ? e.message : '';
      throw new Error(msg.startsWith('Razorpay') ? 'Razorpay could not create the link. Please try again.' : msg || 'Could not create a new link');
    }
  });
