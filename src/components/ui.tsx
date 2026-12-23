import { m, useReducedMotion, useSpring } from 'framer-motion';
import { Children, cloneElement, Fragment, isValidElement, useEffect, useRef, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import { viewport } from '../lib/layout';
import { bezier, DUR, EASE, prefersReducedMotion, STAGGER } from '../lib/motion';
import { enter, grow, POP, quick, useReveal, type From } from '../lib/reveal';
import { scrollState } from '../lib/smoothScroll';
import { addTick, ORDER } from '../lib/ticker';
import { useScrollTick } from '../lib/useScrollTick';

/**
 * Fade in when scrolled into view: rises by `y`, slides by `x`, and with `tilt` (degrees) tips up
 * from its bottom edge in 3D.
 */
export function Reveal({ children, delay = 0, y = 26, x = 0, tilt = 0, duration = tilt ? DUR.slow : DUR.base, className }: { children: ReactNode; delay?: number; y?: number; x?: number; tilt?: number; duration?: number; className?: string }) {
  const ref = useReveal<HTMLDivElement>((el) => enter(el, { x, y, tilt, delay: quick(delay), duration: Math.max(0.55, quick(duration)) }));
  return (
    <div ref={ref} className={className} style={tilt ? { transformOrigin: '50% 100%' } : undefined}>
      {children}
    </div>
  );
}

/**
 * Curtain reveal for media: the frame wipes open upward while the content settles from a slight
 * zoom. Two layers sliding in opposite directions draw the curtain (no clip-path, so nothing is
 * repainted), and the clip goes once it is open, so shadows and glows outside the frame come back.
 * `fast` opens at once and glides to a stop, for pictures people are waiting to see.
 */
export function MaskReveal({ children, fast = false }: { children: ReactNode; fast?: boolean }) {
  const ref = useReveal<HTMLDivElement>((root) => {
    const frame = root.firstElementChild as HTMLElement;
    const inner = frame.firstElementChild as HTMLElement;
    const opts: KeyframeAnimationOptions = { duration: fast ? 600 : 1150, easing: bezier(fast ? EASE.out : EASE.inOut), fill: 'both' };
    frame.style.overflow = 'hidden';
    const a = frame.animate([{ transform: 'translateY(100%)' }, { transform: 'translateY(0%)' }], opts);
    const b = inner.animate([{ transform: 'translateY(-100%) scale(1.08)' }, { transform: 'translateY(0%) scale(1)' }], opts);
    a.onfinish = () => {
      frame.style.overflow = '';
      a.cancel();
      b.cancel();
    };
  });
  return (
    <div ref={ref}>
      <div>
        <div className="origin-center">{children}</div>
      </div>
    </div>
  );
}

type StaggerKind = 'rise' | 'pop' | 'slide';
const KINDS: Record<StaggerKind, From> = {
  rise: { y: 26 },
  pop: { scale: 0.82, y: 8, duration: 0.55, ease: POP },
  slide: { x: -24 },
};

/** Children marked with StaggerItem enter one after another the first time the group is seen. */
export function Stagger({ as: Tag = 'div', children, className, stagger = STAGGER.item, delay = 0 }: { as?: 'div' | 'ul' | 'ol'; children: ReactNode; className?: string; stagger?: number; delay?: number }) {
  const ref = useReveal<HTMLElement>((el) =>
    el.querySelectorAll<HTMLElement>('[data-kind]').forEach((item, i) => enter(item, { ...KINDS[item.dataset.kind as StaggerKind], delay: quick(delay + i * stagger) })),
  );
  return (
    <Tag ref={ref as never} className={className}>
      {children}
    </Tag>
  );
}

export function StaggerItem({ as: Tag = 'div', kind = 'rise', children, className }: { as?: 'div' | 'li' | 'span'; kind?: StaggerKind; children: ReactNode; className?: string }) {
  return (
    <Tag className={className} data-kind={kind}>
      {children}
    </Tag>
  );
}

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+=/<>';

/**
 * Mono label that decodes from random glyphs into its text, left to right, the first time it is
 * seen. Runs on the shared ticker for under a second, then unsubscribes.
 */
export function Scramble({ text, delay = 0, className }: { text: string; delay?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    let off: (() => void) | null = null;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        let start = -1;
        let last = -1;
        off = addTick((t) => {
          if (start < 0) start = t;
          const k = t - start;
          const step = Math.floor(k / 0.045); // new glyphs ~22 times a second, whatever the refresh rate
          if (step === last) return;
          last = step;
          let out = '';
          let done = true;
          for (let i = 0; i < text.length; i++) {
            const c = text[i];
            if (c === ' ' || k >= delay + 0.18 + i * 0.03) out += c;
            else {
              out += GLYPHS[(Math.random() * GLYPHS.length) | 0];
              done = false;
            }
          }
          el.textContent = out;
          if (done) {
            off?.();
            off = null;
          }
        }, ORDER.dom);
      },
      { rootMargin: '0px 0px -8% 0px' },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      off?.();
      el.textContent = text;
    };
  }, [text, delay]);
  return (
    <span ref={ref} className={className}>
      {text}
    </span>
  );
}

type Inline = ReactElement<{ children?: ReactNode; style?: CSSProperties }>;

/**
 * Splits a title into words. Inline elements with plain text (the gradient phrases) are split too,
 * one clone per word, with the gradient sized and offset by character count so the colour still
 * sweeps continuously across the phrase instead of restarting on every word.
 */
function toWords(node: ReactNode, out: ReactNode[]) {
  Children.forEach(node, (child) => {
    if (child === null || child === undefined || typeof child === 'boolean') return;
    if (typeof child === 'string' || typeof child === 'number') {
      for (const part of String(child).split(/(\s+)/)) if (part) out.push(/^\s+$/.test(part) ? ' ' : part);
      return;
    }
    if (!isValidElement(child)) return;
    const el = child as Inline;
    if (el.type === Fragment) return toWords(el.props.children, out);
    const text = el.props.children;
    if (typeof text !== 'string') {
      out.push(el);
      return;
    }
    const total = text.length;
    let at = 0;
    for (const part of text.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) out.push(' ');
      else {
        const len = part.length;
        const style: CSSProperties = {
          ...el.props.style,
          backgroundSize: `${(total / len) * 100}% 100%`,
          backgroundPosition: `${total === len ? 0 : (at / (total - len)) * 100}% 0`,
        };
        out.push(cloneElement(el, { key: `w${out.length}`, style }, part));
      }
      at += part.length;
    }
  });
}

/** Words rise out of their own masks, one after another, the first time the line is seen. */
export function SplitReveal({ children, delay = 0, className, tilt = false }: { children: ReactNode; delay?: number; className?: string; tilt?: boolean }) {
  const words: ReactNode[] = [];
  toWords(children, words);
  const ref = useReveal<HTMLSpanElement>((el) =>
    el.querySelectorAll('[data-word]').forEach((w, i) =>
      // `tilt` is for display headlines: each word also swings up from lying back in 3D
      enter(w, { ...(tilt ? { y: '115%', tilt: -80, perspective: 700 } : { y: '110%', rotate: 3 }), duration: DUR.slow, delay: quick(delay + i * STAGGER.word) }),
    ),
  );
  return (
    <span ref={ref} className={className}>
      {words.map((w, i) =>
        w === ' ' ? (
          ' '
        ) : (
          <span key={i} className="-mb-[0.14em] inline-block overflow-hidden pb-[0.14em] align-bottom">
            <span data-word="" className={`inline-block ${tilt ? 'origin-bottom' : 'origin-bottom-left'}`}>
              {w}
            </span>
          </span>
        ),
      )}
    </span>
  );
}

/** Moves an element against the scroll by `speed` times its distance from the viewport centre. */
export function useParallax<T extends HTMLElement>(speed: number) {
  const ref = useRef<T>(null);
  const applied = useRef(0);
  useScrollTick(ref, (box) => {
    const y = -(box.top + box.h / 2 - scrollState.y - viewport.h / 2) * speed;
    if (Math.abs(y - applied.current) < 0.05 || !ref.current) return;
    applied.current = y;
    ref.current.style.transform = `translate3d(0,${y.toFixed(2)}px,0)`;
  });
  return ref;
}

/**
 * Watches the page sections: hairlines draw themselves the first time each one is reached, and
 * sections off screen are marked `data-idle`, which pauses their looping CSS animations.
 */
export function useSectionWatch() {
  useEffect(() => {
    const lines = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add('is-inview');
          lines.unobserve(e.target);
        }
      },
      { rootMargin: '0px 0px -12% 0px' },
    );
    const idle = new IntersectionObserver((entries) => entries.forEach((e) => e.target.toggleAttribute('data-idle', !e.isIntersecting)), { rootMargin: '10% 0px' });
    document.querySelectorAll('.section').forEach((el) => lines.observe(el));
    document.querySelectorAll('#home, .section').forEach((el) => idle.observe(el));
    return () => {
      lines.disconnect();
      idle.disconnect();
    };
  }, []);
}

export function SectionHeading({ index, label, title, intro }: { index: string; label: string; title: ReactNode; intro?: ReactNode }) {
  const num = useParallax<HTMLSpanElement>(0.16);
  const bar = useReveal<HTMLDivElement>((el) => {
    const [n, line, text] = el.children;
    enter(n, { y: 10 });
    grow(line, DUR.base, 0.08);
    enter(text, { y: 10, delay: 0.16 });
  });
  return (
    <div className="relative mb-9 md:mb-16">
      {/* big outlined section number, drifting slower than the page */}
      <span ref={num} className="section-number pointer-events-none absolute -top-10 right-0 hidden select-none font-display text-[11rem] font-bold leading-none md:block" aria-hidden>
        {index}
      </span>
      <div className="relative max-w-3xl">
        <div ref={bar} className="flex items-center gap-3 font-mono text-[12.5px] font-medium uppercase tracking-[0.2em] text-mint-300 sm:text-[13px] sm:tracking-[0.26em]">
          <span>{index}</span>
          <span className="h-px w-10 origin-left bg-mint-300/60" />
          <span className="text-white/90">
            <Scramble text={label} delay={0.15} />
          </span>
        </div>
        <h2 className="mt-4 text-balance font-display text-[clamp(2rem,10vw,2.6rem)] font-semibold leading-[1.06] tracking-tight text-white sm:mt-5 md:text-6xl">
          <SplitReveal delay={0.12}>{title}</SplitReveal>
        </h2>
        {intro && (
          <Reveal delay={0.35}>
            <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-white/85 sm:mt-5 sm:text-lg md:text-xl">{intro}</p>
          </Reveal>
        )}
      </div>
    </div>
  );
}

/** Element that leans toward the mouse. */
export function Magnetic({ children, strength = 0.28, className }: { children: ReactNode; strength?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const rect = useRef<DOMRect | null>(null);
  const x = useSpring(0, { stiffness: 220, damping: 16, mass: 0.4 });
  const y = useSpring(0, { stiffness: 220, damping: 16, mass: 0.4 });
  const reduce = useReducedMotion();
  return (
    <m.div
      ref={ref}
      className={`inline-block ${className ?? ''}`}
      style={{ x, y }}
      onPointerEnter={() => {
        // measured once at rest, so the element's own movement doesn't feed back into the maths
        rect.current = ref.current?.getBoundingClientRect() ?? null;
      }}
      onPointerMove={(e) => {
        const r = rect.current;
        if (reduce || e.pointerType !== 'mouse' || !r) return;
        x.set((e.clientX - (r.left + r.width / 2)) * strength);
        y.set((e.clientY - (r.top + r.height / 2)) * strength);
      }}
      onPointerLeave={() => {
        rect.current = null;
        x.set(0);
        y.set(0);
      }}
    >
      {children}
    </m.div>
  );
}

/** 3D tilt + cursor spotlight card. Promoted to its own layer only while hovered. */
export function TiltCard({ children, className, max = 7 }: { children: ReactNode; className?: string; max?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLDivElement>(null);
  /** measured on enter, in page coordinates, so scrolling under a resting cursor doesn't skew it */
  const box = useRef<{ left: number; top: number; w: number; h: number } | null>(null);
  const rx = useSpring(0, { stiffness: 140, damping: 18 });
  const ry = useSpring(0, { stiffness: 140, damping: 18 });
  const reduce = useReducedMotion();
  return (
    <m.div
      ref={ref}
      className={`tilt-card ${className ?? ''}`}
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 1100 }}
      onPointerEnter={(e) => {
        const el = ref.current;
        if (!el || e.pointerType !== 'mouse') return;
        const r = el.getBoundingClientRect();
        box.current = { left: r.left, top: r.top + scrollState.y, w: r.width, h: r.height };
        el.style.willChange = 'transform';
      }}
      onPointerMove={(e) => {
        const b = box.current;
        if (!b || e.pointerType !== 'mouse') return;
        const px = (e.clientX - b.left) / b.w;
        const py = (e.clientY + scrollState.y - b.top) / b.h;
        // set on the light itself: on the card, the variables would restyle everything inside it
        light.current?.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
        light.current?.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
        if (reduce) return;
        ry.set((px - 0.5) * max * 2);
        rx.set(-(py - 0.5) * max * 2);
      }}
      onPointerLeave={() => {
        box.current = null;
        if (ref.current) ref.current.style.willChange = '';
        rx.set(0);
        ry.set(0);
      }}
    >
      {children}
      <div ref={light} className="spotlight" aria-hidden />
    </m.div>
  );
}

/** Number that counts up the first time it is seen. */
export function Counter({ to, prefix = '', suffix = '', duration = 1.8 }: { to: number; prefix?: string; suffix?: string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    let off: (() => void) | null = null;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        let k = 0;
        let shown = -1;
        off = addTick((_t, dt) => {
          k = Math.min(1, k + dt / duration);
          const v = Math.round(to * (1 - (1 - k) ** 4)); // quick start, long soft landing
          if (v !== shown) el.textContent = `${prefix}${(shown = v)}${suffix}`;
          if (k === 1) off?.();
        }, ORDER.dom);
      },
      { rootMargin: '-10% 0px' },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      off?.();
      el.textContent = `${prefix}${to}${suffix}`;
    };
  }, [to, prefix, suffix, duration]);
  return (
    <span ref={ref}>
      {prefix}
      {to}
      {suffix}
    </span>
  );
}

export function Chip({ children, tone = 'default' }: { children: ReactNode; tone?: 'default' | 'mint' }) {
  return <span className={`chip ${tone === 'mint' ? 'chip-mint' : ''}`}>{children}</span>;
}

export function LinkedinIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.03-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.34V9h3.42v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z" />
    </svg>
  );
}
