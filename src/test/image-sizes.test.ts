import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Every photo on the site must stay under 100 KB so pages load fast from ads.
const LIMIT = 100_000;
const IMAGE = /\.(jpe?g|png|webp|avif|gif)$/i;
const dir = join(process.cwd(), "src/assets");

describe("site images stay under 100 KB", () => {
  for (const name of readdirSync(dir)) {
    if (name.endsWith(".asset.json")) {
      const pointer = JSON.parse(readFileSync(join(dir, name), "utf8")) as { size: number; content_type: string };
      if (!pointer.content_type.startsWith("image/")) continue;
      it(`${name} is under 100 KB`, () => expect(pointer.size).toBeLessThanOrEqual(LIMIT));
    } else if (IMAGE.test(name)) {
      it(`${name} is under 100 KB`, () => expect(statSync(join(dir, name)).size).toBeLessThanOrEqual(LIMIT));
    }
  }
});
