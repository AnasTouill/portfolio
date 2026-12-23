import { useCallback, useEffect, useState, type RefObject } from 'react';
import { prefersReducedMotion } from './motion';
import { stageAtLeast } from './sceneState';

/** how long the page must have been still */
const QUIET = 300;

/**
 * The first time a browser draws something large and new it has to compile the drawing code for it,
 * which can hold the screen for a few tenths of a second: right in the middle of an opening
 * animation. This says when to play that animation once, invisibly, ahead of time: after the intro,
 * with the element within reach, in a moment when the visitor is not scrolling. Returns whether to
 * rehearse now, and what to call when it is over.
 */
export function useRehearsal(ref: RefObject<HTMLElement>): [boolean, () => void] {
  const [state, setState] = useState<'wait' | 'play' | 'done'>('wait');
  useEffect(() => {
    const el = ref.current;
    if (state !== 'wait' || !el || prefersReducedMotion()) return;
    let timer = 0;
    let near = false;
    const arm = () => {
      window.clearTimeout(timer);
      if (near) timer = window.setTimeout(() => (stageAtLeast('done') ? setState('play') : arm()), QUIET);
    };
    const io = new IntersectionObserver(
      ([e]) => {
        near = e.isIntersecting;
        arm();
      },
      { rootMargin: '50% 0px' },
    );
    io.observe(el);
    window.addEventListener('scroll', arm, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener('scroll', arm);
      window.clearTimeout(timer);
    };
  }, [state, ref]);
  return [state === 'play', useCallback(() => setState('done'), [])];
}
