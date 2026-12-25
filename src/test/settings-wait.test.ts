import { describe, expect, it } from "vitest";
import { SETTINGS_WAIT_MS, settingsWithin, type SiteSettings } from "@/lib/site";

const sample = { webinar: null, banner: null, pricing: null } as SiteSettings;

describe("home page settings wait", () => {
  it("never holds the first paint longer than 300 ms", async () => {
    expect(SETTINGS_WAIT_MS).toBe(300);
    const start = Date.now();
    const result = await settingsWithin(new Promise<SiteSettings>((r) => setTimeout(() => r(sample), 2000)));
    expect(result).toBeNull();
    expect(Date.now() - start).toBeLessThan(1000);
  });
  it("uses settings that arrive in time", async () => {
    expect(await settingsWithin(Promise.resolve(sample))).toBe(sample);
  });
  it("treats a failed lookup as not ready instead of breaking the page", async () => {
    expect(await settingsWithin(Promise.reject(new Error("down")))).toBeNull();
  });
});
