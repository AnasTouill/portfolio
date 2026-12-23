import { useInView } from 'framer-motion';
import { useEffect, useRef } from 'react';
import { SKILL_GROUPS, SOFT_SKILLS } from '../data/profile';
import { prefersReducedMotion } from '../lib/motion';
import { scrollState } from '../lib/smoothScroll';
import { addTick, damp, ORDER } from '../lib/ticker';
import { Reveal, SectionHeading } from './ui';

const TAGS = SKILL_GROUPS.flatMap((g) => g.items.map((label) => ({ label, color: g.color })));

/** spread evenly over a sphere, interleaved (stride coprime with n) so one group never piles up at a pole */
const POINTS = (() => {
  const n = TAGS.length;
  const golden = Math.PI * (3 - Math.sqrt(5));
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  let stride = 11;
  while (gcd(stride, n) !== 1) stride += 1;
  return TAGS.map((_, i) => {
    const k = (i * stride) % n;
    const y = 1 - (k / (n - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const th = golden * k;
    return [Math.cos(th) * r, y, Math.sin(th) * r] as const;
  });
})();

interface Sprite {
  c: HTMLCanvasElement;
  w: number;
  h: number;
}
/** the nearest tags are drawn a little larger than their natural size */
const NEAR = 1.08;

/** A tag painted once, sharp at its largest size; every frame then only moves these pictures. */
function paintTag({ label, color }: (typeof TAGS)[number], font: number, dpr: number): Sprite {
  const c = document.createElement('canvas');
  const g = c.getContext('2d')!;
  const face = `500 ${font}px "Inter Variable", Inter, system-ui, sans-serif`;
  g.font = face;
  const w = Math.ceil(g.measureText(label).width + font * 1.9);
  const h = Math.round(font * 2.3);
  const k = dpr * NEAR;
  c.width = Math.ceil(w * k);
  c.height = Math.ceil(h * k);
  g.scale(k, k);
  g.beginPath();
  g.roundRect(0.5, 0.5, w - 1, h - 1, h / 2);
  g.fillStyle = '#070b14';
  g.fill();
  g.fillStyle = `${color}14`;
  g.fill();
  g.strokeStyle = `${color}4d`;
  g.stroke();
  g.font = face;
  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label, w / 2, h / 2 + font * 0.04);
  return { c, w, h };
}

/**
 * Rotating 3D sphere of skills, drawn on a single canvas: moving 29 separate page elements made the
 * browser re-sort its layers on every frame. A mouse steers it by hovering, a finger by swiping sideways.
 */
function SkillSphere() {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const inView = useInView(wrap, { margin: '100px' });
  /** kept while the sphere is off screen, so it carries on from where it was */
  const angle = useRef({ x: 1.2, y: 0.4 });

  useEffect(() => {
    const el = wrap.current;
    const cv = canvas.current;
    const g = cv?.getContext('2d');
    if (!inView || !el || !cv || !g) return;
    const reduced = prefersReducedMotion();
    const a = angle.current;
    // angular speeds in rad/s, so the spin is the same at 60, 120 or 144 Hz
    const IDLE_X = 0.072;
    const IDLE_Y = 0.21;
    let vx = IDLE_X;
    let vy = IDLE_Y;
    let tvx = IDLE_X;
    let tvy = IDLE_Y;

    // sizes are read on resize only: no layout work inside the animation loop
    let sprites: Sprite[] = [];
    let dpr = 1;
    let w = 0;
    let h = 0;
    let rx = 0;
    let ry = 0;
    const measure = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = cv.clientWidth;
      h = cv.clientHeight;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      const small = el.clientWidth < 500;
      rx = el.clientWidth * 0.42;
      ry = el.clientHeight * (small ? 0.45 : 0.42);
      sprites = TAGS.map((t) => paintTag(t, small ? 12.5 : 15, dpr));
    };

    const order = TAGS.map((_, i) => i);
    const at = TAGS.map(() => ({ x: 0, y: 0, z: 0 }));
    const render = () => {
      const cx = Math.cos(a.x);
      const sx = Math.sin(a.x);
      const cy = Math.cos(a.y);
      const sy = Math.sin(a.y);
      POINTS.forEach(([x, y, z], i) => {
        // rotate around Y then X
        const z1 = -x * sy + z * cy;
        at[i].x = x * cy + z * sy;
        at[i].y = y * cx - z1 * sx;
        at[i].z = y * sx + z1 * cx;
      });
      order.sort((i, j) => at[i].z - at[j].z);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      for (const i of order) {
        const p = at[i];
        const t = sprites[i];
        const depth = (p.z + 1) / 2; // 0 = back, 1 = front
        const s = 0.58 + depth * 0.5;
        const tw = t.w * s;
        const th = t.h * s;
        const reach = Math.min(rx, w / 2 - tw / 2 - 2); // long labels turn in a tighter circle, so none is cut off
        g.globalAlpha = 0.08 + depth * depth * 0.92;
        g.drawImage(t.c, w / 2 + p.x * reach - tw / 2, h / 2 + p.y * ry - th / 2, tw, th);
      }
      g.globalAlpha = 1;
    };
    measure();
    render();
    const ro = new ResizeObserver(() => {
      if (cv.clientWidth === w && cv.clientHeight === h) return;
      measure();
      render();
    });
    ro.observe(cv);

    // document position measured on enter; the live scroll gives the current one without layout reads
    let box: { top: number; left: number; w: number; h: number } | null = null;
    let finger: { x: number; t: number } | null = null;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') {
        if (!finger) return;
        const turn = (e.clientX - finger.x) / rx;
        const dt = Math.max(0.008, (e.timeStamp - finger.t) / 1000);
        a.y += turn;
        vy = Math.max(-7, Math.min(7, vy * 0.6 + (turn / dt) * 0.4)); // it keeps spinning when let go
        finger = { x: e.clientX, t: e.timeStamp };
        return;
      }
      if (!box) {
        const r = el.getBoundingClientRect();
        box = { top: r.top + scrollState.y, left: r.left, w: r.width, h: r.height };
      }
      tvy = ((e.clientX - (box.left + box.w / 2)) / box.w) * 1.8;
      tvx = -((e.clientY - (box.top - scrollState.y + box.h / 2)) / box.h) * 1.8;
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') finger = { x: e.clientX, t: e.timeStamp };
    };
    const onLeave = () => {
      box = null;
      finger = null;
      tvx = IDLE_X;
      tvy = IDLE_Y;
    };

    // scrolling gives the sphere a push, like the background and the keyword band
    const tick = (_t: number, dt: number) => {
      vx = damp(vx, tvx, 3, dt);
      vy = damp(vy, tvy + scrollState.velocity * 0.00015, finger ? 0 : 2.4, dt);
      a.x += vx * dt;
      if (!finger) a.y += vy * dt;
      render();
    };
    const off = reduced ? null : addTick(tick, ORDER.dom);
    if (!reduced) {
      el.addEventListener('pointerdown', onDown);
      el.addEventListener('pointermove', onMove);
      for (const t of ['pointerup', 'pointercancel', 'pointerleave'] as const) el.addEventListener(t, onLeave);
    }
    return () => {
      off?.();
      ro.disconnect();
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      for (const t of ['pointerup', 'pointercancel', 'pointerleave'] as const) el.removeEventListener(t, onLeave);
    };
  }, [inView]);

  return (
    <div ref={wrap} className="relative mx-auto aspect-square w-full max-w-[680px] touch-pan-y select-none" aria-hidden>
      <div className="absolute inset-[12%] rounded-full bg-[radial-gradient(circle,rgba(95,227,192,0.13),transparent_65%)]" />
      <canvas ref={canvas} className="absolute -left-[5%] top-0 h-full w-[110%] sm:-left-[8%] sm:w-[116%]" />
    </div>
  );
}

export default function Skills() {
  return (
    <section id="skills" data-formation="1" data-o="0.2" data-x="0.45" className="section">
      <div className="container-x">
        <SectionHeading index="05" label="Skills" title={<>A data-first <span className="text-gradient">toolbox.</span></>} intro={
            <>
              <span className="[@media(hover:none)]:hidden">Move your mouse over the sphere to spin it.</span>
              <span className="hidden [@media(hover:none)]:inline">Swipe the sphere sideways to spin it.</span>
            </>
          } />
        <div className="grid items-center gap-8 sm:gap-12 lg:grid-cols-[1.35fr_1fr]">
          <Reveal>
            <SkillSphere />
          </Reveal>
          <div className="grid gap-7">
            {SKILL_GROUPS.map((g, i) => (
              <Reveal key={g.label} delay={i * 0.06}>
                <h3 className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.22em] text-white/72">
                  <span className="h-2 w-2 rounded-full" style={{ background: g.color, boxShadow: `0 0 10px ${g.color}` }} />
                  {g.label}
                </h3>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {g.items.map((s) => (
                    <li key={s} className="chip">
                      {s}
                    </li>
                  ))}
                </ul>
              </Reveal>
            ))}
            <Reveal delay={0.3}>
              <h3 className="font-mono text-xs uppercase tracking-[0.22em] text-white/72">Soft skills</h3>
              <ul className="mt-3 flex flex-wrap gap-2">
                {SOFT_SKILLS.map((s) => (
                  <li key={s} className="chip chip-mint">
                    {s}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}
