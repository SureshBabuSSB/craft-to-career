import { describe, expect, it } from "vitest";
import { filterAnalyticsEvent } from "@/lib/analytics";

describe("Vercel Web Analytics URL filter", () => {
  it("skips internal admin and receipt preview pages", () => {
    expect(filterAnalyticsEvent({ type: "pageview", url: "https://crafttocareer.site/admin" })).toBeNull();
    expect(filterAnalyticsEvent({ type: "pageview", url: "https://crafttocareer.site/receipt-preview" })).toBeNull();
  });

  it("separates Tamil webinar views from English webinar while preserving UTM tags", () => {
    expect(
      filterAnalyticsEvent({
        type: "pageview",
        url: "https://crafttocareer.site/webinar?lang=tamil&utm_source=meta&fbclid=xyz123",
      }),
    ).toEqual({
      type: "pageview",
      url: "https://crafttocareer.site/webinar/tamil?utm_source=meta",
    });

    expect(
      filterAnalyticsEvent({
        type: "pageview",
        url: "https://crafttocareer.site/webinar?apply=tamil",
      }),
    ).toEqual({
      type: "pageview",
      url: "https://crafttocareer.site/webinar/tamil",
    });

    expect(
      filterAnalyticsEvent({
        type: "pageview",
        url: "https://crafttocareer.site/webinar",
      }),
    ).toEqual({
      type: "pageview",
      url: "https://crafttocareer.site/webinar",
    });
  });

  it("strips sensitive payment params from paid webinar and checkout URLs", () => {
    expect(
      filterAnalyticsEvent({
        type: "pageview",
        url: "https://crafttocareer.site/webinar/tamil/paid?payment=11111111-1111-4111-8111-111111111111",
      }),
    ).toEqual({
      type: "pageview",
      url: "https://crafttocareer.site/webinar/tamil/paid",
    });
  });
});
