import { useEffect, useRef, useState, type ReactNode, type ElementType, type MouseEvent } from "react";
export function Reveal({ children, delay = 0, as: Tag = "div", className = "" }: { children: ReactNode; delay?: number; as?: ElementType; className?: string }) {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { setVisible(true); io.disconnect(); } }, { threshold: 0.15, rootMargin: "0px 0px -40px 0px" });
    io.observe(el); return () => io.disconnect();
  }, []);
  return <Tag ref={ref} className={`reveal ${visible ? "is-visible " : ""}${className}`} style={{ "--d": `${delay}ms` } as React.CSSProperties}>{children}</Tag>;
}
export function Portrait({ name, initials, photo, className = "", lazy }: { name: string; initials: string; photo: string; className?: string; lazy?: boolean }) {
  if (photo) return <img src={photo} alt={`Portrait of ${name}`} {...(lazy ? { loading: "lazy" as const, decoding: "async" as const } : {})} className={`h-full w-full object-cover object-top ${className}`} />;
  return (
    <div role="img" aria-label={`Portrait slot for ${name}`} className={`flex h-full w-full items-center justify-center bg-gradient-to-b from-ink-soft to-ink ${className}`}>
      <span className="text-7xl font-extrabold tracking-tight text-primary/80">{initials}</span>
    </div>
  );
}

import { ArrowRight } from "lucide-react";
type CtaVariant = "primary" | "white" | "dark" | "ghostDark";
const ctaStyles: Record<CtaVariant, string> = {
  primary: "bg-primary text-primary-foreground hover:bg-primary-strong",
  white: "bg-card text-foreground hover:bg-secondary",
  dark: "bg-ink text-ink-foreground hover:bg-ink-soft",
  ghostDark: "border border-ink-foreground/20 text-ink-foreground hover:bg-ink-foreground/10",
};
const chipStyles: Record<CtaVariant, string> = {
  primary: "bg-card text-foreground",
  white: "bg-ink text-ink-foreground",
  dark: "bg-card text-foreground",
  ghostDark: "bg-ink-foreground text-ink",
};
export function Cta({ href, children, variant = "primary", arrow, className = "", onClick, newTab }: { href: string; children: ReactNode; variant?: CtaVariant; arrow?: boolean; className?: string; onClick?: (e: MouseEvent<HTMLAnchorElement>) => void; newTab?: boolean }) {
  return (
    <a href={href} onClick={onClick} {...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})} className={`group/cta inline-flex min-h-12 items-center justify-center gap-3 rounded-lg px-5 text-[15px] font-medium transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${ctaStyles[variant]} ${className}`}>
      {children}
      {arrow && <span className={`relative flex size-6 items-center justify-center overflow-hidden rounded-[5px] ${chipStyles[variant]}`}><ArrowRight className="size-3.5 transition-transform duration-300 ease-out group-hover/cta:translate-x-6" aria-hidden /><ArrowRight className="absolute size-3.5 -translate-x-6 transition-transform duration-300 ease-out group-hover/cta:translate-x-0" aria-hidden /></span>}
    </a>
  );
}
export function Pill({ children }: { children: ReactNode }) {
  return <span className="inline-flex rounded-full bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground">{children}</span>;
}
