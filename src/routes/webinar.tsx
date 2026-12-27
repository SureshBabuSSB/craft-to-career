import { createFileRoute } from "@tanstack/react-router";
import {
  FreeWebinarPage,
  freeWebinarHead,
  isTamilSearch,
  loadFreeWebinarSettings,
} from "@/components/webinar/FreeWebinarPage";

export const Route = createFileRoute("/webinar")({
  staticData: { sitemap: true },
  validateSearch: (q: Record<string, unknown>): { apply?: string; lang?: string } => ({
    ...(typeof q["apply"] === "string"
      ? { apply: q["apply"] }
      : q["apply"] !== undefined
        ? { apply: "" }
        : {}),
    ...(typeof q["lang"] === "string" ? { lang: q["lang"] } : {}),
  }),
  head: ({ match }: { match: { search: { apply?: string; lang?: string } } }) => {
    const tamil = isTamilSearch(match.search);
    return freeWebinarHead(tamil, tamil ? "/webinar?lang=tamil" : "/webinar");
  },
  loader: ({ context }) => loadFreeWebinarSettings(context.queryClient),
  component: WebinarRoute,
});

function WebinarRoute() {
  const { settings } = Route.useLoaderData();
  const tamil = isTamilSearch(Route.useSearch());
  return <FreeWebinarPage initialSettings={settings} tamil={tamil} />;
}
