import { createFileRoute } from "@tanstack/react-router";
import { PaidWebinar, paidWebinarOptions } from "@/components/paid-webinar/PaidWebinar";
export const Route = createFileRoute("/webinar_/english/paid")({
  staticData: { sitemap: false },
  validateSearch: (q: Record<string, unknown>): { payment?: string } =>
    typeof q["payment"] === "string" ? { payment: q["payment"] } : {},
  loader: ({ context }) => context.queryClient.ensureQueryData(paidWebinarOptions("english")),
  head: () => ({
    meta: [
      { title: "Day 2 Live AI Workshop (English) — Sunday 11:00 AM IST • ₹99 | Craft to Career" },
      {
        name: "description",
        content:
          "Sunday 11:00 AM IST • ₹99 Hands-On Workshop in English: build an ATS-ready UX resume draft (~10 mins with AI), Design Storytelling & AI Portfolio structure live.",
      },
      {
        property: "og:title",
        content: "Day 2 Live AI Workshop (English) — Sunday 11:00 AM IST • ₹99",
      },
      {
        property: "og:description",
        content:
          "Sunday 11:00 AM IST • ₹99 Hands-On Workshop in English: build an ATS-ready UX resume draft and AI portfolio structure live.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  errorComponent: () => (
    <div className="p-10 text-center">
      Unable to load this webinar. Please refresh or try again shortly.
    </div>
  ),
  notFoundComponent: () => <div className="p-10">Webinar not found.</div>,
  component: EnglishPaid,
});
function EnglishPaid() {
  const { payment } = Route.useSearch();
  return <PaidWebinar track="english" {...(payment ? { paymentRef: payment } : {})} />;
}
