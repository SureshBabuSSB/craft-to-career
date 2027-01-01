import { useState } from "react";
import { getRouteApi } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getPaidWebinarAdmin, savePaidWebinar } from "@/lib/paid-webinar.functions";
import { PaidWebinarEmails } from "./PaidWebinarEmails";
import { paidSettingsSchema, type PaidSettings, type PaidTrack } from "@/lib/paid-webinar";
import { isTestLeadName } from "@/lib/test-lead";
import { DeleteTestButton, ShowTestToggle, TestEntryBadge } from "./TestEntryControls";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
const field = "min-h-11 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm";
const filters = ["all", "paid", "initiated", "abandoned", "failed", "waitlist"] as const;
const labels = {
  all: "All",
  paid: "Paid",
  initiated: "Payment Pending",
  abandoned: "Abandoned",
  failed: "Failed",
  waitlist: "Waitlist",
};
const api = getRouteApi("/admin");
export function PaidWebinarAdmin() {
  const search = api.useSearch();
  const navigate = api.useNavigate();
  const [showTest, setShowTest] = useState(false);
  const track: PaidTrack = search.paidTrack === "english" ? "english" : "tamil";
  const filter = filters.find((f) => f === search.paidFilter) ?? "all";
  const page = Math.max(0, Math.min(10000, Math.floor(search.paidPage ?? 0)));
  const read = useServerFn(getPaidWebinarAdmin);
  const query = useQuery({
    queryKey: ["paid-webinar-admin", track, page, filter, showTest],
    queryFn: () => read({ data: { track, page, filter, showTest } }),
    refetchInterval: 30000,
  });
  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-primary/20 bg-primary/5 p-5">
        <h2 className="text-xl font-semibold">Paid Webinar (₹99)</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Separate from your free webinars. When a track is Open, visitors pay through Razorpay and
          verified payers get the paid WhatsApp group and are added to the Paid Leads tab of your
          Google Sheet. While Closed, interest requests are saved here without taking payment.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <SettingsEditor track="tamil" />
        <SettingsEditor track="english" />
      </div>
      <PaidWebinarEmails />
      <section className="rounded-xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-semibold">Recent paid webinar registrations</h3>
          <ShowTestToggle checked={showTest} onChange={(next) => {
            setShowTest(next);
            navigate({ search: (prev) => ({ ...prev, paidPage: 0 }) });
          }} />
        </div>
        <div className="my-4 flex flex-wrap gap-3">
          <Select
            value={track}
            onValueChange={(v) =>
              navigate({ search: (prev) => ({ ...prev, paidTrack: v, paidPage: 0 }) })
            }
          >
            <SelectTrigger className="w-44" aria-label="Registration language">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="tamil">Tamil</SelectItem>
              <SelectItem value="english">English</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={filter}
            onValueChange={(v) =>
              navigate({ search: (prev) => ({ ...prev, paidFilter: v, paidPage: 0 }) })
            }
          >
            <SelectTrigger className="w-44" aria-label="Registration status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {filters.map((f) => (
                <SelectItem key={f} value={f}>
                  {labels[f]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {query.isPending ? (
          <p role="status">Loading registrations…</p>
        ) : query.error ? (
          <div role="alert">
            <p>{query.error.message}</p>
            <button className="mt-3 text-sm underline" onClick={() => query.refetch()}>
              Try again
            </button>
          </div>
        ) : query.data?.rows.length === 0 ? (
          <p className="rounded-lg bg-secondary p-6 text-sm text-muted-foreground">
            No {filter === "all" ? "" : labels[filter].toLowerCase() + " "}registrations for this
            language yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr>
                  {["Name", "Contact", "Background", "Status", "CRM copy", ...(showTest ? ["Actions"] : [])].map((t) => (
                    <th key={t} className="border-b border-border p-3">
                      {t}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {query.data?.rows.map((r) => {
                  const isTestRow = Boolean((r as { is_test?: boolean }).is_test) || isTestLeadName(r.name);
                  return (
                  <tr key={r.id}>
                    <td className="border-b border-border p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span>{r.name}</span>
                        {isTestRow && <TestEntryBadge />}
                      </div>
                    </td>
                    <td className="border-b border-border p-3">
                      <span className="block">{r.email}</span>
                      {r.whatsapp_e164}
                    </td>
                    <td className="border-b border-border p-3">{r.background}</td>
                    <td className="border-b border-border p-3">{r.payment_status}</td>
                    <td className="border-b border-border p-3">
                      {r.sheet_synced
                        ? "Added"
                        : r.payment_status === "paid"
                          ? "Pending"
                          : "Not paid"}
                    </td>
                    {showTest && (
                      <td className="border-b border-border p-3">
                        {isTestRow && (
                          <DeleteTestButton kind="paid_webinar" id={r.id} name={r.name} onDeleted={() => void query.refetch()} />
                        )}
                      </td>
                    )}
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-4 flex items-center justify-between text-sm">
          <button
            disabled={page === 0}
            className="disabled:opacity-40"
            onClick={() => navigate({ search: (prev) => ({ ...prev, paidPage: page - 1 }) })}
          >
            Previous
          </button>
          <span>
            {query.data?.total ?? 0} registrations • Page {page + 1}
          </span>
          <button
            disabled={!query.data || (page + 1) * 25 >= query.data.total}
            className="disabled:opacity-40"
            onClick={() => navigate({ search: (prev) => ({ ...prev, paidPage: page + 1 }) })}
          >
            Next
          </button>
        </div>
      </section>
    </div>
  );
}
function SettingsEditor({ track }: { track: PaidTrack }) {
  const read = useServerFn(getPaidWebinarAdmin);
  const query = useQuery({
    queryKey: ["paid-webinar-admin", "settings", track],
    queryFn: () => read({ data: { track, page: 0, filter: "all" } }),
  });
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h3 className="font-semibold">{track === "tamil" ? "Tamil" : "English"} Paid Webinar</h3>
      {query.isPending ? (
        <p className="mt-4 text-sm" role="status">
          Loading settings…
        </p>
      ) : query.error ? (
        <p className="mt-4 text-sm" role="alert">
          {query.error.message}
        </p>
      ) : query.data ? (
        <SettingsForm key={track} initial={query.data.settings} seatsLeft={query.data.seatsLeft} />
      ) : null}
    </section>
  );
}
function SettingsForm({ initial, seatsLeft }: { initial: PaidSettings; seatsLeft: number }) {
  const [values, setValues] = useState(initial);
  const [error, setError] = useState("");
  const save = useServerFn(savePaidWebinar);
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: save,
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["paid-webinar-admin"] });
      client.invalidateQueries({ queryKey: ["paid-webinar"] });
    },
  });
  const id = initial.track;
  const text = (
    key:
      | "webinar_date_label"
      | "language_badge_label"
      | "core_duration_label"
      | "qa_label"
      | "paid_whatsapp_group_url"
      | "sunday_followup_label",
    label: string,
    placeholder?: string,
  ) => (
    <label className="block text-xs" htmlFor={`${id}-${key}`}>
      {label}
      <input
        id={`${id}-${key}`}
        className={`${field} mt-1`}
        placeholder={placeholder}
        value={values[key]}
        maxLength={
          key === "paid_whatsapp_group_url" ? 200 : key === "language_badge_label" ? 60 : 150
        }
        onChange={(e) => setValues({ ...values, [key]: e.target.value })}
      />
    </label>
  );
  const local = values.session_start
    ? new Date(Date.parse(values.session_start) + 330 * 60000).toISOString().slice(0, 16)
    : "";
  return (
    <form
      className="mt-4 space-y-3"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const parsed = paidSettingsSchema.safeParse(values);
        if (!parsed.success) {
          setError(parsed.error.issues[0]?.message ?? "Check the settings.");
          return;
        }
        setError("");
        mutation.mutate({ data: parsed.data });
      }}
    >
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={values.status === "open"}
          onChange={(e) => setValues({ ...values, status: e.target.checked ? "open" : "closed" })}
        />
        Registration Open
      </label>
      <p className="text-xs text-muted-foreground">
        {seatsLeft}/{values.seat_capacity} seats left (including manual seat adjustments in Webinar
        seats).
      </p>
      <label className="block text-xs" htmlFor={`${id}-price`}>
        Ticket Price (₹)
        <input
          id={`${id}-price`}
          className={`${field} mt-1`}
          type="number"
          min="1"
          step="1"
          value={values.ticket_price_paise / 100}
          onChange={(e) =>
            setValues({ ...values, ticket_price_paise: Math.round(Number(e.target.value) * 100) })
          }
        />
      </label>
      {text("webinar_date_label", "Day 2 Date Display Label (e.g. Sun, Jan 3)", "Sun, Jan 3")}
      {text(
        "language_badge_label",
        "Language Badge (e.g. Live in Tamil / English)",
        id === "tamil" ? "Live in Tamil (with Industry English Terms)" : "Live in English",
      )}
      <label className="block text-xs" htmlFor={`${id}-start`}>
        Day 2 Date &amp; Start Time (India — default Sunday 11:00 AM IST)
        <input
          id={`${id}-start`}
          type="datetime-local"
          className={`${field} mt-1`}
          value={local}
          onChange={(e) =>
            setValues({
              ...values,
              session_start: e.target.value
                ? new Date(e.target.value + ":00+05:30").toISOString()
                : null,
            })
          }
        />
      </label>
      {text("core_duration_label", "Core Session Duration", "90 Minutes")}
      {text("qa_label", "Q&A / Bonus Slot", "15 min Q&A")}
      <label className="block text-xs" htmlFor={`${id}-capacity`}>
        Seat Capacity
        <input
          id={`${id}-capacity`}
          className={`${field} mt-1`}
          type="number"
          min="1"
          max="10000"
          value={values.seat_capacity}
          onChange={(e) => setValues({ ...values, seat_capacity: Number(e.target.value) })}
        />
      </label>
      {text("paid_whatsapp_group_url", "Paid WhatsApp Group URL")}
      {text(
        "sunday_followup_label",
        "Day 2 Schedule Default / Fallback (Sunday, 11:00 AM IST)",
        "Sunday, 11:00 AM IST",
      )}
      <p className="text-xs text-muted-foreground">
        The paid group stays private and is shown only after a verified payment. Opening
        registration starts taking payments at the ticket price above.
      </p>
      {(error || mutation.error) && (
        <p role="alert" className="text-xs text-destructive">
          {error || mutation.error?.message}
        </p>
      )}
      {mutation.isSuccess && (
        <p role="status" className="text-xs text-primary">
          Settings saved.
        </p>
      )}
      <button
        className="min-h-11 w-full rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        disabled={mutation.isPending}
      >
        {mutation.isPending
          ? "Saving…"
          : `Save ${id === "tamil" ? "Tamil" : "English"} paid settings`}
      </button>
    </form>
  );
}
