import { AnimatePresence, motion, useInView } from 'framer-motion';
import { srcSet } from '../lib/images';
import { Award, Building2, ChevronDown, Flame, Radar, Rocket, ShieldCheck, Sparkles, Trophy, ZoomIn } from 'lucide-react';
import { lazy, Suspense, useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { PROJECTS, type Project } from '../data/profile';
import { Lightbox } from './Effects';
import ProjectGallery, { type Slide } from './ProjectGallery';
import { Chip, MaskReveal, Reveal, Scramble, SectionHeading, SplitReveal, Stagger, StaggerItem } from './ui';

const CityScene = lazy(() => import('../three/CityScene'));
const OlistViz = lazy(() => import('./viz/OlistViz'));
const BarchaViz = lazy(() => import('./viz/BarchaViz'));

const demo = (node: ReactNode) => (
  <Suspense fallback={<div className="grid h-full min-h-[240px] w-full place-items-center font-mono text-xs text-white/50">loading demo…</div>}>{node}</Suspense>
);

function CityViz() {
  const ref = useRef<HTMLDivElement>(null);
  const active = useInView(ref, { margin: '120px' });
  return (
    <div ref={ref} className="relative h-full w-full">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(29,74,88,0.35),transparent_70%)]" />
      <Suspense fallback={null}>
        <CityScene active={active} />
      </Suspense>
      <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-2">
        <span className="chip !bg-ink-900/90">
          <Building2 size={13} className="text-mint-300" /> three.js
        </span>
        <span className="chip !bg-ink-900/90">
          <Radar size={13} className="text-mint-300" /> zones
        </span>
        <span className="chip !bg-ink-900/90">
          <Flame size={13} className="text-[#ff5d5d]" /> fire alert
        </span>
        <span className="hidden sm:inline-flex chip !bg-ink-900/90">
          <ShieldCheck size={13} className="text-azure-400" /> RFID
        </span>
      </div>
    </div>
  );
}

/** Interactive demos that join the gallery as a slide. */
const DEMOS: Record<string, () => ReactNode> = {
  olist: () => demo(<OlistViz />),
  barchathon: () => demo(<BarchaViz />),
  urbantech: () => <CityViz />,
};

function ProjectCertificate({ cert }: { cert: NonNullable<Project['certificate']> }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group flex w-full items-stretch overflow-hidden rounded-2xl border border-ember-400/35 bg-ink-900/90 text-left transition hover:border-ember-400/70"
        aria-label={`Open the ${cert.title} certificate`}
      >
        <span className="relative w-[40%] shrink-0 overflow-hidden bg-white">
          <img src={cert.image} srcSet={srcSet(cert.image)} sizes="(min-width: 1024px) 14vw, 40vw" alt="" loading="lazy" decoding="async" className="h-full w-full object-cover object-top transition duration-700 group-hover:scale-105" />
        </span>
        <span className="flex flex-1 flex-col justify-center gap-1 p-4">
          <span className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-ember-300">
            <Trophy size={13} /> {cert.kicker}
          </span>
          <span className="font-display text-[17px] font-semibold leading-snug text-white">{cert.title}</span>
          <span className="mt-1 flex items-center gap-1.5 text-[13px] font-medium text-mint-200">
            <ZoomIn size={14} /> View certificate
          </span>
        </span>
      </button>
      <Lightbox src={open ? cert.image : null} alt={`${cert.title} certificate`} onClose={close} />
    </>
  );
}

/** Collapsed details: the long description stays one click away. */
function Details({ p }: { p: Project }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-2xl border border-white/10 bg-ink-900/70">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-[14px] font-semibold text-white/90 transition hover:text-white"
      >
        What I built
        <ChevronDown size={18} className={`transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }} className="overflow-hidden">
            <div className="px-4 pb-4">
              {p.groups ? (
                <div className="grid gap-4">
                  {p.groups.map((g) => (
                    <div key={g.label}>
                      <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-mint-300">{g.label}</div>
                      <ul className="bullets mt-2 !text-[15px]">
                        {g.bullets.map((b) => (
                          <li key={b}>{b}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              ) : (
                <ul className="bullets !text-[15px]">
                  {p.bullets?.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              )}
              <p className="mt-3 text-[13px] text-white/60">{p.context}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Compact horizontal timeline (BarchaThon's incubation journey). */
function JourneyStrip({ journey, accent }: { journey: NonNullable<Project['journey']>; accent: string }) {
  return (
    <div className="mt-8 rounded-[1.5rem] border border-white/10 bg-ink-900/80 p-5 sm:p-6">
      <div className="flex items-center gap-2 font-mono text-[12px] uppercase tracking-[0.22em]" style={{ color: accent }}>
        <Rocket size={15} /> {journey.title}
      </div>
      <ol className="relative mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0">
        <span className="absolute left-0 right-0 top-[7px] hidden h-px bg-white/15 lg:block" aria-hidden />
        {/* the journey line draws itself across the steps */}
        <motion.span
          className="absolute left-0 right-0 top-[7px] hidden h-px origin-left lg:block"
          style={{ background: `linear-gradient(90deg, ${accent}, ${accent}22)` }}
          initial={{ scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true, amount: 0.6 }}
          transition={{ duration: 1.6, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
          aria-hidden
        />
        {journey.steps.map((s, k) => (
          <motion.li
            key={s.title}
            className="relative flex gap-3 lg:block lg:pr-6"
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ duration: 0.6, delay: k * 0.12 }}
          >
            <span className="relative mt-0.5 grid h-3.5 w-3.5 shrink-0 place-items-center rounded-full border-2" style={{ borderColor: s.current ? accent : 'rgba(255,255,255,0.45)', background: s.current ? accent : '#05070d' }}>
              {s.current && <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60" style={{ background: accent }} />}
            </span>
            <div className="lg:mt-3">
              <div className="font-mono text-[12px] text-white/70">{s.date}</div>
              <div className="mt-0.5 font-display text-[16px] font-semibold leading-snug" style={{ color: s.current ? accent : '#fff' }}>
                {s.title}
              </div>
            </div>
          </motion.li>
        ))}
      </ol>
    </div>
  );
}

function ProjectRow({ p, index }: { p: Project; index: number }) {
  const flip = index % 2 === 1;
  const slides = useMemo<Slide[]>(() => {
    const out: Slide[] = p.media.map((m) => ({ kind: 'image', ...m }));
    const demo = DEMOS[p.id];
    if (p.interactive && demo) out.push({ kind: 'node', label: p.interactive.label, caption: p.interactive.caption, node: demo });
    return out;
  }, [p]);

  return (
    <article className="relative">
      <Reveal>
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div>
            <div className="flex items-center gap-3 font-mono text-[13px] text-white/70">
              <span style={{ color: p.accent }}>0{index + 1}</span>
              <span className="h-px w-8 bg-white/30" />
              <Scramble text={p.period} delay={0.1} />
            </div>
            <h3 className="mt-3 font-display text-[2.1rem] font-semibold leading-[1.05] tracking-tight text-white md:text-5xl">
              <SplitReveal delay={0.08}>
                {p.title} <span className="text-white/35">/</span> <span className="text-gradient">{p.kicker}</span>
              </SplitReveal>
            </h3>
          </div>
          {p.award && (
            <div className="flex max-w-md items-start gap-2 rounded-2xl border border-ember-400/40 bg-ember-400/[0.1] px-4 py-2.5 text-[14px] font-medium text-ember-300">
              <Award size={17} className="mt-0.5 shrink-0" /> {p.award}
            </div>
          )}
        </div>
      </Reveal>

      {/* grid-cols-1 + min-w-0: the thumbnail strip must scroll, never widen the column */}
      <div className="mt-7 grid grid-cols-1 items-start gap-7 lg:grid-cols-12 lg:gap-10">
        <Reveal className={`relative min-w-0 lg:col-span-8 ${flip ? 'lg:order-2' : ''}`}>
          {/* soft glow in the project's colour behind the gallery */}
          <div className="pointer-events-none absolute -inset-10 -z-10 rounded-[3rem] opacity-40" style={{ background: `radial-gradient(ellipse at 50% 60%, ${p.accent}55, transparent 68%)` }} aria-hidden />
          <MaskReveal delay={0.05}>
            <ProjectGallery slides={slides} accent={p.accent} badge={p.badge} />
          </MaskReveal>
        </Reveal>

        <div className={`grid min-w-0 gap-5 lg:col-span-4 ${flip ? 'lg:order-1' : ''}`}>
          <Reveal>
            <p className="font-display text-[1.35rem] font-medium leading-snug text-white md:text-2xl">{p.summary}</p>
          </Reveal>
          <Stagger as="ul" className="grid gap-2.5" delay={0.1}>
            {p.highlights.map((h) => (
              <StaggerItem as="li" kind="slide" key={h} className="flex items-start gap-3 rounded-xl border border-white/10 bg-ink-900/80 px-4 py-3 text-[15px] font-medium text-white/90">
                <Sparkles size={16} className="mt-0.5 shrink-0" style={{ color: p.accent }} />
                {h}
              </StaggerItem>
            ))}
          </Stagger>
          {p.certificate && (
            <Reveal delay={0.08}>
              <ProjectCertificate cert={p.certificate} />
            </Reveal>
          )}
          <Stagger className="flex flex-wrap gap-2" stagger={0.04} delay={0.15}>
            {p.tags.map((t) => (
              <StaggerItem as="span" kind="pop" key={t} className="inline-flex">
                <Chip>{t}</Chip>
              </StaggerItem>
            ))}
          </Stagger>
          <Reveal delay={0.12}>
            <Details p={p} />
          </Reveal>
        </div>
      </div>

      {p.journey && <JourneyStrip journey={p.journey} accent={p.accent} />}
    </article>
  );
}

export default function Projects() {
  return (
    <section id="projects" data-formation="3" data-o="0.14" className="section">
      <div className="container-x">
        <SectionHeading
          index="03"
          label="Selected projects"
          title={
            <>
              From data warehouses to <span className="text-gradient">AI-powered platforms.</span>
            </>
          }
          intro="Real screenshots and charts from each project. Click any image to view it full screen."
        />
        <div className="grid gap-28 md:gap-40">
          {PROJECTS.map((p, i) => (
            <ProjectRow key={p.id} p={p} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
