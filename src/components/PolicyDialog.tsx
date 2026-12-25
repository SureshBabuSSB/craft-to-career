import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { policies } from "@/data/policies";

export type PolicyKey = keyof typeof policies;
export const policyTitle: Record<PolicyKey, string> = { terms: "Terms & Conditions", privacy: "Privacy Policy", refund: "Refund & Cancellation Policy" };

export function PolicyDialog({ policy, onClose }: { policy: PolicyKey | null; onClose: () => void }) {
  return (
    <Dialog open={!!policy} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        <DialogHeader><DialogTitle>{policy && policyTitle[policy]}</DialogTitle></DialogHeader>
        <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
          {policy && policies[policy].filter((p) => !/^(Back to|P R I|TERMS OF SERVICE|Craft to Career .*(Policy|Conditions))/.test(p)).map((p, i) => /^\d+\.\s/.test(p) && p.length < 90 ? <h3 key={i} className="pt-2 font-semibold text-foreground">{p}</h3> : <p key={i}>{p}</p>)}
        </div>
      </DialogContent>
    </Dialog>
  );
}
