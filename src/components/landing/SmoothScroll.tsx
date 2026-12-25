import { useEffect } from "react";

export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0; let lenis: { raf: (t: number) => void; destroy: () => void; scrollTo: (t: number, o?: object) => void } | null = null;
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest?.('a[href^="#"]') as HTMLAnchorElement | null;
      if (e.defaultPrevented || !a || !lenis) return;
      const id = a.getAttribute("href")!;
      const el = id.length > 1 ? document.querySelector(id) : document.body;
      if (!el) return;
      e.preventDefault();
      // A plain number, so CSS scroll margins and padding are not added on top of the header offset.
      lenis.scrollTo(Math.max(window.scrollY + el.getBoundingClientRect().top - 96, 0));
      history.replaceState(null, "", id);
    };
    import("lenis").then(({ default: Lenis }) => {
      lenis = new Lenis({ duration: 1.15, easing: (t: number) => 1 - Math.pow(1 - t, 4), smoothWheel: true });
      const loop = (t: number) => { lenis?.raf(t); raf = requestAnimationFrame(loop); };
      raf = requestAnimationFrame(loop);
    });
    document.addEventListener("click", onClick);
    return () => { cancelAnimationFrame(raf); lenis?.destroy(); document.removeEventListener("click", onClick); };
  }, []);
  return null;
}
