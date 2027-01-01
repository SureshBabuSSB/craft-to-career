import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Toaster } from "@/components/ui/sonner";
import { courseTitles, type CourseKey } from "@/data/course";
import { BannerSection, PricingSection, SeatsSection, WebinarSection } from "@/components/admin/SiteSections";
import { Button } from "@/components/ui/button";
import { AdminSkeleton } from "@/components/site/Skeletons";
import { WelcomeDeliveries } from "@/components/admin/WelcomeDeliveries";
import { Enrollments } from "@/components/admin/Enrollments";
import { WebinarEmails } from "@/components/admin/WebinarEmails";
import { PaidWebinarAdmin } from "@/components/admin/PaidWebinarAdmin";
import { PaymentsUpiAdmin } from "@/components/admin/PaymentsUpiAdmin";
import { CallInviteDialog } from "@/components/admin/CallInviteDialog";
import { CreatePaymentModal } from "@/components/admin/CreatePaymentModal";
import { DeleteTestButton, ShowTestToggle, TestEntryBadge } from "@/components/admin/TestEntryControls";
import { listCallInvitesAdmin } from "@/lib/private-invites.functions";
import type { AdminInviteSummary } from "@/lib/private-invites";
import { isTestLeadName } from "@/lib/test-lead";
import { CreditCard, Mail } from "lucide-react";

export const Route = createFileRoute("/admin")({
  validateSearch: (q: Record<string, unknown>): { paidTrack?: string; paidFilter?: string; paidPage?: number } => ({
    ...(typeof q["paidTrack"] === "string" ? { paidTrack: q["paidTrack"] } : {}),
    ...(typeof q["paidFilter"] === "string" ? { paidFilter: q["paidFilter"] } : {}),
    ...(typeof q["paidPage"] === "number" && Number.isFinite(q["paidPage"]) ? { paidPage: q["paidPage"] } : {}),
  }),
  staticData: { sitemap: false },
  ssr: false,
  head: () => ({
    meta: [
      { title: "Admin - Craft to Career" },
      { name: "description", content: "Manage Craft to Career enrollments, welcome email deliveries and webinar settings." },
      { property: "og:title", content: "Craft to Career Admin" },
      { property: "og:description", content: "Manage enrollments, welcome email deliveries and webinar settings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Admin,
});

const field = "h-10 w-full rounded-md border border-border bg-card px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";
const btn = "h-10 rounded-lg bg-ink px-4 text-sm font-medium text-ink-foreground hover:bg-ink-soft disabled:opacity-50";

function Admin() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!session) { setIsAdmin(null); return; }
    supabase.rpc("has_role", { _user_id: session.user.id, _role: "admin" }).then(({ data }) => setIsAdmin(!!data));
  }, [session]);

  return (
    <div className="min-h-screen bg-secondary/60 px-5 py-10">
      <div className="mx-auto max-w-4xl">
        <div className="flex items-center justify-between">
          <Link to="/" className="text-sm text-muted-foreground hover:text-foreground">← Back to site</Link>
          {session && <button onClick={() => supabase.auth.signOut()} className="text-sm text-muted-foreground hover:text-foreground">Sign out</button>}
        </div>
        <h1 className="mt-6 text-2xl font-semibold tracking-tight">Craft to Career admin</h1>
        {!ready ? <AdminSkeleton /> : !session ? <SignIn /> : isAdmin === null ? <AdminSkeleton />
          : !isAdmin ? <p className="mt-6 rounded-xl bg-card p-5">You're signed in as {session.user.email}, but this account doesn't have admin access.</p>
          : <Dashboard />}
      </div>
      <Toaster />
    </div>
  );
}

function SignIn() {
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) toast.error("Incorrect email or password.");
  };
  return (
    <form onSubmit={submit} className="mt-6 max-w-sm space-y-3 rounded-xl bg-card p-6">
      <p className="font-medium">Sign in</p>
      <input className={field} type="email" required autoComplete="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input className={field} type="password" required autoComplete="current-password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button disabled={busy} className={`${btn} w-full`}>{busy ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}

const tabs = [["coupons", "Discount codes"], ["webinar", "Webinar"], ["pricing", "Course pricing"], ["payments", "Payments & UPI"], ["seats", "Webinar seats"], ["webinar-emails", "Webinar emails"], ["paid-webinar", "Paid Webinar (₹99)"], ["banner", "Announcement"], ["calls", "1:1 call requests"], ["enrollments", "Enrollments"], ["welcome", "Welcome emails"]] as const;
function Dashboard() {
  const [tab, setTab] = useState<(typeof tabs)[number][0]>("coupons");
  return (
    <div className="mt-6">
      <div role="tablist" className="flex flex-wrap gap-1 rounded-xl bg-card p-1">
        {tabs.map(([k, l]) => <Button variant="ghost" key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`h-9 rounded-lg px-3 text-sm font-medium ${tab === k ? "bg-ink text-ink-foreground" : "text-muted-foreground hover:text-foreground"}`}>{l}</Button>)}
      </div>
      <div className="mt-4">
        {tab === "coupons" ? <Coupons /> : tab === "webinar" ? <WebinarSection /> : tab === "pricing" ? <PricingSection /> : tab === "payments" ? <PaymentsUpiAdmin /> : tab === "seats" ? <SeatsSection /> : tab === "webinar-emails" ? <WebinarEmails /> : tab === "paid-webinar" ? <PaidWebinarAdmin /> : tab === "calls" ? <CallRequests onOpenCouponsTab={() => setTab("coupons")} /> : tab === "enrollments" ? <Enrollments /> : tab === "welcome" ? <WelcomeDeliveries /> : <BannerSection />}
      </div>
    </div>
  );
}

type CallRow = { id: string; name: string; phone: string; background: string; created_at: string; email?: string | null; is_test?: boolean };
function invitePillStyle(status: AdminInviteSummary["effectiveStatus"]) {
  if (status === "pending") return "border-[#F97316]/40 bg-[#FFF7ED] text-[#111827]";
  if (status === "paid") return "border-[#111827]/25 bg-[#FAF7F2] text-[#111827]";
  return "border-[#EFEAE2] bg-[#FAF7F2] text-[#4B5563]";
}
function invitePillLabel(inv: AdminInviteSummary) {
  if (inv.effectiveStatus === "pending") return "Link Pending";
  if (inv.effectiveStatus === "paid") return inv.receipt_number ? `Paid · ${inv.receipt_number}` : "Paid";
  if (inv.effectiveStatus === "revoked") return "Revoked";
  return "Expired";
}
function CallRequests({ onOpenCouponsTab }: { onOpenCouponsTab: () => void }) {
  const [list, setList] = useState<CallRow[]>([]);
  const [showTest, setShowTest] = useState(false);
  const [inviteLead, setInviteLead] = useState<CallRow | null>(null);
  const [paymentLead, setPaymentLead] = useState<CallRow | null>(null);
  const [sentTo, setSentTo] = useState<Record<string, string>>({});
  const [invitesByLead, setInvitesByLead] = useState<Record<string, AdminInviteSummary>>({});
  const fetchInvites = useServerFn(listCallInvitesAdmin);
  const fetchInvitesRef = useRef(fetchInvites);
  fetchInvitesRef.current = fetchInvites;
  const loadCalls = useCallback(() => {
    let q = supabase.from("call_requests").select("*").order("created_at", { ascending: false });
    if (!showTest) q = q.eq("is_test" as never, false as never);
    q.then(({ data, error }) => { if (error) toast.error(error.message); else setList((data ?? []) as CallRow[]); });
    fetchInvitesRef.current({ data: { showTest } }).then((rows) => {
      const map: Record<string, AdminInviteSummary> = {};
      for (const inv of rows) {
        if (inv.call_request_id && !map[inv.call_request_id]) map[inv.call_request_id] = inv;
      }
      setInvitesByLead(map);
    }).catch(() => {});
  }, [showTest]);
  useEffect(() => { loadCalls(); }, [loadCalls]);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{list.length} call requests</p>
        <ShowTestToggle checked={showTest} onChange={setShowTest} />
      </div>
      {!list.length ? <p className="rounded-xl bg-card p-5 text-muted-foreground">No call requests yet.</p> : (
      <ul className="space-y-2">
        {list.map((r) => {
          const latestInvite = invitesByLead[r.id] ?? null;
          const isTestRow = Boolean(r.is_test) || isTestLeadName(r.name);
          return (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-card p-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold">{r.name}</p>
                  {isTestRow && <TestEntryBadge />}
                  {latestInvite && (
                    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${invitePillStyle(latestInvite.effectiveStatus)}`}>
                      {invitePillLabel(latestInvite)}
                    </span>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">
                  {r.background} · {new Date(r.created_at).toLocaleString("en-IN")}
                  {r.email ? ` · ${r.email}` : ""}
                </p>
                {sentTo[r.id] && (
                  <p className="mt-1 text-xs font-medium text-primary-strong">
                    15-min invite sent to {sentTo[r.id]}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a href={`https://wa.me/${r.phone.replace("+", "")}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center px-2 text-sm font-medium text-primary-strong underline">{r.phone}</a>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setInviteLead(r)}
                  className="min-h-[44px] shrink-0 gap-2 whitespace-nowrap rounded-lg px-3.5"
                >
                  <Mail strokeWidth={1.5} className="size-4" aria-hidden />
                  <span>{sentTo[r.id] ? "Resend Email" : "Send Email"}</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPaymentLead(r)}
                  className="min-h-[44px] shrink-0 gap-2 whitespace-nowrap rounded-lg px-3.5"
                >
                  <CreditCard strokeWidth={1.5} className="size-4" aria-hidden />
                  <span>Create Payment</span>
                </Button>
                {isTestRow && (
                  <DeleteTestButton kind="call_request" id={r.id} name={r.name} onDeleted={loadCalls} />
                )}
              </div>
            </li>
          );
        })}
      </ul>
      )}
      <CallInviteDialog
        lead={inviteLead}
        onClose={() => setInviteLead(null)}
        onSent={(callId, toEmail) => setSentTo((prev) => ({ ...prev, [callId]: toEmail }))}
      />
      <CreatePaymentModal
        lead={paymentLead}
        existingInvite={paymentLead ? (invitesByLead[paymentLead.id] ?? null) : null}
        onClose={() => setPaymentLead(null)}
        onOpenCouponsTab={onOpenCouponsTab}
        onInviteUpdated={(inv) => {
          if (inv.call_request_id) {
            setInvitesByLead((prev) => ({ ...prev, [inv.call_request_id!]: inv }));
          }
        }}
      />
    </div>
  );
}

type CouponPatch = { course?: CourseKey; active?: boolean; discount?: number; max_uses?: number | null; expires_at?: string | null };
type Coupon = { id: string; code: string; discount: number; course: string; active: boolean; expires_at: string | null; max_uses: number | null; used: number };
const toLocal = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");

function Coupons() {
  const [list, setList] = useState<Coupon[]>([]);
  const load = async () => {
    const [{ data: c, error }, { data: r }] = await Promise.all([
      supabase.from("coupons").select("*").order("created_at"),
      supabase.from("coupon_redemptions").select("coupon_id"),
    ]);
    if (error) { toast.error(error.message); return; }
    setList((c ?? []).map((x) => ({ ...x, used: (r ?? []).filter((y) => y.coupon_id === x.id).length })));
  };
  useEffect(() => { load(); }, []);
  const save = async (id: string, patch: CouponPatch) => {
    const { error } = await supabase.from("coupons").update(patch).eq("id", id);
    if (error) toast.error(error.message); else { toast.success("Saved"); load(); }
  };
  const remove = async (id: string) => {
    if (!confirm("Delete this code?")) return;
    const { error } = await supabase.from("coupons").delete().eq("id", id);
    if (error) toast.error(error.message); else load();
  };
  return (
    <div className="space-y-4">
      <NewCoupon onDone={load} />
      {list.map((c) => <CouponRow key={c.id} c={c} onSave={(p) => save(c.id, p)} onDelete={() => remove(c.id)} />)}
    </div>
  );
}

function expiryIn(hours: number) { return new Date(Date.now() + hours * 3600000).toISOString(); }

export function CouponRow({ c, onSave, onDelete }: { c: Coupon; onSave: (p: CouponPatch) => void; onDelete: () => void }) {
  const [course, setCourse] = useState<CourseKey>(c.course === "comm" ? "comm" : "uiux");
  const [discount, setDiscount] = useState(String(c.discount));
  const [maxUses, setMaxUses] = useState(c.max_uses ? String(c.max_uses) : "");
  const [expires, setExpires] = useState(toLocal(c.expires_at));
  const expired = c.expires_at && new Date(c.expires_at) < new Date();
  const status = !c.active ? "Off" : expired ? "Expired" : c.max_uses && c.used >= c.max_uses ? "Limit reached" : "Live";
  return (
    <div className="rounded-xl bg-card p-5">
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-mono text-lg font-semibold">{c.code}</span>
        <span className={`rounded px-2 py-0.5 text-xs font-medium ${status === "Live" ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>{status}</span>
        <span className="text-sm text-muted-foreground">{courseTitles[c.course as CourseKey]} · used {c.used}{c.max_uses ? ` of ${c.max_uses}` : ""}</span>
        <label className="ml-auto flex items-center gap-2 text-sm"><input type="checkbox" checked={c.active} onChange={(e) => onSave({ active: e.target.checked })} />On</label>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">Course<select aria-label="Course" className={field} value={course} onChange={(e) => setCourse(e.target.value === "comm" ? "comm" : "uiux")}><option value="uiux">{courseTitles.uiux}</option><option value="comm">{courseTitles.comm}</option></select></label>
        <label className="text-sm">Discount (₹)<input className={field} type="number" min={1} value={discount} onChange={(e) => setDiscount(e.target.value)} /></label>
        <label className="text-sm">First how many students (blank = no limit)<input className={field} type="number" min={1} value={maxUses} onChange={(e) => setMaxUses(e.target.value)} /></label>
        <label className="text-sm">Expires (blank = never)<input className={field} type="datetime-local" value={expires} onChange={(e) => setExpires(e.target.value)} /></label>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="h-9 rounded-md border border-border px-3 text-sm" onClick={() => setExpires(toLocal(expiryIn(24)))}>24 hours from now</button>
        <button className="h-9 rounded-md border border-border px-3 text-sm" onClick={() => setExpires(toLocal(expiryIn(48)))}>48 hours from now</button>
        <button className="ml-auto h-9 rounded-md px-3 text-sm text-destructive" onClick={onDelete}>Delete</button>
        <Button className={btn} onClick={() => onSave({ course, discount: Number(discount), max_uses: maxUses ? Number(maxUses) : null, expires_at: expires ? new Date(expires).toISOString() : null })}>Save</Button>
      </div>
    </div>
  );
}

export function NewCoupon({ onDone }: { onDone: () => void }) {
  const [code, setCode] = useState(""); const [discount, setDiscount] = useState("1000");
  const [course, setCourse] = useState<CourseKey>("uiux");
  const add = async (e: FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from("coupons").insert({ code: code.trim().toUpperCase(), discount: Number(discount), course, max_uses: 10, expires_at: expiryIn(48) });
    if (error) toast.error(error.message.includes("duplicate") ? "That code already exists." : error.message); else { setCode(""); onDone(); }
  };
  return (
    <form onSubmit={add} className="flex flex-wrap items-end gap-3 rounded-xl border border-dashed border-border bg-card p-5">
      <label className="text-sm">New code<input className={`${field} uppercase`} required value={code} onChange={(e) => setCode(e.target.value)} placeholder="DESIGNCTC03" /></label>
      <label className="text-sm">Course<select aria-label="Course" className={field} value={course} onChange={(e) => setCourse(e.target.value === "comm" ? "comm" : "uiux")}><option value="uiux">{courseTitles.uiux}</option><option value="comm">{courseTitles.comm}</option></select></label>
      <label className="text-sm">Discount (₹)<input className={field} type="number" min={1} required value={discount} onChange={(e) => setDiscount(e.target.value)} /></label>
      <Button type="submit" className={btn}>Add code</Button>
      <p className="w-full text-xs text-muted-foreground">New codes start with a 10-student limit and a 48-hour expiry - change them below after adding.</p>
    </form>
  );
}
