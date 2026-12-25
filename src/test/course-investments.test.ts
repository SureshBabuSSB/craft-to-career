import { describe, expect, it } from "vitest";
import { balanceAfterReservation, checkoutSummary, courseInvestments, feeAfterCoupon } from "@/data/course";

describe("Course investment terms", () => {
  it("uses the supplied UI/UX program value", () => expect(courseInvestments.uiux.value).toBe(14999));
  it("charges everyone ₹8,999 for UI/UX by default", () => expect(courseInvestments.uiux.fee).toBe(8999));
  it("gives webinar coupon holders UI/UX for ₹7,999", () => expect(feeAfterCoupon("uiux")).toBe(7999));
  it("reserves a UI/UX seat for ₹1,500", () => expect(courseInvestments.uiux.reservation).toBe(1500));
  it("leaves ₹6,499 after reservation with the coupon", () => expect(balanceAfterReservation("uiux", true)).toBe(6499));
  it("leaves ₹7,499 after reservation without the coupon", () => expect(balanceAfterReservation("uiux")).toBe(7499));
  it("requires the UI/UX balance within seven days", () => expect(courseInvestments.uiux.balanceDueDays).toBe(7));
  it("preserves the Career Communication program value", () => expect(courseInvestments.comm.value).toBe(17999));
  it("preserves the Career Communication cohort fee", () => expect(courseInvestments.comm.fee).toBe(9999));
  it("has no coupon for Career Communication", () => expect(feeAfterCoupon("comm")).toBe(9999));
  it("reserves a communication seat for ₹2,500", () => expect(courseInvestments.comm.reservation).toBe(2500));
  it("leaves ₹7,499 after the communication reservation", () => expect(balanceAfterReservation("comm")).toBe(7499));
  it("requires the communication balance within seven days", () => expect(courseInvestments.comm.balanceDueDays).toBe(7));
  it("checkout: UI/UX without coupon pays ₹1,500 today, ₹7,499 later", () => expect(checkoutSummary(courseInvestments.uiux)).toMatchObject({ total: 8999, payToday: 1500, balance: 7499 }));
  it("checkout: webinar coupon brings UI/UX to ₹7,999 with ₹6,499 later", () => expect(checkoutSummary(courseInvestments.uiux, 1000)).toMatchObject({ couponApplied: true, total: 7999, balance: 6499 }));
  it("checkout: DESIGNCTC02-style ₹2,000 code brings UI/UX to ₹6,999", () => expect(checkoutSummary(courseInvestments.uiux, 2000)).toMatchObject({ total: 6999, balance: 5499 }));
  it("checkout: no code gives no discount", () => expect(checkoutSummary(courseInvestments.uiux, 0).total).toBe(8999));
  it("checkout: a validated Career Communication code applies to that course", () => expect(checkoutSummary(courseInvestments.comm, 1000)).toMatchObject({ couponApplied: true, total: 8999, balance: 6499 }));
});
