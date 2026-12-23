import { useEffect, useRef } from 'react';
import { Cosmos, type Anchor } from '../gl/Cosmos';
import { viewport } from '../lib/layout';
import { emit, sceneState, stageAtLeast } from '../lib/sceneState';
import { addTick, ORDER } from '../lib/ticker';

const num = (v: string | undefined) => (v === undefined || v === '' ? undefined : Number(v));

/** Page sections that steer the background (data-formation plus optional data-x/y/s/o), top to bottom. */
function measureAnchors(): Anchor[] {
  const y = window.scrollY;
  return Array.from(document.querySelectorAll<HTMLElement>('[data-formation]'))
    .map((el) => {
      const d = el.dataset;
      return { top: el.getBoundingClientRect().top + y, f: Number(d.formation) || 0, x: num(d.x), y: num(d.y), s: num(d.s), o: num(d.o) };
    })
    .sort((a, b) => a.top - b.top);
}

/**
 * Hosts the WebGL background. The canvas is created inside the effect, so React StrictMode's
 * mount/unmount/mount gets a fresh context each time and the old one is released. Without WebGL
 * the CSS aurora behind it stays as the background and the intro runs without the scene.
 */
export default function CosmosCanvas({ reduced }: { reduced: boolean }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'block h-full w-full';
    el.appendChild(canvas);

    let engine: Cosmos;
    try {
      engine = new Cosmos(canvas, { reduced });
    } catch (err) {
      canvas.remove();
      sceneState.ready = true;
      sceneState.gl = false;
      emit();
      if (import.meta.env.DEV) console.warn('[cosmos] WebGL unavailable, keeping the CSS background.', err);
      return;
    }

    if (import.meta.env.DEV) (window as unknown as { __cosmos?: Cosmos }).__cosmos = engine; // for benchmarks in dev tools

    let stale = true; // a resize wipes the canvas, so it needs one new frame even while resting
    const fit = () => {
      engine.resize(el.clientWidth, el.clientHeight);
      stale = true;
    };
    fit();

    // section positions change as fonts and images arrive: re-measure at most once per frame
    let raf = 0;
    const remeasure = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        engine.setAnchors(measureAnchors());
      });
    };
    remeasure();
    const roHost = new ResizeObserver(fit);
    roHost.observe(el);
    const roBody = new ResizeObserver(remeasure);
    roBody.observe(document.body);
    window.addEventListener('resize', remeasure);

    const p = sceneState.pointer;
    const onMove = (e: PointerEvent) => {
      p.x = (e.clientX / viewport.w) * 2 - 1;
      p.y = 1 - (e.clientY / viewport.h) * 2;
      p.active = true;
    };
    const onLeave = () => {
      p.active = false;
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') p.active = false;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    window.addEventListener('blur', onLeave);

    // its clock stops while it rests, so nothing jumps when it carries on
    let rested = 0;
    const off = addTick((t, dt) => {
      if (sceneState.paused && stageAtLeast('done')) {
        rested += dt;
        if (!stale) return;
      }
      stale = false;
      engine.frame(t - rested, dt);
    }, ORDER.scene);

    return () => {
      off();
      cancelAnimationFrame(raf);
      roHost.disconnect();
      roBody.disconnect();
      window.removeEventListener('resize', remeasure);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('blur', onLeave);
      engine.dispose();
      canvas.remove();
    };
  }, [reduced]);

  // lvh: the mobile URL bar showing/hiding doesn't resize the drawing buffer
  return <div ref={host} className="pointer-events-none fixed inset-x-0 top-0 z-0 h-lvh" aria-hidden />;
}
