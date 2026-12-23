/**
 * One requestAnimationFrame loop for the whole site. Smooth scroll, the WebGL scene and DOM effects
 * all run on the same timestamp, in a fixed order (scroll first, so everything reads this frame's
 * scroll position). Every subscriber gets `dt` in seconds, so motion is frame-rate independent and
 * simply gets smoother on 120/144 Hz displays. The loop stops when nothing is subscribed, and the
 * browser pauses it in background tabs.
 */
export type TickFn = (time: number, dt: number) => void;

export const ORDER = { scroll: -100, scene: 0, dom: 100 } as const;

interface Sub {
  fn: TickFn;
  order: number;
}

/** replaced, never mutated, so a subscriber can come or go while the list is being walked */
let subs: readonly Sub[] = [];
let raf = 0;
let last = -1;

/** dev only: ?slowmo=8 plays everything on the ticker 8x slower, to inspect the intro frame by frame */
const SLOWMO = import.meta.env.DEV ? Math.max(1, Number(new URLSearchParams(window.location.search).get('slowmo')) || 1) : 1;

/** Seconds on the same clock as the ticker (rAF timestamps share performance.now's origin). */
export const now = (): number => performance.now() / 1000 / SLOWMO;

/** the quickest frames of the last second or so show what the display can do, even if others came late */
let rate = 60;
const recent: number[] = [];
function measure(dt: number) {
  if (dt <= 0 || dt > 0.05) return;
  recent.push(dt);
  if (recent.length < 90) return;
  recent.sort((a, b) => a - b);
  rate = Math.max(rate * 0.95, Math.min(240, 1 / recent[18]));
  recent.length = 0;
}

/** Frames per second this display can show (60, 90, 120, 144...). */
export const displayRate = (): number => rate;

function frame(ms: number) {
  raf = 0;
  const t = ms / 1000 / SLOWMO;
  // after a background tab or a long task, clamp so nothing jumps
  const dt = last < 0 ? 1 / 60 : Math.min(Math.max(t - last, 0), 0.1);
  last = t;
  measure(dt);
  const list = subs;
  for (let i = 0; i < list.length; i++) list[i].fn(t, dt);
  if (subs.length) raf = requestAnimationFrame(frame);
  else last = -1;
}

export function addTick(fn: TickFn, order: number = ORDER.dom): () => void {
  const sub: Sub = { fn, order };
  let i = subs.findIndex((s) => s.order > order);
  if (i < 0) i = subs.length;
  subs = [...subs.slice(0, i), sub, ...subs.slice(i)];
  if (!raf) raf = requestAnimationFrame(frame);
  return () => {
    subs = subs.filter((s) => s !== sub);
    if (!subs.length && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
      last = -1;
    }
  };
}

/** Exponential smoothing that behaves the same at any frame rate (lambda: higher = snappier). */
export const damp = (from: number, to: number, lambda: number, dt: number): number => from + (to - from) * (1 - Math.exp(-lambda * dt));
