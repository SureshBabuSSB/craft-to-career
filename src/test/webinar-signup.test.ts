import { describe, expect, it } from "vitest";
import { webinar, profileOptions, webinarFaqsFor } from "@/data/webinar";

// These must match what the registration database accepts.
describe("webinar sign-up", () => {
  it("runs on a single date: 22 November 2026", () => {
    expect(webinar.sessions.map((s) => s.date)).toEqual(["2026-11-22"]);
  });
  it("has 30 seats in total", () => {
    expect(webinar.seatCap).toBe(30);
  });
  it("offers the four 'which best describes you' options", () => {
    expect([...profileOptions]).toEqual(["Student", "Working Professional", "Already working in UI/UX or Design", "Working in another field & exploring UI/UX"]);
  });
});

import { leadOrigin } from "@/data/webinar";
describe("sign-up source in the Google Sheet", () => {
  it("English ad link (?apply) is a Meta Webinar Ad in English", () => {
    expect(leadOrigin("?apply")).toEqual({ source: "Meta Webinar Ad", language: "English" });
  });
  it("Tamil ad link (?apply=tamil) is a Meta Webinar Ad in Tamil", () => {
    expect(leadOrigin("?apply=tamil")).toEqual({ source: "Meta Webinar Ad", language: "Tamil" });
  });
  it("a plain visit is Website", () => {
    expect(leadOrigin("").source).toBe("Website");
  });
});

import { whatsappFor } from "@/data/webinar";
describe("WhatsApp community after sign-up", () => {
  it("Tamil ad sign-ups go to the Tamil community", () => {
    expect(whatsappFor(leadOrigin("?apply=tamil"))).toBe("https://chat.whatsapp.com/Csr0k9BDMzmKw8Xs4xaNf5");
  });
  it("English ad sign-ups go to the original community", () => {
    expect(whatsappFor(leadOrigin("?apply"))).toBe("https://chat.whatsapp.com/F17A3ZKoxauCR4JItvUgfq");
  });
  it("uses the link saved on admin for each language", () => {
    const links = { English: "https://chat.whatsapp.com/NewEnglish1", Tamil: "https://chat.whatsapp.com/NewTamil2" };
    expect(whatsappFor(leadOrigin("?apply=tamil"), links)).toBe("https://chat.whatsapp.com/NewTamil2");
    expect(whatsappFor(leadOrigin("?apply"), links)).toBe("https://chat.whatsapp.com/NewEnglish1");
  });
  it("ignores a saved link that is not a WhatsApp invite", () => {
    expect(whatsappFor(leadOrigin("?apply"), { English: "https://evil.example/x" })).toBe("https://chat.whatsapp.com/F17A3ZKoxauCR4JItvUgfq");
  });
});

describe("webinar questions", () => {
  it("the seats answer follows the published seat count", () => {
    expect(webinarFaqsFor(40).find((f) => f.id === "seats")?.a).toContain("40 seats");
    expect(webinarFaqsFor(40)).toHaveLength(5);
  });
});
