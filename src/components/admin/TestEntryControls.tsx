import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { deleteTestRecordAdmin, type TestRecordKind } from "@/lib/admin-test-cleanup.functions";

export function TestEntryBadge() {
  return (
    <span className="inline-flex items-center rounded-md border border-[#EFEAE2] bg-[#FAF7F2] px-2 py-0.5 text-xs font-semibold text-[#4B5563]">
      TEST
    </span>
  );
}

export function ShowTestToggle({
  checked,
  onChange,
  label = "Show test entries",
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#EFEAE2] bg-[#FFFFFF] px-3 py-2 text-sm font-normal text-[#111827] shadow-none transition-colors hover:bg-[#FAF7F2]"
    >
      <span
        aria-hidden
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
          checked ? "border-[#F97316] bg-[#F97316]" : "border-[#EFEAE2] bg-[#FAF7F2]"
        }`}
      >
        <span
          className={`inline-block size-3.5 rounded-full transition-transform ${
            checked ? "translate-x-4 bg-[#111827]" : "translate-x-1 bg-[#4B5563]"
          }`}
        />
      </span>
      <span>{label}</span>
    </button>
  );
}

export function DeleteTestButton({
  kind,
  id,
  name,
  onDeleted,
  disabled = false,
}: {
  kind: TestRecordKind;
  id: string;
  name: string;
  onDeleted: () => void | Promise<void>;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const remove = useServerFn(deleteTestRecordAdmin);

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await remove({ data: { kind, id } });
      toast.success(`Removed test record for ${name}`);
      setOpen(false);
      await onDeleted();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Unable to delete test record.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        disabled={disabled || busy}
        onClick={() => setOpen(true)}
        className="min-h-[44px] gap-1.5 rounded-lg border-[#EFEAE2] bg-[#FFFFFF] text-[#111827] shadow-none hover:bg-[#FAF7F2]"
      >
        <Trash2 strokeWidth={1.5} className="size-4" aria-hidden />
        <span>Delete</span>
      </Button>
      <Dialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
        <DialogContent className="border-[#EFEAE2] bg-[#FFFDF9] text-[#111827] shadow-none sm:max-w-md">
          <DialogTitle className="text-lg font-semibold text-[#111827]">Delete test entry</DialogTitle>
          <DialogDescription className="text-sm text-[#4B5563]">
            Permanently remove the synthetic test record for {name}? Only records marked as TEST can be deleted.
          </DialogDescription>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setOpen(false)}
              className="min-h-[44px] rounded-lg border-[#EFEAE2] bg-[#FFFFFF] text-[#111827] shadow-none hover:bg-[#FAF7F2]"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={busy}
              onClick={() => void confirmDelete()}
              className="min-h-[44px] rounded-lg bg-[#111827] text-[#FFFDF9] shadow-none hover:bg-[#1F2937]"
            >
              {busy ? "Deleting…" : "Confirm delete"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
