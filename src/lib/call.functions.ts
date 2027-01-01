import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { callInviteSchema, callLeadRow, callRequestSchema, nextLeadId, type CallRequest } from "@/data/call-request";
import { buildTestRef, isTestLeadName } from "./test-lead";

/** Adds the request to the CRM sheet's Leads tab with the next Lead ID and returns it. */
async function addCallLead(req: CallRequest, submittedAt: string): Promise<string> {
  const { sheets } = await import("./integrations.server");
  const ids = await sheets<{ values?: string[][] }>("/values/Leads!J2:J");
  const leadId = nextLeadId((ids.values ?? []).map((r) => r[0] ?? ""));
  const row = callLeadRow(req, leadId, submittedAt);
  await sheets("/values/Leads!A:P:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS", { method: "POST", body: { values: [row] } });
  return leadId;
}

/** Sends an internal Gmail alert so 1:1 call requests are never missed; failures only log. */
async function notifyCallRequest(input: { id: string; req: CallRequest; submittedAt: string; leadId?: string | undefined }) {
  const [{ gmailHeaders, sendGmail }, { emailMime }, { callNotifyRecipient, callRequestEmail }] = await Promise.all([
    import("./gmail.server"),
    import("./welcome-email"),
    import("./call-email"),
  ]);
  const to = callNotifyRecipient(process.env["CALL_NOTIFY_EMAIL"]);
  const mail = callRequestEmail({ req: input.req, submittedAt: input.submittedAt, leadId: input.leadId });
  const raw = emailMime({ to, ...mail, messageId: `call.${input.id}@crafttocareer.site` });
  await sendGmail(await gmailHeaders(), raw);
}

/** Saves a "Book a 1:1 Call" request; admins see it on /admin, it is added to the Leads tab, and an alert email is sent. */
export const requestCall = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => callRequestSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { istTimestamp } = await import("./integrations.server");
    const isTest = isTestLeadName(data.name);
    const { data: inserted, error } = await supabaseAdmin
      .from("call_requests")
      .insert({ name: data.name, email: data.email ?? null, phone: `+91${data.phone}`, background: data.background, is_test: isTest } as never)
      .select("id")
      .single();
    if (error) { console.error("call request failed", error); return { ok: false }; }
    const submittedAt = istTimestamp();
    let leadId: string | undefined;
    if (isTest) {
      leadId = buildTestRef("TEST-LEAD");
    } else {
      try { leadId = await addCallLead(data, submittedAt); } catch (e) { console.error("call lead sheet copy failed", e); }
    }
    try {
      await notifyCallRequest({ id: inserted?.id ?? crypto.randomUUID(), req: data, submittedAt, leadId });
    } catch (e) { console.error("call request email alert failed", e); }
    return { ok: true };
  });

/** Role-checked admin action: sends a crafted 15-minute Google Meet invite email to a 1:1 call lead. */
export const sendCallInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => callInviteSchema.parse(d))
  .handler(async ({ data, context }) => {
    const [{ requireWelcomeAdmin }, { gmailHeaders, sendGmail }, { emailMime }, { callInviteEmail }] = await Promise.all([
      import("./welcome-admin.server"),
      import("./gmail.server"),
      import("./welcome-email"),
      import("./call-email"),
    ]);
    await requireWelcomeAdmin(context.supabase, context.userId);
    const mail = callInviteEmail(data);
    const raw = emailMime({
      to: data.to,
      ...mail,
      messageId: `call-invite.${data.callId}.${Date.now()}@crafttocareer.site`,
    });
    const messageId = await sendGmail(await gmailHeaders(), raw);
    return { ok: true, messageId };
  });
