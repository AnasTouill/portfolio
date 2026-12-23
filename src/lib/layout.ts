import { isTouch } from './motion';

/**
 * Cached page geometry. Reading `window.innerHeight`, `scrollHeight` or an element's rect right
 * after another effect has written a style forces the browser to redo style and layout on the spot,
 * so nothing in the animation loop reads them directly: it uses the values kept here, which are
 * refreshed only when the window or the page is resized.
 */
export const viewport = { w: 1, h: 1 };

let version = 0;
let started = false;

function start() {
  if (started || typeof window === 'undefined') return;
  started = true;
  const touch = isTouch();
  const size = () => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    // a phone's address bar sliding in or out moves nothing on the page: don't measure it all again mid-scroll
    if (touch && w === viewport.w && Math.abs(h - viewport.h) < viewport.h * 0.25) return;
    viewport.w = w;
    viewport.h = h;
    version++;
  };
  size();
  window.addEventListener('resize', size, { passive: true });
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => version++).observe(document.body);
}
start();

/** Changes whenever the page layout may have moved; scroll-linked effects re-measure only then. */
export const layoutVersion = (): number => version;

export interface Box {
  top: number;
  left: number;
  w: number;
  h: number;
}

/** Position on the page at rest: unlike getBoundingClientRect, running transforms don't skew it. */
export function pageBox(el: HTMLElement): Box {
  let top = 0;
  let left = 0;
  for (let n: HTMLElement | null = el; n; n = n.offsetParent as HTMLElement | null) {
    top += n.offsetTop + (n === el ? 0 : n.clientTop);
    left += n.offsetLeft + (n === el ? 0 : n.clientLeft);
  }
  return { top, left, w: el.offsetWidth, h: el.offsetHeight };
}
