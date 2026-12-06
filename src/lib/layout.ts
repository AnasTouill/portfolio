/**
 * A counter that changes whenever the page layout may have moved (body resized, window resized).
 * Scroll-linked effects cache element positions and re-measure only when this changes, so they
 * never read layout inside the animation loop.
 */
let version = 0;
let started = false;

function start() {
  if (started || typeof window === 'undefined') return;
  started = true;
  const bump = () => {
    version++;
  };
  window.addEventListener('resize', bump, { passive: true });
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(bump).observe(document.body);
}

export function layoutVersion(): number {
  start();
  return version;
}
