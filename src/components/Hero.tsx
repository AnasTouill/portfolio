import { useInView } from 'framer-motion';
import { ArrowRight, Download, Github, Mail, Trophy } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { PROFILE } from '../data/profile';
import { viewport } from '../lib/layout';
import { bezier, DUR, EASE, isTouch, prefersReducedMotion, STAGGER } from '../lib/motion';
import { enter, useEnterOn } from '../lib/reveal';
import { scrollState } from '../lib/smoothScroll';
import { addTick, ORDER } from '../lib/ticker';
import { useIntroDone } from '../lib/useSceneState';
import { LinkedinIcon, Magnetic } from './ui';

/**
 * As the hero scrolls away its content lags behind the page and dims, so the next section takes over.
 * On touch screens the finger moves the page without waiting for scripts, and anything a script moves
 * against it trembles: there the browser ties the effect to the scroll itself (.hero-out in index.css).
 */
function useScrollOut<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion() || isTouch()) return;
    let last = -1;
    const off = addTick(() => {
      const p = Math.min(1, Math.max(0, scrollState.y / (viewport.h * 0.95)));
      if (Math.abs(p - last) < 0.0005) return;
      last = p;
      if (p >= 1) {
        el.style.visibility = 'hidden';
        el.style.willChange = 'auto';
        return;
      }
      const fade = p < 0.12 ? 0 : (p - 0.12) / 0.88;
      el.style.visibility = '';
      el.style.willChange = ''; // back to the class: its own layer, ready before the first scroll frame
      el.style.transform = p > 0 ? `translate3d(0,${(scrollState.y * 0.32).toFixed(1)}px,0)` : '';
      el.style.opacity = p > 0 ? String(1 - fade * fade * (3 - 2 * fade)) : '';
    }, ORDER.dom);
    return off;
  }, []);
  return ref;
}

/** Fades and rises `delay` seconds after the detonation: the name leaves the blast first, the rest follows. */
function Rise({ start, delay, className, children }: { start: boolean; delay: number; className?: string; children: ReactNode }) {
  const ref = useEnterOn<HTMLDivElement>(start, (el) => enter(el, { y: 18, delay }));
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

function SplitName({ text, start, delay, gradient = false }: { text: string; start: boolean; delay: number; gradient?: boolean }) {
  const ref = useEnterOn<HTMLSpanElement>(start, (el) =>
    Array.from(el.children).forEach((ch, i) =>
      enter(ch, gradient ? { y: '110%', tilt: -55, rotate: 3, perspective: 900, duration: DUR.slow, delay } : { y: '110%', tilt: -70, rotate: 5, perspective: 700, duration: 1.1, delay: delay + i * STAGGER.letter }),
    ),
  );
  return (
    <span ref={ref} className="block overflow-hidden pb-[0.08em]" aria-hidden>
      {gradient ? (
        // gradient text (background-clip) can't paint through per-letter transforms, so this line moves as one piece
        <span className="text-gradient inline-block origin-bottom pr-[0.04em]">{text}</span>
      ) : (
        text.split('').map((ch, i) => (
          <span key={i} className="inline-block origin-bottom">
            {ch}
          </span>
        ))
      )}
    </span>
  );
}

function RotatingWord({ words }: { words: string[] }) {
  const [i, setI] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref);
  useEffect(() => {
    if (!seen) return; // no point swapping words nobody sees while the rest of the page scrolls
    const id = window.setInterval(() => setI((v) => v + 1), 2400);
    return () => window.clearInterval(id);
  }, [seen]);
  // the old word leaves upward as the new one arrives from below
  useLayoutEffect(() => {
    if (!i || !ref.current || prefersReducedMotion()) return;
    const [old, word] = ref.current.children;
    const o = { duration: 700, easing: bezier(EASE.out) };
    old.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-70%)', opacity: 0 }], o);
    word.animate([{ transform: 'translateY(70%)', opacity: 0 }, { transform: 'none', opacity: 1 }], o);
  }, [i]);
  const at = (k: number) => words[(k + words.length) % words.length];
  return (
    <span ref={ref} className="relative inline-grid align-bottom">
      <span key={i - 1} className="text-gradient col-start-1 row-start-1 w-0 whitespace-nowrap opacity-0" aria-hidden>
        {at(i - 1)}
      </span>
      <span key={i} className="text-gradient col-start-1 row-start-1 whitespace-nowrap">
        {at(i)}
      </span>
    </span>
  );
}

/** A tiny notebook cell that types itself: a data-flavoured hello. */
function NotebookCell({ start, delay }: { start: boolean; delay: number }) {
  const lines = [
    { k: 'in', t: 'anas.focus' },
    { k: 'out', t: "['machine learning', 'data analysis', 'LLM apps']" },
    { k: 'in', t: 'anas.latest' },
    { k: 'out', t: "'Ain-Mizu · KIZUNA 2026 finalist'" },
  ];
  const full = lines.map((l) => l.t).join('\n');
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!start || !window.matchMedia('(min-width: 1280px)').matches) return; // hidden on smaller screens
    if (prefersReducedMotion()) {
      setN(full.length);
      return;
    }
    // starts typing once the cell has faded in
    let i = 0;
    let id = 0;
    const wait = window.setTimeout(() => {
      id = window.setInterval(() => {
        i += 1;
        setN(i);
        if (i >= full.length) window.clearInterval(id);
      }, 28);
    }, delay * 1000);
    return () => {
      window.clearTimeout(wait);
      window.clearInterval(id);
    };
  }, [start, full.length, delay]);
  let remaining = n;
  return (
    <div className="glass w-[340px] rounded-2xl p-4 font-mono text-[12px] leading-6">
      <div className="mb-2 flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]/80" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]/80" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]/80" />
        <span className="ml-2 text-[10.5px] text-white/60">portfolio.ipynb</span>
      </div>
      {lines.map((l, idx) => {
        const shown = l.t.slice(0, Math.max(0, remaining));
        remaining -= l.t.length + 1;
        const typing = shown.length > 0 && shown.length < l.t.length;
        return (
          <div key={idx} className="flex gap-2">
            <span className={l.k === 'in' ? 'text-azure-400/80' : 'text-ember-400/80'}>{l.k === 'in' ? 'In ›' : 'Out'}</span>
            <span className={l.k === 'in' ? 'text-white/85' : 'text-mint-200/90'}>
              {shown}
              {(typing || (idx === lines.length - 1 && shown.length === l.t.length)) && <span className="ml-0.5 inline-block h-3.5 w-[7px] translate-y-0.5 animate-blink bg-mint-300" />}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export default function Hero() {
  const start = useIntroDone();
  const content = useScrollOut<HTMLDivElement>();

  return (
    <section id="home" data-formation="0" className="relative flex min-h-[100svh] items-end pb-10 pt-24 sm:items-center sm:pb-24 sm:pt-28">
      <div ref={content} className="hero-out container-x w-full will-change-[transform,opacity]">
        <div className="max-w-3xl">
          <Rise start={start} delay={0.3} className="mb-5 w-fit sm:mb-7">
            <div className="chip chip-mint !bg-[#0c1a20]/90">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-mint-400 opacity-70" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-mint-400" />
              </span>
              {PROFILE.role} · ESPRIT, {PROFILE.location}
            </div>
          </Rise>

          <h1 className="font-display text-[clamp(3.6rem,11vw,8.6rem)] font-bold leading-[0.9] tracking-[-0.045em] text-white" aria-label={PROFILE.name}>
            <SplitName text={PROFILE.first} start={start} delay={0.38} />
            <SplitName text={PROFILE.last} start={start} delay={0.52} gradient />
          </h1>

          <Rise start={start} delay={0.8}>
            <p className="mt-5 font-display text-[1.4rem] text-white/85 sm:mt-8 sm:text-2xl md:text-[2rem]">
              I build <RotatingWord words={PROFILE.builds} />
            </p>
          </Rise>

          <Rise start={start} delay={0.9}>
            <p className="mt-3 max-w-xl text-[16.5px] leading-relaxed text-white/85 sm:mt-5 sm:text-lg">{PROFILE.intro}</p>
          </Rise>

          <Rise start={start} delay={1} className="mt-7 grid grid-cols-[1.15fr_1fr] items-center gap-2.5 sm:mt-10 sm:flex sm:flex-wrap">
            <Magnetic className="w-full sm:w-auto">
              <a href="#ain-mizu" className="btn-primary w-full justify-center whitespace-nowrap !px-2 text-[15px] sm:w-auto sm:!px-6 sm:text-base">
                <span>
                  Explore<span className="max-[359px]:hidden"> my work</span>
                </span>
                <ArrowRight size={17} />
              </a>
            </Magnetic>
            <Magnetic className="w-full sm:w-auto">
              <a href={PROFILE.cv} download className="btn-ghost w-full justify-center whitespace-nowrap !px-2 text-[15px] sm:w-auto sm:!px-5 sm:text-base">
                <Download size={16} /> Download CV
              </a>
            </Magnetic>
            <div className="col-span-2 flex items-center gap-2 sm:ml-1">
              <a href={`mailto:${PROFILE.email}`} className="icon-btn" aria-label="Email">
                <Mail size={18} />
              </a>
              <a href={PROFILE.linkedin} target="_blank" rel="noreferrer" className="icon-btn" aria-label="LinkedIn">
                <LinkedinIcon />
              </a>
              <a href={PROFILE.github} target="_blank" rel="noreferrer" className="icon-btn" aria-label="GitHub">
                <Github size={18} />
              </a>
              <a href="#ain-mizu" className="chip ml-auto h-11 !gap-1.5 !px-3.5 !text-[13px] sm:hidden">
                <Trophy size={14} className="text-ember-400" /> <span className="max-[359px]:hidden">KIZUNA</span> finalist
              </a>
            </div>
          </Rise>
        </div>
      </div>

      <Rise start={start} delay={1.1} className="absolute bottom-8 left-1/2 hidden -translate-x-1/2 sm:block lg:left-auto lg:right-[max(1.5rem,calc((100vw-80rem)/2+2rem))] lg:translate-x-0">
        <a href="#ain-mizu" className="glass flex items-center gap-3 rounded-full px-4 py-2 text-sm text-white/88 transition hover:text-white">
          <Trophy size={15} className="text-ember-400" /> KIZUNA 2026 finalist · top 10 of 115 teams
        </a>
      </Rise>

      <Rise start={start} delay={1.25} className="absolute bottom-[5.5rem] right-[max(1.5rem,calc((100vw-80rem)/2+2rem))] hidden xl:block">
        <NotebookCell start={start} delay={1.6} />
      </Rise>

      <Rise start={start} delay={1.4} className="absolute bottom-8 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 lg:flex">
        <div className="flex h-9 w-5 justify-center rounded-full border border-white/25 pt-1.5">
          <span className="h-1.5 w-1 animate-scroll-dot rounded-full bg-white/70" />
        </div>
        <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-white/60">scroll</span>
      </Rise>
    </section>
  );
}
