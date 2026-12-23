import { Award, BrainCircuit, Cpu, Droplets, Route, Satellite, Sun, Tags, Trophy } from 'lucide-react';
import { lazy, Suspense, useRef, useState } from 'react';
import { AIN_MIZU } from '../data/profile';
import { preload, srcSet } from '../lib/images';
import { viewport } from '../lib/layout';
import { scrollState } from '../lib/smoothScroll';
import { useWarmUp } from '../lib/useWarmUp';
import { useScrollTick } from '../lib/useScrollTick';
import { Lightbox } from './Effects';
import { Chip, MaskReveal, Reveal, Scramble, SectionHeading, Stagger, StaggerItem } from './ui';

const CERT = 'img/cert-kizuna.jpg';
const PhysarumSim = lazy(() => import('./PhysarumSim'));

const ICONS = { see: Satellite, predict: BrainCircuit, classify: Tags, route: Route, power: Sun, act: Cpu } as const;
const STEP_COLORS = ['#7aa2ff', '#b18cff', '#ffc37a', '#5fe3c0', '#ffd166', '#ff8fb1'];

function Pipeline() {
  return (
    <div className="relative">
      {/* animated data line behind the step icons (wide screens) */}
      <div className="pointer-events-none absolute left-[8%] right-[8%] top-[34px] hidden h-px xl:block" aria-hidden>
        <div className="h-full w-full bg-white/10" />
        <div className="flow-line absolute inset-0" />
      </div>
      <Stagger as="ol" className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-6">
        {AIN_MIZU.steps.map((s, i) => {
          const Icon = ICONS[s.key as keyof typeof ICONS];
          return (
            <StaggerItem
              as="li"
              key={s.key}
              className="glass group relative grid h-full grid-cols-[auto_minmax(0,1fr)] content-start gap-x-4 rounded-2xl p-4 transition-colors duration-300 hover:border-white/20 sm:block sm:p-5"
            >
                <div
                  className="relative z-10 row-span-2 grid h-11 w-11 place-items-center rounded-xl border bg-ink-900"
                  style={{ borderColor: `${STEP_COLORS[i]}55`, color: STEP_COLORS[i], boxShadow: `0 0 24px -6px ${STEP_COLORS[i]}88` }}
                >
                  <Icon size={20} />
                </div>
                <div className="flex items-baseline gap-2 sm:mt-4">
                  <span className="font-mono text-xs text-white/60">0{i + 1}</span>
                  <h4 className="font-display text-lg font-semibold text-white">{s.title}</h4>
                </div>
                <p className="mt-1 text-[14.5px] leading-relaxed text-white/78 sm:mt-1.5 sm:text-sm">{s.text}</p>
            </StaggerItem>
          );
        })}
      </Stagger>
    </div>
  );
}

/** Cinematic project cover with scroll parallax and the hackathon result on top. */
function Cover({ onCert }: { onCert: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  // gentle parallax: the image's own title (top right) must stay inside the frame
  useScrollTick(ref, ({ top, h }) => {
    const p = Math.min(1, Math.max(0, (scrollState.y + viewport.h - top) / (viewport.h + h)));
    if (img.current) img.current.style.transform = `translate3d(0,${(p * 4 - 2).toFixed(3)}%,0) scale(${(1.07 - 0.07 * p).toFixed(4)})`;
  });
  return (
    <MaskReveal>
      <div ref={ref} className="relative overflow-hidden rounded-[2rem] border border-white/10 shadow-[0_50px_140px_-50px_rgba(95,227,192,0.45)]">
        {/* whole image always visible (16:9); on phones the text sits under it instead of on top */}
        <div className="relative aspect-video overflow-hidden">
          <img
            ref={img}
            src={AIN_MIZU.cover}
            srcSet={srcSet(AIN_MIZU.cover)}
            sizes="(min-width: 1280px) 1216px, 94vw"
            alt="Ain-Mizu: from a slime mold's network to a smart irrigation network over farm fields"
            className="absolute inset-0 h-full w-full origin-top object-cover object-top"
            loading="lazy"
            decoding="async"
          />
          <div className="absolute inset-0 hidden bg-gradient-to-t from-ink-950 via-ink-950/30 to-transparent sm:block" />
          <div className="absolute inset-0 hidden bg-gradient-to-r from-ink-950/60 via-transparent to-transparent sm:block" />
          <div className="absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-ink-900 to-transparent sm:hidden" />
        </div>

        <div className="relative bg-ink-900 sm:absolute sm:inset-0 sm:bg-transparent">
          <div className="flex flex-col gap-5 p-5 sm:absolute sm:inset-x-0 sm:bottom-0 sm:p-8 lg:flex-row lg:items-end lg:justify-between lg:p-10">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="chip !border-ember-400/60 !bg-black/60 !text-ember-300">
                  <Trophy size={14} /> {AIN_MIZU.badge}
                </span>
                <span className="chip !bg-black/60 !text-white/90">{AIN_MIZU.event}</span>
              </div>
              <h3 className="mt-4 font-display text-4xl font-bold tracking-tight text-white sm:text-6xl">{AIN_MIZU.name}</h3>
              <p className="mt-2 flex items-center gap-2 text-sm text-white/85 sm:text-base">
                <Droplets size={16} className="text-mint-300" /> {AIN_MIZU.meta}
              </p>
            </div>
            <button type="button" onClick={onCert} onPointerEnter={() => preload(CERT)} className="btn-ghost pointer-events-auto w-fit whitespace-nowrap !bg-black/55 !text-white max-[359px]:!px-4 max-[359px]:text-[14.5px]">
              <Award size={16} /> View finalist certificate
            </button>
          </div>
        </div>
      </div>
    </MaskReveal>
  );
}

/** holds the simulation's exact height (stage plus caption bar), so nothing below moves when it arrives */
const simPlaceholder = (
  <div className="overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#04070d]" aria-hidden>
    <div className="aspect-[360/264] w-full" />
    <div className="h-[107px] border-t border-white/10 sm:h-[61px]" />
  </div>
);

export default function AinMizu() {
  const [cert, setCert] = useState<string | null>(null);
  const sim = useRef<HTMLDivElement>(null);
  const simOn = useWarmUp(sim);
  return (
    <section id="ain-mizu" data-formation="2" data-o="0.2" data-y="-0.45" className="section">
      <div className="container-x">
        <SectionHeading
          index="02"
          label="Featured · Hackathon"
          title={
            <>
              Ain-Mizu, <span className="text-gradient">{AIN_MIZU.subtitle.toLowerCase()}</span>
            </>
          }
        />

        <Cover onCert={() => setCert(CERT)} />

        <div className="mt-10 grid gap-10 sm:mt-16 lg:grid-cols-[1fr_1.25fr] lg:gap-14">
          <div>
            <Stagger className="grid grid-cols-2 gap-3" stagger={0.12}>
              {AIN_MIZU.meaning.map((m) => (
                <StaggerItem kind="pop" key={m.word} className="glass rounded-2xl p-4 sm:p-5">
                  <div className="font-display text-4xl font-semibold text-white" lang={m.word === 'Ain' ? 'ar' : 'ja'}>
                    {m.script}
                  </div>
                  <div className="mt-3 font-display text-lg text-white/90">{m.word}</div>
                  <div className="text-sm text-white/72">{m.note}</div>
                </StaggerItem>
              ))}
            </Stagger>

            <Reveal delay={0.1}>
              <p className="mt-7 text-[16.5px] leading-relaxed text-white/85 sm:mt-8 sm:text-lg">{AIN_MIZU.pitch}</p>
            </Reveal>

            <Reveal delay={0.15}>
              <blockquote className="mt-8 border-l-2 border-mint-300/60 pl-4 font-display text-lg italic text-white/80">
                “{AIN_MIZU.slogan}”
                <span className="mt-1 block font-sans text-sm not-italic text-white/75">KIZUNA 2026 motto</span>
              </blockquote>
            </Reveal>
          </div>

          <Reveal delay={0.1}>
            <div ref={sim}>
              {simOn ? (
                <Suspense fallback={simPlaceholder}>
                  <PhysarumSim />
                </Suspense>
              ) : (
                simPlaceholder
              )}
            </div>
            <p className="mt-3 text-sm leading-relaxed text-white/70">
              From nature to smart irrigation: like a slime mold (<em>Physarum polycephalum</em>) searching for food, Ain-Mizu grows toward the
              fields that need water, keeps only the shortest tubes and turns them into the pipe plan.
            </p>
          </Reveal>
        </div>

        <div className="mt-14 sm:mt-20">
          <Reveal>
            <h3 className="mb-5 font-mono text-xs uppercase leading-relaxed tracking-[0.12em] text-white/70 sm:mb-6 sm:tracking-[0.25em]">
              <Scramble text="How it works · from satellite to valve" />
            </h3>
          </Reveal>
          <Pipeline />
        </div>

        <div className="mt-10 grid grid-cols-2 gap-3 sm:mt-14 lg:grid-cols-4">
          {AIN_MIZU.metrics.map((m, i) => (
            <Reveal key={m.label} delay={i * 0.06}>
              <div className="glass h-full rounded-2xl p-4 transition-transform sm:p-6 duration-300 ease-out hover:-translate-y-1">
                <div className="whitespace-nowrap font-display text-[clamp(1.5rem,7.4vw,2.25rem)] font-semibold tracking-tight text-gradient sm:text-4xl">{m.value}</div>
                <p className="mt-2 text-sm text-white/80">{m.label}</p>
                {m.note && <p className="mt-2 font-mono text-[11.5px] uppercase tracking-[0.14em] text-white/60">{m.note}</p>}
              </div>
            </Reveal>
          ))}
        </div>

        <Reveal className="mt-10">
          <Stagger className="flex flex-wrap gap-2" stagger={0.035}>
            {AIN_MIZU.stack.map((t) => (
              <StaggerItem as="span" kind="pop" key={t} className="inline-flex">
                <Chip>{t}</Chip>
              </StaggerItem>
            ))}
          </Stagger>
          <p className="mt-4 text-sm text-white/65">Water and energy figures come from our simulations, not from field measurements.</p>
        </Reveal>
      </div>
      <Lightbox src={cert} alt="KIZUNA 2026 finalist certificate" onClose={() => setCert(null)} />
    </section>
  );
}
