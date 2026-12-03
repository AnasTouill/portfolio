import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { emit, sceneState } from '../lib/sceneState';
import { lockScroll } from '../lib/smoothScroll';

/** Monogram + counter while three.js and the fonts load (min ~1 s, max 4 s). */
export default function Preloader() {
  const [visible, setVisible] = useState(true);
  const [locked, setLocked] = useState(true);
  const pctRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLDivElement>(null);

  // scroll stays locked until the curtain has fully lifted (symmetric for React StrictMode)
  useEffect(() => {
    if (!locked) return;
    lockScroll(true);
    return () => lockScroll(false);
  }, [locked]);

  useEffect(() => {
    const start = performance.now();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const minTime = reduced ? 200 : 1100;
    let raf = 0;
    let readyAt = -1;
    let finished = false;
    const fontsReady = () => (document.fonts ? document.fonts.status === 'loaded' : true);
    const finish = () => {
      if (finished) return;
      finished = true;
      sceneState.introDone = true; // hero text and particle fly-in start with the curtain
      emit();
      setVisible(false);
    };
    // time-based (not frame-based), so a throttled tab can't stall it
    const tick = () => {
      const t = performance.now() - start;
      if (readyAt < 0 && ((sceneState.ready && fontsReady() && t > minTime) || t > 4000)) readyAt = t;
      const waiting = Math.min(88, 88 * (1 - Math.exp(-t / 900)));
      const pct = readyAt < 0 ? waiting : waiting + (100 - waiting) * Math.min(1, (t - readyAt) / 350);
      if (pctRef.current) pctRef.current.textContent = String(Math.round(pct)).padStart(3, '0');
      if (barRef.current) barRef.current.style.transform = `scaleX(${pct / 100})`;
      if (readyAt >= 0 && t - readyAt >= 350) return finish();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const fallback = window.setTimeout(finish, 5000);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(fallback);
    };
  }, []);

  return (
    <AnimatePresence onExitComplete={() => setLocked(false)}>
      {visible && (
        <motion.div
          key="preloader"
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-ink-950"
          exit={{ clipPath: 'inset(0 0 100% 0)' }}
          transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1] }}
          aria-label="Loading"
          role="status"
        >
          <svg viewBox="0 0 120 120" className="h-24 w-24" aria-hidden>
            <defs>
              <linearGradient id="pl-g" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#86efd3" />
                <stop offset="0.55" stopColor="#7aa2ff" />
                <stop offset="1" stopColor="#b18cff" />
              </linearGradient>
            </defs>
            <rect
              x="6"
              y="6"
              width="108"
              height="108"
              rx="28"
              fill="none"
              stroke="url(#pl-g)"
              strokeWidth="2"
              pathLength={1}
              className="draw-path is-drawn"
              style={{ animationDuration: '1.4s' }}
            />
            <motion.text
              x="60"
              y="74"
              textAnchor="middle"
              fontFamily="Space Grotesk, sans-serif"
              fontWeight="700"
              fontSize="42"
              fill="url(#pl-g)"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.8 }}
            >
              AT
            </motion.text>
          </svg>
          <div className="mt-8 w-64">
            <div className="flex justify-between gap-4 whitespace-nowrap font-mono text-[11px] uppercase tracking-[0.22em] text-white/70">
              <span>loading neural field</span>
              <span>
                <span ref={pctRef}>000</span>%
              </span>
            </div>
            <div className="mt-2 h-px w-full overflow-hidden bg-white/10">
              <div ref={barRef} className="h-full origin-left bg-gradient-to-r from-mint-300 via-azure-400 to-lilac-400" style={{ transform: 'scaleX(0)' }} />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
