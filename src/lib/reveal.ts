import { useLayoutEffect, useRef, type RefObject } from 'react';
import { bezier, DUR, EASE, isTouch, prefersReducedMotion } from './motion';

/**
 * Entrance animations on the Web Animations API. They only touch opacity, translate, rotate, scale
 * and transform, which the browser runs on its compositor thread: they stay fluid even while the
 * page is busy scrolling, decoding an image or drawing the background. One IntersectionObserver
 * serves the whole page, and a finished animation leaves no style or layer behind.
 */
export interface From {
  x?: number;
  y?: number | string;
  scale?: number;
  /** degrees, in the plane */
  rotate?: number;
  /** degrees, tipping back in 3D */
  tilt?: number;
  perspective?: number;
  duration?: number;
  delay?: number;
  ease?: string;
}

const OUT = bezier(EASE.out);
/** a small overshoot for things that pop in */
export const POP = 'cubic-bezier(0.34, 1.5, 0.64, 1)';

/**
 * A finger flings the page much faster than a wheel turns it, so on touch screens things start as
 * soon as they come in, wait less for each other and settle quicker: nobody scrolls past blanks.
 */
const touch = isTouch();
export const quick = (seconds: number): number => (touch ? seconds * 0.55 : seconds);

const px = (v: number | string) => (typeof v === 'number' ? `${v}px` : v);

/** Plays an element in from an offset to where it rests. Times are in seconds. */
export function enter(el: Element, { x = 0, y = 0, scale, rotate, tilt, perspective = 1200, duration = DUR.base, delay = 0, ease = OUT }: From): Animation {
  const a: Keyframe = { opacity: 0 };
  const b: Keyframe = { opacity: 1 };
  if (x || y) {
    a.translate = `${px(x)} ${px(y)}`;
    b.translate = '0px 0px';
  }
  if (scale !== undefined) {
    a.scale = String(scale);
    b.scale = '1';
  }
  if (rotate) {
    a.rotate = `${rotate}deg`;
    b.rotate = '0deg';
  }
  if (tilt) {
    a.transform = `perspective(${perspective}px) rotateX(${tilt}deg)`;
    b.transform = `perspective(${perspective}px) rotateX(0deg)`;
  }
  return el.animate([a, b], { duration: duration * 1000, delay: delay * 1000, easing: ease, fill: 'backwards' });
}

/** A line or bar that grows along one axis. */
export const grow = (el: Element, duration: number, delay: number): Animation =>
  el.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: duration * 1000, delay: delay * 1000, easing: OUT, fill: 'backwards' });

type Seen = (skip: boolean) => void;
const waiting = new Map<Element, Seen>();
let io: IntersectionObserver | null = null;

function watch(el: Element, seen: Seen): () => void {
  io ??= new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        // already scrolled past (a jump further down the page): show it without a performance
        const past = !e.isIntersecting && e.boundingClientRect.bottom < 0;
        if (!e.isIntersecting && !past) continue;
        const fn = waiting.get(e.target);
        waiting.delete(e.target);
        io?.unobserve(e.target);
        fn?.(past);
      }
    },
    { rootMargin: touch ? '0px 0px -2% 0px' : '0px 0px -9% 0px' },
  );
  waiting.set(el, seen);
  io.observe(el);
  return () => {
    waiting.delete(el);
    io?.unobserve(el);
  };
}

/**
 * Keeps an element hidden (the data-rv attribute, see index.css) until it is first scrolled into
 * view, then calls `play` once to animate it or its parts. Reduced motion: it is simply visible.
 */
export function useReveal<T extends HTMLElement>(play: (el: T) => void): RefObject<T> {
  const ref = useRef<T>(null);
  const latest = useRef(play);
  latest.current = play;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    el.dataset.rv = '';
    const off = watch(el, (skip) => {
      delete el.dataset.rv;
      if (!skip) latest.current(el);
    });
    return () => {
      off();
      delete el.dataset.rv;
    };
  }, []);
  return ref;
}

/** Same, but started by a flag instead of the scroll (the hero waits for the detonation). */
export function useEnterOn<T extends HTMLElement>(start: boolean, play: (el: T) => void): RefObject<T> {
  const ref = useRef<T>(null);
  const latest = useRef(play);
  latest.current = play;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!start) {
      el.dataset.rv = '';
      return;
    }
    delete el.dataset.rv;
    if (!prefersReducedMotion()) latest.current(el);
  }, [start]);
  return ref;
}
