import { describe, expect, it } from "vitest";
import { callLeadRow, callRequestSchema, nextLeadId } from "@/data/call-request";

describe("1:1 call request rules", () => {
  it("accepts a 10-digit WhatsApp number and a listed background", () => {
    expect(callRequestSchema.safeParse({ name: "Priya R", phone: "9876543210", background: "Career Switcher" }).success).toBe(true);
  });
  it("rejects short numbers and unknown backgrounds", () => {
    expect(callRequestSchema.safeParse({ name: "Priya R", phone: "98765", background: "Student" }).success).toBe(false);
    expect(callRequestSchema.safeParse({ name: "Priya R", phone: "9876543210", background: "Manager" }).success).toBe(false);
  });
});

describe("1:1 call requests in the Leads tab", () => {
  it("gives the next Lead ID after the highest one", () => {
    expect(nextLeadId(["CTC-0052", "CTC-0054", "", "CTC-0053"])).toBe("CTC-0055");
    expect(nextLeadId([])).toBe("CTC-0001");
  });
  it("fills status New, source Website and the WhatsApp number with +91", () => {
    const row = callLeadRow({ name: "Priya R", phone: "9876543210", background: "Student" }, "CTC-0055", "25/11/2026 10:00:00");
    expect(row[2]).toBe("+919876543210");
    expect(row[4]).toBe("New");
    expect(row[5]).toBe("Website");
    expect(row[9]).toBe("CTC-0055");
  });
});
