import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { AlertCircle, ChevronLeft, ChevronRight, RefreshCw, RotateCcw, Send } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { courseTitles } from '@/data/course';
import { getWelcomeDeliveries, retryWelcomeEmail } from '@/lib/welcome-admin.functions';
import { welcomeCanRetry, welcomeStatusLabels } from '@/lib/welcome-admin';

export function WelcomeDeliveries() {
  const [page, setPage] = useState(0);
  const [retrying, setRetrying] = useState<string | null>(null);
  const fetchDeliveries = useServerFn(getWelcomeDeliveries);
  const retryEmail = useServerFn(retryWelcomeEmail);
  const query = useQuery({ queryKey: ['admin-welcome-deliveries', page], queryFn: () => fetchDeliveries({ data: { page } }), refetchInterval: 30000 });
  const retry = async (id: string, name: string, skipped: boolean) => {
    const ask = skipped
      ? `${name} was excluded from automatic welcome emails. Send the welcome email with receipt now?`
      : `Retry the welcome email to ${name}?`;
    if (!window.confirm(ask)) return;
    setRetrying(id);
    try {
      const result = await retryEmail({ data: { enrollmentId: id } });
      if (result.status === 'sent') toast.success('Welcome email sent');
      else if (result.error) toast.error(result.error);
      else toast.info(welcomeStatusLabels[result.status] ?? result.status);
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Unable to retry welcome email'); }
    finally { setRetrying(null); void query.refetch(); }
  };
  return <section aria-label="Welcome email deliveries" className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-lg font-semibold">Welcome emails</h2><p className="text-sm text-muted-foreground">{query.data?.total ?? 0} enrollments</p></div>
      <Button variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}><RefreshCw className={query.isFetching ? 'animate-spin' : ''} />Refresh</Button>
    </div>
    {query.isPending ? <p role="status" className="py-8 text-muted-foreground">Loading deliveries…</p>
      : query.isError ? <p role="alert" className="text-destructive">Unable to load email deliveries. Please refresh.</p>
      : !query.data.rows.length ? <p className="py-8 text-muted-foreground">No enrollments yet.</p>
      : <ul className="space-y-3">{query.data.rows.map(row => {
        const warning = row.status === 'failed' || row.status === 'uncertain';
        return <li key={row.id} className="rounded-lg border border-border bg-card p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1"><h3 className="font-semibold break-words">{row.name}</h3><p className="break-all text-sm text-muted-foreground">{row.email}</p><p className="mt-1 text-sm">{row.course === 'comm' ? courseTitles.comm : courseTitles.uiux}</p></div>
            <span className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium ${warning ? 'bg-destructive/10 text-destructive' : row.status === 'sent' ? 'bg-accent text-accent-foreground' : 'bg-secondary text-muted-foreground'}`}>{warning && <AlertCircle className="size-3" />}{welcomeStatusLabels[row.status] ?? row.status}</span>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">{row.updatedAt ? `Last update: ${new Date(row.updatedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST` : 'No delivery attempt recorded'}</p>
            {welcomeCanRetry(row.status, row.amountPaid) && <Button variant="outline" size="sm" disabled={retrying !== null} onClick={() => void retry(row.id, row.name, row.status === 'skipped')}>{row.status === 'skipped' ? <Send className={retrying === row.id ? 'animate-pulse' : ''} /> : <RotateCcw className={retrying === row.id ? 'animate-spin' : ''} />}{retrying === row.id ? 'Sending…' : row.status === 'skipped' ? 'Send email' : 'Retry email'}</Button>}
          </div>
          {row.messageId && <p className="mt-2 break-all text-xs text-muted-foreground">Gmail message: {row.messageId}</p>}
          {row.lastError && <details className="mt-3 text-sm"><summary className="cursor-pointer font-medium text-destructive">Failure details</summary><p className="mt-2 whitespace-pre-wrap break-words text-muted-foreground">{row.lastError}</p></details>}
          {row.status === 'uncertain' && <p className="mt-2 text-sm text-muted-foreground">Check Gmail Sent before taking further action. Delivery was not confirmed.</p>}
          {row.status === 'skipped' && <p className="mt-2 text-xs text-muted-foreground">Existing paid enrollment excluded from automatic welcome emails. Use Send email to send it manually.</p>}
        </li>;
      })}</ul>}
    <div className="flex items-center justify-between border-t border-border pt-3">
      <span className="text-sm text-muted-foreground">Page {page + 1} of {Math.max(1, Math.ceil((query.data?.total ?? 0) / 25))}</span>
      <div className="flex gap-2"><Button aria-label="Previous page" title="Previous page" variant="outline" size="icon" disabled={page === 0 || query.isFetching} onClick={() => setPage(page - 1)}><ChevronLeft /></Button><Button aria-label="Next page" title="Next page" variant="outline" size="icon" disabled={query.isFetching || !query.data || (page + 1) * 25 >= query.data.total} onClick={() => setPage(page + 1)}><ChevronRight /></Button></div>
    </div>
  </section>;
}