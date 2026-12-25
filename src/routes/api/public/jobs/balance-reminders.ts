import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';

async function handleBalanceReminders({ request }: { request: Request }) {
  const authFailure = await authenticateCronRequest(request);
  if (authFailure) return authFailure;
  try {
    const { runBalanceReminders } = await import('@/lib/balance-reminders.server');
    const results = await runBalanceReminders();
    return Response.json({ sent: results.filter(r => r.status === 'sent').length, failed: results.filter(r => r.status === 'failed').length, skipped: results.filter(r => r.status === 'skipped').length });
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    return Response.json({ error: 'Reminder run failed' }, { status: 500 });
  }
}

export const Route = createFileRoute('/api/public/jobs/balance-reminders')({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: handleBalanceReminders,
      POST: handleBalanceReminders,
    },
  },
});
