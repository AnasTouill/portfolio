import { motion } from 'framer-motion';
import { srcSet } from '../lib/images';
import { MapPin } from 'lucide-react';
import { LANGUAGES, PROFILE, STATS } from '../data/profile';
import { Counter, Reveal, SectionHeading } from './ui';

function Portrait() {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[380px]">
      {/* orbits */}
      <div className="absolute inset-0 animate-spin-slow rounded-full border border-dashed border-mint-300/25" />
      <div className="absolute inset-[-7%] animate-spin-rev rounded-full border border-white/[0.06]">
        <span className="absolute left-1/2 top-0 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-mint-300 shadow-[0_0_16px_#86efd3]" />
        <span className="absolute bottom-[14%] left-[3%] h-2 w-2 rounded-full bg-lilac-400 shadow-[0_0_14px_#b18cff]" />
      </div>
      <div className="absolute inset-[9%] overflow-hidden rounded-full border border-white/15 bg-ink-800 shadow-[0_30px_90px_-30px_rgba(95,227,192,0.45)]">
        <img src={PROFILE.photo} srcSet={srcSet(PROFILE.photo)} sizes="(min-width: 1024px) 360px, 70vw" alt={PROFILE.name} className="h-full w-full object-cover" loading="lazy" decoding="async" width={640} height={640} />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950/50 via-transparent to-transparent" />
      </div>
      <div className="glass absolute -bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm text-white/80">
        <MapPin size={14} className="text-mint-300" /> Based in {PROFILE.location}
      </div>
    </div>
  );
}

export default function About() {
  return (
    <section id="about" data-formation="1" data-o="0.32" data-y="-0.35" className="section">
      <div className="container-x">
        <SectionHeading index="01" label="About" title={<>I turn data into products people <span className="text-gradient">actually use.</span></>} />
        <div className="grid items-start gap-14 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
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
                        transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1], delay: 0.1 * i }}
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
