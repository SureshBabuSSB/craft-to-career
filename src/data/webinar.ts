// Editable webinar content. Dates must match the session dates the registration database accepts.
export const webinar = {
  topic: "UI/UX + AI Design",
  // The database enforces the same number.
  seatCap: 30,
  // Fallbacks only. The live links are managed per language on /admin.
  whatsappUrl: "https://chat.whatsapp.com/F17A3ZKoxauCR4JItvUgfq",
  // People who sign up from the Tamil ad link join this community instead.
  whatsappUrlTamil: "https://chat.whatsapp.com/Csr0k9BDMzmKw8Xs4xaNf5",
  // One webinar date. The database only accepts this date.
  sessions: [{ date: "2026-11-22", label: "22 November", day: "Sunday" }],
  // Fill these in once confirmed; they stay hidden while empty.
  platform: "",
  timing: "",
};

// Must match the options the registration database accepts.
export const profileOptions = ["Student", "Working Professional", "Already working in UI/UX or Design", "Working in another field & exploring UI/UX"] as const;

export type Testimonial = { quote: string; name: string; role?: string; photo?: string };
// Add real participant feedback here. The section stays hidden until at least one entry exists.
export const testimonials: Testimonial[] = [];

/** The questions the webinar page shows, in priority order. The seats answer follows the published seat count. */
export const webinarFaqsFor = (seatCap: number): { id: string; q: string; a: string }[] => [
  { id: "experience", q: "Do I need prior UI/UX design experience?", a: "No. The session is beginner-friendly, and designers with some experience will also find practical perspectives." },
  { id: "ai-tools", q: "Do I need to know how to use AI tools?", a: "No. We'll talk about where AI fits into UX work, so you don't need to have used any specific tool before." },
  { id: "joining", q: "Will I receive webinar joining details after registering?", a: "Yes. After registering with your WhatsApp number you'll be taken to our WhatsApp community, where session details and updates are shared." },
  { id: "seats", q: "How many seats are available?", a: `There are ${seatCap} seats in total, so everyone can take part in the conversation.` },
  { id: "covered", q: "What will be covered in the live session?", a: "Product thinking, AI assisted workflows, human centric UX and design storytelling, plus a live walkthrough of real portfolios and case studies, followed by open Q&A." },
];

// Where a sign-up came from, written to the Google Sheet. Source values must match the
// sheet's Source dropdown (Lists tab); the Tamil ad uses /webinar?apply=tamil.
export const leadSources = ["Meta Webinar Ad", "Website"] as const;
export const adLanguages = ["English", "Tamil"] as const;
export type LeadOrigin = { source: (typeof leadSources)[number]; language: (typeof adLanguages)[number] };

export function leadOrigin(search: string, referrer = "", userAgent = ""): LeadOrigin {
  const q = new URLSearchParams(search);
  const fromAd = q.has("apply") || q.has("fbclid") || q.has("utm_source") || /instagram|facebook/i.test(referrer + userAgent);
  const tamil = [q.get("apply"), q.get("lang")].some((v) => /^(ta|tamil)$/i.test(v ?? ""));
  return { source: fromAd || tamil ? "Meta Webinar Ad" : "Website", language: tamil ? "Tamil" : "English" };
}

/** Only real WhatsApp invite links are accepted (the database enforces the same rule). */
export const WHATSAPP_LINK = /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]+$/;
export type WhatsappLinks = Partial<Record<(typeof adLanguages)[number], string | null>>;

/** WhatsApp community a sign-up is sent to: the link saved on /admin for that language, else the built-in one. */
export function whatsappFor(o: LeadOrigin, links?: WhatsappLinks | null) {
  const saved = links?.[o.language];
  if (saved && WHATSAPP_LINK.test(saved)) return saved;
  return o.language === "Tamil" ? webinar.whatsappUrlTamil : webinar.whatsappUrl;
}
