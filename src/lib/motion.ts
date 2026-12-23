/**
 * One motion language for the whole site: every entrance uses the same soft landing curve and the
 * same few durations, so sections feel related instead of individually animated.
 */
export const EASE = {
  /** entrances: quick start, long soft landing */
  out: [0.22, 1, 0.36, 1] as const,
  /** things that travel between two resting states (menus, curtains) */
  inOut: [0.65, 0, 0.35, 1] as const,
};

/** the same curves for CSS and the Web Animations API */
export const bezier = (e: readonly number[]): string => `cubic-bezier(${e.join(',')})`;

export const DUR = {
  micro: 0.35,
  base: 0.9,
  slow: 1.2,
};

/** stagger between words / letters / list items */
export const STAGGER = {
  letter: 0.045,
  word: 0.06,
  item: 0.08,
};

/** phones and tablets: scrolled by finger, no hover */
export const isTouch = (): boolean => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

export const prefersReducedMotion = (): boolean => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
