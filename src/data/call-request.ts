import { z } from "zod";
import { MEET_LINK } from "@/lib/webinar-meet";

export const callBackgrounds = ["Student", "Working Designer", "Career Switcher"] as const;
export const callContactNumbers = {
  primary: "+91 7639568280",
  primaryDigits: "917639568280",
  alternate: "+91 9043892915",
  alternateDigits: "919043892915",
} as const;
const formulaStart = /^[=+\-@\t\r]/;

const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .email("Enter a valid email address")
  .max(160)
  .refine((v) => !formulaStart.test(v), "Please enter a valid email");

/** Shared server rules for "Book a 1:1 Call" requests (email optional for legacy clients). */
export const callRequestSchema = z.object({
  name: z.string().trim().min(2, "Please enter your full name").max(100).refine((v) => !formulaStart.test(v), "Please enter a valid name"),
  email: emailField.optional(),
  phone: z.string().trim().regex(/^\d{10}$/, "Enter a 10-digit WhatsApp number"),
  background: z.enum(callBackgrounds, { message: "Choose your current background" }),
});
export type CallRequest = z.infer<typeof callRequestSchema>;

/** Browser form rules: requires email alongside name, WhatsApp number, and background. */
export const callRequestFormSchema = callRequestSchema.extend({
  email: emailField,
});

/** Admin rules for sending a crafted 15-minute 1:1 call Google Meet invite email. */
export const callInviteSchema = z.object({
  callId: z.string().uuid(),
  name: z.string().trim().min(2, "Enter the lead's name").max(100),
  to: emailField,
  schedule: z.string().trim().min(2, "Enter the call date and time").max(120),
  meetLink: z.string().trim().regex(MEET_LINK, "Enter a valid Google Meet link (https://meet.google.com/xxx-xxxx-xxx)"),
  subject: z.string().trim().min(3, "Enter an email subject").max(150).refine((v) => !/[\r\n]/.test(v), "Subject must be a single line"),
  message: z.string().trim().min(10, "Enter a welcome message").max(2500),
});
export type CallInvite = z.infer<typeof callInviteSchema>;

/** Next CRM Lead ID after the highest existing "CTC-NNNN" in the sheet's Lead ID column. */
export function nextLeadId(existing: readonly string[]): string {
  const max = existing.reduce((m, v) => Math.max(m, Number(/^CTC-(\d+)$/.exec(v.trim())?.[1] ?? 0)), 0);
  return `CTC-${String(max + 1).padStart(4, "0")}`;
}

/** Leads tab row (columns A to P) for a "Book a 1:1 Call" request, matching the sheet's dropdown values. */
export function callLeadRow(req: CallRequest, leadId: string, submittedAt: string): string[] {
  const emailNote = req.email ? ` | Email: ${req.email}` : "";
  return [
    submittedAt,
    req.name,
    `+91${req.phone}`,
    "UI/UX + AI Design",
    "New",
    "Website",
    "",
    "",
    `[1:1 Call Request: ${submittedAt}] Background: ${req.background}${emailNote}`,
    leadId,
    "High",
    "Schedule Discussion",
    "",
    "",
    "",
    "Pending",
  ];
}

/** Default crafted welcome message for a 15-minute 1:1 mentoring call invite. */
export function defaultCallInviteMessage(name: string): string {
  const first = name.trim().split(/\s+/)[0] || "there";
  return [
    `Hi **${first}**,`,
    "",
    "Thank you for booking a **1:1 mentoring call** with **Craft to Career**! We are excited to connect with you.",
    "",
    "During our **15-minute session**, we will:",
    "- Understand your current background and **design career goals**",
    "- Walk through how our **UI/UX + AI Design program** works",
    "- Answer your questions and suggest your **best next step**",
    "",
    "Please join using the Google Meet link below **2 minutes early**. If you need to reschedule, just reply to this email or message us on **WhatsApp**.",
    "",
    "Looking forward to speaking with you!",
  ].join("\n");
}
