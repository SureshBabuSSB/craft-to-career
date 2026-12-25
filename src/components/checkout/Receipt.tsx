import { Printer } from "lucide-react";
import logoAsset from "@/assets/logo-dark.svg";
import type { Receipt as ReceiptData } from "@/lib/receipt";
import { Button } from "@/components/ui/button";
import { receiptDate, receiptDateTime, receiptLines, receiptNotice, receiptRupees, receiptStatutory, receiptTitles } from "@/lib/receipt-format";

const rupees = receiptRupees;
const date = receiptDate;
const dateTime = receiptDateTime;
const titles = receiptTitles;
const lines = receiptLines;

/** Printable receipt matching the Craft to Career receipt template. */
export function Receipt({ r, issuedAt }: { r: ReceiptData; issuedAt: string }) {
  const notice = receiptNotice(r);
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex justify-end print:hidden">
        <Button onClick={() => window.print()} variant="outline"><Printer className="size-4" />Download PDF / Print</Button>
      </div>
      <article className="rounded-xl border border-border bg-card p-6 text-sm text-foreground md:p-10 print:border-0 print:p-0">
        <header className="flex flex-col gap-6 border-b border-border pb-6 sm:flex-row sm:justify-between">
          <div className="flex min-w-0 gap-4">
            <img src={logoAsset} alt="Craft to Career" className="h-10 w-auto" />
            <div className="min-w-0 break-words text-muted-foreground">
              <p className="text-lg font-semibold text-foreground">Crafttocareer</p>
              <p>1-46-5/7, Thirukumaran Nagar 1st Street,<br />Palayampatti - 626 112, Aruppukottai, Tamil Nadu, India</p>
              <p className="mt-1">Email: support.crafttocareer@gmail.com</p>
              <p>Website: https://crafttocareer.site</p>
            </div>
          </div>
          <div className="sm:text-right">
            <p className="text-base font-bold tracking-wide">{titles[r.kind]}</p>
            <p className="mt-1 font-mono font-semibold text-primary-strong">{r.receiptNo}</p>
            <p className="mt-3 text-muted-foreground">Payment Date: <span className="font-medium text-foreground">{date(r.paidAt)}</span></p>
            <p className="text-muted-foreground">Receipt Issued At: <span className="font-medium text-foreground">{dateTime(issuedAt)}</span></p>
          </div>
        </header>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <Box title="Student details" rows={[["Name", r.name], ["Email", r.email], ["WhatsApp", r.whatsapp]]} />
          <Box title="Payment information" rows={[["Payment ID", r.paymentId], ["Reference ID", r.reference], ["Payment Method", "Razorpay Online"]]} />
        </div>

        <div className="mt-6 overflow-hidden rounded-lg border border-border">
          <div className="flex justify-between bg-ink px-4 py-3 text-xs font-semibold uppercase tracking-wider text-ink-foreground print:bg-foreground print:text-background"><span>Program</span><span>Amount paid</span></div>
          <div className="flex items-center justify-between px-4 py-4">
            <div><p className="font-semibold">Craft to Career - {r.courseTitle}</p><p className="text-muted-foreground">{lines[r.kind]}</p></div>
            <p className="text-base font-semibold">{rupees(r.current)}</p>
          </div>
        </div>

        <dl className="ml-auto mt-6 max-w-sm space-y-2">
          <Line label="Total Program Fee" value={rupees(r.total)} />
          <Line label="Previous Amount Paid" value={rupees(r.previousPaid)} />
          <div className="flex justify-between rounded-md bg-primary/10 px-3 py-2 font-semibold text-primary-strong"><dt>Current Payment Received</dt><dd>{rupees(r.current)}</dd></div>
          <Line label="Total Amount Paid" value={rupees(r.totalPaid)} />
          <div className="flex justify-between border-t border-border px-3 pt-3 text-base font-semibold"><dt>Remaining Balance Due</dt><dd>{rupees(r.balance)}</dd></div>
        </dl>

        <div className="mt-6 rounded-lg border border-primary/30 bg-primary/5 p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-primary-strong">{notice.title}</p>
          <p className="mt-1">{notice.text}</p>
        </div>

        <p className="mt-6 border-l-4 border-border bg-secondary/60 px-4 py-3 text-xs text-muted-foreground"><span className="font-semibold text-foreground">Statutory Clarification:</span> {receiptStatutory}</p>
        <footer className="mt-6 border-t border-border pt-4 text-center text-xs text-muted-foreground">
          <p>Crafttocareer • Palayampatti - 626 112, Aruppukottai, Tamil Nadu, India</p>
          <p>For onboarding and cohort queries: support.crafttocareer@gmail.com • https://crafttocareer.site</p>
        </footer>
      </article>
    </div>
  );
}

function Box({ title, rows }: { title: string; rows: [string, string][] }) {
  return (
    <div className="rounded-lg border border-border bg-secondary/40 p-4">
      <p className="border-b border-border pb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
      <dl className="mt-3 space-y-1.5">{rows.map(([k, v]) => <div key={k} className="grid gap-0.5 sm:grid-cols-[8.5rem_1fr] sm:gap-2"><dt className="text-muted-foreground">{k}:</dt><dd className="break-words font-medium [overflow-wrap:anywhere]">{v}</dd></div>)}</dl>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between px-3 text-muted-foreground"><dt>{label}:</dt><dd className="font-medium text-foreground">{value}</dd></div>;
}
