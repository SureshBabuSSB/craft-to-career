import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ChevronLeft, ChevronRight, Copy, Link2, MessageCircle, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { courseTitles } from '@/data/course';
import { getAdminEnrollments, regenerateEnrollmentBalanceLink } from '@/lib/admin-enrollments.functions';
import { balanceReminderLink, enrollmentPaymentSummary, isBalanceOverdue, reminderNotes } from '@/lib/admin-enrollments';
import type { EnrollmentFilters } from '@/lib/admin-enrollments.server';
import { isTestLeadName } from '@/lib/test-lead';
import { field } from './SiteSections';
import { DeleteTestButton, ShowTestToggle, TestEntryBadge } from './TestEntryControls';

const money = (value: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);
const date = (value: string) => `${new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST`;

export function Enrollments() {
  const [filters, setFilters] = useState<EnrollmentFilters>({ page: 0, course: 'all', payment: 'paid', showTest: false });
  const fetchEnrollments = useServerFn(getAdminEnrollments);
  const query = useQuery({ queryKey: ['admin-enrollments', filters], queryFn: () => fetchEnrollments({ data: filters }) });
  const pages = Math.max(1, Math.ceil((query.data?.total ?? 0) / 25));
  return <section aria-label="Course enrollments" className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Enrollments</h2><div className="flex flex-wrap items-center gap-2"><ShowTestToggle checked={Boolean(filters.showTest)} onChange={(showTest) => setFilters({ ...filters, page: 0, showTest })} /><Button variant="outline" className="min-h-[44px]" disabled={query.isFetching} onClick={() => void query.refetch()}><RefreshCw strokeWidth={1.5} className={query.isFetching ? 'animate-spin' : ''} />Refresh</Button></div></div>
    <div className="grid gap-3 sm:grid-cols-3">{([['total', 'Total enrolled'], ['comm', courseTitles.comm], ['uiux', courseTitles.uiux]] as const).map(([key, label]) => <div key={key} className="border-b border-border py-3"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-semibold">{query.data?.counts[key] ?? (query.isPending ? '…' : 0)}</p></div>)}</div>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="text-sm">Course<select className={`${field} mt-1`} value={filters.course} onChange={e => setFilters({ ...filters, page: 0, course: e.target.value === 'comm' ? 'comm' : e.target.value === 'uiux' ? 'uiux' : 'all' })}><option value="all">All courses</option><option value="comm">{courseTitles.comm}</option><option value="uiux">{courseTitles.uiux}</option></select></label>
      <label className="text-sm">Payment<select className={`${field} mt-1`} value={filters.payment} onChange={e => setFilters({ ...filters, page: 0, payment: e.target.value === 'unpaid' ? 'unpaid' : e.target.value === 'all' ? 'all' : 'paid' })}><option value="paid">Enrolled, payment received</option><option value="unpaid">Awaiting payment</option><option value="all">All website registrations</option></select></label>
    </div>
    {query.isPending ? <p role="status" className="py-8 text-muted-foreground">Loading enrollments…</p> : query.isError ? <p role="alert" className="py-8 text-destructive">Unable to load enrollments. Please refresh.</p> : !query.data.rows.length ? <p className="py-8 text-muted-foreground">No registrations match this selection.</p> : <ul className="space-y-3">{query.data.rows.map(row => {
      const payment = enrollmentPaymentSummary(row.total, row.amount_paid);
      const payments = [...row.payments].sort((a, b) => a.paid_at.localeCompare(b.paid_at));
      const firstPayment = payments[0];
      const isTestRow = Boolean((row as { is_test?: boolean }).is_test) || isTestLeadName(row.name);
      return <li key={row.id} className="rounded-lg border border-border bg-card p-4">
        <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="break-words font-semibold">{row.name}</h3>{isTestRow && <TestEntryBadge />}</div><p className="mt-1 text-sm">{row.course === 'comm' ? courseTitles.comm : courseTitles.uiux}</p></div><div className="flex flex-wrap items-center gap-2"><span className={`rounded-md px-2 py-1 text-xs font-medium ${payment.status === 'Paid in full' ? 'bg-accent text-accent-foreground' : 'bg-secondary text-muted-foreground'}`}>{payment.status}</span>{isTestRow && <DeleteTestButton kind="enrollment" id={row.id} name={row.name} onDeleted={() => void query.refetch()} />}</div></div>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm"><a className="min-w-0 break-all text-muted-foreground hover:text-foreground" href={`mailto:${row.email}`}>{row.email}</a><a className="text-muted-foreground hover:text-foreground" href={`tel:${row.phone}`}>{row.phone}</a></div>
        <p className="mt-2 text-xs text-muted-foreground">{firstPayment ? `Enrolled: ${date(firstPayment.paid_at)}` : `Registered: ${date(row.created_at)}`}</p>
        <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-3 sm:grid-cols-4">{[['Program fee', row.total], ['Discount', row.discount], ['Paid', row.amount_paid], ['Balance', payment.balance]].map(([label, value]) => <div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 text-sm font-semibold">{money(Number(value))}</dd></div>)}</dl>
        {payment.balance > 0 && row.balance_due_at && <p className="mt-3 text-xs text-muted-foreground">Balance due: {date(row.balance_due_at)}{isBalanceOverdue(payment.balance, row.balance_due_at) && <span className="ml-2 rounded-md bg-destructive/10 px-2 py-0.5 font-medium text-destructive">Overdue</span>}</p>}
        {payment.balance > 0 && row.balance_due_at && reminderNotes(row.reminders, row.balance_due_at).map(note => <p key={note} className="mt-1 text-xs text-muted-foreground">{note}</p>)}
        {payment.balance > 0 && row.amount_paid > 0 && <BalanceActions row={row} balance={payment.balance} />}
        {!!payments.length && <details className="mt-3 text-sm"><summary className="cursor-pointer font-medium">Payment history ({payments.length})</summary><ul className="mt-2 space-y-2">{payments.map(p => <li key={p.razorpay_payment_id} className="border-t border-border pt-2"><p>{p.kind === 'reservation' ? 'Seat reservation' : p.kind === 'full' ? 'Full payment' : 'Balance payment'}: <b>{money(p.amount)}</b></p><p className="mt-1 break-all text-xs text-muted-foreground">{p.razorpay_payment_id}</p><p className="text-xs text-muted-foreground">{date(p.paid_at)}</p></li>)}</ul></details>}
      </li>;
    })}</ul>}
    <div className="flex items-center justify-between border-t border-border pt-3"><p className="text-sm text-muted-foreground">{query.data?.total ?? 0} records, page {filters.page + 1} of {pages}</p><div className="flex gap-2"><Button title="Previous page" aria-label="Previous page" variant="outline" size="icon" disabled={filters.page === 0 || query.isFetching} onClick={() => setFilters({ ...filters, page: filters.page - 1 })}><ChevronLeft /></Button><Button title="Next page" aria-label="Next page" variant="outline" size="icon" disabled={filters.page + 1 >= pages || query.isFetching} onClick={() => setFilters({ ...filters, page: filters.page + 1 })}><ChevronRight /></Button></div></div>
  </section>;
}

type BalanceRow = { id: string; name: string; phone: string; course: string; balance_due_at: string | null; balance_link_url: string | null };

function BalanceActions({ row, balance }: { row: BalanceRow; balance: number }) {
  const [days, setDays] = useState(7);
  const queryClient = useQueryClient();
  const regenerate = useServerFn(regenerateEnrollmentBalanceLink);
  const mutation = useMutation({
    mutationFn: () => regenerate({ data: { enrollmentId: row.id, dueDays: days } }),
    onSuccess: () => { toast.success(`New balance link sent to ${row.name}`); void queryClient.invalidateQueries({ queryKey: ['admin-enrollments'] }); },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not create a new link'),
  });
  const course = row.course === 'comm' ? courseTitles.comm : courseTitles.uiux;
  const url = row.balance_link_url;
  return <div className="mt-3 space-y-3 rounded-md bg-secondary/60 p-3">
    {url && <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="outline" onClick={() => void navigator.clipboard.writeText(url).then(() => toast.success('Balance link copied'))}><Copy />Copy balance link</Button>
      <Button size="sm" variant="outline" asChild><a href={balanceReminderLink({ name: row.name, phone: row.phone, course, balance, url, dueAt: row.balance_due_at })} target="_blank" rel="noreferrer"><MessageCircle />WhatsApp reminder</a></Button>
    </div>}
    <div className="flex flex-wrap items-end gap-2">
      <label className="text-xs text-muted-foreground">New due date in<span className="mt-1 flex items-center gap-1"><input type="number" min={1} max={60} value={days} onChange={e => setDays(Math.min(60, Math.max(1, Number(e.target.value) || 1)))} className={`${field} w-20`} />days</span></label>
      <Button size="sm" disabled={mutation.isPending} onClick={() => { if (window.confirm(`Create a new balance link for ${row.name}? The old link stops working and the student gets the new one by SMS and email.`)) mutation.mutate(); }}><Link2 />{mutation.isPending ? 'Creating…' : 'New balance link'}</Button>
    </div>
  </div>;
}
