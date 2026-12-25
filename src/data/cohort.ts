import { z } from "zod";

export const communicationCohortSchema = z.object({
  comm_cohort_month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Choose a cohort month."),
  comm_cohort_start_date: z.string().nullable(),
}).superRefine((value, context) => {
  const date = value.comm_cohort_start_date;
  if (!date) return;
  const parsed = new Date(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Choose a valid start date.", path: ["comm_cohort_start_date"] });
  } else if (!date.startsWith(value.comm_cohort_month)) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Start date must be in the cohort month.", path: ["comm_cohort_start_date"] });
  }
});

export function communicationCohortDisplay(cohort?: { month: string; start_date: string | null }) {
  if (!cohort) return { month: "December", start: null };
  const format = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" });
  const month = format.format(new Date(`${cohort.month}-01T00:00:00Z`));
  const start = cohort.start_date ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${cohort.start_date}T00:00:00Z`)) : null;
  return { month, start };
}