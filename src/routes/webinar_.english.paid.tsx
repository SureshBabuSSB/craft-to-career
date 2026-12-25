import { createFileRoute } from "@tanstack/react-router";
import { PaidWebinar, paidWebinarOptions } from "@/components/paid-webinar/PaidWebinar";
export const Route = createFileRoute("/webinar_/english/paid")({
  staticData: { sitemap: false },
  validateSearch: (q: Record<string, unknown>): { payment?: string } =>
    typeof q["payment"] === "string" ? { payment: q["payment"] } : {},
  loader: ({ context }) => context.queryClient.ensureQueryData(paidWebinarOptions("english")),
  head: () => ({
    meta: [
      { title: "English Paid Live Webinar | Craft to Career" },
      {
        name: "description",
        content:
          "A two day live webinar in English. Day 1 covers product thinking, human centric UX and design storytelling. Day 2 builds an ATS ready resume and a portfolio landing page live.",
      },
      { property: "og:title", content: "Design Better. Think Better. Live in English." },
      {
        property: "og:description",
        content:
          "Design better, think better and use AI smarter in 90 minutes across two live sessions.",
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
