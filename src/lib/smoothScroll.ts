import Lenis from 'lenis';
import { addTick, damp, ORDER } from './ticker';

let lenis: Lenis | null = null;
let locks = 0;

/**
 * Live scroll readout for animation code, refreshed once per frame before anything else runs.
 * `velocity` is in px/s (smoothed, signed); `progress` is 0..1 over the whole page.
 */
export const scrollState = { y: 0, velocity: 0, progress: 0 };

let removeTick: (() => void) | null = null;

function startScrollTick() {
  if (removeTick) return;
  let prev = window.scrollY;
  let max = 1;
  let frames = 0;
  removeTick = addTick((t, dt) => {
    lenis?.raf(t * 1000);
    const y = lenis ? lenis.animatedScroll : window.scrollY;
    // scrollHeight forces a layout: refresh it a few times per second, not every frame
    if (frames++ % 20 === 0) max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const v = dt > 0 ? (y - prev) / dt : 0;
    prev = y;
    scrollState.y = y;
    scrollState.progress = Math.min(1, Math.max(0, y / max));
    scrollState.velocity = damp(scrollState.velocity, v, 9, dt);
  }, ORDER.scroll);
}

/** Smooth wheel scrolling (Lenis) driven by the shared ticker. Returns a cleanup function. No Lenis for reduced motion. */
export function initSmoothScroll(reduced: boolean): () => void {
  startScrollTick();
  if (reduced) return () => {};
  lenis = new Lenis({ lerp: 0.1, smoothWheel: true, wheelMultiplier: 1, autoRaf: false });
  if (locks > 0) lenis.stop();
  return () => {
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

/** Counted lock (intro, mobile menu, lightbox can overlap). */
export function lockScroll(lock: boolean): void {
  locks = Math.max(0, locks + (lock ? 1 : -1));
  const locked = locks > 0;
  document.documentElement.classList.toggle('scroll-locked', locked);
  if (lenis) {
    if (locked) lenis.stop();
    else lenis.start();
  }
}
