import { useLayoutEffect, useRef, useState } from "react";

export function SegmentedTabs<T extends string>({ items, value, onChange, label, controls, className = "" }: { items: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void; label: string; controls?: string; className?: string }) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [ind, setInd] = useState({ left: 0, width: 0, ready: false });
  useLayoutEffect(() => {
    const update = () => { const el = refs.current[value]; if (el) setInd({ left: el.offsetLeft, width: el.offsetWidth, ready: true }); };
    update(); window.addEventListener("resize", update); return () => window.removeEventListener("resize", update);
  }, [value]);
  return (
    <div role="tablist" aria-label={label} className={`relative flex rounded-xl bg-ink-soft p-1 ${className}`}>
      <span aria-hidden className={`absolute inset-y-1 rounded-lg bg-primary shadow-soft transition-[left,width] duration-500 ease-[cubic-bezier(.65,0,.35,1)] ${ind.ready ? "" : "opacity-0"}`} style={{ left: ind.left, width: ind.width }} />
      {items.map(([id, l]) => (
        <button key={id} ref={(el) => { refs.current[id] = el; }} role="tab" aria-selected={value === id} aria-controls={controls} onClick={() => onChange(id)} className={`relative z-10 min-h-11 whitespace-nowrap rounded-lg px-4 text-sm font-medium transition-colors duration-500 sm:px-6 sm:text-[15px] ${value === id ? "text-primary-foreground" : "text-ink-foreground/75 hover:text-ink-foreground"}`}>{l}</button>
      ))}
    </div>
  );
}
