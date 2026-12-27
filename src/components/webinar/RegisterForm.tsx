import { useState } from "react";
import { Armchair, CalendarDays, CheckCircle2, ChevronDown } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { registerWebinar } from "@/lib/webinar.functions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { webinar, profileOptions, whatsappFor, type LeadOrigin } from "@/data/webinar";
import { useQuery } from "@tanstack/react-query";
import { siteSettingsQuery, webinarDateParts, webinarFor } from "@/lib/site";
import { webinarFieldError, webinarFormErrors, type WebinarField } from "@/lib/webinar-form";
import { ShimmerBlock } from "@/components/site/Skeletons";

const field =
  "h-12 w-full rounded-xl border border-border bg-card px-4 text-base outline-none transition placeholder:text-muted-foreground/60 focus:border-primary focus:ring-4 focus:ring-primary/15";
const messages: Record<string, string> = {
  invalid: "Please check your name, 10-digit WhatsApp number, email and selected option.",
  full: "Sorry, all seats have just been filled.",
  closed: "Registrations are closed right now.",
  open: "Seats just opened up again. Please register for this session.",
};

type Props = {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onPolicy: () => void;
  seatsLeft: number | null;
  loading?: boolean;
  closed: boolean;
  refresh: () => void;
  origin: LeadOrigin;
};

/** keepalive lets the request finish even after the page moves to WhatsApp. */
function sendSheetCopy(data: { date: string; phone: string; token: string }) {
  void fetch("/api/public/webinar-sync", {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  }).catch(() => undefined);
}

export function RegisterDialog({
  open,
  onOpenChange,
  onPolicy,
  seatsLeft,
  loading = false,
  closed,
  refresh,
  origin,
}: Props) {
  const { data: settings } = useQuery(siteSettingsQuery);
  const w = webinarFor(settings, origin.language === "Tamil");
  const date = w?.date ?? webinar.sessions[0]?.date ?? "";
  const session = { date, ...webinarDateParts(date) };
  const seatCap = w?.seat_cap ?? webinar.seatCap;
  const [form, setForm] = useState({ name: "", phone: "", email: "", profile: "" });
  const register = useServerFn(registerWebinar);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({ name: "", phone: "", email: "", profile: "" });
  const [done, setDone] = useState<false | "registered" | "notify">(false);
  const shortDate = session.short;
  const community = whatsappFor(origin, settings?.whatsapp);
  const digits = form.phone.replace(/\D/g, "");

  function changeField(key: WebinarField, value: string) {
    setForm((previous) => ({ ...previous, [key]: value }));
    setFieldErrors((previous) => ({
      ...previous,
      [key]: previous[key] ? webinarFieldError(key, value) : "",
    }));
    setError("");
  }

  function nextField(
    e: React.KeyboardEvent<HTMLInputElement>,
    key: WebinarField,
    next: WebinarField,
  ) {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const message = webinarFieldError(key, form[key]);
    setFieldErrors((previous) => ({ ...previous, [key]: message }));
    if (!message) document.getElementById(`w-${next}`)?.focus();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const errors = webinarFormErrors(form);
    setFieldErrors(errors);
    const firstInvalid = (["name", "phone", "email", "profile"] as const).find(
      (key) => errors[key],
    );
    if (firstInvalid) {
      document.getElementById(`w-${firstInvalid}`)?.focus();
      return;
    }
    setBusy(true);
    let data = "error";
    let token: string | null = null;
    const payload = {
      date: session.date,
      name: form.name.trim(),
      phone: digits,
      email: form.email.trim(),
      profile: form.profile as (typeof profileOptions)[number],
    };
    const notify = closed;
    try {
      ({ result: data, token } = await register({
        data: { ...payload, ...origin, intent: notify ? "notify" : "register" },
      }));
    } catch {
      data = "error";
    }
    setBusy(false);
    if (data === "ok" && notify) {
      // Waitlist: copy to the sheet, then let the visitor choose to join the community.
      if (token) sendSheetCopy({ date: payload.date, phone: payload.phone, token });
      setDone("notify");
    } else if (data === "ok") {
      // Sheet copy runs in the background; the visitor goes to WhatsApp after 3 seconds at most.
      if (token) sendSheetCopy({ date: payload.date, phone: payload.phone, token });
      setDone("registered");
      setTimeout(() => {
        window.location.href = community;
      }, 3000);
    } else setError(messages[data] ?? "Something went wrong. Please try again.");
    refresh();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-sm:top-auto max-sm:bottom-0 max-sm:max-h-[92dvh] max-sm:w-full max-sm:max-w-none max-sm:translate-y-0 max-sm:rounded-b-none max-sm:rounded-t-2xl max-sm:pb-[calc(1.25rem+env(safe-area-inset-bottom))] max-sm:overscroll-contain max-sm:data-[state=open]:slide-in-from-bottom max-sm:data-[state=open]:zoom-in-100 max-h-[96dvh] w-[calc(100%-1.5rem)] max-w-[620px] grid-cols-[minmax(0,1fr)] gap-0 overflow-x-hidden overflow-y-auto rounded-3xl border-border bg-card p-5 sm:rounded-3xl sm:p-10">
        {done === "notify" ? (
          <div role="status" className="space-y-3 py-4 text-center">
            <CheckCircle2 className="mx-auto size-12 text-primary" aria-hidden />
            <DialogTitle className="text-2xl font-semibold">You're on the list!</DialogTitle>
            <DialogDescription className="text-base">
              We'll message you first on WhatsApp when the next webinar date is announced.
            </DialogDescription>
            <a
              href={community}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-primary px-6 text-base font-semibold text-primary-foreground hover:bg-primary-strong"
            >
              Join WhatsApp Community
            </a>
          </div>
        ) : done ? (
          <div role="status" className="space-y-3 py-4 text-center">
            <CheckCircle2 className="mx-auto size-12 text-primary" aria-hidden />
            <DialogTitle className="text-2xl font-semibold">You're on the list!</DialogTitle>
            <DialogDescription className="text-base">
              Taking you to our WhatsApp community in 3 seconds for the session link and updates.
            </DialogDescription>
            <a
              href={community}
              className="mt-2 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-primary px-6 text-base font-semibold text-primary-foreground hover:bg-primary-strong"
            >
              Join WhatsApp Community
            </a>
          </div>
        ) : (
          <>
            <DialogTitle className="pr-6 text-[1.4rem] sm:text-[1.75rem] font-semibold leading-tight tracking-tight">
              {closed
                ? "Get Notified for the Next Webinar"
                : "Interested in joining the Craft to Career Webinar?"}
            </DialogTitle>
            <DialogDescription className="mt-1.5 text-[15px] sm:text-base">
              {closed ? (
                <>
                  Seats for this session are currently full. Drop your details below to get notified
                  first on WhatsApp when the next date is announced, or{" "}
                  <a
                    href={community}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-primary-strong underline underline-offset-2"
                  >
                    join our community now
                  </a>
                  .
                </>
              ) : (
                "Tell us your details to reserve your spot for the upcoming webinar."
              )}
            </DialogDescription>
            {!closed && (
              <div className="mt-4 grid grid-cols-2 divide-x divide-border rounded-xl border border-border bg-secondary text-[13px] min-[400px]:text-sm sm:text-[15px]">
                <p className="flex min-w-0 items-center gap-2 px-3 py-2.5 sm:px-4 sm:py-3">
                  <CalendarDays className="size-[18px] shrink-0 text-primary-strong" aria-hidden />
                  <span className="font-semibold">
                    {session.day}, {shortDate}
                  </span>
                </p>
                <p
                  className="flex min-w-0 items-center gap-2 px-3 py-2.5 sm:px-4 sm:py-3"
                  aria-label={
                    seatsLeft === null
                      ? `${seatCap} seats in total`
                      : `${seatsLeft} of ${seatCap} seats left`
                  }
                >
                  <Armchair className="size-[18px] shrink-0 text-primary-strong" aria-hidden />
                  <span>
                    {loading ? (
                      <ShimmerBlock
                        className="inline-block align-middle"
                        w="1.6em"
                        h="1em"
                        r="6px"
                      />
                    ) : (
                      <span className="value-in font-semibold">{seatsLeft ?? "-"}</span>
                    )}
                    <span className="text-muted-foreground">/{seatCap} seats left</span>
                  </span>
                </p>
              </div>
            )}
            {
              <form onSubmit={submit} noValidate className="mt-5 space-y-4 sm:mt-7 sm:space-y-5">
                <div>
                  <label htmlFor="w-name" className="mb-1.5 block text-sm font-semibold">
                    Full Name
                  </label>
                  <input
                    id="w-name"
                    className={field}
                    autoComplete="name"
                    enterKeyHint="next"
                    aria-invalid={Boolean(fieldErrors.name)}
                    aria-describedby={fieldErrors.name ? "w-name-error" : undefined}
                    onKeyDown={(e) => nextField(e, "name", "phone")}
                    placeholder="Your full name"
                    value={form.name}
                    onChange={(e) => changeField("name", e.target.value)}
                  />
                  {fieldErrors.name && (
                    <p id="w-name-error" role="alert" className="mt-1.5 text-sm text-destructive">
                      {fieldErrors.name}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="w-phone" className="mb-1.5 block text-sm font-semibold">
                    WhatsApp Number (+91)
                  </label>
                  <div className="flex h-12 overflow-hidden rounded-xl border border-border bg-card transition focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/15">
                    <span
                      className="flex items-center border-r border-border bg-secondary px-4 font-semibold"
                      aria-hidden
                    >
                      +91
                    </span>
                    <input
                      id="w-phone"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      enterKeyHint="next"
                      aria-invalid={Boolean(fieldErrors.phone)}
                      aria-describedby={fieldErrors.phone ? "w-phone-error" : undefined}
                      onKeyDown={(e) => nextField(e, "phone", "email")}
                      maxLength={11}
                      placeholder="98765 43210"
                      aria-label="WhatsApp number, 10 digits after +91"
                      className="min-w-0 flex-1 bg-transparent px-4 text-base outline-none placeholder:text-muted-foreground/60"
                      value={form.phone}
                      onChange={(e) => changeField("phone", e.target.value.replace(/[^\d ]/g, ""))}
                    />
                  </div>
                  {fieldErrors.phone && (
                    <p id="w-phone-error" role="alert" className="mt-1.5 text-sm text-destructive">
                      {fieldErrors.phone}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="w-email" className="mb-1.5 block text-sm font-semibold">
                    Email Address
                  </label>
                  <input
                    id="w-email"
                    type="email"
                    inputMode="email"
                    className={field}
                    autoComplete="email"
                    enterKeyHint="next"
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? "w-email-error" : undefined}
                    onKeyDown={(e) => nextField(e, "email", "profile")}
                    placeholder="you@example.com"
                    value={form.email}
                    onChange={(e) => changeField("email", e.target.value)}
                  />
                  {fieldErrors.email && (
                    <p id="w-email-error" role="alert" className="mt-1.5 text-sm text-destructive">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="w-profile" className="mb-1.5 block text-sm font-semibold">
                    Current Profession / Background
                  </label>
                  <div className="relative">
                    <select
                      id="w-profile"
                      aria-invalid={Boolean(fieldErrors.profile)}
                      aria-describedby={fieldErrors.profile ? "w-profile-error" : undefined}
                      className={`${field} appearance-none pr-10 ${form.profile ? "" : "text-muted-foreground/70"}`}
                      value={form.profile}
                      onChange={(e) => changeField("profile", e.target.value)}
                    >
                      <option value="" disabled>
                        Select an option
                      </option>
                      {profileOptions.map((o) => (
                        <option key={o} value={o} className="text-foreground">
                          {o}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-3.5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
                      aria-hidden
                    />
                  </div>
                  {fieldErrors.profile && (
                    <p
                      id="w-profile-error"
                      role="alert"
                      className="mt-1.5 text-sm text-destructive"
                    >
                      {fieldErrors.profile}
                    </p>
                  )}
                </div>
                {error && (
                  <p role="alert" className="text-sm text-destructive">
                    {error}
                  </p>
                )}
                <Button
                  type="submit"
                  disabled={busy}
                  className="min-h-[52px] w-full rounded-xl bg-primary text-base font-semibold text-primary-foreground shadow-[0_10px_24px_-10px_var(--primary)] transition hover:bg-primary-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60"
                >
                  {busy
                    ? closed
                      ? "Sending…"
                      : "Reserving…"
                    : closed
                      ? "Get Notified"
                      : "Reserve Free Seat"}
                </Button>
                <p className="text-center text-xs leading-relaxed text-muted-foreground">
                  {closed
                    ? "We'll use your details only to tell you about the next webinar."
                    : "Free to attend. We'll use your details only for this webinar and session updates."}{" "}
                  <Button
                    type="button"
                    variant="link"
                    onClick={onPolicy}
                    className="h-auto p-0 text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
                  >
                    Privacy Policy
                  </Button>
                </p>
              </form>
            }
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
