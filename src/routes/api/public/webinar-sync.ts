import { createFileRoute } from "@tanstack/react-router";
import { syncInput } from "@/lib/webinar.functions";

// Called with fetch keepalive so the sheet copy survives the redirect to WhatsApp. Needs the one-time token only the registrant holds.
export const Route = createFileRoute("/api/public/webinar-sync")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: unknown;
        try { body = await request.json(); } catch { return Response.json({ ok: false }, { status: 400 }); }
        const parsed = syncInput.safeParse(body);
        if (!parsed.success) return Response.json({ ok: false }, { status: 400 });
        const { syncWebinarLeadToSheet } = await import("@/lib/webinar-sync.server");
        return Response.json(await syncWebinarLeadToSheet(parsed.data));
      },
    },
  },
});
