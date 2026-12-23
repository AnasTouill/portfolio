import { AnimatePresence, m } from 'framer-motion';
import { Download, Menu, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NAV, PROFILE } from '../data/profile';
import { bezier, EASE, prefersReducedMotion } from '../lib/motion';
import { enter } from '../lib/reveal';
import { lockScroll, scrollState, scrollToId } from '../lib/smoothScroll';
import { addTick, ORDER } from '../lib/ticker';
import { useIntroDone } from '../lib/useSceneState';

const OUT = bezier(EASE.out);

export default function Nav() {
  const [active, setActive] = useState('home');
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const introDone = useIntroDone();
  // the bar glides in once, a beat after the detonation; afterwards it reacts quickly
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    if (!introDone) return;
    const id = window.setTimeout(() => setEntered(true), 2000);
    return () => window.clearTimeout(id);
  }, [introDone]);

  // highlight the section in the middle of the screen
  useEffect(() => {
    const ids = ['home', ...NAV.map((n) => n.id)];
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: '-45% 0px -50% 0px' },
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, []);

  // hide while scrolling down, show while scrolling up (read from the shared ticker, state only changes on flips)
  useEffect(() => {
    let last = scrollState.y;
    let wasScrolled = false;
    let wasHidden = false;
    return addTick(() => {
      const y = scrollState.y;
      const sc = y > 24;
      if (sc !== wasScrolled) setScrolled((wasScrolled = sc));
      if (Math.abs(y - last) > 6) {
        const h = y > last && y > 240;
        if (h !== wasHidden) setHidden((wasHidden = h));
        last = y;
      }
    }, ORDER.dom);
  }, []);

  useEffect(() => {
    if (!open) return;
    lockScroll(true);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => {
      lockScroll(false);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const menu = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    if (open && menu.current && !prefersReducedMotion()) Array.from(menu.current.children).forEach((li, i) => enter(li, { y: 22, duration: 0.6, delay: 0.05 + i * 0.04 }));
  }, [open]);

  const go = (id: string) => {
    setOpen(false);
    window.setTimeout(() => scrollToId(id), open ? 220 : 0);
  };

  return (
    <>
      <header
        className="fixed inset-x-0 top-0 z-50 will-change-transform"
        style={{
          transform: introDone && (open || !hidden) ? 'none' : 'translateY(-96px)',
          opacity: introDone ? 1 : 0,
          transition: entered ? `transform 0.45s ${OUT}` : `transform 1.1s ${OUT} 0.8s, opacity 1.1s ${OUT} 0.8s`,
        }}
      >
        <div className="container-x pt-4">
          <nav
            className={`flex items-center justify-between rounded-2xl border px-3 py-2.5 transition-colors duration-500 sm:px-4 ${
              scrolled || open ? 'border-white/10 bg-ink-900/[0.88]' : 'border-transparent bg-transparent'
            }`}
            aria-label="Main"
          >
            <button type="button" onClick={() => go('home')} className="group -m-1 flex items-center gap-2.5 p-1" aria-label="Back to top">
              <span className="grid h-9 w-9 place-items-center rounded-xl border border-white/15 bg-white/[0.04] font-display text-sm font-bold text-gradient transition group-hover:border-mint-300/50">
                AT
              </span>
              <span className="hidden font-display text-[15px] font-semibold tracking-tight text-white/90 sm:block">{PROFILE.name}</span>
            </button>

            <ul className="hidden items-center gap-1 lg:flex">
              {NAV.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => go(n.id)}
                    className={`relative rounded-full px-3.5 py-1.5 text-sm transition-colors ${active === n.id ? 'text-white' : 'text-white/75 hover:text-white'}`}
                  >
                    {active === n.id && (
                      <m.span layoutId="nav-pill" className="absolute inset-0 rounded-full bg-white/[0.08] ring-1 ring-white/10" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />
                    )}
                    <span className="relative">{n.label}</span>
                  </button>
                </li>
              ))}
            </ul>

            <div className="flex items-center gap-2">
              <a href={PROFILE.cv} download className="btn-ghost hidden !py-2 text-sm sm:inline-flex">
                <Download size={15} /> CV
              </a>
              <button
                type="button"
                className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 text-white/80 lg:hidden"
                onClick={() => setOpen((o) => !o)}
                aria-expanded={open}
                aria-label={open ? 'Close menu' : 'Open menu'}
              >
                {open ? <X size={18} /> : <Menu size={18} />}
              </button>
            </div>
          </nav>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <m.div
            className="fixed inset-0 z-40 overflow-y-auto overscroll-contain bg-ink-950/[0.97] lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            data-lenis-prevent
          >
            <ul ref={menu} className="container-x flex min-h-full flex-col justify-center gap-1 pb-10 pt-24 sm:gap-2">
              {NAV.map((n, i) => (
                <li key={n.id}>
                  <button type="button" onClick={() => go(n.id)} className="flex w-full items-baseline gap-4 py-2 text-left font-display text-4xl font-semibold text-white/90 [@media(max-height:480px)]:py-1 [@media(max-height:480px)]:text-2xl">
                    <span className="font-mono text-xs text-mint-300">0{i + 1}</span>
                    {n.label}
                  </button>
                </li>
              ))}
              <li className="mt-6">
                <a href={PROFILE.cv} download className="btn-primary">
                  <Download size={16} /> Download CV
                </a>
              </li>
            </ul>
          </m.div>
        )}
      </AnimatePresence>
    </>
  );
}
