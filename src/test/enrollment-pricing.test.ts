import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), insert: vi.fn(), createLink: vi.fn(), crm: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => ({ inputValidator: () => ({ handler: (handler: (input: unknown) => unknown) => handler }) }) }));
vi.mock("@tanstack/react-start/server", () => ({ getRequest: () => new Request("https://crafttocareer.site/checkout") }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  rpc: mocks.rpc,
  from: () => ({
    insert: mocks.insert,
    select: () => ({ ilike: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: "coupon-test" } }) }) }) }),
    update: () => ({ eq: async () => ({ error: null }) }),
  }),
} }));
vi.mock("@/lib/integrations.server", () => ({ postToAppsScript: mocks.crm, toWhatsapp: (phone: string) => `+91${phone}` }));
vi.mock("@/lib/payments.server", () => ({ createPaymentLink: mocks.createLink }));
import { startEnrollment } from "@/lib/enroll.functions";

describe("new enrollment uses saved prices", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("RAZORPAY_KEY_ID", "test-only-key");
    vi.stubEnv("RAZORPAY_KEY_SECRET", "test-only-secret");
    vi.stubEnv("APPS_SCRIPT_WEB_APP_URL", "https://example.com/test-only-crm");
    mocks.insert.mockReturnValue({ select: () => ({ single: async () => ({ data: { id: "test-enrollment" }, error: null }) }) });
    mocks.createLink.mockResolvedValue({ id: "plink_TEST", short_url: "https://example.com/test-only" });
    mocks.crm.mockResolvedValue(true);
  });
  afterEach(() => vi.unstubAllEnvs());

  it("saves the current UI/UX ₹9,999 fee and charges only ₹1,500", async () => {
    mocks.rpc.mockResolvedValue({ data: [{ value: 14999, fee: 9999, reservation: 1500, balance_due_days: 7, accepts_coupons: true }] });
    await startEnrollment({ data: { course: "uiux", name: "Test Student", email: "test@example.com", phone: "9876543210" } });
    expect(mocks.rpc).toHaveBeenCalledWith("course_price", { _course: "uiux" });
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ total: 9999, reservation: 1500 }));
    expect(mocks.createLink).toHaveBeenCalledWith(expect.objectContaining({ amount: 1500, notes: expect.objectContaining({ total_fee: "9999", balance: "8499" }) }));
    expect(mocks.crm).toHaveBeenCalledWith("https://example.com/test-only-crm", expect.objectContaining({ totalFee: 9999, payToday: 1500, balance: 8499 }));
  });

  it("saves the current Communication ₹14,999 fee and charges only ₹2,500", async () => {
    mocks.rpc.mockResolvedValue({ data: [{ value: 24999, fee: 14999, reservation: 2500, balance_due_days: 7, accepts_coupons: true }] });
    await startEnrollment({ data: { course: "comm", name: "Test Student", email: "test@example.com", phone: "9876543210" } });
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ total: 14999, reservation: 2500 }));
    expect(mocks.createLink).toHaveBeenCalledWith(expect.objectContaining({ amount: 2500, notes: expect.objectContaining({ total_fee: "14999", balance: "12499" }) }));
  });

  it("full payment option charges the whole discounted fee with no balance", async () => {
    mocks.rpc.mockImplementation(async (fn: string) => fn === "check_coupon" ? { data: [{ reason: "ok", discount: 4999 }] } : { data: [{ value: 24999, fee: 14999, reservation: 1500, balance_due_days: 7, accepts_coupons: true }] });
    await startEnrollment({ data: { course: "comm", name: "Test Student", email: "test@example.com", phone: "9876543210", code: "SAVE", paymentOption: "full" } as never });
    expect(mocks.createLink).toHaveBeenCalledWith(expect.objectContaining({ amount: 10000, notes: expect.objectContaining({ payment_kind: "full", balance: "0" }) }));
    expect(mocks.crm).toHaveBeenCalledWith("https://example.com/test-only-crm", expect.objectContaining({ totalFee: 10000, payToday: 10000, balance: 0 }));
  });
});
