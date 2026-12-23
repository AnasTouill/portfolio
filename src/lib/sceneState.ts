/** Tiny shared store between the DOM and the WebGL scene (no React re-renders on every frame). */
type Listener = () => void;

/**
 * The intro is one continuous story on one clock:
 * build    matter gathers into a glowing accretion disk while the site loads
 * collapse everything falls into the singularity
 * bang     detonation: flash, shockwaves, the blast settles into the hero formation
 * done     the intro is over (the full-screen energy pass is off)
 */
export type Stage = 'boot' | 'build' | 'collapse' | 'bang' | 'done';
const ORDERED: Stage[] = ['boot', 'build', 'collapse', 'bang', 'done'];

/** Intro timings in seconds. */
export const INTRO = {
  /** the disk forms for at least this long, even on a fast connection */
  minBuild: 0.9,
  /** never hold the visitor longer than this for fonts or WebGL */
  maxWait: 4,
  collapse: 0.5,
  /** the singularity holds its breath before it detonates */
  hold: 0.1,
  /** detonation -> 'done' */
  settle: 3.4,
  /** detonation -> the full-screen energy pass switches off */
  fx: 4.6,
};

export const sceneState = {
  /** first WebGL frame drawn (or WebGL unavailable) */
  ready: false,
  /** WebGL is running */
  gl: false,
  stage: 'boot' as Stage,
  /** ticker-clock seconds (see lib/ticker `now`): build start, collapse start, detonation; -1 = not yet */
  t0: -1,
  tCollapse: -1,
  tDet: -1,
  /** dominant particle formation index, shown in the HUD */
  formation: 0,
  particles: 0,
  /** the background keeps its last frame (a project window covers it) */
  paused: false,
  pointer: { x: 0, y: 0, active: false },
};

const listeners = new Set<Listener>();

export function subscribe(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function emit(): void {
  listeners.forEach((fn) => fn());
}

export function setStage(stage: Stage): void {
  if (sceneState.stage === stage) return;
  sceneState.stage = stage;
  emit();
}

export const stageAtLeast = (stage: Stage, current: Stage = sceneState.stage): boolean => ORDERED.indexOf(current) >= ORDERED.indexOf(stage);

export const FORMATION_NAMES = ['neural sphere', 'k-means clusters', 'NDMI crop fields', 'pipeline helix', 'spiral galaxy'];
