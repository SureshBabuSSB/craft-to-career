import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';

async function handleMeetReminders({ request }: { request: Request }) {
  const authFailure = await authenticateCronRequest(request);
  if (authFailure) return authFailure;
  try {
    const [{ runScheduledMeetDeliveries }, { runScheduledPaidMeetDeliveries }] = await Promise.all([
      import('@/lib/webinar-delivery.server'),
      import('@/lib/paid-webinar-meet.server'),
    ]);
    const [free, paid] = await Promise.all([
      runScheduledMeetDeliveries(),
      runScheduledPaidMeetDeliveries(),
    ]);
    return Response.json({ free, paid });
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    return Response.json({ error: 'Meet reminder run failed' }, { status: 500 });
  }
}

export const Route = createFileRoute('/api/public/jobs/meet-reminders')({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: handleMeetReminders,
      POST: handleMeetReminders,
    },
  },
});
