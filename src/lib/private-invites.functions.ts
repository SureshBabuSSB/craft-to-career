import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  createInviteSchema,
  revokeInviteSchema,
  startPrivateInviteCheckoutSchema,
  type AdminInviteSummary,
  type InviteCouponOption,
  type PublicInviteDto,
} from "./private-invites";
import type { Receipt } from "./receipt";
import { trustedOrigin } from "./safe-values";

export const listCallInvitesAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ showTest: z.boolean().optional().default(false) }).optional().default({ showTest: false }).parse(d),
  )
  .handler(async ({ data, context }): Promise<AdminInviteSummary[]> => {
    const { requireWelcomeAdmin } = await import("./welcome-admin.server");
    const { listInvitesAdmin } = await import("./private-invites.server");
    await requireWelcomeAdmin(context.supabase, context.userId);
    return listInvitesAdmin(data.showTest);
  });

export const listInviteCouponsAdminFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<InviteCouponOption[]> => {
    const { requireWelcomeAdmin } = await import("./welcome-admin.server");
    const { listInviteCouponsAdmin } = await import("./private-invites.server");
    await requireWelcomeAdmin(context.supabase, context.userId);
    return listInviteCouponsAdmin();
  });

export const createCallInviteAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => createInviteSchema.parse(d))
  .handler(async ({ data, context }): Promise<AdminInviteSummary> => {
    const { requireWelcomeAdmin } = await import("./welcome-admin.server");
    const { createPrivateInvite } = await import("./private-invites.server");
    await requireWelcomeAdmin(context.supabase, context.userId);
    return createPrivateInvite(data);
  });

export const revokeCallInviteAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => revokeInviteSchema.parse(d))
  .handler(async ({ data, context }): Promise<AdminInviteSummary> => {
    const { requireWelcomeAdmin } = await import("./welcome-admin.server");
    const { revokePrivateInvite } = await import("./private-invites.server");
    await requireWelcomeAdmin(context.supabase, context.userId);
    return revokePrivateInvite(data.inviteId);
  });

const tokenInput = z.object({ token: z.string().trim().min(12).max(80) });

export const getPublicInvite = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => tokenInput.parse(d))
  .handler(async ({ data }): Promise<PublicInviteDto | null> => {
    const { lookupPublicInvite } = await import("./private-invites.server");
    return lookupPublicInvite(data.token);
  });

export const startPrivateInviteCheckout = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => startPrivateInviteCheckoutSchema.parse(d))
  .handler(async ({ data }): Promise<{ ok: true; url: string } | { ok: false; error: string }> => {
    const { createInvitePaymentLink } = await import("./private-invites.server");
    return createInvitePaymentLink({
      ...data,
      origin: trustedOrigin(getRequest().url),
    });
  });

const confirmInput = z.object({
  linkId: z.string().regex(/^plink_[A-Za-z0-9]+$/),
  paymentId: z.string().regex(/^pay_[A-Za-z0-9]+$/),
  referenceId: z.string().max(60),
  status: z.string().max(30),
  signature: z.string().regex(/^[a-f0-9]{64}$/),
});

export const confirmPrivateInviteReturn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => confirmInput.parse(d))
  .handler(async ({ data }): Promise<{ ok: true; receipt: Receipt } | { ok: false; error: string }> => {
    const { verifyLinkSignature } = await import("./payments.server");
    const { confirmAndFulfillPrivateInvite } = await import("./private-invites.server");
    if (!verifyLinkSignature(data)) {
      return { ok: false, error: "We couldn't verify this payment. If money was deducted, please contact us with your payment ID." };
    }
    try {
      const res = await confirmAndFulfillPrivateInvite({ linkId: data.linkId, paymentId: data.paymentId });
      if (!res) return { ok: false, error: "Your payment is still being confirmed. Please refresh in a minute." };
      return { ok: true, receipt: res.receipt };
    } catch (e) {
      console.error("confirmPrivateInviteReturn failed", e);
      return { ok: false, error: "Your payment is still being confirmed. Please refresh in a minute." };
    }
  });
