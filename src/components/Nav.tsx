import { AnimatePresence, motion } from 'framer-motion';
import { Download, Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { NAV, PROFILE } from '../data/profile';
import { lockScroll, scrollToId } from '../lib/smoothScroll';

export default function Nav() {
  const [active, setActive] = useState('home');
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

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

  // hide while scrolling down, show while scrolling up
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 24);
      if (Math.abs(y - last) > 6) {
        setHidden(y > last && y > 240);
        last = y;
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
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

  const go = (id: string) => {
    setOpen(false);
    window.setTimeout(() => scrollToId(id), open ? 220 : 0);
  };

  return (
    <>
      <motion.header
        className="fixed inset-x-0 top-0 z-50"
        animate={{ y: hidden && !open ? -96 : 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className="container-x pt-4">
          <nav
            className={`flex items-center justify-between rounded-2xl border px-3 py-2.5 transition-colors duration-500 sm:px-4 ${
              scrolled || open ? 'border-white/10 bg-ink-900/70 backdrop-blur-xl' : 'border-transparent bg-transparent'
            }`}
            aria-label="Main"
          >
            <button type="button" onClick={() => go('home')} className="group flex items-center gap-2.5" aria-label="Back to top">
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
                      <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full bg-white/[0.08] ring-1 ring-white/10" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />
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
      </motion.header>

      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-40 bg-ink-950/95 backdrop-blur-xl lg:hidden"
            initial={{ clipPath: 'circle(0% at 100% 0%)' }}
            animate={{ clipPath: 'circle(150% at 100% 0%)' }}
            exit={{ clipPath: 'circle(0% at 100% 0%)' }}
            transition={{ duration: 0.6, ease: [0.76, 0, 0.24, 1] }}
          >
            <ul className="container-x flex h-full flex-col justify-center gap-2">
              {NAV.map((n, i) => (
                <motion.li key={n.id} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.05 }}>
                  <button type="button" onClick={() => go(n.id)} className="flex items-baseline gap-4 py-2 text-left font-display text-4xl font-semibold text-white/90">
                    <span className="font-mono text-xs text-mint-300">0{i + 1}</span>
                    {n.label}
                  </button>
                </motion.li>
              ))}
              <motion.li initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="mt-6">
                <a href={PROFILE.cv} download className="btn-primary">
                  <Download size={16} /> Download CV
                </a>
              </motion.li>
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
