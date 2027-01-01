import { createFileRoute } from "@tanstack/react-router";
import { type CourseKey } from "@/data/course";
import { siteSettingsQuery } from "@/lib/site";
import {
  CheckoutPaymentResult,
  CohortCheckoutForm,
  rzpParams,
  type RzpParam,
} from "@/components/checkout/CohortCheckout";

export const Route = createFileRoute("/checkout")({
  staticData: { sitemap: false },
  validateSearch: (s: Record<string, unknown>): { course?: CourseKey } & Partial<Record<RzpParam, string>> => ({
    ...(s["course"] === "comm" || s["course"] === "uiux" ? { course: s["course"] } : {}),
    ...Object.fromEntries(rzpParams.filter((k) => typeof s[k] === "string").map((k) => [k, s[k] as string])),
  }),
  head: () => ({
    meta: [
      { title: "Reserve Your Seat - Craft to Career Checkout" },
      { name: "description", content: "Choose your Craft to Career program, apply your webinar code and reserve your cohort seat." },
      { property: "og:title", content: "Reserve Your Seat - Craft to Career" },
      { property: "og:description", content: "Reserve your Craft to Career cohort seat and pay the rest within 7 days." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loaderDeps: ({ search }) => ({
    paymentReturn: Boolean(
      search.razorpay_payment_link_status &&
        search.razorpay_payment_id &&
        search.razorpay_payment_link_id &&
        search.razorpay_signature,
    ),
  }),
  loader: ({ context, deps }) => (deps.paymentReturn ? null : context.queryClient.ensureQueryData(siteSettingsQuery)),
  component: Checkout,
});

function Checkout() {
  const search = Route.useSearch();
  if (
    search.razorpay_payment_link_status &&
    search.razorpay_payment_id &&
    search.razorpay_payment_link_id &&
    search.razorpay_signature
  ) {
    return (
      <CheckoutPaymentResult
        p={{
          linkId: search.razorpay_payment_link_id,
          paymentId: search.razorpay_payment_id,
          referenceId: search.razorpay_payment_link_reference_id ?? "",
          status: search.razorpay_payment_link_status,
          signature: search.razorpay_signature,
        }}
      />
    );
  }
  return <CohortCheckoutForm initialCourse={search.course} />;
}
