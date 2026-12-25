import { useEffect, useState, type CSSProperties } from "react";
import { useLocation } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

/** Soft light wave placeholder. Width/height accept any CSS length. */
export function ShimmerBlock({ w, h, r, className, style }: { w?: string; h?: string; r?: string; className?: string; style?: CSSProperties }) {
  return <span aria-hidden className={cn("shimmer block rounded-xl", className)} style={{ width: w, height: h, borderRadius: r, ...style }} />;
}

/** Live values may be slow; after this the page stops waiting and shows its defaults. */
export const SKELETON_TIMEOUT_MS = 2500;
export function useWaitExpired(waiting: boolean, ms = SKELETON_TIMEOUT_MS) {
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    if (!waiting) return;
    const t = setTimeout(() => setExpired(true), ms);
    return () => clearTimeout(t);
  }, [waiting, ms]);
  return expired;
}

const card = "rounded-2xl border border-border bg-card";

function NavShell() {
  return (
    <div className="sticky top-0 z-40 border-b border-border bg-background/90">
      <div className="container-page flex h-[72px] items-center justify-between">
        <ShimmerBlock w="150px" h="28px" r="8px" />
        <div className="hidden gap-6 md:flex">{[0, 1, 2, 3].map((i) => <ShimmerBlock key={i} w="80px" h="14px" r="6px" />)}</div>
        <ShimmerBlock w="120px" h="40px" r="10px" />
      </div>
    </div>
  );
}

function Lines({ widths, h = "14px" }: { widths: string[]; h?: string }) {
  return <div className="space-y-3">{widths.map((w, i) => <ShimmerBlock key={i} w={w} h={h} r="6px" />)}</div>;
}

function CardGrid({ n, cols, h }: { n: number; cols: string; h: string }) {
  return (
    <div className={cn("grid grid-cols-1 gap-5", cols)}>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className={cn(card, "p-6")} style={{ minHeight: h }}>
          <ShimmerBlock w="44px" h="44px" r="12px" />
          <div className="mt-5"><Lines widths={["70%", "95%", "60%"]} /></div>
        </div>
      ))}
    </div>
  );
}

function HomeSkeleton() {
  return (
    <>
      <section className="container-page grid grid-cols-1 items-center gap-10 py-14 md:grid-cols-2 md:py-20">
        <div>
          <ShimmerBlock w="180px" h="14px" r="6px" />
          <div className="mt-6"><Lines widths={["95%", "85%", "60%"]} h="44px" /></div>
          <div className="mt-6"><Lines widths={["90%", "75%"]} /></div>
          <div className="mt-8 flex gap-3"><ShimmerBlock w="150px" h="48px" /><ShimmerBlock w="150px" h="48px" /></div>
        </div>
        <ShimmerBlock className="aspect-[4/3] w-full" r="24px" />
      </section>
      <div className="container-page pb-12"><CardGrid n={4} cols="md:grid-cols-4" h="150px" /></div>
      <div className="container-page pb-16"><CardGrid n={3} cols="md:grid-cols-3" h="220px" /></div>
    </>
  );
}

function WebinarSkeleton() {
  return (
    <>
      <section className="container-page grid grid-cols-1 items-center gap-10 py-14 md:grid-cols-2 md:py-20">
        <div>
          <ShimmerBlock w="200px" h="30px" r="999px" />
          <div className="mt-6"><Lines widths={["95%", "80%", "55%"]} h="44px" /></div>
          <div className="mt-6"><Lines widths={["90%", "70%"]} /></div>
          <div className="mt-8 flex gap-3"><ShimmerBlock w="180px" h="52px" /><ShimmerBlock w="180px" h="52px" /></div>
        </div>
        <div className={cn(card, "p-6")}>
          <ShimmerBlock w="140px" h="14px" r="6px" />
          <div className="mt-5 grid grid-cols-2 gap-3"><ShimmerBlock h="72px" /><ShimmerBlock h="72px" /></div>
          <div className="mt-5"><Lines widths={["80%", "60%"]} /></div>
        </div>
      </section>
      <div className="container-page pb-16"><CardGrid n={4} cols="md:grid-cols-2 lg:grid-cols-4" h="200px" /></div>
    </>
  );
}

function CheckoutSkeleton() {
  return (
    <section className="container-page grid grid-cols-1 gap-8 py-12 md:grid-cols-2">
      <div className={cn(card, "p-6")}><Lines widths={["50%", "90%", "85%", "70%", "90%", "60%"]} /></div>
      <div className={cn(card, "p-6")}>
        <ShimmerBlock w="40%" h="22px" r="6px" />
        <div className="mt-6 space-y-4">{[0, 1, 2, 3].map((i) => <ShimmerBlock key={i} h="44px" r="8px" />)}</div>
        <ShimmerBlock className="mt-6" h="52px" />
      </div>
    </section>
  );
}

/** Settings cards for /admin while sign-in and access are checked. */
export function AdminSkeleton() {
  return (
    <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2" aria-busy="true" aria-label="Loading admin">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className={cn(card, "p-5")}>
          <ShimmerBlock w="45%" h="18px" r="6px" />
          <div className="mt-5 space-y-3"><ShimmerBlock h="40px" r="8px" /><ShimmerBlock h="40px" r="8px" /><ShimmerBlock w="40%" h="40px" r="8px" /></div>
        </div>
      ))}
    </div>
  );
}

function GenericSkeleton() {
  return (
    <div className="container-page py-14">
      <ShimmerBlock w="40%" h="36px" r="8px" />
      <div className="mt-4"><Lines widths={["70%"]} /></div>
      <div className="mt-10"><CardGrid n={3} cols="md:grid-cols-3" h="200px" /></div>
    </div>
  );
}

/** Shown while a page's details load during in-site navigation; picks the layout of the page being opened. */
export function RouteSkeleton() {
  const { pathname } = useLocation();
  const page = pathname === "/" ? <HomeSkeleton />
    : pathname.startsWith("/webinar") ? <WebinarSkeleton />
    : pathname.startsWith("/checkout") || pathname.startsWith("/receipt") ? <CheckoutSkeleton />
    : pathname.startsWith("/admin") ? <div className="mx-auto max-w-4xl px-5 py-10"><ShimmerBlock w="260px" h="30px" r="8px" /><AdminSkeleton /></div>
    : <GenericSkeleton />;
  return (
    <div className="min-h-screen bg-background" role="status" aria-label="Loading page">
      {!pathname.startsWith("/admin") && <NavShell />}
      {page}
    </div>
  );
}
