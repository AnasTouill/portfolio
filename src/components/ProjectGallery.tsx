import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Maximize2, MousePointerClick, Trophy } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { ProjectMedia } from '../data/profile';
import { srcSet, thumb } from '../lib/images';
import { EASE } from '../lib/motion';
import { GalleryViewer } from './Effects';

export type Slide = (ProjectMedia & { kind: 'image' }) | { kind: 'node'; caption: string; label: string; node: () => ReactNode };

const DURATION = 4.5; // seconds per image while auto-playing
const SIZES = '(min-width: 1024px) 62vw, 100vw';

/**
 * Blurred backdrop in the colours of the current image. The picture is drawn once onto a 24x14
 * canvas that the browser stretches: the same soft glow as a 64 px CSS blur, which would have to be
 * computed again on every frame the page scrolls.
 */
function Ambient({ src }: { src: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current?.getContext('2d');
    if (!g) return;
    const im = new Image();
    im.onload = () => {
      g.imageSmoothingQuality = 'high';
      g.drawImage(im, 0, 0, 24, 14);
    };
    im.src = thumb(src);
    return () => {
      im.onload = null;
    };
  }, [src]);
  return <canvas ref={ref} width={24} height={14} className="h-full w-full" />;
}

/**
 * Visual-first project media: big stage with crossfade + Ken Burns, blurred ambient backdrop,
 * arrows / swipe / thumbnails with an auto-play progress bar, and a full-screen viewer on click.
 * Interactive demos (3D city, star schema...) can be slides too; auto-play pauses on them.
 */
export default function ProjectGallery({ slides, accent, badge }: { slides: Slide[]; accent: string; badge?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: '-20% 0px' });
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);
  const [hover, setHover] = useState(false);
  const [viewer, setViewer] = useState<number | null>(null);

  const images = useMemo(() => slides.filter((s): s is Slide & { kind: 'image' } => s.kind === 'image'), [slides]);
  const s = slides[i];
  const many = slides.length > 1;
  const go = useCallback(
    (k: number) => {
      const next = (k + slides.length) % slides.length;
      setDir(k > i ? 1 : -1);
      setI(next);
    },
    [i, slides.length],
  );

  // auto-play walks through the images only; it stops on an interactive slide the visitor picked
  const playing = images.length > 1 && inView && !hover && viewer === null && !reduce && s.kind === 'image';
  useEffect(() => {
    if (!playing) return;
    const id = window.setTimeout(() => {
      setDir(1);
      setI((v) => {
        for (let k = 1; k <= slides.length; k++) {
          const n = (v + k) % slides.length;
          if (slides[n].kind === 'image') return n;
        }
        return v;
      });
    }, DURATION * 1000);
    return () => window.clearTimeout(id);
  }, [playing, i, slides]);

  // fetch and decode the next picture ahead of time, so the crossfade never starts on a blank frame
  useEffect(() => {
    const next = slides[(i + 1) % slides.length];
    if (!playing || next.kind !== 'image') return;
    const im = new Image();
    im.sizes = SIZES;
    im.srcset = srcSet(next.src) ?? '';
    im.src = next.src;
    im.decode?.().catch(() => {});
  }, [playing, i, slides]);

  // a swipe must not also count as a click that opens the viewer
  const dragged = useRef(false);
  const openViewer = () => {
    if (dragged.current) {
      dragged.current = false;
      return;
    }
    if (s.kind !== 'image') return;
    setViewer(Math.max(0, images.findIndex((im) => im.src === s.src)));
  };

  return (
    <div ref={ref} className="relative overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#05060b]" onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(true)} onPointerLeave={() => setHover(false)}>
      {/* ambient glow from the current image */}
      <AnimatePresence initial={false}>
        {s.kind === 'image' && s.bg !== 'white' && (
          <motion.div
            key={`amb-${s.src}`}
            className="absolute -inset-16 opacity-50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.5 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9 }}
            aria-hidden
          >
            <Ambient src={s.src} />
          </motion.div>
        )}
      </AnimatePresence>
      <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-black/30 to-black/70" aria-hidden />

      <div className="relative p-2.5 sm:p-3">
        {/* stage */}
        <div className="relative aspect-[4/3] overflow-hidden rounded-[1.2rem] bg-black/60 sm:aspect-video" style={{ boxShadow: `0 0 0 1px ${accent}40, 0 20px 60px -24px ${accent}99` }}>
          <AnimatePresence initial={false} custom={dir}>
            <motion.div
              key={s.kind === 'image' ? s.src : `node-${s.label}`}
              custom={dir}
              className="absolute inset-0"
              variants={{
                enter: (d: number) => ({ x: `${d * 6}%`, opacity: 0 }),
                center: { x: '0%', opacity: 1 },
                exit: (d: number) => ({ x: `${d * -6}%`, opacity: 0 }),
              }}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.75, ease: EASE.out }}
            >
              {s.kind === 'image' ? (
                <motion.button
                  type="button"
                  onClick={openViewer}
                  className={`group absolute inset-0 block h-full w-full cursor-zoom-in ${s.bg === 'white' ? 'bg-white' : ''}`}
                  style={s.bg && s.bg !== 'white' ? { backgroundColor: s.bg } : undefined}
                  aria-label={`Open full screen: ${s.caption}`}
                  drag={many ? 'x' : false}
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.25}
                  onDragStart={() => {
                    dragged.current = true;
                  }}
                  onDragEnd={(_, info) => {
                    if (info.offset.x < -60) go(i + 1);
                    else if (info.offset.x > 60) go(i - 1);
                    window.setTimeout(() => {
                      dragged.current = false;
                    }, 0);
                  }}
                >
                  <img
                    src={s.src}
                    srcSet={srcSet(s.src)}
                    sizes={SIZES}
                    alt={s.caption}
                    draggable={false}
                    loading="lazy"
                    decoding="async"
                    className={`h-full w-full select-none ${s.fit === 'contain' ? `object-contain ${s.bg === 'white' ? 'p-3 sm:p-5' : ''}` : `object-cover ${reduce ? '' : 'ken-burns'}`}`}
                    style={{ transformOrigin: s.focus ?? '50% 50%', animationDuration: `${DURATION + 1.5}s` }}
                  />
                </motion.button>
              ) : (
                <div className="absolute inset-0">{s.node()}</div>
              )}
            </motion.div>
          </AnimatePresence>

          {/* overlays */}
          {s.kind === 'image' && s.bg !== 'white' && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/80 to-transparent" />}
          {badge && (
            <div className="pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-1.5 rounded-full bg-ember-400 px-3 py-1 text-[12px] font-bold text-ink-950 shadow-lg">
              <Trophy size={13} /> {badge}
            </div>
          )}
          {s.kind === 'image' && (
            <button
              type="button"
              onClick={openViewer}
              className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full border border-white/25 bg-black/70 text-white transition hover:bg-black"
              aria-label="View full screen"
            >
              <Maximize2 size={15} />
            </button>
          )}
          <div className="pointer-events-none absolute bottom-3 left-4 right-28 z-10">
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={s.caption}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.3 }}
                className={`hidden items-center gap-2 text-[15px] font-semibold sm:flex ${s.kind === 'image' && s.bg === 'white' ? 'w-fit rounded-full bg-ink-950/85 px-3 py-1 text-white' : 'text-white ![text-shadow:0_2px_8px_rgba(0,0,0,0.9)]'}`}
              >
                {s.kind === 'node' && <MousePointerClick size={15} style={{ color: accent }} />}
                {s.caption}
              </motion.p>
            </AnimatePresence>
          </div>
          {many && (
            <div className="absolute bottom-3 right-3 z-10 flex gap-1.5">
              <button type="button" onClick={() => go(i - 1)} aria-label="Previous" className="grid h-9 w-9 place-items-center rounded-full border border-white/25 bg-black/70 text-white transition hover:bg-black">
                <ChevronLeft size={17} />
              </button>
              <button type="button" onClick={() => go(i + 1)} aria-label="Next" className="grid h-9 w-9 place-items-center rounded-full border border-white/25 bg-black/70 text-white transition hover:bg-black">
                <ChevronRight size={17} />
              </button>
            </div>
          )}
        </div>

        {/* thumbnails */}
        {many && (
          <div className="thin-x mt-2.5 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Project media">
            {slides.map((sl, k) => {
              const active = k === i;
              return (
                <button
                  key={sl.kind === 'image' ? sl.src : sl.label}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={sl.caption}
                  onClick={() => go(k)}
                  className={`relative h-14 w-24 shrink-0 overflow-hidden rounded-lg transition duration-300 sm:h-16 sm:w-28 ${active ? '' : 'opacity-55 hover:opacity-100'}`}
                  style={{ boxShadow: active ? `0 0 0 2px ${accent}` : '0 0 0 1px rgba(255,255,255,0.15)' }}
                >
                  {sl.kind === 'image' ? (
                    <img
                      src={thumb(sl.src)}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className={`h-full w-full ${sl.bg === 'white' ? 'bg-white object-contain p-1' : sl.fit === 'contain' ? 'bg-black object-contain' : 'object-cover'}`}
                      style={sl.bg && sl.bg !== 'white' ? { backgroundColor: sl.bg } : undefined}
                    />
                  ) : (
                    <span className="flex h-full w-full flex-col items-center justify-center gap-1 bg-ink-800 text-[11px] font-semibold text-white">
                      <MousePointerClick size={15} style={{ color: accent }} />
                      {sl.label}
                    </span>
                  )}
                  <span className="absolute inset-x-0 bottom-0 h-[3px] bg-white/10">
                    {active && sl.kind === 'image' && (
                      <span
                        key={`${k}-${i}`}
                        className="stage-progress block h-full"
                        style={{ background: accent, animationDuration: `${DURATION}s`, animationPlayState: playing ? 'running' : 'paused' }}
                      />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <GalleryViewer items={images} index={viewer} onClose={() => setViewer(null)} onIndex={setViewer} />
    </div>
  );
}
