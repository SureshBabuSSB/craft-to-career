import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { courseTitles, type CourseKey } from "@/data/course";
import { useQueryClient } from "@tanstack/react-query";
import { siteSettingsQuery } from "@/lib/site";
import { communicationCohortSchema } from "@/data/cohort";
import { Button } from "@/components/ui/button";
import { WHATSAPP_LINK } from "@/data/webinar";
import { formatWebinarDuration, webinarDateParts, webinarTime } from "@/lib/site";

export const field = "h-10 w-full rounded-md border border-border bg-card px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";
export const btn = "h-10 rounded-lg bg-ink px-4 text-sm font-medium text-ink-foreground hover:bg-ink-soft disabled:opacity-50";

type Settings = {
  title: string; webinar_date: string; start_time: string | null; details: string; published: boolean;
  seat_cap: number; offline_registered: number; online_adjustment: number; registration_open: boolean;
  banner_enabled: boolean; banner_headline: string; banner_text: string; banner_cta_label: string; banner_cta_url: string;
  banner_webinar_language: 'English' | 'Tamil' | null;
  comm_cohort_month: string; comm_cohort_start_date: string | null; whatsapp_url: string;
  core_duration: string; qa_duration: string;
};

function Card({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return <section className="rounded-xl bg-card p-5"><h2 className="font-semibold">{title}</h2>{hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}<div className="mt-4">{children}</div></section>;
}

type Lang = "English" | "Tamil";
/** Row 1 is the English webinar (plus banner and cohort); row 2 is the Tamil webinar. */
const rowId = (lang: Lang) => (lang === "Tamil" ? 2 : 1);

function LangTabs({ lang, setLang }: { lang: Lang; setLang: (l: Lang) => void }) {
  return <div role="tablist" className="mb-4 inline-flex gap-1 rounded-lg bg-secondary p-1">{(["English", "Tamil"] as const).map((l) => <button key={l} role="tab" aria-selected={lang === l} onClick={() => setLang(l)} className={`h-8 rounded-md px-4 text-sm font-medium ${lang === l ? "bg-ink text-ink-foreground" : "text-muted-foreground hover:text-foreground"}`}>{l} webinar</button>)}</div>;
}

function useSettings(lang: Lang = "English") {
  const queryClient = useQueryClient();
  const [s, setS] = useState<Settings | null>(null);
  const [registered, setRegistered] = useState(0);
  const load = async () => {
    const { data, error } = await supabase.from("webinar_settings").select("*").eq("id", rowId(lang)).single();
    if (error) { toast.error(error.message); return; }
    setS(data as Settings);
    let q = supabase.from("webinar_registrations").select("id", { count: "exact", head: true }).eq("webinar_date", data.webinar_date).eq("status", "Registered");
    q = lang === "Tamil" ? q.eq("ad_language", "Tamil") : q.or("ad_language.is.null,ad_language.neq.Tamil");
    const { count } = await q;
    setRegistered(count ?? 0);
  };
  useEffect(() => { setS(null); void load(); }, [lang]);
  const save = async (patch: Partial<Settings>, msg = "Saved") => {
    const { error } = await supabase.from("webinar_settings").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", rowId(lang));
    if (error) { toast.error(error.message); return false; }
    await queryClient.invalidateQueries({ queryKey: siteSettingsQuery.queryKey });
    toast.success(msg); await load(); return true;
  };
  return { s, setS, registered, save };
}

export function WebinarSection() {
  const [lang, setLang] = useState<Lang>("English");
  return <div><LangTabs lang={lang} setLang={setLang} /><WebinarDetails key={lang} lang={lang} /></div>;
}

/** Open = sign-ups take seats. Seats Full / Closed = the page stays live and every button becomes Get Notified (waitlist). */
function StatusControl({ lang, s, registered, save }: { lang: Lang; s: Settings; registered: number; save: (p: Partial<Settings>, msg?: string) => Promise<boolean> }) {
  const left = Math.max(s.seat_cap - s.offline_registered - Math.max(registered + s.online_adjustment, 0), 0);
  const opt = (open: boolean, label: string) => (
    <button role="radio" aria-checked={s.registration_open === open} onClick={() => s.registration_open !== open && save({ registration_open: open }, `${lang} webinar is now ${open ? "open" : "closed"}`)} className={`h-9 rounded-md px-4 text-sm font-medium ${s.registration_open === open ? "bg-ink text-ink-foreground" : "text-muted-foreground hover:text-foreground"}`}>{label}</button>
  );
  return (
    <Card title={`${lang} webinar status`} hint={s.registration_open ? `Open: visitors see ${left}/${s.seat_cap} seats left and Reserve My Seat buttons.` : "Seats Full / Closed: the page stays live, buttons change to Get Notified and sign-ups go to the sheet as Interested - Next Webinar."}>
      <div role="radiogroup" aria-label={`${lang} webinar status`} className="inline-flex gap-1 rounded-lg bg-secondary p-1">{opt(true, "Open")}{opt(false, "Seats Full / Closed")}</div>
      {s.registration_open && left === 0 && <p className="mt-2 text-sm text-muted-foreground">Every seat is taken, so visitors already see Get Notified.</p>}
    </Card>
  );
}

function WebinarDetails({ lang }: { lang: Lang }) {
  const { s, setS, save, registered } = useSettings(lang);
  if (!s) return <p className="text-muted-foreground">Loading…</p>;
  const set = (p: Partial<Settings>) => setS({ ...s, ...p });
  const whatsapp_url = s.whatsapp_url.trim();
  const linkOk = whatsapp_url === "" || WHATSAPP_LINK.test(whatsapp_url);
  const core = s.core_duration.trim();
  const fields = { title: s.title, webinar_date: s.webinar_date, start_time: s.start_time || null, details: s.details, whatsapp_url, core_duration: core, qa_duration: s.qa_duration.trim() };
  const saveFields = (extra: Partial<Settings>, msg?: string) => !core ? (toast.error("Core session duration is required"), Promise.resolve(false)) : linkOk ? save({ ...fields, ...extra }, msg) : (toast.error("Paste a WhatsApp invite link like https://chat.whatsapp.com/AbC123"), Promise.resolve(false));
  return (
    <div className="space-y-4">
    <StatusControl lang={lang} s={s} registered={registered} save={save} />
    <Card title={`${lang} webinar details`} hint="Times are India time (Asia/Kolkata). The webinar page and sign-up use the published date.">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-sm sm:col-span-3">Title<input className={field} value={s.title} onChange={(e) => set({ title: e.target.value })} /></label>
        <label className="text-sm">Date<input className={field} type="date" value={s.webinar_date} onChange={(e) => set({ webinar_date: e.target.value })} /></label>
        <label className="text-sm">Start time (IST)<input className={field} type="time" value={s.start_time?.slice(0, 5) ?? ""} onChange={(e) => set({ start_time: e.target.value })} /></label>
        <p className="self-end pb-2 text-sm">Status: <span className={`rounded px-2 py-0.5 text-xs font-medium ${s.published ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>{s.published ? "Published" : "Hidden"}</span></p>
        <label className="text-sm sm:col-span-3">WhatsApp community link<input className={field} inputMode="url" placeholder="https://chat.whatsapp.com/..." value={s.whatsapp_url} onChange={(e) => set({ whatsapp_url: e.target.value })} /><span className={`mt-1 block text-xs ${linkOk ? "text-muted-foreground" : "text-destructive"}`}>{linkOk ? `${lang} sign-ups are sent here after reserving a seat or joining the waitlist. It is also the footer link.` : "This must be a WhatsApp invite link starting with https://chat.whatsapp.com/"}</span></label>
        <div className="grid grid-cols-1 gap-3 sm:col-span-3 sm:grid-cols-2">
          <label className="text-sm">Core Session Duration<input className={field} placeholder="e.g., 45 Mins" maxLength={40} value={s.core_duration} onChange={(e) => set({ core_duration: e.target.value })} />{!core && <span className="mt-1 block text-xs text-destructive">Core session duration is required</span>}</label>
          <label className="text-sm">Q&amp;A / Bonus Slot (Optional)<input className={field} placeholder="e.g., 15 Mins Q&A" maxLength={40} value={s.qa_duration} onChange={(e) => set({ qa_duration: e.target.value })} /><span className="mt-1 block text-xs text-muted-foreground">Leave blank to show only the core duration (e.g., "45 Mins"). Fill it to show both (e.g., "45 Mins + 15 Mins Q&amp;A").</span></label>
          <p className="w-fit rounded-lg border border-border bg-secondary px-3 py-1.5 text-xs text-muted-foreground sm:col-span-2">Live Page Display: {formatWebinarDuration(core, s.qa_duration)}</p>
        </div>
        <label className="text-sm sm:col-span-3">Details (shown on the webinar page)<textarea className={`${field} h-24 py-2`} value={s.details} onChange={(e) => set({ details: e.target.value })} /></label>
      </div>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        {s.published
          ? <button className="h-10 rounded-lg border border-border px-4 text-sm" onClick={() => confirm("Hide the webinar from the site? Sign-ups will stop.") && save({ published: false }, "Webinar hidden")}>Unpublish</button>
          : <button className="h-10 rounded-lg border border-border px-4 text-sm" onClick={() => saveFields({ published: true }, "Webinar published")}>Save &amp; publish</button>}
        <button className={btn} onClick={() => saveFields({})}>Save</button>
      </div>
    </Card>
    </div>
  );
}

export function SeatsSection() {
  const [lang, setLang] = useState<Lang>("English");
  return <div><LangTabs lang={lang} setLang={setLang} /><SeatsDetails key={lang} lang={lang} /></div>;
}

function SeatsDetails({ lang }: { lang: Lang }) {
  const { s, setS, registered, save } = useSettings(lang);
  if (!s) return <p className="text-muted-foreground">Loading…</p>;
  const online = Math.max(registered + s.online_adjustment, 0);
  const taken = online + s.offline_registered;
  const left = Math.max(s.seat_cap - taken, 0);
  return (
    <Card title={`${lang} webinar seats`} hint="Each webinar has its own seats. Only a successful sign-up uses a seat. Visiting or refreshing the page never changes the count.">
      <div className="grid gap-3 sm:grid-cols-4">
        <Stat label="Total seats" value={s.seat_cap} /><Stat label="Signed up online" value={online} /><Stat label="Added by hand" value={s.offline_registered} /><Stat label="Seats left" value={left} />
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <label className="text-sm">Total seats<input className={field} type="number" min={0} value={s.seat_cap} onChange={(e) => setS({ ...s, seat_cap: Number(e.target.value) })} /></label>
        <label className="text-sm">Registrations received elsewhere<input className={field} type="number" min={0} value={s.offline_registered} onChange={(e) => setS({ ...s, offline_registered: Number(e.target.value) })} /></label>
        <label className="text-sm">Signed up online<input className={field} type="number" min={0} value={online} onChange={(e) => setS({ ...s, online_adjustment: Number(e.target.value) - registered })} /></label>
      </div>
      {s.seat_cap < taken && <p className="mt-2 text-sm text-destructive">That's fewer seats than people already registered ({taken}). New sign-ups will be blocked.</p>}
      <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
        <span className="mr-auto text-sm">Status: <b>{s.registration_open ? "Open" : "Seats Full / Closed"}</b></span>
        <button className="h-10 rounded-lg border border-border px-4 text-sm" onClick={() => s.registration_open ? confirm("Set this webinar to Seats Full / Closed?") && save({ registration_open: false }, "Webinar set to Seats Full / Closed") : save({ registration_open: true }, "Webinar opened")}>{s.registration_open ? "Set to Seats Full / Closed" : "Set to Open"}</button>
        <button className={btn} onClick={() => save({ seat_cap: s.seat_cap, offline_registered: s.offline_registered, online_adjustment: s.online_adjustment })}>Save seats</button>
      </div>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return <div className="rounded-lg bg-secondary p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="text-2xl font-semibold">{value}</p></div>;
}

export function BannerSection() {
  const { s, setS, save } = useSettings();
  if (!s) return <p className="text-muted-foreground">Loading…</p>;
  const set = (p: Partial<Settings>) => setS({ ...s, ...p });
  // Custom text always wins: saving clears any old auto webinar selection so nothing overwrites it.
  const fields = { banner_headline: s.banner_headline, banner_text: s.banner_text, banner_cta_label: s.banner_cta_label, banner_cta_url: s.banner_cta_url, banner_webinar_language: null };
  const fill = async (lang: Lang) => {
    const { data, error } = await supabase.from("webinar_settings").select("title, webinar_date, start_time").eq("id", rowId(lang)).single();
    if (error || !data) { toast.error("Could not load the webinar details."); return; }
    set({ banner_headline: data.title, banner_text: [webinarDateParts(data.webinar_date).label, webinarTime(data.start_time)].filter(Boolean).join(", "), banner_cta_label: "View details", banner_cta_url: lang === "Tamil" ? "/webinar?lang=tamil" : "/webinar", banner_webinar_language: null });
    toast.success(`${lang} webinar details filled in. Edit them freely, then press Save.`);
  };
  return (
    <Card title="Home page announcement" hint="Visitors who closed the old announcement will see it again after you save changes.">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-secondary p-3 text-sm sm:col-span-2"><p className="mr-auto text-muted-foreground">Optional: start from a webinar's title and date, then edit anything.</p><button type="button" className="h-9 rounded-lg border border-border bg-card px-3 font-medium" onClick={() => void fill("English")}>Fill with English webinar</button><button type="button" className="h-9 rounded-lg border border-border bg-card px-3 font-medium" onClick={() => void fill("Tamil")}>Fill with Tamil webinar</button></div>
        <label className="text-sm sm:col-span-2">Headline<input className={field} value={s.banner_headline} onChange={(e) => set({ banner_headline: e.target.value })} /></label>
        <label className="text-sm sm:col-span-2">Supporting text<input className={field} value={s.banner_text} onChange={(e) => set({ banner_text: e.target.value })} /></label>
        <label className="text-sm">Button label<input className={field} value={s.banner_cta_label} onChange={(e) => set({ banner_cta_label: e.target.value })} /></label>
        <label className="text-sm">Button goes to<select className={field} value={s.banner_cta_url} onChange={(e) => set({ banner_cta_url: e.target.value })}><option value="/webinar">English webinar page</option><option value="/webinar?lang=tamil">Tamil webinar page</option><option value="/webinar#apply">Webinar sign-up</option><option value="/#enroll">Enroll section (home page)</option></select></label>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
        <span className="mr-auto text-sm">Announcement is <b>{s.banner_enabled ? "on" : "off"}</b></span>
        <button className="h-10 rounded-lg border border-border px-4 text-sm" onClick={() => save({ ...fields, banner_enabled: !s.banner_enabled }, s.banner_enabled ? "Announcement turned off" : "Announcement turned on")}>{s.banner_enabled ? "Turn off" : "Turn on"}</button>
        <button className={btn} onClick={() => save(fields)}>Save</button>
      </div>
    </Card>
  );
}

type Price = { course: string; value: number; fee: number; reservation: number; balance_due_days: number; accepts_coupons: boolean };
function CommunicationCohortSection() {
  const { s, setS, save } = useSettings();
  const [saving, setSaving] = useState(false);
  if (!s) return null;
  const publish = async () => {
    const parsed = communicationCohortSchema.safeParse({ comm_cohort_month: s.comm_cohort_month, comm_cohort_start_date: s.comm_cohort_start_date || null });
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? "Check the cohort date."); return; }
    setSaving(true);
    try { await save(parsed.data, "Career Communication cohort published"); } finally { setSaving(false); }
  };
  return <Card title="Career Communication cohort">
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="text-sm">Cohort month<input className={field} type="month" value={s.comm_cohort_month} onChange={(e) => setS({ ...s, comm_cohort_month: e.target.value, comm_cohort_start_date: s.comm_cohort_start_date?.startsWith(e.target.value) ? s.comm_cohort_start_date : null })} /></label>
      <label className="text-sm">Start date (optional)<input className={field} type="date" value={s.comm_cohort_start_date ?? ""} onChange={(e) => setS({ ...s, comm_cohort_start_date: e.target.value || null, comm_cohort_month: e.target.value ? e.target.value.slice(0, 7) : s.comm_cohort_month })} /></label>
    </div>
    <div className="mt-4 flex justify-end"><Button variant="ink" disabled={saving} onClick={() => void publish()}>{saving ? "Saving…" : "Save cohort & publish"}</Button></div>
  </Card>;
}

export function PricingSection() {
  const queryClient = useQueryClient();
  const [rows, setRows] = useState<Price[]>([]);
  const load = async () => { const { data, error } = await supabase.from("course_pricing").select("*").order("course", { ascending: false }); if (error) toast.error(error.message); else setRows(data); };
  useEffect(() => { void load(); }, []);
  const save = async (r: Price) => {
    if (r.reservation > r.fee) { toast.error("Seat reservation can't be more than the fee."); return; }
    if (!confirm(`Publish new ${courseTitles[r.course as CourseKey]} prices? The site and checkout will use them straight away.`)) return;
    const { error } = await supabase.from("course_pricing").update({ value: r.value, fee: r.fee, reservation: r.reservation, balance_due_days: r.balance_due_days, accepts_coupons: r.accepts_coupons, updated_at: new Date().toISOString() }).eq("course", r.course).select("course").single();
    if (error) toast.error("The price could not be saved. Please sign in again and retry."); else {
      await queryClient.invalidateQueries({ queryKey: siteSettingsQuery.queryKey });
      toast.success("Prices published"); await load();
    }
  };
  return (
    <div className="space-y-4">
      <CommunicationCohortSection />
      {rows.map((r, i) => {
        const set = (p: Partial<Price>) => setRows(rows.map((x, j) => (j === i ? { ...x, ...p } : x)));
        const num = (k: keyof Price, label: string) => <label className="text-sm">{label}<input className={field} type="number" min={0} value={r[k] as number} onChange={(e) => set({ [k]: Number(e.target.value) })} /></label>;
        return (
          <Card key={r.course} title={courseTitles[r.course as CourseKey] ?? r.course} hint="Checkout and Razorpay always charge these saved prices.">
            <div className="grid gap-3 sm:grid-cols-4">{num("value", "Program value (₹, struck out)")}{num("fee", "Cohort fee (₹)")}{num("reservation", "Seat reservation (₹)")}{num("balance_due_days", "Balance due in (days)")}</div>
            <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
              <label className="mr-auto flex items-center gap-2 text-sm"><input type="checkbox" checked={r.accepts_coupons} onChange={(e) => set({ accepts_coupons: e.target.checked })} />Accepts webinar discount codes</label>
              <span className="text-sm text-muted-foreground">Balance after reservation: ₹{(r.fee - r.reservation).toLocaleString("en-IN")}</span>
              <button className={btn} onClick={() => save(r)}>Save &amp; publish</button>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
