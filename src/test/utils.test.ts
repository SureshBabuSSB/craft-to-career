import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

describe("class name utility", () => {
  it("returns a string even when class inputs include numbers", () => {
    const result: string = cn("px-2", 7, "px-4");
    expect(result).toBe("7 px-4");
    expect(typeof result).toBe("string");
  });
});