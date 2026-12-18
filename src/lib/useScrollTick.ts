import { useEffect, useRef, type RefObject } from 'react';
import { layoutVersion, pageBox, type Box } from './layout';
import { prefersReducedMotion } from './motion';
import { addTick, ORDER } from './ticker';

/**
 * Runs `tick` on the shared ticker, in step with the smooth scroll, only while the element is near
 * the viewport. `box` is its position on the page, measured again only when the layout changed.
 */
export function useScrollTick<T extends HTMLElement>(ref: RefObject<T>, tick: (box: Box, t: number, dt: number) => void, margin = '20% 0px'): void {
  const latest = useRef(tick);
  latest.current = tick;
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    let box: Box | null = null;
    let ver = -1;
    let off: (() => void) | null = null;
    const run = (t: number, dt: number) => {
      const v = layoutVersion();
      if (!box || v !== ver) {
        ver = v;
        box = pageBox(el);
      }
      latest.current(box, t, dt);
    };
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) off ??= addTick(run, ORDER.dom);
        else {
          off?.();
          off = null;
        }
      },
      { rootMargin: margin },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      off?.();
    };
  }, [ref, margin]);
}
