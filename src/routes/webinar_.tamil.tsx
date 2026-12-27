import { createFileRoute } from "@tanstack/react-router";
import {
  FreeWebinarPage,
  freeWebinarHead,
  loadFreeWebinarSettings,
} from "@/components/webinar/FreeWebinarPage";

export const Route = createFileRoute("/webinar_/tamil")({
  staticData: { sitemap: false },
  head: () => freeWebinarHead(true, "/webinar/tamil"),
  loader: ({ context }) => loadFreeWebinarSettings(context.queryClient),
  component: TamilFreeWebinarRoute,
});

function TamilFreeWebinarRoute() {
  const { settings } = Route.useLoaderData();
  return <FreeWebinarPage initialSettings={settings} tamil />;
}
