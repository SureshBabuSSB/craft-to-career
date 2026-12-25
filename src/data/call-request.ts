import { z } from "zod";

export const callBackgrounds = ["Student", "Working Designer", "Career Switcher"] as const;
const formulaStart = /^[=+\-@\t\r]/;

/** Shared rules for "Book a 1:1 Call" requests (browser form and server). */
export const callRequestSchema = z.object({
  name: z.string().trim().min(2, "Please enter your full name").max(100).refine((v) => !formulaStart.test(v), "Please enter a valid name"),
  phone: z.string().trim().regex(/^\d{10}$/, "Enter a 10-digit WhatsApp number"),
  background: z.enum(callBackgrounds, { message: "Choose your current background" }),
});
export type CallRequest = z.infer<typeof callRequestSchema>;

/** Next CRM Lead ID after the highest existing "CTC-NNNN" in the sheet's Lead ID column. */
export function nextLeadId(existing: readonly string[]): string {
  const max = existing.reduce((m, v) => Math.max(m, Number(/^CTC-(\d+)$/.exec(v.trim())?.[1] ?? 0)), 0);
  return `CTC-${String(max + 1).padStart(4, "0")}`;
}

/** Leads tab row (columns A to P) for a "Book a 1:1 Call" request, matching the sheet's dropdown values. */
export function callLeadRow(req: CallRequest, leadId: string, submittedAt: string): string[] {
  return [submittedAt, req.name, `+91${req.phone}`, "UI/UX + AI Design", "New", "Website", "", "", `[1:1 Call Request: ${submittedAt}] Background: ${req.background}`, leadId, "High", "Schedule Discussion", "", "", "", "Pending"];
}
