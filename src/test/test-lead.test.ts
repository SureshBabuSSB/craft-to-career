import { describe, expect, it } from "vitest";
import { buildTestRef, isTestLeadName } from "@/lib/test-lead";

describe("Universal TEST prefix helper", () => {
  it("matches case-insensitive TEST prefixes with whitespace or delimiter boundaries", () => {
    expect(isTestLeadName("Test")).toBe(true);
    expect(isTestLeadName("test")).toBe(true);
    expect(isTestLeadName("TEST Suresh")).toBe(true);
    expect(isTestLeadName("  test user")).toBe(true);
    expect(isTestLeadName("test_user")).toBe(true);
    expect(isTestLeadName("Test: Lead")).toBe(true);
    expect(isTestLeadName("test-123")).toBe(true);
  });

  it("does not match partial words or mid-string occurrences", () => {
    expect(isTestLeadName("Testy McTest")).toBe(false);
    expect(isTestLeadName("Pretest User")).toBe(false);
    expect(isTestLeadName("Suresh Test")).toBe(false);
    expect(isTestLeadName("Dhanush Kumar")).toBe(false);
    expect(isTestLeadName("")).toBe(false);
    expect(isTestLeadName(null)).toBe(false);
    expect(isTestLeadName(undefined)).toBe(false);
  });

  it("builds formatted non-sequential TEST reference codes", () => {
    const ref = buildTestRef("TEST-LEAD");
    expect(ref).toMatch(/^TEST-LEAD-\d{10}-[A-Z0-9]{4}$/);
    const defaultRef = buildTestRef();
    expect(defaultRef).toMatch(/^TEST-\d{10}-[A-Z0-9]{4}$/);
  });
});
