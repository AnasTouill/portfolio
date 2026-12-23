import { MapPin } from 'lucide-react';
import { useRef, type CSSProperties } from 'react';
import { LANGUAGES, PROFILE, STATS } from '../data/profile';
import { srcSet, thumb } from '../lib/images';
import { viewport } from '../lib/layout';
import { isTouch } from '../lib/motion';
import { enter, grow, useReveal } from '../lib/reveal';
import { mulberry32 } from '../lib/rng';
import { sceneState } from '../lib/sceneState';
import { scrollState } from '../lib/smoothScroll';
import { damp } from '../lib/ticker';
import { useScrollTick } from '../lib/useScrollTick';
import { Counter, Reveal, SectionHeading } from './ui';

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

const placed = new WeakMap<HTMLElement, string>();
/** Moves a layer, rounded to a tenth of a pixel; an unchanged position writes nothing. */
function move(node: HTMLElement | null, x: number, y: number) {
  if (!node) return;
  const v = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
  if (placed.get(node) === v) return;
  placed.set(node, v);
  node.style.transform = v;
}

/** Dust drifting around the portrait, some behind the figure and some in front (fixed seed). */
const MOTES = (() => {
  const r = mulberry32(42);
  const colors = ['#86efd3', '#a8c1ff', '#cdb5ff', '#eafff8'];
  return Array.from({ length: 12 }, (_, i) => ({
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
 * the bottom, a soft light follows the cursor across it, and the layers move at different depths
 * with the pointer and the scroll. Phones have no cursor, so there the light rests and only the
 * dust and rings move: blending a moving light into the photo costs them half their frame rate.
 */
function Portrait() {
  const root = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLDivElement>(null);
  const rings = useRef<HTMLDivElement>(null);
  const figure = useRef<HTMLDivElement>(null);
  const front = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLDivElement>(null);

  /** smoothed pointer (px, py) and light position (lx, ly) */
  const m = useRef({ px: 0, py: 0, lx: 0.32, ly: 0.28 }).current;

  const still = useRef(isTouch()).current;

  useScrollTick(
    root,
    ({ top, left, w, h }, _t, dt) => {
      if (still) return;
      const vh = viewport.h;
      const y0 = top - scrollState.y; // portrait top in the viewport
      const p = sceneState.pointer;
      const rx = ((p.x * 0.5 + 0.5) * viewport.w - left) / w; // pointer in portrait space (0..1 inside)
      const ry = ((0.5 - p.y * 0.5) * vh - y0) / h;
      // the light follows the cursor and goes home when that leaves
      m.lx = damp(m.lx, p.active ? clamp(rx, -0.25, 1.25) : 0.32, 3, dt);
      m.ly = damp(m.ly, p.active ? clamp(ry, -0.25, 1.25) : 0.28, 3, dt);
      move(light.current, (m.lx - 0.5) * w, (m.ly - 0.5) * h);
      // depth: pointer offset plus a little scroll parallax as the portrait crosses the screen
      m.px = damp(m.px, p.active ? clamp((rx - 0.5) * 2, -1.5, 1.5) : 0, 2.5, dt);
      m.py = damp(m.py, p.active ? clamp((ry - 0.5) * 2, -1.5, 1.5) : 0, 2.5, dt);
      const s = (y0 + h / 2 - vh / 2) / vh;
      const layer = (node: HTMLDivElement | null, d: number) => move(node, m.px * d * 12, m.py * d * 12 + s * d * 46);
      layer(back.current, -0.6);
      layer(rings.current, -0.3);
      layer(figure.current, 0.1);
      layer(front.current, 0.75);
    },
    '10% 0px',
  );

  const place = useReveal<HTMLDivElement>((el) => enter(el, { y: 12, delay: 0.4 }));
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
            {/* drawn as a line: a dashed round border froze the first scroll while the browser prepared it */}
            <svg viewBox="0 0 400 400" className="absolute inset-0 h-full w-full animate-spin-slow text-mint-300/25" fill="none" stroke="currentColor">
              <circle cx="200" cy="200" r="199" strokeDasharray="3.2 3.05" vectorEffect="non-scaling-stroke" />
            </svg>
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
          {!still && (
            <div className="portrait-light" style={{ WebkitMaskImage: mask, maskImage: mask }} aria-hidden>
              <div ref={light} className="portrait-light-blob will-change-transform" />
            </div>
          )}
        </div>
        <div ref={front} className="pointer-events-none absolute inset-0" aria-hidden>
          <div className="portrait-haze absolute -inset-x-[14%] -bottom-[22%] h-[52%]" />
          <Motes front />
        </div>
      </div>
      <div ref={place} className="glass absolute -bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm text-white/80">
        <MapPin size={14} className="text-mint-300" /> Based in {PROFILE.location}
      </div>
    </div>
  );
}

export default function About() {
  const bars = useReveal<HTMLUListElement>((ul) => ul.querySelectorAll('[data-bar]').forEach((b, i) => grow(b, 1.4, 0.1 * i)));
  return (
    <section id="about" data-formation="1" data-o="0.32" data-y="-0.35" className="section">
      <div className="container-x">
        <SectionHeading index="01" label="About" title={<>I turn data into products people <span className="text-gradient">actually use.</span></>} />
        <div className="grid items-start gap-10 sm:gap-14 lg:grid-cols-[1.2fr_0.8fr]">
          <Reveal>
            <Portrait />
          </Reveal>
          <div>
            <Reveal>
              <p className="text-[19px] leading-relaxed text-white/90 sm:text-xl md:text-2xl">{PROFILE.intro}</p>
            </Reveal>
            {PROFILE.bio.map((p, i) => (
              <Reveal key={i} delay={0.05 * (i + 1)}>
                <p className="mt-4 text-[16.5px] leading-relaxed text-white/80 sm:mt-5 sm:text-lg">{p}</p>
              </Reveal>
            ))}

            <div className="mt-8 grid grid-cols-2 gap-3 max-[359px]:grid-cols-1 sm:mt-10">
              {STATS.map((s, i) => (
                <Reveal key={s.label} delay={0.06 * i}>
                  <div className="glass h-full rounded-2xl p-4 sm:p-5">
                    <div className="font-display text-4xl font-semibold tracking-tight text-white md:text-5xl">
                      <Counter to={s.value} suffix={s.suffix} />
                    </div>
                    <p className="mt-2 text-pretty text-sm leading-snug text-white/75">{s.label}</p>
                  </div>
                </Reveal>
              ))}
            </div>

            <Reveal className="mt-10">
              <h3 className="font-mono text-xs uppercase tracking-[0.25em] text-white/70">Languages</h3>
              <ul ref={bars} className="mt-4 grid grid-cols-2 gap-x-5 gap-y-4">
                {LANGUAGES.map((l) => (
                  <li key={l.name}>
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
                      <span className="font-medium text-white/85">{l.name}</span>
                      <span className="text-white/70">{l.level}</span>
                    </div>
                    <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/[0.07]">
                      <div data-bar="" className="h-full origin-left rounded-full bg-gradient-to-r from-mint-300 to-azure-400" style={{ width: `${l.pct}%` }} />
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
