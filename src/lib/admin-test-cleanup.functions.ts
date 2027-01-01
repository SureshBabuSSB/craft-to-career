import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const testRecordKind = z.enum(["call_request", "private_invite", "enrollment", "webinar", "paid_webinar", "upi_submission"]);

export type TestRecordKind = z.infer<typeof testRecordKind>;

const tableForKind: Record<TestRecordKind, string> = {
  call_request: "call_requests",
  private_invite: "private_payment_invites",
  enrollment: "enrollments",
  webinar: "webinar_registrations",
  paid_webinar: "paid_webinar_registrations",
  upi_submission: "upi_payment_submissions",
};

/**
 * Role-checked admin cleanup: permanently deletes a single synthetic TEST row.
 * Guarded strictly by `is_test = true` so live visitor/customer records can never be removed.
 */
export const deleteTestRecordAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ kind: testRecordKind, id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<{ deleted: true; kind: TestRecordKind; id: string }> => {
    const [{ requireWelcomeAdmin }, { supabaseAdmin }] = await Promise.all([
      import("./welcome-admin.server"),
      import("@/integrations/supabase/client.server"),
    ]);
    await requireWelcomeAdmin(context.supabase, context.userId);

    const table = tableForKind[data.kind];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const adminClient = supabaseAdmin as any;

    if (data.kind === "webinar") {
      const { data: match, error: checkErr } = await adminClient
        .from(table)
        .select("id")
        .eq("id", data.id)
        .eq("is_test", true)
        .maybeSingle();
      if (checkErr) throw new Error("Unable to verify test record before deleting.");
      if (!match) throw new Error("Only TEST records can be deleted.");

      const { error: childErr } = await adminClient
        .from("webinar_update_emails")
        .delete()
        .eq("registration_id", data.id);
      if (childErr) throw new Error("Unable to clear webinar email history for test record.");
    }

    const { data: deleted, error } = await adminClient
      .from(table)
      .delete()
      .eq("id", data.id)
      .eq("is_test", true)
      .select("id")
      .maybeSingle();

    if (error) throw new Error(`Unable to delete test record: ${error.message}`);
    if (!deleted) throw new Error("Only TEST records can be deleted.");

    return { deleted: true, kind: data.kind, id: data.id };
  });
