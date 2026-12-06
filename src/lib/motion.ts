/**
 * One motion language for the whole site: every entrance uses the same expo-out curve and the
 * same few durations, so sections feel related instead of individually animated.
 */
export const EASE = {
  /** entrances: fast start, long soft landing */
  out: [0.16, 1, 0.3, 1] as const,
  /** things that travel between two resting states (menus, curtains) */
  inOut: [0.76, 0, 0.24, 1] as const,
};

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

export const prefersReducedMotion = (): boolean => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
