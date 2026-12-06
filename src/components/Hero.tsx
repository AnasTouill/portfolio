import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Download, Github, Mail, Trophy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { PROFILE } from '../data/profile';
import { DUR, EASE as E, prefersReducedMotion, STAGGER } from '../lib/motion';
import { scrollState } from '../lib/smoothScroll';
import { addTick, ORDER } from '../lib/ticker';
import { useIntroDone } from '../lib/useSceneState';
import { LinkedinIcon, Magnetic } from './ui';

const EASE = E.out;

/** As the hero scrolls away its content lags behind the page and dims, so the next section takes over. */
function useScrollOut<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    let last = -1;
    const off = addTick(() => {
      const vh = window.innerHeight;
      const p = Math.min(1, Math.max(0, scrollState.y / (vh * 0.95)));
      if (Math.abs(p - last) < 0.0005) return;
      last = p;
      if (p >= 1) {
        el.style.visibility = 'hidden';
        return;
      }
      const fade = p < 0.12 ? 0 : (p - 0.12) / 0.88;
      el.style.visibility = '';
      el.style.transform = p > 0 ? `translate3d(0,${(scrollState.y * 0.32).toFixed(1)}px,0)` : '';
      el.style.opacity = p > 0 ? String(1 - fade * fade * (3 - 2 * fade)) : '';
    }, ORDER.dom);
    return off;
  }, []);
  return ref;
}

function SplitName({ text, start, delay, gradient = false }: { text: string; start: boolean; delay: number; gradient?: boolean }) {
  if (gradient) {
    // gradient text (background-clip) can't paint through per-letter transforms, so this line moves as one piece
    return (
      <span className="block overflow-hidden pb-[0.08em]" aria-hidden>
        <motion.span
          className="text-gradient inline-block pr-[0.04em]"
          initial={{ y: '110%', rotate: 4, opacity: 0 }}
          animate={start ? { y: '0%', rotate: 0, opacity: 1 } : undefined}
          transition={{ duration: DUR.slow, ease: EASE, delay }}
        >
          {text}
        </motion.span>
      </span>
    );
  }
  return (
    <span className="block overflow-hidden pb-[0.08em]" aria-hidden>
      {text.split('').map((ch, i) => (
        <motion.span
          key={i}
          className="inline-block"
          initial={{ y: '110%', rotate: 6, opacity: 0 }}
          animate={start ? { y: '0%', rotate: 0, opacity: 1 } : undefined}
          transition={{ duration: 1.1, ease: EASE, delay: delay + i * STAGGER.letter }}
        >
          {ch}
        </motion.span>
      ))}
    </span>
  );
}

function RotatingWord({ words }: { words: string[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setI((v) => (v + 1) % words.length), 2400);
    return () => window.clearInterval(id);
  }, [words.length]);
  return (
    <span className="relative inline-grid align-bottom">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={words[i]}
          className="text-gradient col-start-1 row-start-1 whitespace-nowrap"
          initial={{ y: '70%', opacity: 0 }}
          animate={{ y: '0%', opacity: 1 }}
          exit={{ y: '-70%', opacity: 0 }}
          transition={{ duration: 0.6, ease: EASE }}
        >
          {words[i]}
        </motion.span>
      </AnimatePresence>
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
    if (!start) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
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
  // delays are seconds after the detonation: the name rises out of the blast, the rest follows it
  const fade = (delay: number) => ({
    initial: { opacity: 0, y: 18 },
    animate: start ? { opacity: 1, y: 0 } : undefined,
    transition: { duration: DUR.base, ease: EASE, delay },
  });

  return (
    <section id="home" data-formation="0" className="relative flex min-h-[100svh] items-center pb-24 pt-28">
      <div ref={content} className="container-x w-full">
        <div className="max-w-3xl">
          <motion.div {...fade(0.3)} className="chip chip-mint mb-7 w-fit">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-mint-400 opacity-70" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-mint-400" />
            </span>
            {PROFILE.role} · ESPRIT, {PROFILE.location}
          </motion.div>

          <h1 className="font-display text-[clamp(3.6rem,11vw,8.6rem)] font-bold leading-[0.9] tracking-[-0.045em] text-white" aria-label={PROFILE.name}>
            <SplitName text={PROFILE.first} start={start} delay={0.38} />
            <SplitName text={PROFILE.last} start={start} delay={0.52} gradient />
          </h1>

          <motion.p {...fade(0.8)} className="mt-8 font-display text-2xl text-white/85 md:text-[2rem]">
            I build <RotatingWord words={PROFILE.builds} />
          </motion.p>

          <motion.p {...fade(0.9)} className="mt-5 max-w-xl text-lg leading-relaxed text-white/82 [text-shadow:0_2px_14px_rgba(5,7,13,0.95)]">
            {PROFILE.intro}
          </motion.p>

          <motion.div {...fade(1.0)} className="mt-10 flex flex-wrap items-center gap-3">
            <Magnetic>
              <a href="#ain-mizu" className="btn-primary">
                Explore my work <ArrowRight size={17} />
              </a>
            </Magnetic>
            <Magnetic>
              <a href={PROFILE.cv} download className="btn-ghost">
                <Download size={16} /> Download CV
              </a>
            </Magnetic>
            <div className="ml-1 flex items-center gap-2">
              <a href={`mailto:${PROFILE.email}`} className="icon-btn" aria-label="Email">
                <Mail size={18} />
              </a>
              <a href={PROFILE.linkedin} target="_blank" rel="noreferrer" className="icon-btn" aria-label="LinkedIn">
                <LinkedinIcon />
              </a>
              <a href={PROFILE.github} target="_blank" rel="noreferrer" className="icon-btn" aria-label="GitHub">
                <Github size={18} />
              </a>
            </div>
          </motion.div>

          <motion.a {...fade(1.1)} href="#ain-mizu" className="chip mt-8 w-fit !text-sm sm:hidden">
            <Trophy size={14} className="text-ember-400" /> KIZUNA 2026 finalist · top 10 of 115
          </motion.a>
        </div>
      </div>

      <motion.a
        href="#ain-mizu"
        {...fade(1.1)}
        className="glass absolute bottom-8 left-1/2 hidden -translate-x-1/2 items-center gap-3 rounded-full px-4 py-2 text-sm text-white/88 transition hover:text-white sm:flex lg:left-auto lg:right-[max(1.5rem,calc((100vw-80rem)/2+2rem))] lg:translate-x-0"
      >
        <Trophy size={15} className="text-ember-400" /> KIZUNA 2026 finalist · top 10 of 115 teams
      </motion.a>

      <motion.div {...fade(1.25)} className="absolute bottom-[5.5rem] right-[max(1.5rem,calc((100vw-80rem)/2+2rem))] hidden xl:block">
        <NotebookCell start={start} delay={1.6} />
      </motion.div>

      <motion.div {...fade(1.4)} className="absolute bottom-8 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 lg:flex" aria-hidden>
        <div className="flex h-9 w-5 justify-center rounded-full border border-white/25 pt-1.5">
          <span className="h-1.5 w-1 animate-scroll-dot rounded-full bg-white/70" />
        </div>
        <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-white/60">scroll</span>
      </motion.div>
    </section>
  );
}
