import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { insert } = vi.hoisted(() => ({ insert: vi.fn().mockResolvedValue({ error: null }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ insert }) } }));
import { CouponRow, NewCoupon } from "@/routes/admin";

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("Course-specific discount management", () => {
  it.each(["uiux", "comm"])("creates a code only for %s", async (course) => {
    render(<NewCoupon onDone={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("New code"), { target: { value: "COURSETEST" } });
    fireEvent.change(screen.getByLabelText("Course"), { target: { value: course } });
    fireEvent.click(screen.getByRole("button", { name: "Add code" }));
    await waitFor(() => expect(insert).toHaveBeenCalledWith(expect.objectContaining({ code: "COURSETEST", course })));
  });

  it("saves a changed course on an existing code", () => {
    const save = vi.fn();
    render(<CouponRow c={{ id: "test", code: "COURSETEST", course: "uiux", discount: 1000, active: true, max_uses: null, expires_at: null, used: 0 }} onSave={save} onDelete={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Course"), { target: { value: "comm" } });
    fireEvent.click(screen.getByRole("button", { name: /^Save$/ }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ course: "comm" }));
  });
});