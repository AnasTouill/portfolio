import { m } from 'framer-motion';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { FORMATION_NAMES, emit, sceneState, stageAtLeast, subscribe } from '../lib/sceneState';
import { thumb } from '../lib/images';
import { useModalLayer } from '../lib/modal';
import { scrollState } from '../lib/smoothScroll';
import { addTick, damp, ORDER } from '../lib/ticker';
import { useFormation, useIntroDone, useParticleCount } from '../lib/useSceneState';

/** Thin gradient bar at the top that fills as the page is scrolled (in step with the smooth scroll). */
export function ScrollProgress() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let p = 0;
    let shown = -1;
    return addTick((_t, dt) => {
      p = damp(p, scrollState.progress, 12, dt);
      if (Math.abs(p - shown) < 0.0005) return;
      shown = p;
      if (ref.current) ref.current.style.transform = `scaleX(${p.toFixed(4)})`;
    }, ORDER.dom);
  }, []);
  return (
    <div
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[3px] origin-left will-change-transform bg-gradient-to-r from-mint-300 via-azure-400 to-lilac-400 shadow-[0_0_12px_rgba(134,239,211,0.6)]"
      style={{ transform: 'scaleX(0)' }}
    />
  );
}

/** Soft light that follows the mouse (desktop only); sleeps when it has caught up. */
export function CursorGlow() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!window.matchMedia('(pointer: fine)').matches) return;
    let x = window.innerWidth / 2;
    let y = window.innerHeight / 2;
    let cx = x;
    let cy = y;
    let off: (() => void) | null = null;
    const tick = (_t: number, dt: number) => {
      cx = damp(cx, x, 7.5, dt);
      cy = damp(cy, y, 7.5, dt);
      if (ref.current) ref.current.style.transform = `translate3d(${(cx - 300).toFixed(1)}px,${(cy - 300).toFixed(1)}px,0)`;
      if (Math.abs(x - cx) + Math.abs(y - cy) < 0.5 && off) {
        off();
        off = null;
      }
    };
    const move = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      if (!off) off = addTick(tick, ORDER.dom);
    };
    window.addEventListener('pointermove', move, { passive: true });
    off = addTick(tick, ORDER.dom);
    return () => {
      window.removeEventListener('pointermove', move);
      off?.();
    };
  }, []);
  return (
    <div
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed left-0 top-0 z-[1] hidden h-[600px] w-[600px] rounded-full md:block"
      style={{ background: 'radial-gradient(circle, rgba(95,227,192,0.085), rgba(122,162,255,0.04) 35%, transparent 62%)' }}
    />
  );
}

/** Live readout of the background: which formation is on screen and how many particles. */
export function Hud() {
  const formation = useFormation();
  const count = useParticleCount();
  const introDone = useIntroDone();
  if (!count || !introDone) return null;
  return (
    <div
      className="pointer-events-none fixed bottom-6 left-3 z-20 hidden rotate-180 font-mono text-[10px] tracking-[0.12em] text-white/60 [writing-mode:vertical-rl] xl:block"
      aria-hidden
    >
      formation · <span className="text-mint-300/85">{FORMATION_NAMES[formation]}</span> · {count.toLocaleString('en-US')} particles
    </div>
  );
}

export interface GalleryItem {
  src: string;
  caption?: string;
  /** charts on white backgrounds get a white mat */
  bg?: 'white' | (string & {});
}

/**
 * Full-screen image viewer. Rendered in a portal on <body>, so transformed / filtered parents
 * (tilt cards, reveal animations) can never trap or clip it. Arrows, keys, swipe, thumbnails.
 */
export function GalleryViewer({ items, index, onClose, onIndex }: { items: GalleryItem[]; index: number | null; onClose: () => void; onIndex: (i: number) => void }) {
  const open = index !== null && items.length > 0;
  const i = index ?? 0;
  const many = items.length > 1;
  const go = useCallback((d: number) => onIndex((i + d + items.length) % items.length), [i, items.length, onIndex]);

  const root = useRef<HTMLDivElement>(null);
  useModalLayer(open, root, (e) => {
    if (e.key === 'Escape') onClose();
    else if (e.key === 'ArrowRight' && many) go(1);
    else if (e.key === 'ArrowLeft' && many) go(-1);
    else return false;
    return true;
  });

  const item = items[i];
  // closes instantly (no exit animation): an unfinished exit could otherwise leave an invisible layer over the page
  if (typeof document === 'undefined' || !open || !item) return null;
  return createPortal(
        <m.div
          ref={root}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={item.caption ?? 'Image viewer'}
          className="fixed inset-0 z-[200] flex flex-col bg-[#03050a]/95 !outline-none"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          data-lenis-prevent
        >
          {/* top bar */}
          <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6" onClick={(e) => e.stopPropagation()}>
            <span className="font-mono text-[13px] text-white/80">{many ? `${i + 1} / ${items.length}` : ''}</span>
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="grid h-11 w-11 place-items-center rounded-full border border-white/20 bg-white/[0.06] text-white transition hover:bg-white/15"
            >
              <X size={20} />
            </button>
          </div>

          {/* image */}
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-3 sm:px-20">
            {/* keyed fade-in only (no exit chain), so closing is never delayed by an image swap */}
            <m.img
              key={item.src}
              src={item.src}
              alt={item.caption ?? ''}
              draggable={false}
              className={`max-h-full max-w-full select-none rounded-xl object-contain shadow-[0_30px_100px_-20px_rgba(0,0,0,0.9)] ${item.bg === 'white' ? 'bg-white p-2 sm:p-4' : ''}`}
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.22 }}
              onClick={(e) => e.stopPropagation()}
              drag={many ? 'x' : false}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.3}
              onDragEnd={(_, info) => {
                if (info.offset.x < -60) go(1);
                else if (info.offset.x > 60) go(-1);
              }}
            />
            {many && (
              <>
                <button
                  type="button"
                  aria-label="Previous image"
                  onClick={(e) => {
                    e.stopPropagation();
                    go(-1);
                  }}
                  className="absolute left-2 top-1/2 hidden h-12 w-12 -translate-y-1/2 place-items-center rounded-full border border-white/20 bg-black/60 text-white transition hover:bg-black sm:grid"
                >
                  <ChevronLeft size={22} />
                </button>
                <button
                  type="button"
                  aria-label="Next image"
                  onClick={(e) => {
                    e.stopPropagation();
                    go(1);
                  }}
                  className="absolute right-2 top-1/2 hidden h-12 w-12 -translate-y-1/2 place-items-center rounded-full border border-white/20 bg-black/60 text-white transition hover:bg-black sm:grid"
                >
                  <ChevronRight size={22} />
                </button>
              </>
            )}
          </div>

          {/* caption + thumbnails */}
          <div className="px-4 pb-4 pt-3 sm:px-6" onClick={(e) => e.stopPropagation()}>
            {item.caption && <p className="mb-3 text-center text-[15px] text-white/90">{item.caption}</p>}
            {many && (
              <div className="mx-auto flex max-w-full justify-center gap-2 overflow-x-auto pb-1">
                {items.map((it, k) => (
                  <button
                    key={it.src}
                    type="button"
                    aria-label={`Show image ${k + 1}`}
                    onClick={() => onIndex(k)}
                    className={`h-12 w-20 shrink-0 overflow-hidden rounded-md transition ${k === i ? 'ring-2 ring-mint-300' : 'opacity-50 ring-1 ring-white/20 hover:opacity-100'} ${it.bg === 'white' ? 'bg-white' : 'bg-black'}`}
                  >
                    <img src={thumb(it.src)} alt="" decoding="async" className={`h-full w-full ${it.bg === 'white' ? 'object-contain p-0.5' : 'object-cover'}`} loading="lazy" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </m.div>,
    document.body,
  );
}

/** Single-image viewer (certificates). */
export function Lightbox({ src, alt, onClose }: { src: string | null; alt: string; onClose: () => void }) {
  const items = useMemo(() => (src ? [{ src, caption: alt }] : []), [src, alt]);
  return <GalleryViewer items={items} index={src ? 0 : null} onClose={onClose} onIndex={() => {}} />;
}

/** If WebGL fails, the site still works: hide the canvas and let the preloader finish. */
export class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    sceneState.ready = true;
    sceneState.gl = false;
    emit();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** a flat dark photo, 142 bytes */
const BLANK_PHOTO =
  'data:image/webp;base64,UklGRoYAAABXRUJQVlA4IHoAAACwCQCdASqgAKAAP3G42GU0ryunIGgCkC4JaQDW3zwS+QEPZSKMu9wzKiIb6iGZURJi5URDM16zMiIhvTWIiGZthCGZkRJtEQzMiUx7MyoiTFyoiGZkAAD+7YomVop9MqfCYENllBNlOHXoRhSVmJCjqXxWoFnbxAAAAA==';

/**
 * Browsers prepare each kind of drawing the first time it appears, which used to freeze the first
 * scroll for up to 0.3 s at a time. These few shapes, in the colour of the page, have the icons and
 * the rounded photos prepared behind the loading screen instead.
 */
export function Primer() {
  const [on, setOn] = useState(true);
  useEffect(() => subscribe(() => stageAtLeast('done') && setOn(false)), []);
  if (!on) return null;
  const icons = (
    <>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="9" />
        <path d="M4 7c5-6 9 8 16 2M5 12h14M12 5v14" />
      </svg>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
        <path d="M3 9c4-9 8 9 18 0v9c-6 5-9-8-18 2z" />
      </svg>
    </>
  );
  const photo = <img src={BLANK_PHOTO} alt="" className="block h-full w-full object-cover" />;
  const round = 'overflow-hidden rounded-[14px]';
  const moved = 'translate(0.3px, 0.4px) scale(0.93)';
  return (
    <div className="pointer-events-none fixed left-0 top-0 -z-10 grid w-[280px] grid-cols-4 gap-2.5 overflow-hidden text-[#05070d] [&>*]:h-10" aria-hidden>
      <div className="flex">{icons}</div>
      <div className={`flex border border-current ${round}`}>{icons}</div>
      <div>{photo}</div>
      <div className={round}>{photo}</div>
      <div style={{ transform: moved }}>{photo}</div>
      <div className={round} style={{ transform: moved }}>
        {photo}
      </div>
    </div>
  );
}
