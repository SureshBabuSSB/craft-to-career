import { createFileRoute } from "@tanstack/react-router";
import {
  FreeWebinarPage,
  freeWebinarHead,
  loadFreeWebinarSettings,
} from "@/components/webinar/FreeWebinarPage";

export const Route = createFileRoute("/webinar_/english")({
  staticData: { sitemap: false },
  head: () => freeWebinarHead(false, "/webinar"),
  loader: ({ context }) => loadFreeWebinarSettings(context.queryClient),
  component: EnglishFreeWebinarRoute,
});

function EnglishFreeWebinarRoute() {
  const { settings } = Route.useLoaderData();
  return <FreeWebinarPage initialSettings={settings} tamil={false} />;
}
