import { useEffect, useRef, useState } from 'react';
import { INTRO, sceneState, setStage, stageAtLeast } from '../lib/sceneState';
import { lockScroll } from '../lib/smoothScroll';
import { addTick, damp, ORDER } from '../lib/ticker';

/**
 * Directs the intro on the shared clock. There is no curtain: the WebGL scene is the loading
 * screen (matter gathering into an accretion disk). This decides when the disk collapses and
 * detonates, once fonts and the scene are ready, and shows a quiet progress readout meanwhile.
 */
export default function Preloader() {
  const [gone, setGone] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const pctRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let fontsOk = !document.fonts || document.fonts.status === 'loaded';
    document.fonts?.ready.then(() => {
      fontsOk = true;
    });

    let locked = true;
    lockScroll(true);
    const unlock = () => {
      if (!locked) return;
      locked = false;
      lockScroll(false);
    };

    let start = -1; // first frame, so a tab opened in the background still plays the whole intro
    let pct = 0;
    let lastShown = -1;
    let faded = false;
    let removed = false;

    const off = addTick((t, dt) => {
      const s = sceneState;
      if (start < 0) start = t;
      // the WebGL scene starts the clock with its first frame; without WebGL it starts here
      if (s.t0 < 0 && s.ready) s.t0 = t;
      if (s.t0 >= 0 && s.stage === 'boot') setStage('build');

      if (s.tCollapse < 0) {
        const built = s.t0 >= 0 && t - s.t0 >= (reduced ? 0.25 : INTRO.minBuild);
        if ((s.ready && fontsOk && built) || t - start >= INTRO.maxWait) {
          if (s.t0 < 0) s.t0 = t;
          s.tCollapse = t;
          s.tDet = t + (s.gl && !reduced ? INTRO.collapse + INTRO.hold : 0.05);
          setStage('collapse');
        }
      }
      if (s.tDet >= 0 && t >= s.tDet) {
        if (!stageAtLeast('bang')) setStage(reduced ? 'done' : 'bang');
        // a beat for the blast before the page can move
        if (t >= s.tDet + (reduced ? 0 : 0.3)) unlock();
        if (t >= s.tDet + INTRO.settle) setStage('done');
      }

      // readout: eases toward ~94% while loading and completes as the collapse begins
      const goal = s.tCollapse >= 0 ? 100 : 94 * (1 - Math.exp(-(t - start) / 0.55)) * (s.ready && fontsOk ? 1 : 0.82);
      pct = damp(pct, goal, s.tCollapse >= 0 ? 16 : 5, dt);
      const shown = Math.round(pct);
      if (shown !== lastShown) {
        lastShown = shown;
        if (pctRef.current) pctRef.current.textContent = String(shown).padStart(3, '0');
        if (barRef.current) barRef.current.style.transform = `scaleX(${pct / 100})`;
      }
      if (s.tCollapse >= 0 && !faded) {
        faded = true;
        rootRef.current?.setAttribute('data-out', '');
      }
      if (s.tCollapse >= 0 && t >= s.tCollapse + 0.55 && !removed) {
        removed = true;
        setGone(true);
      }
      if (removed && !locked && s.stage === 'done') off();
    }, ORDER.dom);

    return () => {
      off();
      unlock();
    };
  }, []);

  if (gone) return null;
  return (
    <div
      ref={rootRef}
      className="preloader pointer-events-none fixed inset-x-0 bottom-0 z-[100] flex justify-center pb-[max(2.75rem,env(safe-area-inset-bottom))]"
      role="status"
      aria-label="Loading"
    >
      <div className="w-[min(17rem,72vw)]">
        <div className="flex justify-between gap-4 whitespace-nowrap font-mono text-[10.5px] uppercase tracking-[0.26em] text-white/65">
          <span>loading neural field</span>
          <span>
            <span ref={pctRef}>000</span>%
          </span>
        </div>
        <div className="mt-2.5 h-px w-full overflow-hidden bg-white/10">
          <div ref={barRef} className="h-full origin-left bg-gradient-to-r from-mint-300 via-azure-400 to-lilac-400" style={{ transform: 'scaleX(0)' }} />
        </div>
      </div>
    </div>
  );
}
