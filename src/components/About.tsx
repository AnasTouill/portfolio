import { motion } from 'framer-motion';
import { MapPin } from 'lucide-react';
import { useEffect, useRef, type CSSProperties } from 'react';
import { LANGUAGES, PROFILE, STATS } from '../data/profile';
import { srcSet, thumb } from '../lib/images';
import { layoutVersion } from '../lib/layout';
import { EASE, prefersReducedMotion } from '../lib/motion';
import { mulberry32 } from '../lib/rng';
import { sceneState } from '../lib/sceneState';
import { scrollState } from '../lib/smoothScroll';
import { addTick, damp, ORDER } from '../lib/ticker';
import { Counter, Reveal, SectionHeading } from './ui';

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Dust drifting around the portrait, some behind the figure and some in front (fixed seed). */
const MOTES = (() => {
  const r = mulberry32(42);
  const colors = ['#86efd3', '#a8c1ff', '#cdb5ff', '#eafff8'];
  return Array.from({ length: 18 }, (_, i) => ({
    front: i % 3 === 0,
    left: 6 + r() * 88,
    top: 6 + r() * 82,
    size: 1 + r() * 2.2,
    dx: (r() - 0.5) * 34,
    dy: -(16 + r() * 44),
    dur: 6 + r() * 7,
    delay: -r() * 12,
    o: 0.35 + r() * 0.5,
    color: colors[i % colors.length],
  }));
})();

function Motes({ front }: { front: boolean }) {
  return (
    <>
      {MOTES.filter((m) => m.front === front).map((m, i) => (
        <span
          key={i}
          className="mote"
          style={
            {
              left: `${m.left}%`,
              top: `${m.top}%`,
              width: m.size,
              height: m.size,
              color: m.color,
              '--dx': `${m.dx}px`,
              '--dy': `${m.dy}px`,
              '--o': m.o,
              animationDuration: `${m.dur}s`,
              animationDelay: `${m.delay}s`,
            } as CSSProperties
          }
        />
      ))}
    </>
  );
}

/**
 * The photo lit by the scene instead of sitting on a card: a dark pocket keeps the particles off
 * the silhouette, nebula light glows behind the head, the figure dissolves into the background at
 * the bottom, a soft light follows the cursor across it (drifting on its own on touch screens),
 * and the layers move at different depths with the pointer and the scroll.
 */
function Portrait() {
  const root = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLDivElement>(null);
  const rings = useRef<HTMLDivElement>(null);
  const figure = useRef<HTMLDivElement>(null);
  const front = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el || prefersReducedMotion()) return;
    const layers: [HTMLDivElement | null, number][] = [
      [back.current, -0.6],
      [rings.current, -0.3],
      [figure.current, 0.1],
      [front.current, 0.75],
    ];
    let top = 0;
    let left = 0;
    let w = 1;
    let h = 1;
    let ver = -1;
    let px = 0;
    let py = 0;
    let lx = 0.32;
    let ly = 0.28;
    let off: (() => void) | null = null;

    const tick = (t: number, dt: number) => {
      const v = layoutVersion();
      if (v !== ver) {
        ver = v;
        const r = el.getBoundingClientRect();
        top = r.top + window.scrollY;
        left = r.left;
        w = r.width;
        h = r.height;
      }
      const vh = window.innerHeight;
      const y0 = top - scrollState.y; // portrait top in the viewport
      const p = sceneState.pointer;
      const rx = ((p.x * 0.5 + 0.5) * window.innerWidth - left) / w; // pointer in portrait space (0..1 inside)
      const ry = ((0.5 - p.y * 0.5) * vh - y0) / h;
      // the light follows the cursor, or drifts slowly across the figure on its own
      lx = damp(lx, p.active ? clamp(rx, -0.25, 1.25) : 0.5 + 0.3 * Math.sin(t * 0.33), 3, dt);
      ly = damp(ly, p.active ? clamp(ry, -0.25, 1.25) : 0.3 + 0.12 * Math.sin(t * 0.25 + 1.3), 3, dt);
      if (light.current) light.current.style.transform = `translate3d(${((lx - 0.5) * w).toFixed(1)}px,${((ly - 0.5) * h).toFixed(1)}px,0)`;
      // depth: pointer offset plus a little scroll parallax as the portrait crosses the screen
      px = damp(px, p.active ? clamp((rx - 0.5) * 2, -1.5, 1.5) : 0, 2.5, dt);
      py = damp(py, p.active ? clamp((ry - 0.5) * 2, -1.5, 1.5) : 0, 2.5, dt);
      const s = (y0 + h / 2 - vh / 2) / vh;
      for (const [node, d] of layers) if (node) node.style.transform = `translate3d(${(px * d * 12).toFixed(2)}px,${(py * d * 12 + s * d * 46).toFixed(2)}px,0)`;
    };

    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !off) {
          ver = -1;
          off = addTick(tick, ORDER.dom);
        } else if (!e.isIntersecting && off) {
          off();
          off = null;
        }
      },
      { rootMargin: '10% 0px' },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      off?.();
    };
  }, []);

  const mask = `url(${thumb(PROFILE.photo)})`;
  return (
    <div ref={root} className="relative mx-auto -mt-8 w-full max-w-[620px] lg:-mt-24">
      <div className="relative aspect-[4/5]">
        <div ref={back} className="absolute -inset-[16%]" aria-hidden>
          <div className="portrait-shade absolute inset-0" />
          <div className="portrait-nebula absolute inset-0" />
        </div>
        <div ref={rings} className="absolute inset-0" aria-hidden>
          <div className="absolute left-1/2 top-[30%] aspect-square w-[78%] -translate-x-1/2 -translate-y-1/2">
            <div className="absolute inset-0 animate-spin-slow rounded-full border border-dashed border-mint-300/20" />
            <div className="absolute inset-[-16%] animate-spin-rev rounded-full border border-white/[0.06]">
              <span className="absolute left-1/2 top-0 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-mint-300 shadow-[0_0_14px_#86efd3]" />
              <span className="absolute bottom-[18%] right-[2%] h-1.5 w-1.5 rounded-full bg-lilac-400 shadow-[0_0_12px_#b18cff]" />
            </div>
          </div>
        </div>
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          <Motes front={false} />
        </div>
        <div ref={figure} className="portrait-figure absolute inset-0">
          <img
            src={PROFILE.photo}
            srcSet={srcSet(PROFILE.photo)}
            sizes="(min-width: 1024px) 620px, 92vw"
            alt={PROFILE.name}
            className="absolute inset-0 h-full w-full object-cover"
            loading="lazy"
            decoding="async"
            width={1600}
            height={2000}
          />
          {/* scene light on the figure only (masked by the cut-out's alpha) */}
          <div className="portrait-light" style={{ WebkitMaskImage: mask, maskImage: mask }} aria-hidden>
            <div ref={light} className="portrait-light-blob" />
          </div>
        </div>
        <div ref={front} className="pointer-events-none absolute inset-0" aria-hidden>
          <div className="portrait-haze absolute -inset-x-[14%] -bottom-[22%] h-[52%]" />
          <Motes front />
        </div>
      </div>
      <motion.div
        className="glass absolute -bottom-2 left-1/2 flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm text-white/80"
        initial={{ opacity: 0, x: '-50%', y: 12 }}
        whileInView={{ opacity: 1, x: '-50%', y: 0 }}
        viewport={{ once: true, amount: 1 }}
        transition={{ duration: 0.9, ease: EASE.out, delay: 0.4 }}
      >
        <MapPin size={14} className="text-mint-300" /> Based in {PROFILE.location}
      </motion.div>
    </div>
  );
}

export default function About() {
  return (
    <section id="about" data-formation="1" data-o="0.32" data-y="-0.35" className="section">
      <div className="container-x">
        <SectionHeading index="01" label="About" title={<>I turn data into products people <span className="text-gradient">actually use.</span></>} />
        <div className="grid items-start gap-14 lg:grid-cols-[1.2fr_0.8fr]">
          <Reveal>
            <Portrait />
          </Reveal>
          <div>
            <Reveal>
              <p className="text-xl leading-relaxed text-white/85 md:text-2xl">{PROFILE.intro}</p>
            </Reveal>
            {PROFILE.bio.map((p, i) => (
              <Reveal key={i} delay={0.05 * (i + 1)}>
                <p className="mt-5 text-lg leading-relaxed text-white/80">{p}</p>
              </Reveal>
            ))}

            <div className="mt-10 grid grid-cols-2 gap-3">
              {STATS.map((s, i) => (
                <Reveal key={s.label} delay={0.06 * i}>
                  <div className="glass h-full rounded-2xl p-5">
                    <div className="font-display text-4xl font-semibold tracking-tight text-white md:text-5xl">
                      <Counter to={s.value} suffix={s.suffix} />
                    </div>
                    <p className="mt-2 text-sm leading-snug text-white/75">{s.label}</p>
                  </div>
                </Reveal>
              ))}
            </div>

            <Reveal className="mt-10">
              <h3 className="font-mono text-xs uppercase tracking-[0.25em] text-white/70">Languages</h3>
              <ul className="mt-4 grid gap-4 sm:grid-cols-2">
                {LANGUAGES.map((l, i) => (
                  <li key={l.name}>
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="font-medium text-white/85">{l.name}</span>
                      <span className="text-white/70">{l.level}</span>
                    </div>
                    <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/[0.07]">
                      <motion.div
                        className="h-full origin-left rounded-full bg-gradient-to-r from-mint-300 to-azure-400"
                        style={{ width: `${l.pct}%` }}
                        initial={{ scaleX: 0 }}
                        whileInView={{ scaleX: 1 }}
                        viewport={{ once: true }}
                        transition={{ duration: 1.4, ease: EASE.out, delay: 0.1 * i }}
                      />
                    </div>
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
