import { Maximize2, Trophy } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { PROJECTS, type Project } from '../data/profile';
import { srcSet } from '../lib/images';
import { stageAtLeast, subscribe } from '../lib/sceneState';
import { useRehearsal } from '../lib/useRehearsal';
import ProjectWindow from './ProjectWindow';
import Rehearsal from './Rehearsal';
import { Reveal, SectionHeading, TiltCard } from './ui';

const HASH = '#project-';
const fromHash = () => (window.location.hash.startsWith(HASH) ? PROJECTS.findIndex((p) => p.id === window.location.hash.slice(HASH.length)) : -1);

function ProjectCard({ p, index, onOpen, coverRef }: { p: Project; index: number; onOpen: (index: number) => void; coverRef: (el: HTMLElement | null) => void }) {
  const m = p.media[0];
  return (
    <TiltCard max={3} className="project-card group h-full overflow-hidden rounded-3xl border border-white/10 bg-ink-900">
      {/* the window opens out of this card: same picture file, same shape as its stage */}
      <article ref={coverRef} id={`project-${p.id}`} className="relative isolate flex aspect-[4/3] flex-col justify-between p-5 sm:aspect-video sm:p-6">
        <span className="absolute inset-0 -z-10 block overflow-hidden" style={{ backgroundColor: m.bg }}>
          <img
            src={m.src}
            srcSet={srcSet(m.src)}
            sizes="(min-width: 1344px) 620px, (min-width: 768px) 48vw, 94vw"
            alt=""
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
          />
        </span>
        <span className="absolute inset-0 -z-10 bg-gradient-to-t from-ink-950/95 via-ink-950/60 via-30% to-transparent to-[62%]" aria-hidden />

        <div className="flex items-start justify-between gap-3">
          {p.badge ? (
            <span className="flex items-center gap-1.5 rounded-full bg-ember-400 px-3 py-1 text-[12px] font-bold text-ink-950 shadow-lg">
              <Trophy size={13} /> {p.badge}
            </span>
          ) : (
            <span />
          )}
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/25 bg-ink-950/75 text-white transition-colors duration-300 group-hover:border-mint-300 group-hover:bg-mint-300 group-hover:text-ink-950" aria-hidden>
            <Maximize2 size={15} />
          </span>
        </div>

        <div>
          <div className="flex items-center gap-2.5 font-mono text-[12px] text-white/75">
            <span style={{ color: p.accent }}>0{index + 1}</span>
            <span className="h-px w-6 bg-white/35" />
            {p.period}
          </div>
          <h3 className="mt-1.5 font-display text-[1.6rem] font-semibold leading-[1.1] tracking-tight text-white sm:text-[1.75rem]">
            {/* the button covers the whole card */}
            <button type="button" aria-haspopup="dialog" onClick={() => onOpen(index)} className="text-left !outline-none after:absolute after:inset-0 after:rounded-3xl after:content-[''] focus-visible:after:shadow-[inset_0_0_0_3px_#86efd3]">
              {p.title}
            </button>
          </h3>
          <p className="mt-1 text-[15px] font-medium text-white/85">{p.kicker}</p>
        </div>
      </article>
    </TiltCard>
  );
}

/**
 * Four cards, each opening its project in a window. The open project is part of the address
 * (#project-olist), so it can be linked to, and the browser's Back button closes the window, which
 * is what a phone user expects.
 */
export default function Projects() {
  const [view, setView] = useState<{ i: number; closing: boolean; run: number } | null>(null);
  const live = useRef(view);
  live.current = view;
  const pushed = useRef(false);
  const run = useRef(0);
  const covers = useRef<(HTMLElement | null)[]>([]);
  const coverOf = useCallback((i: number) => covers.current[i], []);
  const grid = useRef<HTMLDivElement>(null);
  const [rehearse, rehearsed] = useRehearsal(grid);

  const show = useCallback(
    (i: number) => {
      setView({ i, closing: false, run: ++run.current });
      rehearsed(); // from here on there is nothing left to rehearse
    },
    [rehearsed],
  );
  const hide = useCallback(() => setView((v) => v && { ...v, closing: true }), []);

  const open = useCallback(
    (i: number) => {
      if (live.current && !live.current.closing) return;
      window.history.pushState(null, '', HASH + PROJECTS[i].id);
      pushed.current = true;
      show(i);
    },
    [show],
  );
  const close = useCallback(() => {
    if (!live.current || live.current.closing) return;
    hide();
    if (pushed.current) window.history.back();
    else window.history.replaceState(null, '', window.location.pathname + window.location.search);
    pushed.current = false;
  }, [hide]);
  const change = useCallback((i: number) => {
    window.history.replaceState(null, '', HASH + PROJECTS[i].id);
    setView((v) => v && { ...v, i });
  }, []);
  const closed = useCallback(() => setView((v) => (v?.closing ? null : v)), []);

  // Back closes the window, Forward opens it again
  useEffect(() => {
    const onPop = () => {
      const i = fromHash();
      const v = live.current;
      if (i < 0) {
        pushed.current = false;
        if (v && !v.closing) hide();
      } else if (!v || v.closing) {
        pushed.current = true;
        show(i);
      } else if (v.i !== i) setView({ ...v, i });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [hide, show]);

  // a link straight to a project: App scrolls to its card after the intro, then the window opens
  useEffect(() => {
    if (fromHash() < 0) return;
    let timer = 0;
    const check = () => {
      if (timer || !stageAtLeast('bang')) return;
      timer = window.setTimeout(() => {
        const i = fromHash();
        if (i >= 0 && !live.current) show(i);
      }, 2700);
    };
    check();
    const off = subscribe(check);
    return () => {
      off();
      window.clearTimeout(timer);
    };
  }, [show]);

  return (
    <section id="projects" data-formation="3" data-o="0.14" className="section">
      <div className="container-x">
        <SectionHeading
          index="03"
          label="Selected projects"
          title={
            <>
              Four ideas, <span className="text-gradient">made real.</span>
            </>
          }
          intro="E-commerce data, a marathon platform, a smart city and a video game. Open one to see how it was built."
        />
        <div ref={grid} className="grid gap-5 md:grid-cols-2 lg:gap-6">
          {PROJECTS.map((p, i) => (
            <Reveal key={p.id} delay={(i % 2) * 0.09} tilt={14} y={50}>
              <ProjectCard
                p={p}
                index={i}
                onOpen={open}
                coverRef={(el) => {
                  covers.current[i] = el;
                }}
              />
            </Reveal>
          ))}
        </div>
      </div>
      {view && <ProjectWindow key={view.run} index={view.i} closing={view.closing} coverOf={coverOf} onIndex={change} onClose={close} onClosed={closed} />}
      {rehearse && !view && <Rehearsal onDone={rehearsed} />}
    </section>
  );
}
