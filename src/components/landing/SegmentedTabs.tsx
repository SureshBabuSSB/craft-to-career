import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";

export function SegmentedTabs<T extends string>({ items, value, onChange, label, controls, className = "" }: { items: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void; label: string; controls?: string; className?: string }) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [ind, setInd] = useState({ left: 0, width: 0, ready: false });

  useLayoutEffect(() => {
    const update = () => {
      const el = refs.current[value];
      if (el) setInd({ left: el.offsetLeft, width: el.offsetWidth, ready: true });
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [value, items.length]);

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx: number | null = null;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % items.length;
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + items.length) % items.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = items.length - 1;
    if (nextIdx === null) return;
    e.preventDefault();
    const target = items[nextIdx]?.[0];
    if (!target) return;
    onChange(target);
    refs.current[target]?.focus();
  };

  return (
    <div role="tablist" aria-label={label} className={`relative flex max-w-full flex-wrap justify-center gap-1 rounded-xl bg-ink-soft p-1 sm:flex-nowrap sm:gap-0 ${className}`}>
      <span aria-hidden className={`hidden sm:block absolute inset-y-1 rounded-lg bg-primary transition-[left,width] duration-500 ease-[cubic-bezier(.65,0,.35,1)] ${ind.ready ? "" : "opacity-0"}`} style={{ left: ind.left, width: ind.width }} />
      {items.map(([id, l], idx) => {
        const active = value === id;
        return (
          <button
            key={id}
            ref={(el) => { refs.current[id] = el; }}
            type="button"
            role="tab"
            tabIndex={active ? 0 : -1}
            aria-selected={active}
            aria-controls={controls}
            onClick={() => onChange(id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={`relative z-10 min-h-[44px] whitespace-nowrap rounded-lg px-4 text-sm font-semibold transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:px-5 sm:text-[15px] ${active ? "max-sm:bg-primary text-primary-foreground" : "text-ink-foreground/75 hover:text-ink-foreground"}`}
          >
            {l}
          </button>
        );
      })}
    </div>
  );
}
