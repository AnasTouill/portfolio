import Lenis from 'lenis';

let lenis: Lenis | null = null;
let locks = 0;

/** Smooth wheel scrolling (Lenis). Returns a cleanup function. Skipped for reduced motion. */
export function initSmoothScroll(reduced: boolean): () => void {
  if (reduced) return () => {};
  lenis = new Lenis({ lerp: 0.09, smoothWheel: true, wheelMultiplier: 1 });
  if (locks > 0) lenis.stop();
  let raf = 0;
  const loop = (time: number) => {
    lenis?.raf(time);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return () => {
    cancelAnimationFrame(raf);
    lenis?.destroy();
    lenis = null;
  };
}

export function scrollToId(id: string): void {
  const el = document.getElementById(id);
  if (!el) return;
  if (lenis) lenis.scrollTo(el, { offset: id === 'home' ? 0 : -56, duration: 1.5 });
  else el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export function scrollToTop(): void {
  if (lenis) lenis.scrollTo(0, { duration: 1.6 });
  else window.scrollTo({ top: 0, behavior: 'smooth' });
}

/** Counted lock (preloader, mobile menu, lightbox can overlap). */
export function lockScroll(lock: boolean): void {
  locks = Math.max(0, locks + (lock ? 1 : -1));
  const locked = locks > 0;
  document.documentElement.classList.toggle('scroll-locked', locked);
  if (lenis) {
    if (locked) lenis.stop();
    else lenis.start();
  }
}
