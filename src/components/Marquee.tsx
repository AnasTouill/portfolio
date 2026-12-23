import { useEffect, useRef } from 'react';
import { MARQUEE } from '../data/profile';
import { layoutVersion } from '../lib/layout';
import { prefersReducedMotion } from '../lib/motion';
import { scrollState } from '../lib/smoothScroll';
import { addTick, damp, ORDER } from '../lib/ticker';

/** px/s while the page is still */
const BASE = 42;

/**
 * Keyword band that drifts on its own and reacts to the scroll: scrolling speeds it up in the
 * scroll direction (it reverses when you scroll back up) and leans it slightly; hovering eases it
 * to a stop. Driven by the shared ticker, only while on screen.
 */
export default function Marquee() {
  const host = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const row = [...MARQUEE, ...MARQUEE];

  useEffect(() => {
    const el = track.current;
    const box = host.current;
    if (!el || !box || prefersReducedMotion()) return;
    let x = 0;
    let speed = BASE;
    let skew = 0;
    let period = 0;
    let ver = -1;
    let hover = false;
    let off: (() => void) | null = null;

    const tick = (_t: number, dt: number) => {
      const v = layoutVersion();
      if (v !== ver) {
        ver = v;
        // exact repeat length: from the first item to its copy (half the width would be off by half a gap)
        const a = el.children[0] as HTMLElement | undefined;
        const b = el.children[MARQUEE.length] as HTMLElement | undefined;
        period = a && b ? b.offsetLeft - a.offsetLeft : el.scrollWidth / 2;
      }
      const vel = scrollState.velocity;
      speed = damp(speed, hover ? 0 : BASE + vel * 0.28, hover ? 5 : 3, dt);
      skew = damp(skew, Math.max(-7, Math.min(7, -vel * 0.0035)), 6, dt);
      x -= speed * dt;
      if (period > 0) {
        x %= period;
        if (x > 0) x -= period;
      }
      el.style.transform = `translate3d(${x.toFixed(2)}px,0,0) skewX(${skew.toFixed(2)}deg)`;
    };

    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !off) off = addTick(tick, ORDER.dom);
        else if (!e.isIntersecting && off) {
          off();
          off = null;
        }
      },
      { rootMargin: '-1px' }, // it rests right under the first screen: touching the edge isn't being seen
    );
    io.observe(box);
    const enter = () => {
      hover = true;
    };
    const leave = () => {
      hover = false;
    };
    box.addEventListener('pointerenter', enter);
    box.addEventListener('pointerleave', leave);
    return () => {
      io.disconnect();
      off?.();
      box.removeEventListener('pointerenter', enter);
      box.removeEventListener('pointerleave', leave);
    };
  }, []);

  return (
    <div ref={host} className="relative z-10 border-y border-white/[0.07] bg-ink-950/60 py-5" aria-hidden>
      <div className="marquee-fade relative overflow-hidden">
        <div ref={track} className="flex w-max gap-10 will-change-transform">
          {row.map((w, i) => (
            <span key={i} className="flex items-center gap-10 whitespace-nowrap font-display text-2xl font-medium md:text-3xl">
              {/* alternate solid and outlined words */}
              <span className={(i % MARQUEE.length) % 2 ? 'marquee-outline' : 'text-white/60'}>{w}</span>
              <span className="text-base text-mint-300/60">✦</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
