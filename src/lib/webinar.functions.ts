import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { adLanguages, leadSources, profileOptions } from "@/data/webinar";
import { startsLikeFormula } from "./safe-values";

const input = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  name: z.string().trim().min(2).max(100).refine((v) => !startsLikeFormula(v)),
  phone: z.string().regex(/^\d{10}$/),
  profile: z.enum(profileOptions),
});

// "notify" is the Get Notified waitlist, used while a webinar is full or closed; it never takes a seat.
const registerInput = input.extend({ email: z.string().trim().toLowerCase().max(254).email(), source: z.enum(leadSources), language: z.enum(adLanguages), intent: z.enum(["register", "notify"]).optional() });

/** Saves a webinar sign-up (seat cap enforced in the database) together with where it came from, in one step.
 * Returns a one-time code that only this visitor holds; the sheet copy needs it. Repeat sign-ups get a code that matches nothing,
 * so the answer never reveals whether a number was already registered. */
export const registerWebinar = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => registerInput.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const token = crypto.randomUUID();
    const { data: result, error } = await supabaseAdmin.rpc(data.intent === "notify" ? "register_webinar_interest" : "register_webinar", {
      _date: data.date, _name: data.name, _phone: data.phone, _profile: data.profile, _source: data.source, _language: data.language, _sync_token: token, _email: data.email,
    });
    if (error) { console.error("register_webinar failed", error); return { result: "error" as const, token: null }; }
    return { result: (result ?? "error") as string, token: result === "ok" ? token : null };
  });

export const syncInput = z.object({ date: input.shape.date, phone: input.shape.phone, token: z.string().uuid() });

/** Copies a fresh sign-up to the CRM sheet, once. */
export const syncWebinarLead = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => syncInput.parse(d))
  .handler(async ({ data }) => {
    const { syncWebinarLeadToSheet } = await import("./webinar-sync.server");
    return syncWebinarLeadToSheet(data);
  });
