import { motion, useScroll, useSpring } from 'framer-motion';
import { Briefcase, GraduationCap } from 'lucide-react';
import { useRef } from 'react';
import { EXPERIENCE } from '../data/profile';
import { EASE } from '../lib/motion';
import { Reveal, SectionHeading } from './ui';

export default function Experience() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 75%', 'end 60%'] });
  const scaleY = useSpring(scrollYProgress, { stiffness: 120, damping: 26 });

  return (
    <section id="experience" data-formation="4" data-o="0.3" className="section">
      <div className="container-x">
        <SectionHeading index="04" label="Experience & education" title={<>Shipping in a small team, <span className="text-gradient">learning fast.</span></>} />

        <div ref={ref} className="relative max-w-4xl">
          <div className="absolute bottom-3 left-[19px] top-3 w-px bg-white/10" aria-hidden>
            <motion.div style={{ scaleY }} className="h-full w-full origin-top bg-gradient-to-b from-mint-300 via-azure-400 to-lilac-400" />
          </div>
          <ol className="grid gap-8">
            {EXPERIENCE.map((e, i) => {
              const Icon = e.kind === 'edu' ? GraduationCap : Briefcase;
              return (
                <li key={e.role} className="relative pl-16">
                  <motion.span
                    className="absolute left-0 top-1 grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-ink-900 text-mint-300"
                    initial={{ scale: 0.6, opacity: 0 }}
                    whileInView={{ scale: 1, opacity: 1 }}
                    viewport={{ once: true, amount: 0.8 }}
                    transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                  >
                    <Icon size={17} />
                    {/* one ring of light leaves the node as it lights up */}
                    <motion.span
                      className="pointer-events-none absolute inset-0 rounded-full border border-mint-300/70"
                      initial={{ scale: 1, opacity: 0 }}
                      whileInView={{ scale: [1, 2.1], opacity: [0.8, 0] }}
                      viewport={{ once: true, amount: 0.8 }}
                      transition={{ duration: 1.3, ease: EASE.out, delay: 0.2 }}
                      aria-hidden
                    />
                  </motion.span>
                  <Reveal delay={0.08 + i * 0.05} x={40} y={10}>
                    <div className="glass rounded-2xl p-6 md:p-7">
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
