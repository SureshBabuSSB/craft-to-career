import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("matches all Free Day 1 and Paid Day 2 webinar routes", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    for (const [path, expectedId] of [
      ["/webinar", "/webinar"],
      ["/webinar/english", "/webinar_/english"],
      ["/webinar/tamil", "/webinar_/tamil"],
      ["/webinar/tamil/paid", "/webinar_/tamil_/paid"],
      ["/webinar/english/paid", "/webinar_/english_/paid"],
    ] as const) {
      const matches = router.matchRoutes(path);
      expect(matches).toHaveLength(2);
      expect(matches.at(-1)?.routeId).toBe(expectedId);
    }
  });
});
