import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import type { SiteSettings } from "./site";

/** Always read the published settings: worker-local caches cannot be invalidated by admin saves. */
export const getSiteSettings = createServerFn({ method: "GET" }).handler(async (): Promise<SiteSettings> => {
  setResponseHeader("Cache-Control", "no-store");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("public_site_settings");
  if (error || !data) {
    console.error("public_site_settings failed", error);
    throw new Error("Published course settings are temporarily unavailable. Please try again.");
  }
  return data as unknown as SiteSettings;
});
