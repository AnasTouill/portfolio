import { Award, ChevronLeft, ChevronRight, Sparkles, Trophy, X, ZoomIn } from 'lucide-react';
import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKey, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { PROJECTS, type Project } from '../data/profile';
import { srcSet } from '../lib/images';
import { useModalLayer } from '../lib/modal';
import { prefersReducedMotion } from '../lib/motion';
import { enter } from '../lib/reveal';
import { sceneState } from '../lib/sceneState';
import { Lightbox } from './Effects';
import { demoOf } from './projectDemos';
import ProjectGallery, { type Slide } from './ProjectGallery';
import { Chip } from './ui';

/** eases in for a moment (while the card dissolves into the window), then a long soft landing */
const FLY = 'cubic-bezier(0.45, 0.05, 0.1, 1)';
const OPEN = 560;
const CLOSE = 420;
/** from here on the closing window is practically on top of its card and can dissolve into it */
const LAND = 0.55;

/** The transform that puts the window's stage exactly over the card, or null if the card isn't on screen. */
function overCard(panel: HTMLElement, cover: HTMLElement | null): string | null {
  const stage = panel.querySelector<HTMLElement>('[data-stage]');
  if (!stage || !cover) return null;
  const c = cover.getBoundingClientRect();
  const s = stage.getBoundingClientRect();
  const p = panel.getBoundingClientRect();
  if (!c.width || !s.width || c.bottom < 40 || c.top > window.innerHeight - 40 || s.bottom < p.top + 80) return null;
  const k = c.width / s.width;
  const x = c.left - p.left - (s.left - p.left) * k;
  const y = c.top + c.height / 2 - p.top - (s.top + s.height / 2 - p.top) * k;
  return `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${k.toFixed(4)})`;
}

function Certificate({ cert }: { cert: NonNullable<Project['certificate']> }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group flex w-full items-stretch overflow-hidden rounded-2xl border border-ember-400/35 bg-ink-950/60 text-left transition-colors hover:border-ember-400/70"
        aria-label={`Open the ${cert.title} certificate`}
      >
        <span className="relative w-[34%] shrink-0 overflow-hidden bg-white">
          <img src={cert.image} srcSet={srcSet(cert.image)} sizes="160px" alt="" decoding="async" className="absolute inset-0 h-full w-full object-cover object-top transition-transform duration-700 group-hover:scale-105" />
        </span>
        <span className="flex flex-1 flex-col justify-center gap-1 p-3.5">
          <span className="flex items-center gap-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.16em] text-ember-300">
            <Trophy size={13} /> {cert.kicker}
          </span>
          <span className="font-display text-[16px] font-semibold leading-snug text-white">{cert.title}</span>
          <span className="flex items-center gap-1.5 text-[13px] font-medium text-mint-200">
            <ZoomIn size={14} /> View certificate
          </span>
        </span>
      </button>
      <Lightbox src={open ? cert.image : null} alt={`${cert.title} certificate`} onClose={close} />
    </>
  );
}

function Overview({ p }: { p: Project }) {
  return (
    <div className="grid gap-4">
      <p data-item="" className="text-[17px] font-medium leading-relaxed text-white/95">
        {p.summary}
      </p>
      <ul className="grid gap-2">
        {p.highlights.map((h) => (
          <li data-item="" key={h} className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.035] px-3.5 py-2.5 text-[14.5px] font-medium leading-snug text-white/90">
            <Sparkles size={15} className="mt-0.5 shrink-0" style={{ color: p.accent }} />
            {h}
          </li>
        ))}
      </ul>
      {p.certificate ? (
        <div data-item="">
          <Certificate cert={p.certificate} />
        </div>
      ) : (
        p.award && (
          <p data-item="" className="flex items-start gap-2 rounded-xl border border-ember-400/40 bg-ember-400/[0.1] px-3.5 py-2.5 text-[14px] font-medium leading-snug text-ember-300">
            <Award size={16} className="mt-0.5 shrink-0" /> {p.award}
          </p>
        )
      )}
    </div>
  );
}

function Built({ p }: { p: Project }) {
  const groups = p.groups ?? [{ label: '', bullets: p.bullets ?? [] }];
  return (
    <div className="grid gap-5">
      {groups.map((g) => (
        <div key={g.label}>
          {g.label && <h4 className="mb-2.5 font-mono text-[11px] uppercase tracking-[0.2em] text-mint-300">{g.label}</h4>}
          <ul className="bullets !text-[15px]">
            {g.bullets.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function Journey({ journey, accent }: { journey: NonNullable<Project['journey']>; accent: string }) {
  return (
    <ol className="relative grid gap-4 pl-7">
      <span className="absolute bottom-2 left-[6px] top-2 w-px" style={{ background: `linear-gradient(${accent}, ${accent}22)` }} aria-hidden />
      {journey.steps.map((s) => (
        <li key={s.title} className="relative">
          <span className="absolute -left-7 top-1 grid h-3.5 w-3.5 place-items-center rounded-full border-2" style={{ borderColor: s.current ? accent : 'rgba(255,255,255,0.45)', background: s.current ? accent : '#080c16' }}>
            {s.current && <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60" style={{ background: accent }} />}
          </span>
          <div className="font-mono text-[12px] text-white/65">{s.date}</div>
          <div className="mt-0.5 font-display text-[16px] font-semibold leading-snug" style={{ color: s.current ? accent : '#fff' }}>
            {s.title}
          </div>
          <p className="mt-0.5 text-[13.5px] leading-snug text-white/75">{s.text}</p>
        </li>
      ))}
    </ol>
  );
}

/** Title, tabs and the open tab: what used to be a long column is one click away instead. */
function Info({ p }: { p: Project }) {
  const id = useId();
  const [tab, setTab] = useState(0);
  const pane = useRef<HTMLDivElement>(null);
  const tabs = useMemo(() => {
    const out: { label: string; body: ReactNode }[] = [
      { label: 'Overview', body: <Overview p={p} /> },
      { label: 'What I built', body: <Built p={p} /> },
    ];
    if (p.journey) out.push({ label: 'Journey', body: <Journey journey={p.journey} accent={p.accent} /> });
    return out;
  }, [p]);

  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!pane.current) return;
    pane.current.scrollTop = 0;
    if (!prefersReducedMotion()) enter(pane.current, { y: 10, duration: 0.4 });
  }, [tab]);

  const onKey = (e: ReactKey<HTMLDivElement>) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault(); // these arrows move between tabs, not between pictures
    const next = (tab + d + tabs.length) % tabs.length;
    setTab(next);
    (e.currentTarget.children[next] as HTMLElement).focus();
  };

  return (
    <div className="flex min-w-0 flex-col lg:col-start-2 lg:min-h-0 lg:row-span-2 lg:row-start-1">
      <div data-item="" className="font-mono text-[12.5px] text-white/65">
        {p.period}
      </div>
      <h3 data-item="" className="mt-2 font-display text-[1.75rem] font-semibold leading-[1.1] tracking-tight text-white xl:text-[2rem]">
        {p.title}
        <span className="text-gradient block text-[0.72em] leading-[1.25]">{p.kicker}</span>
      </h3>
      <div data-item="" role="tablist" aria-label={`About ${p.title}`} onKeyDown={onKey} className="mt-4 flex shrink-0 gap-1 rounded-full border border-white/10 bg-ink-950/70 p-1">
        {tabs.map((t, k) => (
          <button
            key={t.label}
            type="button"
            role="tab"
            id={`${id}-t${k}`}
            aria-selected={k === tab}
            aria-controls={`${id}-p`}
            tabIndex={k === tab ? 0 : -1}
            onClick={() => setTab(k)}
            className={`flex-1 whitespace-nowrap rounded-full px-3 py-2.5 text-[13.5px] font-semibold sm:py-1.5 transition-colors duration-300 ${k === tab ? 'bg-white/[0.12] text-white' : 'text-white/65 hover:text-white'}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div ref={pane} role="tabpanel" id={`${id}-p`} aria-labelledby={`${id}-t${tab}`} className="thin-y mt-4 lg:-mr-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-3">
        {tabs[tab].body}
      </div>
    </div>
  );
}

interface Props {
  index: number;
  /** set by the parent to play the exit; `onClosed` follows when it is over */
  closing: boolean;
  /** play the opening once, unseen and out of reach, then call `onClosed` (see Rehearsal) */
  rehearsal?: boolean;
  /** the project's card, which the window grows out of and returns to */
  coverOf: (index: number) => HTMLElement | null;
  onIndex: (index: number) => void;
  onClose: () => void;
  onClosed: () => void;
}

/**
 * A project in a window of its own. Opening is one transform on the whole window: it starts scaled
 * so that its stage lies exactly over the clicked card (the same picture), and everything around the
 * stage fades in on the way. Only transforms and opacity move, so it runs on the compositor.
 */
export default function ProjectWindow({ index, closing, rehearsal = false, coverOf, onIndex, onClose, onClosed }: Props) {
  const p = PROJECTS[index];
  const scrim = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const step = useRef<((d: number) => void) | null>(null);
  const cover = useRef(coverOf);
  cover.current = coverOf;

  const slides = useMemo<Slide[]>(() => {
    const out: Slide[] = p.media.map((m) => ({ kind: 'image', ...m }));
    const demo = demoOf(p.id);
    if (p.interactive && demo) out.push({ kind: 'node', label: p.interactive.label, caption: p.interactive.caption, node: demo });
    return out;
  }, [p]);

  useModalLayer(!closing && !rehearsal, panel, (e) => {
    if (e.key === 'Escape') onClose();
    else if (e.key === 'ArrowRight') step.current?.(1);
    else if (e.key === 'ArrowLeft') step.current?.(-1);
    else return false;
    return true;
  });

  // the card has "become" the window while that is open, so its place stays empty until it is back
  const away = useRef<Animation | null>(null);
  const take = (i: number, ms: number) => {
    away.current?.cancel();
    away.current = cover.current(i)?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'forwards' }) ?? null;
  };
  useLayoutEffect(() => () => away.current?.cancel(), []);

  const closed = useRef(onClosed);
  closed.current = onClosed;

  // ---- opening
  const opening = useRef<Animation[]>([]);
  useLayoutEffect(() => {
    const el = panel.current;
    if (!el || !scrim.current) return;
    // the particles behind the window are all but invisible: let them rest once it is open
    const rest = () => {
      sceneState.paused = true;
    };
    const wake = () => {
      sceneState.paused = false;
    };
    if (prefersReducedMotion()) {
      rest();
      return wake;
    }
    const run: Animation[] = [];
    const play = (n: Element, frames: Keyframe[], o: KeyframeAnimationOptions) => run.push(n.animate(frames, { fill: 'backwards', ...o }));
    const fade: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];
    const from = rehearsal ? 'translate(40px, 40px) scale(0.6)' : overCard(el, cover.current(index));
    play(scrim.current, fade, { duration: 360, easing: 'ease-out' });
    const main = el.animate([{ transform: from ?? 'translateY(28px)' }, { transform: 'none' }], { duration: OPEN, easing: FLY, fill: 'backwards' });
    run.push(main);
    if (from) {
      const stage = el.querySelector('[data-stage]');
      if (stage) play(stage, fade, { duration: 110 });
      if (!rehearsal) take(index, 110);
      el.querySelectorAll('[data-fade]').forEach((n) => play(n, fade, { duration: 320, delay: 130, easing: 'ease-out' }));
    } else play(el, fade, { duration: 260, easing: 'ease-out' });
    el.querySelectorAll('[data-item]').forEach((n, k) => run.push(enter(n, { y: 18, duration: 0.6, delay: 0.24 + k * 0.045 })));
    // a rehearsal lasts until everything has settled: the window at rest is drawn differently again
    if (rehearsal) {
      Promise.all(run.map((a) => a.finished)).then(
        () => closed.current(),
        () => {}, // cancelled: the visitor opened a project first
      );
    } else main.onfinish = rest;
    opening.current = run;
    return () => {
      run.forEach((a) => a.cancel());
      wake();
    };
    // plays once, for the project the window was opened with
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- another project in the same window
  const shown = useRef(index);
  useLayoutEffect(() => {
    if (shown.current === index) return;
    const d = index > shown.current ? 1 : -1;
    shown.current = index;
    if (away.current) take(index, 0);
    if (!prefersReducedMotion()) panel.current?.querySelectorAll('[data-swap] > *').forEach((n, k) => enter(n, { x: d * 36, duration: 0.55, delay: k * 0.05 }));
  }, [index]);

  // ---- closing
  useLayoutEffect(() => {
    if (!closing) return;
    sceneState.paused = false;
    const el = panel.current;
    let over = false;
    // the timer is a safety net: whatever happens to the animation, the window leaves the page
    const end = () => {
      if (over) return;
      over = true;
      closed.current();
    };
    if (!el || !scrim.current || prefersReducedMotion()) {
      end();
      return;
    }
    // it may still be opening: carry on from where it is
    const now = getComputedStyle(el).transform;
    const dim = getComputedStyle(scrim.current).opacity;
    opening.current.forEach((a) => a.cancel());
    const to = overCard(el, cover.current(index));
    const o = { duration: CLOSE, easing: FLY, fill: 'forwards' } as const;
    scrim.current.animate([{ opacity: dim }, { opacity: 0 }], { ...o, easing: 'ease-in-out' });
    const main = el.animate([{ transform: now }, { transform: to ?? 'translateY(28px)' }], o);
    away.current?.cancel();
    if (to) {
      away.current = cover.current(index)?.animate([{ opacity: 0 }, { opacity: 0 }], { duration: CLOSE * LAND }) ?? null;
      el.querySelectorAll('[data-fade], [data-swap] > :not([data-gallery])').forEach((n) => n.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170, fill: 'forwards' }));
      el.querySelector('[data-stage]')?.animate([{ opacity: 1 }, { opacity: 1, offset: LAND }, { opacity: 0 }], { duration: CLOSE, fill: 'forwards' });
    } else el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: 'forwards' });
    main.onfinish = end;
    const safety = window.setTimeout(end, CLOSE + 200);
    return () => window.clearTimeout(safety);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closing]);

  const go = (d: number) => onIndex((index + d + PROJECTS.length) % PROJECTS.length);
  const next = PROJECTS[(index + 1) % PROJECTS.length];
  const prev = PROJECTS[(index - 1 + PROJECTS.length) % PROJECTS.length];

  return createPortal(
    <div className={`fixed inset-0 z-[150] grid place-items-center sm:p-4 ${closing ? 'pointer-events-none' : ''} ${rehearsal ? 'pointer-events-none opacity-[0.01]' : ''}`} data-lenis-prevent {...(rehearsal ? { inert: '', 'aria-hidden': true, 'data-rehearsal': '' } : {})}>
      <div ref={scrim} className="absolute inset-0 bg-[#03050a]/[0.86]" onClick={onClose} aria-hidden />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={`${p.title}, ${p.kicker}`}
        tabIndex={-1}
        className="project-window relative flex origin-top-left flex-col !outline-none"
      >
        {/* the window itself, as a layer of its own so it can fade in around the stage */}
        <div data-fade="" className="absolute inset-0 overflow-hidden border-white/[0.14] bg-ink-900 shadow-[0_40px_120px_-20px_rgba(0,0,0,0.9)] sm:rounded-[1.6rem] sm:border" aria-hidden>
          <div key={p.id} className="absolute inset-0" style={{ background: `radial-gradient(70% 90% at 25% 0%, ${p.accent}1c, transparent 70%)` }} />
        </div>

        <div data-fade="" className="relative flex h-[52px] shrink-0 items-center gap-3 border-b border-white/10 pl-4 pr-2.5 sm:pl-5">
          <span className="hidden gap-1.5 sm:flex" aria-hidden>
            <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]/80" />
          </span>
          <span className="min-w-0 truncate font-mono text-[12px] text-white/55">
            projects/<span className="text-white/90">{p.id}</span>
          </span>
          <span className="ml-auto flex items-center gap-1.5">
            <span className="mr-1 whitespace-nowrap font-mono text-[12px] text-white/60">
              {index + 1} / {PROJECTS.length}
            </span>
            <button type="button" onClick={() => go(-1)} aria-label={`Previous project: ${prev.title}`} title={prev.title} className="window-btn">
              <ChevronLeft size={17} />
            </button>
            <button type="button" onClick={() => go(1)} aria-label={`Next project: ${next.title}`} title={next.title} className="window-btn">
              <ChevronRight size={17} />
            </button>
            <button type="button" onClick={onClose} aria-label="Close project" title="Close" className="window-btn ml-1.5">
              <X size={17} />
            </button>
          </span>
        </div>

        <div
          key={p.id}
          data-swap=""
          className="thin-y relative grid min-h-0 flex-1 grid-cols-1 content-start gap-5 overflow-y-auto overscroll-contain p-3 pb-8 sm:p-5 lg:grid-cols-[minmax(0,1.62fr)_minmax(0,1fr)] lg:grid-rows-[auto_minmax(0,1fr)] lg:gap-x-7 lg:gap-y-4 lg:overflow-hidden lg:p-5"
        >
          <div data-gallery="" className="min-w-0">
            <ProjectGallery slides={slides} accent={p.accent} badge={p.badge} step={step} />
          </div>
          <Info p={p} />
          <div data-item="" className="min-w-0 lg:overflow-hidden">
            <div className="flex flex-wrap gap-2">
              {p.tags.map((t) => (
                <Chip key={t}>{t}</Chip>
              ))}
            </div>
            <p className="mt-3 text-[13px] text-white/60">{p.context}</p>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
