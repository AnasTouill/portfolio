/** Tiny shared store between the DOM and the WebGL scene (no React re-renders on every frame). */
type Listener = () => void;

export const sceneState = {
  /** first WebGL frame rendered (or WebGL unavailable) */
  ready: false,
  /** preloader finished: hero text and particle intro may start */
  introDone: false,
  /** dominant particle formation index, shown in the HUD */
  formation: 0,
  particles: 0,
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

export const FORMATION_NAMES = ['neural sphere', 'k-means clusters', 'NDMI crop fields', 'pipeline helix', 'spiral galaxy'];
