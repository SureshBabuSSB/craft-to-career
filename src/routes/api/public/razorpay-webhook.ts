import { createFileRoute } from "@tanstack/react-router";
import { createHmac, timingSafeEqual } from "crypto";
import { isTestLeadName } from "@/lib/test-lead";

type LinkEntity = { id: string; amount_paid?: number; status?: string; reference_id?: string };
type RazorpayEvent = { event: string; payload?: { payment_link?: { entity: LinkEntity }; payment?: { entity: Record<string, unknown> } } };

export const Route = createFileRoute("/api/public/razorpay-webhook")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["RAZORPAY_WEBHOOK_SECRET"];
        if (!secret) return new Response("Webhook secret not configured", { status: 503 });
        const raw = await request.text();
        const sig = request.headers.get("x-razorpay-signature") ?? "";
        const expected = createHmac("sha256", secret).update(raw).digest("hex");
        if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return new Response("Invalid signature", { status: 401 });

        let evt: RazorpayEvent;
        try { evt = JSON.parse(raw) as RazorpayEvent; } catch { return new Response("Bad payload", { status: 400 }); }
        const handled = ["payment_link.paid", "payment_link.partially_paid", "payment.captured"];
        if (!handled.includes(evt.event)) return new Response("ignored");

        // ₹99 webinar tickets are confirmed on their own path and never reach the course CRM script.
        const noteType = (e?: Record<string, unknown>) => (e?.["notes"] as Record<string, unknown> | undefined)?.["type"];
        const webinarLink = evt.payload?.payment_link?.entity;
        if (webinarLink?.reference_id?.startsWith("PW-") || noteType(webinarLink as Record<string, unknown> | undefined) === "paid_webinar" || noteType(evt.payload?.payment?.entity) === "paid_webinar") {
          if (!webinarLink) return new Response("ignored");
          try {
            const { confirmPaid } = await import("@/lib/paid-webinar-pay.server");
            await confirmPaid({ linkId: webinarLink.id });
            return new Response("ok");
          } catch (e) {
            console.error("paid webinar confirmation failed", e);
            return new Response("Confirmation failed", { status: 500 });
          }
        }

        // Private 1:1 Mentorship invites are confirmed atomically against private_payment_invites.
        if (noteType(webinarLink as Record<string, unknown> | undefined) === "one_to_one_mentorship" || noteType(evt.payload?.payment?.entity) === "one_to_one_mentorship") {
          const paymentId = evt.payload?.payment?.entity?.["id"];
          if (!webinarLink || typeof paymentId !== "string" || (evt.event !== "payment_link.paid" && evt.event !== "payment_link.partially_paid")) {
            return new Response("ignored");
          }
          try {
            const { confirmAndFulfillPrivateInvite, markPrivateInviteCrmForwarded } = await import("@/lib/private-invites.server");
            const fulfilled = await confirmAndFulfillPrivateInvite({ linkId: webinarLink.id, paymentId });
            if (!fulfilled) return new Response("ignored");
            if (!fulfilled.shouldForwardCrm) return new Response("ok");

            const lnk = webinarLink as LinkEntity & { notes?: Record<string, unknown> };
            lnk.notes = { ...(lnk.notes ?? {}), ...fulfilled.legacyNotes };
            const pay = evt.payload?.payment?.entity;
            if (pay) pay["notes"] = { ...((pay["notes"] as Record<string, unknown>) ?? {}), ...fulfilled.legacyNotes };

            const crmUrl = process.env["RAZORPAY_CRM_WEBHOOK_URL"];
            const internal = process.env["CTC_WEBHOOK_INTERNAL_SECRET"] ?? "";
            if (!crmUrl) { console.error("RAZORPAY_CRM_WEBHOOK_URL not configured"); return new Response("CRM not configured", { status: 503 }); }
            const url = new URL(crmUrl);
            url.searchParams.set("secret", internal);
            const res = await fetch(url, {
              method: "POST",
              headers: { "Content-Type": "text/plain;charset=utf-8" },
              body: JSON.stringify({ ...evt, ctc: fulfilled.ctcPayload, ...(fulfilled.isTest ? { isTest: true } : {}), secret: internal, internal_secret: internal }),
              redirect: "follow",
            });
            if (!res.ok) {
              const text = await res.text();
              console.error(`1:1 CRM forward failed [${res.status}]: ${text.slice(0, 500)}`);
              return new Response("CRM forward failed", { status: 502 });
            }
            await markPrivateInviteCrmForwarded(fulfilled.inviteId);
            return new Response("ok", { status: 200 });
          } catch (e) {
            console.error("1:1 mentorship webhook confirmation failed", e);
            return new Response("Confirmation failed", { status: 500 });
          }
        }

        // Record the payment, update the enrollment and (after a reservation) send the 7-day balance link.
        const link = evt.payload?.payment_link?.entity;
        const paymentId = evt.payload?.payment?.entity?.["id"];
        let ctc: Record<string, unknown> | undefined;
        let welcomeFailed = false;
        if (link && typeof paymentId === "string" && (evt.event === "payment_link.paid" || evt.event === "payment_link.partially_paid")) {
          try {
            const { recordLinkPayment } = await import("@/lib/payments.server");
            const r = await recordLinkPayment(link.id, paymentId, (await import("@/lib/safe-values")).trustedOrigin(request.url), false);
            const { crmReceiptPayload, crmLegacyNotes } = await import("@/lib/receipt");
            if (r) {
              ctc = crmReceiptPayload(r, link.reference_id?.replace(/-B$/, "") ?? "");
              // The Apps Script reads the program name and amounts from the notes; add them so receipts are not blocked.
              const notes = crmLegacyNotes(r);
              const lnk = link as LinkEntity & { notes?: Record<string, unknown> };
              lnk.notes = { ...(lnk.notes ?? {}), ...notes };
              const pay = evt.payload?.payment?.entity;
              if (pay) pay["notes"] = { ...((pay["notes"] as Record<string, unknown>) ?? {}), ...notes };
              try {
                const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
                const { data: enrollment } = await supabaseAdmin.from('enrollments').select('id,course').or(`payment_link_id.eq.${link.id},balance_link_id.eq.${link.id}`).maybeSingle();
                if (enrollment) {
                  const { sendEnrollmentWelcome } = await import('@/lib/welcome-email.server');
                  await sendEnrollmentWelcome(enrollment.id, r, link.id, enrollment.id, enrollment.course);
                }
              } catch (e) {
                console.error('Welcome email failed', e);
                welcomeFailed = true;
              }
            }
          } catch (e) {
            console.error("recording payment failed", e);
            return new Response("Recording payment failed", { status: 500 });
          }
        }

        // Forward to the CRM Apps Script (receipt PDF, email, lead status). Apps Script can't read headers, so the shared secret travels in the body and URL.
        const crmUrl = process.env["RAZORPAY_CRM_WEBHOOK_URL"];
        const internal = process.env["CTC_WEBHOOK_INTERNAL_SECRET"] ?? "";
        if (!crmUrl) { console.error("RAZORPAY_CRM_WEBHOOK_URL not configured"); return new Response("CRM not configured", { status: 503 }); }
        const url = new URL(crmUrl);
        url.searchParams.set("secret", internal);
        const isTest = Boolean(ctc && isTestLeadName(String(ctc["studentName"] ?? ""))) || String(ctc?.["receiptNo"] ?? "").startsWith("CTC-TEST-");
        const res = await fetch(url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ ...evt, ...(ctc ? { ctc } : {}), ...(isTest ? { isTest: true } : {}), secret: internal, internal_secret: internal }), redirect: "follow" });
        if (!res.ok) {
          const text = await res.text();
          console.error(`CRM forward failed [${res.status}]: ${text.slice(0, 500)}`);
          return new Response("CRM forward failed", { status: 502 });
        }
        // Welcome failures are recorded on the delivery row and retried from admin; never ask Razorpay to redeliver, which would re-forward to the CRM.
        return new Response(welcomeFailed ? 'ok (welcome email needs admin retry)' : 'ok', { status: 200 });
      },
    },
  },
});
