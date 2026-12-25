import { describe, expect, it } from "vitest";
import { communicationCohortSchema, communicationCohortDisplay } from "@/data/cohort";

describe("Career Communication cohort settings", () => {
  it("allows December without inventing a start day", () => {
    expect(communicationCohortSchema.parse({ comm_cohort_month: "2026-12", comm_cohort_start_date: null })).toEqual({ comm_cohort_month: "2026-12", comm_cohort_start_date: null });
    expect(communicationCohortDisplay({ month: "2026-12", start_date: null })).toEqual({ month: "December", start: null });
  });
  it("reflects an edited month and exact start date", () => {
    const saved = communicationCohortSchema.parse({ comm_cohort_month: "2027-01", comm_cohort_start_date: "2027-01-09" });
    expect(communicationCohortDisplay({ month: saved.comm_cohort_month, start_date: saved.comm_cohort_start_date })).toEqual({ month: "January", start: "9 January 2027" });
  });
  it("rejects dates outside the selected cohort month", () => {
    expect(communicationCohortSchema.safeParse({ comm_cohort_month: "2026-12", comm_cohort_start_date: "2027-01-09" }).success).toBe(false);
  });
  it("rejects impossible calendar dates", () => {
    expect(communicationCohortSchema.safeParse({ comm_cohort_month: "2026-12", comm_cohort_start_date: "2026-12-32" }).success).toBe(false);
  });
});