import { Briefcase, GraduationCap } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import { EXPERIENCE } from '../data/profile';
import { viewport } from '../lib/layout';
import { bezier, EASE } from '../lib/motion';
import { enter, POP, useReveal } from '../lib/reveal';
import { scrollState } from '../lib/smoothScroll';
import { damp } from '../lib/ticker';
import { useScrollTick } from '../lib/useScrollTick';
import { Reveal, SectionHeading } from './ui';

/** Timeline node: pops in, and one ring of light leaves it as it lights up. */
function Node({ children }: { children: ReactNode }) {
  const ref = useReveal<HTMLSpanElement>((el) => {
    enter(el, { scale: 0.6, duration: 0.6, ease: POP });
    el.lastElementChild?.animate(
      [
        { transform: 'scale(1)', opacity: 0.8 },
        { transform: 'scale(2.1)', opacity: 0 },
      ],
      { duration: 1300, delay: 200, easing: bezier(EASE.out) },
    );
  });
  return (
    <span ref={ref} className="absolute left-0 top-3.5 grid h-8 w-8 place-items-center sm:top-1 sm:h-10 sm:w-10 rounded-full border border-white/15 bg-ink-900 text-mint-300">
      {children}
      <span className="pointer-events-none absolute inset-0 rounded-full border border-mint-300/70 opacity-0" aria-hidden />
    </span>
  );
}

export default function Experience() {
  const ref = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const shown = useRef(0);
  // the line fills from when the list's top reaches 75% of the screen until its end passes 60%
  useScrollTick(ref, ({ top, h }, _t, dt) => {
    const a = top - viewport.h * 0.75;
    const b = top + h - viewport.h * 0.6;
    const p = damp(shown.current, Math.min(1, Math.max(0, (scrollState.y - a) / (b - a))), 9, dt);
    if (Math.abs(p - shown.current) < 0.00005 || !line.current) return;
    shown.current = p;
    line.current.style.transform = `scaleY(${p.toFixed(4)})`;
  });

  return (
    <section id="experience" data-formation="4" data-o="0.3" className="section">
      <div className="container-x">
        <SectionHeading index="04" label="Experience & education" title={<>Shipping in a small team, <span className="text-gradient">learning fast.</span></>} />

        <div ref={ref} className="relative max-w-4xl">
          <div className="absolute bottom-3 left-[15px] top-3 w-px bg-white/10 sm:left-[19px]" aria-hidden>
            <div ref={line} className="h-full w-full origin-top will-change-transform bg-gradient-to-b from-mint-300 via-azure-400 to-lilac-400 motion-safe:scale-y-0" />
          </div>
          <ol className="grid gap-5 sm:gap-8">
            {EXPERIENCE.map((e, i) => {
              const Icon = e.kind === 'edu' ? GraduationCap : Briefcase;
              return (
                <li key={e.role} className="relative pl-11 sm:pl-16">
                  <Node>
                    <Icon size={17} />
                  </Node>
                  <Reveal delay={0.08 + i * 0.05} x={40} y={10}>
                    <div className="glass rounded-2xl p-4 sm:p-6 md:p-7">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h3 className="font-display text-xl font-semibold text-white md:text-2xl">{e.role}</h3>
                          <p className="mt-1 text-white/80">
                            {e.org}
                            {'place' in e && e.place ? <span className="text-white/65"> · {e.place}</span> : null}
                          </p>
                        </div>
                        <span className="chip chip-mint shrink-0">{e.period}</span>
                      </div>
                      <ul className="bullets mt-4">
                        {e.bullets.map((b) => (
                          <li key={b}>{b}</li>
                        ))}
                      </ul>
                    </div>
                  </Reveal>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
