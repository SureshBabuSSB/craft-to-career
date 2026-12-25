import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import type { Receipt } from "./receipt";
import { trustedOrigin } from "./safe-values";

const input = z.object({
  linkId: z.string().regex(/^plink_[A-Za-z0-9]+$/),
  paymentId: z.string().regex(/^pay_[A-Za-z0-9]+$/),
  referenceId: z.string().max(60),
  status: z.string().max(30),
  signature: z.string().regex(/^[a-f0-9]{64}$/),
});

type Result = { ok: true; receipt: Receipt } | { ok: false; error: string };

/** Called when Razorpay sends the student back. The redirect is signed by Razorpay, so only the real payer's return can show a receipt. */
export const confirmPayment = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => input.parse(d))
  .handler(async ({ data }): Promise<Result> => {
    const { recordLinkPayment, verifyLinkSignature } = await import("./payments.server");
    if (!verifyLinkSignature(data)) return { ok: false, error: "We couldn't verify this payment. If money was deducted, please contact us with your payment ID." };
    try {
      const receipt = await recordLinkPayment(data.linkId, data.paymentId, trustedOrigin(getRequest().url));
      if (!receipt) return { ok: false, error: "Your payment is still being confirmed. Please refresh in a minute." };
      return { ok: true, receipt };
    } catch (e) {
      console.error("confirmPayment failed", e);
      return { ok: false, error: "Your payment is still being confirmed. Please refresh in a minute." };
    }
  });
