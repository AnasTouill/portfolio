import { useEffect, useState, type RefObject } from 'react';
import { stageAtLeast, subscribe } from './sceneState';

/**
 * Says when to mount something heavy below the fold: in the first quiet moment after the intro, so
 * its set-up never competes with the detonation, or as soon as it comes within a screen of view.
 */
export function useWarmUp(ref: RefObject<HTMLElement>): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (on || !el) return;
    const go = () => setOn(true);
    const io = new IntersectionObserver(([e]) => e.isIntersecting && go(), { rootMargin: '100% 0px' });
    io.observe(el);
    let cancel: (() => void) | null = null;
    const check = () => {
      if (cancel || !stageAtLeast('done')) return;
      if ('requestIdleCallback' in window) {
        const id = window.requestIdleCallback(go, { timeout: 700 });
        cancel = () => window.cancelIdleCallback(id);
      } else {
        const id = globalThis.setTimeout(go, 1200); // Safari
        cancel = () => globalThis.clearTimeout(id);
      }
    };
    check();
    const off = subscribe(check);
    return () => {
      io.disconnect();
      off();
      cancel?.();
    };
  }, [on, ref]);
  return on;
}
