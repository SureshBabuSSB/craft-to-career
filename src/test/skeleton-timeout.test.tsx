import { describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { SKELETON_TIMEOUT_MS, useWaitExpired } from "@/components/site/Skeletons";

describe("loading placeholder safety timeout", () => {
  it("stops waiting after 2500ms so visitors are never stuck on a placeholder", () => {
    vi.useFakeTimers();
    expect(SKELETON_TIMEOUT_MS).toBe(2500);
    const { result } = renderHook(() => useWaitExpired(true));
    act(() => { vi.advanceTimersByTime(2499); });
    expect(result.current).toBe(false);
    act(() => { vi.advanceTimersByTime(1); });
    expect(result.current).toBe(true);
    vi.useRealTimers();
  });
});
