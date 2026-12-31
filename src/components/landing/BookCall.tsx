import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { CheckCircle2, ChevronDown } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { callBackgrounds, callRequestFormSchema } from "@/data/call-request";
import { requestCall } from "@/lib/call.functions";
import { Cta } from "./Reveal";

const EVENT = "open-book-call";
export const openBookCall = () => window.dispatchEvent(new Event(EVENT));

export function BookCallCta({ children = "Book a Call", variant = "primary", arrow = true, className = "", onClick }: { children?: ReactNode; variant?: "primary" | "white"; arrow?: boolean; className?: string; onClick?: () => void }) {
  return <Cta href="#book-call" variant={variant} arrow={arrow} className={className} onClick={(e) => { e.preventDefault(); onClick?.(); openBookCall(); }}>{children}</Cta>;
}

const field = "mt-1.5 h-12 w-full rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-primary";

export function BookCallDialog() {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const onOpen = () => { setDone(false); setError(""); setOpen(true); };
    window.addEventListener(EVENT, onOpen);
    return () => window.removeEventListener(EVENT, onOpen);
  }, []);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const parsed = callRequestFormSchema.safeParse({
      name: f.get("name"),
      email: f.get("email"),
      phone: String(f.get("phone") ?? "").replace(/\D/g, ""),
      background: f.get("background"),
    });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Please check your details"); return; }
    setBusy(true); setError("");
    try {
      const r = await requestCall({ data: parsed.data });
      if (r.ok) setDone(true); else setError("Something went wrong. Please try again.");
    } catch { setError("Something went wrong. Please try again."); }
    setBusy(false);
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="w-[calc(100%-1.5rem)] max-w-[480px] rounded-3xl bg-card p-6 sm:rounded-3xl sm:p-8">
        {done ? (
          <div className="py-4 text-center">
            <CheckCircle2 className="mx-auto size-12 text-primary" />
            <DialogTitle className="mt-4 text-2xl font-semibold">Request received!</DialogTitle>
            <DialogDescription className="mt-2 text-base">Our team will reach you on WhatsApp and email to schedule your 15-minute 1:1 call.</DialogDescription>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <DialogTitle className="pr-8 text-2xl font-semibold">Book a 1:1 Call</DialogTitle>
            <DialogDescription className="mt-2 text-base">Talk to a mentor about the program and your goals.</DialogDescription>
            <div className="mt-6 space-y-4">
              <label className="block text-sm font-medium">Full Name<input name="name" autoComplete="name" maxLength={100} required className={field} /></label>
              <label className="block text-sm font-medium">Email Address<input name="email" type="email" inputMode="email" autoComplete="email" maxLength={160} placeholder="you@example.com" required className={field} /></label>
              <div>
                <label htmlFor="call-phone" className="block text-sm font-medium">WhatsApp Number</label>
                <div className="mt-1.5 flex h-12 w-full overflow-hidden rounded-lg border border-input bg-background focus-within:ring-2 focus-within:ring-primary">
                  <span className="flex shrink-0 items-center border-r border-input bg-secondary px-3 text-base">+91</span>
                  <input id="call-phone" name="phone" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} required className="h-full min-w-0 flex-1 bg-transparent px-3 text-base outline-none" />
                </div>
              </div>
              <div>
                <label htmlFor="call-background" className="block text-sm font-medium">Current Background</label>
                <div className="relative mt-1.5">
                  <select id="call-background" name="background" required defaultValue="" className="h-12 w-full appearance-none rounded-lg border border-input bg-background pl-3 pr-11 text-base outline-none focus-visible:ring-2 focus-visible:ring-primary"><option value="" disabled>Select one</option>{callBackgrounds.map((b) => <option key={b}>{b}</option>)}</select>
                  <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
                </div>
              </div>
            </div>
            {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
            <Button type="submit" disabled={busy} className="mt-6 h-12 w-full text-base">{busy ? "Sending..." : "Request My 1:1 Call"}</Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
