import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/styles.css?raw", async () => ({
  default: await (await import("node:fs/promises")).readFile(`${process.cwd()}/src/styles.css`, "utf8"),
}));
import {
  UTR_REGEX,
  buildUpiAdminNotificationEmail,
  buildUpiCrmPayload,
  buildUpiPaymentUri,
  canUseDirectUpi,
  canUseRazorpay,
  canonicalUpiPaymentId,
  matchesBankCredit,
  toPaymentProgramKey,
} from "@/lib/upi-payments";
import type { Receipt } from "@/lib/receipt";

// Stateful in-memory mock for Supabase Admin + Gmail + CRM fetch
const mockState = vi.hoisted(() => ({
  paymentMode: "direct_upi" as "razorpay" | "direct_upi" | "both",
  upiConfig: { upi_id: "craft@hdfcbank", payee_name: "Craft to Career", qr_image_url: "" },
  bankCredits: [] as Array<{ id: string; utr: string; amount_paise: number; received_at: string; source: string; matched_submission_id: string | null }>,
  submissions: [] as Array<{
    id: string;
    program_key: "uiux" | "communication" | "one_to_one";
    invite_id: string | null;
    enrollment_id: string | null;
    coupon_id: string | null;
    student_name: string;
    student_email: string;
    student_whatsapp: string;
    payment_kind: "full" | "reservation" | "partial";
    total_amount_paise: number | null;
    expected_amount_paise: number;
    utr: string;
    note: string | null;
    status: "pending_verification" | "approved" | "rejected";
    verification_method: "auto_hdfc_email" | "admin_manual" | null;
    receipt_number: string | null;
    is_test: boolean;
    welcome_sent_at: string | null;
    crm_forwarded_at: string | null;
    verified_at: string | null;
    rejected_reason: string | null;
    created_at: string;
  }>,
  seqNo: 10,
  gmailSentCount: 0,
  crmSentCount: 0,
  crmPayloads: [] as Record<string, unknown>[],
}));

vi.mock("@/integrations/supabase/client.server", () => {
  const from = (table: string) => {
    const chain = {
      _filters: [] as Array<{ col: string; val: unknown; isNull?: boolean }>,
      _insert: null as Record<string, unknown> | null,
      _update: null as Record<string, unknown> | null,
      _upsert: null as Record<string, unknown> | null,
      select() {
        return chain;
      },
      eq(col: string, val: unknown) {
        chain._filters.push({ col, val });
        return chain;
      },
      is(col: string, val: unknown) {
        chain._filters.push({ col, val, isNull: true });
        return chain;
      },
      async maybeSingle() {
        if (table === "payment_mode_settings") {
          const pk = chain._filters.find((f) => f.col === "program_key")?.val;
          return { data: { program_key: pk, payment_mode: mockState.paymentMode }, error: null };
        }
        if (table === "upi_config") {
          return { data: mockState.upiConfig, error: null };
        }
        if (table === "upi_bank_credits") {
          const match = mockState.bankCredits.find((c) =>
            chain._filters.every((f) => (c as Record<string, unknown>)[f.col] === f.val),
          );
          return { data: match ?? null, error: null };
        }
        if (table === "upi_payment_submissions") {
          if (chain._update) {
            const sub = mockState.submissions.find((s) =>
              chain._filters.every((f) =>
                f.isNull
                  ? (s as Record<string, unknown>)[f.col] === null
                  : (s as Record<string, unknown>)[f.col] === f.val,
              ),
            );
            if (!sub) return { data: null, error: null };
            Object.assign(sub, chain._update);
            return { data: { ...sub }, error: null };
          }
          const sub = mockState.submissions.find((s) =>
            chain._filters.every((f) => (s as Record<string, unknown>)[f.col] === f.val),
          );
          return { data: sub ?? null, error: null };
        }
        if (table === "private_payment_invites") {
          return { data: null, error: null };
        }
        return { data: null, error: null };
      },
      async single() {
        if (table === "upi_payment_submissions" && chain._insert) {
          const utr = String(chain._insert["utr"]);
          if (mockState.submissions.some((s) => s.utr === utr)) {
            return { data: null, error: { code: "23505", message: "duplicate key value violates unique constraint" } };
          }
          const id = `sub-${mockState.submissions.length + 1}`;
          const row = {
            id,
            program_key: chain._insert["program_key"] as "uiux",
            invite_id: (chain._insert["invite_id"] as string | null) ?? null,
            enrollment_id: null,
            coupon_id: (chain._insert["coupon_id"] as string | null) ?? null,
            student_name: String(chain._insert["student_name"]),
            student_email: String(chain._insert["student_email"]),
            student_whatsapp: String(chain._insert["student_whatsapp"]),
            payment_kind: chain._insert["payment_kind"] as "full",
            total_amount_paise: (chain._insert["total_amount_paise"] as number | null) ?? null,
            expected_amount_paise: Number(chain._insert["expected_amount_paise"]),
            utr,
            note: (chain._insert["note"] as string | null) ?? null,
            status: "pending_verification" as const,
            verification_method: null,
            receipt_number: null,
            is_test: Boolean(chain._insert["is_test"]) || /^\s*test(?:\s+|[_:\-]+|$)/i.test(String(chain._insert["student_name"])),
            welcome_sent_at: null,
            crm_forwarded_at: null,
            verified_at: null,
            rejected_reason: null,
            created_at: new Date().toISOString(),
          };
          mockState.submissions.push(row);
          return { data: row, error: null };
        }
        return { data: null, error: null };
      },
      insert(payload: Record<string, unknown>) {
        chain._insert = payload;
        return chain;
      },
      update(payload: Record<string, unknown>) {
        chain._update = payload;
        return chain;
      },
      async upsert(payload: Record<string, unknown>) {
        if (table === "upi_bank_credits") {
          const utr = String(payload["utr"]);
          if (!mockState.bankCredits.some((c) => c.utr === utr)) {
            mockState.bankCredits.push({
              id: `cred-${mockState.bankCredits.length + 1}`,
              utr,
              amount_paise: Number(payload["amount_paise"]),
              received_at: String(payload["received_at"]),
              source: String(payload["source"] ?? "hdfc_email"),
              matched_submission_id: null,
            });
          }
          return { data: null, error: null };
        }
        return { data: null, error: null };
      },
    };
    return chain;
  };

  return {
    supabaseAdmin: {
      from,
      async rpc(name: string, args: Record<string, unknown>) {
        if (name === "course_price") {
          return {
            data: [{ value: 14999, fee: 8999, reservation: 1500, balance_due_days: 7, accepts_coupons: true }],
            error: null,
          };
        }
        if (name === "approve_upi_submission") {
          const sub = mockState.submissions.find((s) => s.id === args["_submission_id"]);
          if (!sub) return { data: null, error: { message: "UPI submission not found" } };
          if (sub.status === "approved") {
            return {
              data: [
                {
                  transitioned: false,
                  submission_id: sub.id,
                  program_key: sub.program_key,
                  invite_id: sub.invite_id,
                  enrollment_id: sub.enrollment_id,
                  student_name: sub.student_name,
                  student_email: sub.student_email,
                  student_whatsapp: sub.student_whatsapp,
                  payment_kind: sub.payment_kind,
                  total_amount_paise: sub.total_amount_paise ?? sub.expected_amount_paise,
                  expected_amount_paise: sub.expected_amount_paise,
                  previous_paid_paise: 0,
                  total_paid_paise: sub.expected_amount_paise,
                  balance_paise: Math.max((sub.total_amount_paise ?? sub.expected_amount_paise) - sub.expected_amount_paise, 0),
                  utr: sub.utr,
                  status: sub.status,
                  verification_method: sub.verification_method,
                  receipt_number: sub.receipt_number,
                  is_test: sub.is_test,
                  verified_at: sub.verified_at,
                  created_at: sub.created_at,
                },
              ],
              error: null,
            };
          }
          const recNo = sub.is_test
            ? `CTC-TEST-270102-AB12${sub.payment_kind === "reservation" ? "-R" : "-F"}`
            : `CTC-WEB-2026-27-${String(++mockState.seqNo).padStart(3, "0")}${sub.payment_kind === "reservation" ? "-R" : "-F"}`;
          sub.status = "approved";
          sub.verification_method = args["_method"] as "auto_hdfc_email" | "admin_manual";
          sub.receipt_number = recNo;
          sub.verified_at = new Date().toISOString();
          return {
            data: [
              {
                transitioned: true,
                submission_id: sub.id,
                program_key: sub.program_key,
                invite_id: sub.invite_id,
                enrollment_id: sub.enrollment_id,
                student_name: sub.student_name,
                student_email: sub.student_email,
                student_whatsapp: sub.student_whatsapp,
                payment_kind: sub.payment_kind,
                total_amount_paise: sub.total_amount_paise ?? sub.expected_amount_paise,
                expected_amount_paise: sub.expected_amount_paise,
                previous_paid_paise: 0,
                total_paid_paise: sub.expected_amount_paise,
                balance_paise: Math.max((sub.total_amount_paise ?? sub.expected_amount_paise) - sub.expected_amount_paise, 0),
                utr: sub.utr,
                status: sub.status,
                verification_method: sub.verification_method,
                receipt_number: sub.receipt_number,
                is_test: sub.is_test,
                verified_at: sub.verified_at,
                created_at: sub.created_at,
              },
            ],
            error: null,
          };
        }
        return { data: null, error: null };
      },
    },
  };
});

vi.mock("@/lib/gmail.server", () => ({
  gmailHeaders: async () => ({ Authorization: "Bearer mock", "Content-Type": "application/json" }),
  sendGmail: async () => {
    mockState.gmailSentCount += 1;
    return "msg-mock-1";
  },
}));

vi.mock("@/lib/welcome-pdf.server", () => ({
  welcomeReceiptPdf: async () => new Uint8Array([37, 80, 68, 70]),
}));

import {
  approveAndFulfillUpiSubmission,
  recordBankCreditAndMatch,
  submitDirectUpiPayment,
} from "@/lib/upi-payments.server";

describe("Direct UPI helpers, out-of-order auto-match, idempotency & TEST exclusion", () => {
  beforeEach(() => {
    mockState.paymentMode = "direct_upi";
    mockState.bankCredits = [];
    mockState.submissions = [];
    mockState.seqNo = 10;
    mockState.gmailSentCount = 0;
    mockState.crmSentCount = 0;
    mockState.crmPayloads = [];
    process.env["RAZORPAY_CRM_WEBHOOK_URL"] = "https://script.google.com/macros/s/mock/exec";
    process.env["CTC_WEBHOOK_INTERNAL_SECRET"] = "secret-test";
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        mockState.crmSentCount += 1;
        if (init?.body) mockState.crmPayloads.push(JSON.parse(String(init.body)) as Record<string, unknown>);
        return new Response("ok", { status: 200 });
      }),
    );
  });

  it("verifies payment mode helpers, UPI URI, UTR regex, and canonical UPI_<utr> format", () => {
    expect(canUseDirectUpi("razorpay")).toBe(false);
    expect(canUseDirectUpi("direct_upi")).toBe(true);
    expect(canUseDirectUpi("both")).toBe(true);
    expect(canUseRazorpay("direct_upi")).toBe(false);
    expect(canUseRazorpay("both")).toBe(true);

    expect(toPaymentProgramKey("comm")).toBe("communication");
    expect(toPaymentProgramKey("one-to-one")).toBe("one_to_one");
    expect(canonicalUpiPaymentId("736816520799")).toBe("UPI_736816520799");
    expect(UTR_REGEX.test("736816520799")).toBe(true);
    expect(UTR_REGEX.test("73681652079")).toBe(false);

    const uri = buildUpiPaymentUri({ upiId: "craft@hdfcbank", payeeName: "Craft to Career", amountRupees: 8999 });
    expect(uri).toContain("upi://pay?");
    expect(uri).toContain("pa=craft%40hdfcbank");
    expect(uri).toContain("am=8999");
    expect(uri).toContain("cu=INR");
  });

  it("rejects Direct UPI submission when program mode is razorpay-only", async () => {
    mockState.paymentMode = "razorpay";
    const res = await submitDirectUpiPayment({
      programKey: "uiux",
      name: "Dhanush",
      email: "dhanush@example.com",
      phone: "9876543210",
      paymentOption: "full",
      utr: "736816520799",
    });
    expect(res).toEqual({ ok: false, error: "Direct UPI is not enabled for this program right now." });
    expect(mockState.submissions).toHaveLength(0);
  });

  it("supports out-of-order Match A: student submits UTR first -> bank credit arrives -> auto-approves once", async () => {
    const subRes = await submitDirectUpiPayment({
      programKey: "uiux",
      name: "Dhanush",
      email: "dhanush@example.com",
      phone: "9876543210",
      paymentOption: "full",
      utr: "736816520799",
    });
    expect(subRes.ok).toBe(true);
    if (subRes.ok) expect(subRes.status).toBe("pending_verification");
    // Admin alert email sent once when pending
    expect(mockState.gmailSentCount).toBe(1);

    const matchRes = await recordBankCreditAndMatch({
      utr: "736816520799",
      amountPaise: 899900,
      receivedAt: "2027-01-02T03:00:00Z",
      source: "hdfc_email",
    });
    expect(matchRes.matched).toBe(true);
    expect(matchRes.approved).toBe(true);
    expect(matchRes.receiptNumber).toBe("CTC-WEB-2026-27-011-F");
    expect(mockState.seqNo).toBe(11);
    // Welcome email + PDF sent once (+1 over initial admin alert) and CRM forwarded once
    expect(mockState.gmailSentCount).toBe(2);
    expect(mockState.crmSentCount).toBe(1);
    expect((mockState.crmPayloads[0]?.["ctc"] as Record<string, unknown>)?.["paymentId"]).toBe("UPI_736816520799");
  });

  it("supports out-of-order Match B: bank credit arrives first -> student submits UTR -> instant approve", async () => {
    const first = await recordBankCreditAndMatch({
      utr: "888899990000",
      amountPaise: 899900,
      receivedAt: "2027-01-02T03:00:00Z",
      source: "hdfc_email",
    });
    expect(first).toEqual({ recorded: true, matched: false, approved: false });

    const subRes = await submitDirectUpiPayment({
      programKey: "uiux",
      name: "Karthik",
      email: "karthik@example.com",
      phone: "9876501234",
      paymentOption: "full",
      utr: "888899990000",
    });
    expect(subRes.ok).toBe(true);
    if (subRes.ok) {
      expect(subRes.status).toBe("approved");
      if (subRes.status === "approved") expect(subRes.receiptNumber).toBe("CTC-WEB-2026-27-011-F");
    }
    expect(mockState.gmailSentCount).toBe(1);
    expect(mockState.crmSentCount).toBe(1);
  });

  it("blocks amount mismatch even when UTR matches exactly", async () => {
    expect(
      matchesBankCredit(
        { utr: "111122223333", expected_amount_paise: 899900, status: "pending_verification" },
        { utr: "111122223333", amount_paise: 150000 },
      ),
    ).toBe(false);

    await submitDirectUpiPayment({
      programKey: "uiux",
      name: "Naren",
      email: "naren@example.com",
      phone: "9876500001",
      paymentOption: "full",
      utr: "111122223333",
    });

    const wrongAmt = await recordBankCreditAndMatch({
      utr: "111122223333",
      amountPaise: 150000,
      receivedAt: "2027-01-02T03:05:00Z",
      source: "hdfc_email",
    });
    expect(wrongAmt).toEqual({ recorded: true, matched: false, approved: false });
    expect(mockState.submissions[0]?.status).toBe("pending_verification");
  });

  it("blocks duplicate UTR submissions and guarantees double-approval idempotency", async () => {
    const first = await submitDirectUpiPayment({
      programKey: "uiux",
      name: "Sridevi",
      email: "sridevi@example.com",
      phone: "9876500002",
      paymentOption: "full",
      utr: "444455556666",
    });
    expect(first.ok).toBe(true);

    const dup = await submitDirectUpiPayment({
      programKey: "uiux",
      name: "Other Student",
      email: "other@example.com",
      phone: "9876500003",
      paymentOption: "full",
      utr: "444455556666",
    });
    expect(dup.ok).toBe(false);
    if (!dup.ok) expect(dup.error).toMatch(/already been submitted/i);

    const subId = mockState.submissions[0]!.id;
    const approve1 = await approveAndFulfillUpiSubmission(subId, "admin_manual");
    const approve2 = await approveAndFulfillUpiSubmission(subId, "auto_hdfc_email");

    expect(approve1.transitioned).toBe(true);
    expect(approve2.transitioned).toBe(false);
    // Initial admin alert + 1 welcome email only
    expect(mockState.gmailSentCount).toBe(2);
    expect(mockState.crmSentCount).toBe(1);
    expect(mockState.seqNo).toBe(11);
  });

  it("skips enrollment_receipt_seq for TEST lead names and marks CRM payload isTest: true", async () => {
    await recordBankCreditAndMatch({
      utr: "999988887777",
      amountPaise: 899900,
      receivedAt: "2027-01-02T03:10:00Z",
      source: "hdfc_email",
    });

    const testSub = await submitDirectUpiPayment({
      programKey: "uiux",
      name: "TEST Suresh",
      email: "test-suresh@example.com",
      phone: "9999900009",
      paymentOption: "full",
      utr: "999988887777",
    });
    expect(testSub.ok).toBe(true);
    if (testSub.ok && testSub.status === "approved") {
      expect(testSub.receiptNumber).toMatch(/^CTC-TEST-/);
    }
    expect(mockState.seqNo).toBe(10);
    expect(mockState.crmPayloads[0]?.["isTest"]).toBe(true);

    const mail = buildUpiAdminNotificationEmail({
      studentName: "TEST Suresh",
      studentEmail: "test-suresh@example.com",
      studentWhatsapp: "+919999900009",
      programLabel: "UI/UX + AI Design",
      amountRupees: 8999,
      utr: "999988887777",
      submittedAt: "2 Jan 2027",
      isTest: true,
    });
    expect(mail.subject).toContain("[TEST]");
  });

  it("builds Version 7 Code.gs ctc payload with UPI_<utr> paymentId", () => {
    const sample: Receipt = {
      receiptNo: "CTC-WEB-2026-27-012-F",
      kind: "full",
      paidAt: "2027-01-02T03:15:00Z",
      name: "Ananya",
      email: "ananya@example.com",
      whatsapp: "+919876543210",
      paymentId: canonicalUpiPaymentId("736816520799"),
      reference: "CTC-1ON1-20270102-ABCDE",
      courseTitle: "1:1 Mentorship Program",
      total: 23999,
      previousPaid: 0,
      current: 23999,
      totalPaid: 23999,
      balance: 0,
      balanceLinkUrl: null,
      balanceDueAt: null,
    };
    const ctc = buildUpiCrmPayload(sample, "one_to_one", "inv-1");
    expect(ctc.courseTitle).toBe("1:1 Mentorship");
    expect(ctc.paymentId).toBe("UPI_736816520799");
    expect(ctc.currentPayment).toBe(23999);
    expect(ctc.paymentComplete).toBe(true);
    expect("isTest" in ctc).toBe(false);
  });
});
