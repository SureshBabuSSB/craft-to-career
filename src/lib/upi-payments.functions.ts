import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  paymentAdminSaveSchema,
  submitDirectUpiSchema,
  upiAdminFilterSchema,
  type PublicPaymentConfig,
  type UpiSubmissionStatus,
  type UpiVerificationMethod,
} from "./upi-payments";

export const getPublicPaymentConfigFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<PublicPaymentConfig> => {
    const { readPublicPaymentModesAndUpi } = await import("./upi-payments.server");
    return readPublicPaymentModesAndUpi();
  },
);

export const submitDirectUpiFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => submitDirectUpiSchema.parse(d))
  .handler(
    async ({
      data,
    }): Promise<
      | { ok: true; status: "approved"; submissionId: string; receiptNumber: string }
      | { ok: true; status: "pending_verification"; submissionId: string }
      | { ok: false; error: string }
    > => {
      const { submitDirectUpiPayment } = await import("./upi-payments.server");
      return submitDirectUpiPayment(data);
    },
  );

export const getUpiSubmissionStatusFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ submissionId: z.string().uuid() }).parse(d))
  .handler(
    async ({
      data,
    }): Promise<{
      status: UpiSubmissionStatus;
      verificationMethod: UpiVerificationMethod | null;
      receiptNumber: string | null;
    } | null> => {
      const { getPublicUpiSubmissionStatus } = await import("./upi-payments.server");
      return getPublicUpiSubmissionStatus(data.submissionId);
    },
  );

export const getPaymentAdminDataFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => upiAdminFilterSchema.parse(d))
  .handler(async ({ data, context }) => {
    const [{ requireWelcomeAdmin }, { readPaymentAdminData }] = await Promise.all([
      import("./welcome-admin.server"),
      import("./upi-payments.server"),
    ]);
    await requireWelcomeAdmin(context.supabase, context.userId);
    return readPaymentAdminData(data);
  });

export const savePaymentSettingsAdminFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => paymentAdminSaveSchema.parse(d))
  .handler(async ({ data, context }) => {
    const [{ requireWelcomeAdmin }, { savePaymentAdminSettings }] = await Promise.all([
      import("./welcome-admin.server"),
      import("./upi-payments.server"),
    ]);
    await requireWelcomeAdmin(context.supabase, context.userId);
    return savePaymentAdminSettings(data);
  });

export const approveUpiAdminFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ submissionId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const [{ requireWelcomeAdmin }, { approveAndFulfillUpiSubmission }] = await Promise.all([
      import("./welcome-admin.server"),
      import("./upi-payments.server"),
    ]);
    await requireWelcomeAdmin(context.supabase, context.userId);
    return approveAndFulfillUpiSubmission(data.submissionId, "admin_manual");
  });

export const rejectUpiAdminFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ submissionId: z.string().uuid(), reason: z.string().trim().max(240).optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const [{ requireWelcomeAdmin }, { rejectUpiSubmission }] = await Promise.all([
      import("./welcome-admin.server"),
      import("./upi-payments.server"),
    ]);
    await requireWelcomeAdmin(context.supabase, context.userId);
    return rejectUpiSubmission(data.submissionId, data.reason);
  });
