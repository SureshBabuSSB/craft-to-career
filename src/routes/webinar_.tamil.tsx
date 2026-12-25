import { createFileRoute, redirect } from "@tanstack/react-router";

// Clean share link for the Tamil webinar details page, without the sign-up popup.
export const Route = createFileRoute("/webinar_/tamil")({
  staticData: { sitemap: false },
  beforeLoad: () => {
    throw redirect({ to: "/webinar", search: { lang: "tamil" }, statusCode: 301 });
  },
});
