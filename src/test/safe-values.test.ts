import { describe, expect, it } from "vitest";
import { sheetSafe, startsLikeFormula, trustedOrigin } from "@/lib/safe-values";

describe("payment return address", () => {
  it("keeps the main site", () => expect(trustedOrigin("https://crafttocareer.site/_serverFn/x")).toBe("https://crafttocareer.site"));
  it("replaces an unknown site with the main site", () => expect(trustedOrigin("https://evil.example/_serverFn/x")).toBe("https://crafttocareer.site"));
});

describe("spreadsheet-safe names", () => {
  it("neutralises a formula", () => expect(sheetSafe("=HYPERLINK(\"x\")")).toBe("'=HYPERLINK(\"x\")"));
  it("neutralises + - @ starts", () => expect(["+1", "-1", "@a"].map(sheetSafe)).toEqual(["'+1", "'-1", "'@a"]));
  it("leaves normal names alone", () => expect(sheetSafe("Naren S")).toBe("Naren S"));
});

describe("form names and emails", () => {
  it("rejects a name starting with =", () => expect(startsLikeFormula("=1+1")).toBe(true));
  it("accepts a normal email", () => expect(startsLikeFormula("naren@example.com")).toBe(false));
});
