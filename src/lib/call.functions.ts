import { createServerFn } from "@tanstack/react-start";
import { callLeadRow, callRequestSchema, nextLeadId, type CallRequest } from "@/data/call-request";

/** Adds the request to the CRM sheet's Leads tab with the next Lead ID. */
async function addCallLead(req: CallRequest) {
  const { istTimestamp, sheets } = await import("./integrations.server");
  const ids = await sheets<{ values?: string[][] }>("/values/Leads!J2:J");
  const row = callLeadRow(req, nextLeadId((ids.values ?? []).map((r) => r[0] ?? "")), istTimestamp());
  await sheets("/values/Leads!A:P:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS", { method: "POST", body: { values: [row] } });
}

/** Saves a "Book a 1:1 Call" request; admins see it on /admin and it is added to the Leads tab. */
export const requestCall = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => callRequestSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("call_requests").insert({ name: data.name, phone: `+91${data.phone}`, background: data.background });
    if (error) { console.error("call request failed", error); return { ok: false }; }
    try { await addCallLead(data); } catch (e) { console.error("call lead sheet copy failed", e); }
    return { ok: true };
  });
