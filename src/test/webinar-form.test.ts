import { describe, expect, it } from "vitest";
import { webinarFieldError, webinarFormErrors } from "@/lib/webinar-form";

describe("webinar field validation", () => {
  it("accepts two-character names", () => {
    expect(webinarFieldError("name", "Li")).toBe("");
  });
  it("accepts three-character names", () => {
    expect(webinarFieldError("name", "Ram")).toBe("");
  });
  it("blocks an empty name", () => {
    expect(webinarFieldError("name", "   ")).not.toBe("");
  });
  it("keeps formula-like names blocked", () => {
    expect(webinarFieldError("name", "=SUM(A1)")).not.toBe("");
  });
  it("requires exactly ten phone digits", () => {
    expect(webinarFieldError("phone", "98765 43210")).toBe("");
    expect(webinarFieldError("phone", "987654321")).not.toBe("");
    expect(webinarFieldError("phone", "98765432101")).not.toBe("");
  });
  it("reports missing fields independently", () => {
    const errors = webinarFormErrors({ name: "", phone: "", email: "", profile: "" });
    expect(errors.name).not.toBe("");
    expect(errors.phone).not.toBe("");
    expect(errors.profile).not.toBe("");
  });
});
describe("webinar email field", () => {
  it("accepts a normal address and rejects a broken one", () => {
    expect(webinarFieldError("email", "priya@gmail.com")).toBe("");
    expect(webinarFieldError("email", "priya@gmail")).not.toBe("");
    expect(webinarFieldError("email", "")).not.toBe("");
  });
});
