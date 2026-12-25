import { beforeEach, describe, it, expect, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  admin: vi.fn(),
  replies: [] as Array<{ data: unknown; error: unknown; count?: number }>,
}));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
vi.mock("@/lib/welcome-admin.server", () => ({ requireWelcomeAdmin: mocks.admin }));
import { readPublicPaid, readPaidAdmin } from "@/lib/paid-webinar.server";
const client = { from: mocks.from } as unknown as SupabaseClient<Database>;
const settings = {
  track: "tamil",
  status: "closed",
  ticket_price_paise: 9900,
  webinar_date_label: "",
  language_badge_label: "Live in Tamil",
  session_start: null,
  core_duration_label: "90 Mins",
  qa_label: "",
  seat_capacity: 30,
  paid_whatsapp_group_url: "https://chat.whatsapp.com/PrivatePaidInvite",
  sunday_followup_label: "",
};
beforeEach(() => {
  vi.clearAllMocks();
  mocks.replies.length = 0;
  mocks.admin.mockResolvedValue(undefined);
  mocks.from.mockImplementation(() => {
    const result = mocks.replies.shift();
    if (!result) throw new Error("Unexpected database read");
    const chain: Record<string, unknown> = {};
    for (const m of ["select", "eq", "order", "range"]) chain[m] = vi.fn(() => chain);
    chain["single"] = () => Promise.resolve(result);
    chain["then"] = (resolve: (v: unknown) => unknown) => Promise.resolve(result).then(resolve);
    return chain;
  });
});
describe("paid webinar server boundaries", () => {
  it("public reads omit the private group even when the table contains it", async () => {
    mocks.replies.push({ data: settings, error: null }, { data: null, error: null, count: 2 });
    const value = await readPublicPaid("tamil");
    expect(value.seats_left).toBe(28);
    expect(value).not.toHaveProperty("paid_whatsapp_group_url");
    expect(mocks.from).toHaveBeenCalledWith("paid_webinar_registrations");
  });
  it("denies non-admin before reading settings or private attendees", async () => {
    mocks.admin.mockRejectedValue(new Error("Admin access required"));
    await expect(readPaidAdmin(client, "visitor", "tamil", 0, "all")).rejects.toThrow(
      "Admin access required",
    );
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("fails closed when verified seat counts cannot be read", async () => {
    mocks.replies.push(
      { data: settings, error: null },
      { data: null, error: new Error("Unavailable") },
    );
    await expect(readPublicPaid("tamil")).rejects.toThrow("Unable to load seat availability");
  });
  it("lists only the requested track through the authenticated admin client", async () => {
    mocks.replies.push(
      { data: settings, error: null },
      { data: [], error: null, count: 0 },
      { data: null, error: null, count: 0 },
    );
    const result = await readPaidAdmin(client, "admin", "tamil", 0, "waitlist");
    expect(mocks.admin).toHaveBeenCalledWith(client, "admin");
    expect(result.rows).toEqual([]);
    expect(result.settings.track).toBe("tamil");
    expect(result.total).toBe(0);
  });
});
