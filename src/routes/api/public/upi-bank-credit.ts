import { createFileRoute } from "@tanstack/react-router";
import { timingSafeEqual } from "crypto";
import { upiBankCreditPayloadSchema } from "@/lib/upi-payments";

function secretsEqual(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const Route = createFileRoute("/api/public/upi-bank-credit")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const expectedSecret = process.env["UPI_BANK_SYNC_SECRET"]?.trim();
        if (!expectedSecret) {
          return new Response("UPI bank sync secret not configured", { status: 503 });
        }

        const headerSecret =
          request.headers.get("x-upi-bank-secret")?.trim() ||
          request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim() ||
          "";

        if (!headerSecret || !secretsEqual(headerSecret, expectedSecret)) {
          return new Response("Unauthorized", { status: 401 });
        }

        let rawJson: unknown;
        try {
          rawJson = await request.json();
        } catch {
          return new Response("Invalid JSON payload", { status: 400 });
        }

        const parsed = upiBankCreditPayloadSchema.safeParse(rawJson);
        if (!parsed.success) {
          return Response.json(
            { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid payload" },
            { status: 400 },
          );
        }

        try {
          const { recordBankCreditAndMatch } = await import("@/lib/upi-payments.server");
          const result = await recordBankCreditAndMatch(parsed.data);
          return Response.json({ ok: true, ...result }, { status: 200 });
        } catch (e) {
          console.error("UPI bank credit sync failed", e);
          return new Response("Bank credit sync failed", { status: 500 });
        }
      },
    },
  },
});
