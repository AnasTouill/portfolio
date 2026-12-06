import { animate, motion, useInView, useReducedMotion, useSpring, type Variants } from 'framer-motion';
import { Children, cloneElement, Fragment, isValidElement, useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import { layoutVersion } from '../lib/layout';
import { DUR, EASE, prefersReducedMotion, STAGGER } from '../lib/motion';
import { scrollState } from '../lib/smoothScroll';
import { addTick, ORDER } from '../lib/ticker';

/**
 * Fade in when scrolled into view: rises by `y`, slides by `x`, and with `tilt` (degrees) tips up
 * from its bottom edge in 3D. Transform + opacity only, so it stays on the GPU.
 */
export function Reveal({ children, delay = 0, y = 26, x = 0, tilt = 0, className }: { children: ReactNode; delay?: number; y?: number; x?: number; tilt?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      style={tilt ? { transformPerspective: 1200, originY: 1 } : undefined}
      initial={{ opacity: 0, y, x, rotateX: tilt }}
      whileInView={{ opacity: 1, y: 0, x: 0, rotateX: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: tilt ? DUR.slow : DUR.base, ease: EASE.out, delay }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Curtain reveal for media: the frame wipes open upward while the content settles from a slight
 * zoom. The clip is removed once open, so shadows and glows outside the frame come back.
 * Styles are set imperatively so a React re-render never puts the curtain back.
 */
export function MaskReveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i || prefersReducedMotion()) return;
    const closed = 'inset(100% 0% 0% 0%)';
    o.style.clipPath = closed;
    i.style.transform = 'scale(1.14)';
    let stop: (() => void) | null = null;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        const a = animate(o, { clipPath: [closed, 'inset(0% 0% 0% 0%)'] }, { duration: 1.25, ease: EASE.inOut, delay });
        const b = animate(i, { scale: [1.14, 1] }, { duration: 1.5, ease: EASE.out, delay });
        stop = () => {
          a.stop();
          b.stop();
        };
        Promise.all([a, b]).then(() => {
          o.style.clipPath = '';
          i.style.transform = '';
        });
      },
      { rootMargin: '0px 0px -10% 0px' },
    );
    io.observe(o);
    return () => {
      io.disconnect();
      stop?.();
      o.style.clipPath = '';
      i.style.transform = '';
    };
  }, [delay]);
  return (
    <div ref={outer} className={className}>
      <div ref={inner} className="h-full w-full origin-center">
        {children}
      </div>
    </div>
  );
}

type StaggerKind = 'rise' | 'pop' | 'slide';
const staggerItem: Record<StaggerKind, Variants> = {
  rise: { hidden: { opacity: 0, y: 22 }, show: { opacity: 1, y: 0, transition: { duration: DUR.base, ease: EASE.out } } },
  pop: { hidden: { opacity: 0, scale: 0.8, y: 8 }, show: { opacity: 1, scale: 1, y: 0, transition: { type: 'spring', stiffness: 420, damping: 24 } } },
  slide: { hidden: { opacity: 0, x: -24 }, show: { opacity: 1, x: 0, transition: { duration: DUR.base, ease: EASE.out } } },
};

/** Children marked with StaggerItem enter one after another the first time the group is seen. */
export function Stagger({ as = 'div', children, className, stagger = STAGGER.item, delay = 0 }: { as?: 'div' | 'ul'; children: ReactNode; className?: string; stagger?: number; delay?: number }) {
  const Tag = as === 'ul' ? motion.ul : motion.div;
  return (
    <Tag
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.25 }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: stagger, delayChildren: delay } } }}
    >
      {children}
    </Tag>
  );
}

export function StaggerItem({ as = 'div', kind = 'rise', children, className }: { as?: 'div' | 'li' | 'span'; kind?: StaggerKind; children: ReactNode; className?: string }) {
  const Tag = as === 'li' ? motion.li : as === 'span' ? motion.span : motion.div;
  return (
    <Tag className={className} variants={staggerItem[kind]}>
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

const wordsParent: Variants = { hidden: {}, show: {} };
const wordVariant: Variants = {
  hidden: { y: '110%', rotate: 3 },
  show: { y: '0%', rotate: 0, transition: { duration: DUR.slow, ease: EASE.out } },
};

/** for display headlines: each word also swings up from lying back in 3D */
const wordTilt: Variants = {
  hidden: { y: '115%', rotateX: -80, opacity: 0 },
  show: { y: '0%', rotateX: 0, opacity: 1, transition: { duration: DUR.slow * 1.1, ease: EASE.out } },
};

/** Words rise out of their own masks, one after another, the first time the line is seen. */
export function SplitReveal({ children, delay = 0, className, tilt = false }: { children: ReactNode; delay?: number; className?: string; tilt?: boolean }) {
  const words: ReactNode[] = [];
  toWords(children, words);
  return (
    <motion.span
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.4 }}
      variants={wordsParent}
      transition={{ staggerChildren: STAGGER.word, delayChildren: delay }}
    >
      {words.map((w, i) =>
        w === ' ' ? (
          ' '
        ) : (
          <span key={i} className="-mb-[0.14em] inline-block overflow-hidden pb-[0.14em] align-bottom">
            <motion.span
              className={`inline-block ${tilt ? 'origin-bottom' : 'origin-bottom-left'}`}
              style={tilt ? { transformPerspective: 700 } : undefined}
              variants={tilt ? wordTilt : wordVariant}
            >
              {w}
            </motion.span>
          </span>
        ),
      )}
    </motion.span>
  );
}

/**
 * Moves an element against the scroll by `speed` times its distance from the viewport centre.
 * Runs on the shared ticker (in step with the smooth scroll) only while the element is near the
 * viewport, and reads layout only when the page layout has changed.
 */
export function useParallax<T extends HTMLElement>(speed: number) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    let top = 0;
    let h = 0;
    let applied = 0;
    let ver = -1;
    let off: (() => void) | null = null;
    const tick = () => {
      const v = layoutVersion();
      if (v !== ver) {
        ver = v;
        const r = el.getBoundingClientRect();
        top = r.top + window.scrollY - applied;
        h = r.height;
      }
      const y = -(top + h / 2 - scrollState.y - window.innerHeight / 2) * speed;
      if (Math.abs(y - applied) < 0.05) return;
      applied = y;
      el.style.transform = `translate3d(0,${y.toFixed(2)}px,0)`;
    };
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !off) {
          ver = -1;
          off = addTick(tick, ORDER.dom);
        } else if (!e.isIntersecting && off) {
          off();
          off = null;
        }
      },
      { rootMargin: '25% 0px' },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      off?.();
    };
  }, [speed]);
  return ref;
}

/** Section hairlines draw themselves the first time each section is reached (one observer for all). */
export function useSectionLines() {
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add('is-inview');
          io.unobserve(e.target);
        }
      },
      { rootMargin: '0px 0px -12% 0px' },
    );
    document.querySelectorAll('.section').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
}

const labelParent: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.08 } } };
const labelItem: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: DUR.base, ease: EASE.out } },
};
const labelLine: Variants = {
  hidden: { scaleX: 0 },
  show: { scaleX: 1, transition: { duration: DUR.base, ease: EASE.out } },
};

export function SectionHeading({ index, label, title, intro }: { index: string; label: string; title: ReactNode; intro?: ReactNode }) {
  const num = useParallax<HTMLSpanElement>(0.16);
  return (
    <div className="relative mb-12 md:mb-16">
      {/* big outlined section number, drifting slower than the page */}
      <span ref={num} className="section-number pointer-events-none absolute -top-10 right-0 hidden select-none font-display text-[11rem] font-bold leading-none md:block" aria-hidden>
        {index}
      </span>
      <div className="relative max-w-3xl">
        <motion.div
          className="flex items-center gap-3 font-mono text-[13px] font-medium uppercase tracking-[0.26em] text-mint-300"
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.8 }}
          variants={labelParent}
        >
          <motion.span variants={labelItem}>{index}</motion.span>
          <motion.span className="h-px w-10 origin-left bg-mint-300/60" variants={labelLine} />
          <motion.span className="text-white/90" variants={labelItem}>
            <Scramble text={label} delay={0.15} />
          </motion.span>
        </motion.div>
        <h2 className="mt-5 font-display text-[2.6rem] font-semibold leading-[1.04] tracking-tight text-white [text-shadow:0_4px_30px_rgba(5,7,13,0.9)] md:text-6xl">
          <SplitReveal delay={0.12}>{title}</SplitReveal>
        </h2>
        {intro && (
          <Reveal delay={0.35}>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-white/85 md:text-xl">{intro}</p>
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
    <motion.div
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
    </motion.div>
  );
}

/** 3D tilt + cursor spotlight card. Promoted to its own layer only while hovered. */
export function TiltCard({ children, className, max = 7 }: { children: ReactNode; className?: string; max?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const rect = useRef<DOMRect | null>(null);
  const rx = useSpring(0, { stiffness: 140, damping: 18 });
  const ry = useSpring(0, { stiffness: 140, damping: 18 });
  const reduce = useReducedMotion();
  return (
    <motion.div
      ref={ref}
      className={`tilt-card ${className ?? ''}`}
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 1100 }}
      onPointerEnter={(e) => {
        const el = ref.current;
        if (!el || e.pointerType !== 'mouse') return;
        rect.current = el.getBoundingClientRect();
        el.style.willChange = 'transform';
      }}
      onPointerMove={(e) => {
        const el = ref.current;
        const r = rect.current;
        if (!el || !r || e.pointerType !== 'mouse') return;
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        el.style.setProperty('--mx', `${px * 100}%`);
        el.style.setProperty('--my', `${py * 100}%`);
        if (reduce) return;
        ry.set((px - 0.5) * max * 2);
        rx.set(-(py - 0.5) * max * 2);
      }}
      onPointerLeave={() => {
        rect.current = null;
        if (ref.current) ref.current.style.willChange = '';
        rx.set(0);
        ry.set(0);
      }}
    >
      {children}
      <div className="spotlight" aria-hidden />
    </motion.div>
  );
}

/** Number that counts up the first time it is seen. */
export function Counter({ to, prefix = '', suffix = '', duration = 1.8 }: { to: number; prefix?: string; suffix?: string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '-10% 0px' });
  useEffect(() => {
    if (!inView) return;
    const controls = animate(0, to, {
      duration,
      ease: EASE.out,
      onUpdate: (v) => {
        if (ref.current) ref.current.textContent = `${prefix}${Math.round(v)}${suffix}`;
      },
    });
    return () => controls.stop();
  }, [inView, to, prefix, suffix, duration]);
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
