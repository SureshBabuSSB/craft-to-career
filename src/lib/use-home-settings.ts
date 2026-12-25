import { getRouteApi, useHydrated } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { siteSettingsQuery, type SiteSettings } from "./site";

const home = getRouteApi("/");

/** Home page settings: whatever the server had in time, then live data after hydration so first paint matches. */
export function useHomeSettings(): SiteSettings | undefined {
  const { settings } = home.useLoaderData();
  const hydrated = useHydrated();
  const q = useQuery(siteSettingsQuery);
  return hydrated ? (q.data ?? settings ?? undefined) : (settings ?? undefined);
}
