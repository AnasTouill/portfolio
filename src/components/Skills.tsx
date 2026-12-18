import { useInView } from 'framer-motion';
import { useEffect, useMemo, useRef } from 'react';
import { SKILL_GROUPS, SOFT_SKILLS } from '../data/profile';
import { prefersReducedMotion } from '../lib/motion';
import { scrollState } from '../lib/smoothScroll';
import { addTick, damp, ORDER } from '../lib/ticker';
import { Reveal, SectionHeading } from './ui';

/** Rotating 3D sphere of skills (projected in JS: crisp text, no WebGL context needed). Drag or hover to steer. */
function SkillSphere() {
  const wrap = useRef<HTMLDivElement>(null);
  const tags = useRef<(HTMLSpanElement | null)[]>([]);
  const inView = useInView(wrap, { margin: '100px' });
  /** kept while the sphere is off screen, so it carries on from where it was */
  const angle = useRef({ x: 1.2, y: 0.4 });
  const items = useMemo(() => SKILL_GROUPS.flatMap((g) => g.items.map((label) => ({ label, color: g.color }))), []);
  const points = useMemo(() => {
    const n = items.length;
    const golden = Math.PI * (3 - Math.sqrt(5));
    // interleave items over the sphere (stride coprime with n) so one group never piles up at a pole
    let stride = 11;
    const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
    while (gcd(stride, n) !== 1) stride += 1;
    return items.map((_, i) => {
      const k = (i * stride) % n;
      const y = 1 - (k / (n - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const th = golden * k;
      return [Math.cos(th) * r, y, Math.sin(th) * r] as [number, number, number];
    });
  }, [items]);

  useEffect(() => {
    if (!inView) return;
    const el = wrap.current;
    if (!el) return;
    const reduced = prefersReducedMotion();
    const a = angle.current;
    // angular speeds in rad/s, so the spin is the same at 60, 120 or 144 Hz
    const IDLE_X = 0.072;
    const IDLE_Y = 0.21;
    let vx = IDLE_X;
    let vy = IDLE_Y;
    let tvx = IDLE_X;
    let tvy = IDLE_Y;
    // document position measured on enter; the live scroll gives the current one without layout reads
    let box: { top: number; left: number; w: number; h: number } | null = null;
    const onEnter = () => {
      const r = el.getBoundingClientRect();
      box = { top: r.top + scrollState.y, left: r.left, w: r.width, h: r.height };
    };
    const onMove = (e: PointerEvent) => {
      if (!box) onEnter();
      const b = box!;
      const dx = (e.clientX - (b.left + b.w / 2)) / b.w;
      const dy = (e.clientY - (b.top - scrollState.y + b.h / 2)) / b.h;
      tvy = dx * 1.8;
      tvx = -dy * 1.8;
    };
    const onLeave = () => {
      box = null;
      tvx = IDLE_X;
      tvy = IDLE_Y;
    };
    el.addEventListener('pointerenter', onEnter);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    // radius cached on resize: no layout reads inside the animation loop
    let R = 0;
    const measure = () => {
      R = Math.min(el.clientWidth, el.clientHeight) * (el.clientWidth < 500 ? 0.36 : 0.42);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const stack: number[] = [];
    const render = () => {
      const cx = Math.cos(a.x);
      const sx = Math.sin(a.x);
      const cy = Math.cos(a.y);
      const sy = Math.sin(a.y);
      points.forEach(([x, y, z], i) => {
        // rotate around Y then X
        const x1 = x * cy + z * sy;
        const z1 = -x * sy + z * cy;
        const y2 = y * cx - z1 * sx;
        const z2 = y * sx + z1 * cx;
        const depth = (z2 + 1) / 2; // 0 = back, 1 = front
        const s = 0.58 + depth * 0.5;
        const node = tags.current[i];
        if (!node) return;
        node.style.transform = `translate3d(${(x1 * R).toFixed(1)}px, ${(y2 * R).toFixed(1)}px, 0) translate(-50%, -50%) scale(${s.toFixed(3)})`;
        node.style.opacity = (0.08 + depth * depth * 0.92).toFixed(3);
        const zi = Math.round(s * 10); // a few depth levels are enough; re-stacking repaints
        if (stack[i] !== zi) {
          stack[i] = zi;
          node.style.zIndex = String(zi);
        }
      });
    };
    // scrolling gives the sphere a push, like the background and the keyword band
    const tick = (_t: number, dt: number) => {
      vx = damp(vx, tvx, 3, dt);
      vy = damp(vy, tvy + scrollState.velocity * 0.00015, 3, dt);
      a.x += vx * dt;
      a.y += vy * dt;
      render();
    };
    const off = reduced ? null : addTick(tick, ORDER.dom);
    if (reduced) render();
    return () => {
      off?.();
      ro.disconnect();
      el.removeEventListener('pointerenter', onEnter);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
    };
  }, [inView, points]);

  return (
    <div ref={wrap} className="relative mx-auto aspect-square w-full max-w-[680px] select-none" aria-hidden>
      <div className="absolute inset-[12%] rounded-full bg-[radial-gradient(circle,rgba(95,227,192,0.13),transparent_65%)]" />
      <div className="absolute left-1/2 top-1/2">
        {items.map((it, i) => (
          <span
            key={it.label}
            ref={(n) => {
              tags.current[i] = n;
            }}
            className="absolute left-0 top-0 whitespace-nowrap rounded-full border bg-ink-950/60 px-3.5 py-1.5 text-[13px] font-medium will-change-transform sm:text-[15px]"
            style={{ color: it.color, borderColor: `${it.color}40`, background: `${it.color}12` }}
          >
            {it.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function Skills() {
  return (
    <section id="skills" data-formation="1" data-o="0.2" data-x="0.45" className="section">
      <div className="container-x">
        <SectionHeading index="05" label="Skills" title={<>A data-first <span className="text-gradient">toolbox.</span></>} intro="Hover or drag the sphere to spin it." />
        <div className="grid items-center gap-12 lg:grid-cols-[1.35fr_1fr]">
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
