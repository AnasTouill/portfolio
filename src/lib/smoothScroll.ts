import Lenis from 'lenis';
import { layoutVersion, viewport } from './layout';
import { addTick, damp, ORDER } from './ticker';

let lenis: Lenis | null = null;
let locks = 0;

/**
 * Lenis lands softly but starts abruptly: every wheel notch moves its target at once. The notches are
 * collected in `goal` instead and a leading point glides toward it, with Lenis following that point,
 * so the page picks up speed as gently as it loses it. null = nothing on the way.
 */
let lead: { at: number; goal: number } | null = null;
let follow: ((target: number, options: object) => void) | null = null;
const LEAD = 16;
const LERP = 0.1;

function stepLead(dt: number) {
  if (!lead || !follow) return;
  lead.at = damp(lead.at, lead.goal, LEAD, dt);
  const there = Math.abs(lead.goal - lead.at) < 0.5;
  follow(there ? lead.goal : lead.at, { programmatic: false, lerp: LERP });
  if (there) lead = null;
}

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
  let ver = -1;
  removeTick = addTick((t, dt) => {
    stepLead(dt);
    lenis?.raf(t * 1000);
    const y = lenis ? lenis.animatedScroll : window.scrollY;
    // scrollHeight forces a layout: read it again only when the page has been resized
    if (ver !== layoutVersion()) {
      ver = layoutVersion();
      max = Math.max(1, document.documentElement.scrollHeight - viewport.h);
    }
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
  const l = new Lenis({ lerp: LERP, smoothWheel: true, wheelMultiplier: 1, autoRaf: false });
  const scrollTo = l.scrollTo.bind(l);
  follow = scrollTo;
  l.scrollTo = (target, options) => {
    // jumps to a section (and anything else we start ourselves) take over from the wheel
    if (options?.programmatic !== false || typeof target !== 'number') {
      lead = null;
      scrollTo(target, options);
      return;
    }
    lead ??= { at: l.targetScroll, goal: l.targetScroll };
    lead.goal = Math.min(l.limit, Math.max(0, lead.goal + target - l.targetScroll));
  };
  lenis = l;
  if (locks > 0) lenis.stop();
  return () => {
    lenis?.destroy();
    lenis = null;
    lead = null;
    follow = null;
  };
}

/** jumps ease in as well as out, and take a little longer the further they go */
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const jumpTime = (px: number) => Math.min(2, 0.9 + Math.abs(px) / 6000);

export function scrollToId(id: string): void {
  const el = document.getElementById(id);
  if (!el) return;
  if (lenis) lenis.scrollTo(el, { offset: id === 'home' ? 0 : -56, duration: jumpTime(el.getBoundingClientRect().top), easing: easeInOut });
  else el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export function scrollToTop(): void {
  if (lenis) lenis.scrollTo(0, { duration: jumpTime(scrollState.y), easing: easeInOut });
  else window.scrollTo({ top: 0, behavior: 'smooth' });
}

/** Counted lock (intro, mobile menu, lightbox can overlap). */
export function lockScroll(lock: boolean): void {
  locks = Math.max(0, locks + (lock ? 1 : -1));
  const locked = locks > 0;
  document.documentElement.classList.toggle('scroll-locked', locked);
  lead = null;
  if (lenis) {
    if (locked) lenis.stop();
    else lenis.start();
  }
}
