import { LazyMotion, MotionConfig, useReducedMotion } from 'framer-motion';
import { useEffect } from 'react';
import About from './components/About';
import AinMizu from './components/AinMizu';
import Awards from './components/Awards';
import { Contact, Footer } from './components/Contact';
import CosmosCanvas from './components/CosmosCanvas';
import { CursorGlow, Hud, Primer, SceneBoundary, ScrollProgress } from './components/Effects';
import Experience from './components/Experience';
import Hero from './components/Hero';
import Marquee from './components/Marquee';
import Nav from './components/Nav';
import Preloader from './components/Preloader';
import Projects from './components/Projects';
import Skills from './components/Skills';
import { useSectionWatch } from './components/ui';
import { stageAtLeast, subscribe } from './lib/sceneState';
import { initSmoothScroll, scrollToId } from './lib/smoothScroll';

const motionFeatures = () => import('./lib/motionFeatures').then((f) => f.default);

export default function App() {
  const reduced = useReducedMotion() ?? false;

  useEffect(() => initSmoothScroll(reduced), [reduced]);
  useSectionWatch();

  // deep links: /#projects lands on that section once the intro lets go of the scroll. Subscribed
  // directly (no state here), so the detonation doesn't re-render the whole page on its first frame.
  useEffect(() => {
    let timer = 0;
    const check = () => {
      if (timer || !stageAtLeast('bang')) return;
      const id = window.location.hash.slice(1);
      if (!id || !document.getElementById(id)) return;
      timer = window.setTimeout(() => scrollToId(id), 500);
    };
    check();
    const off = subscribe(check);
    return () => {
      off();
      window.clearTimeout(timer);
    };
  }, []);

  // in-page links (#about, #ain-mizu...) use the smooth scroller
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.('a[href^="#"]') as HTMLAnchorElement | null;
      if (!a) return;
      const id = a.getAttribute('href')?.slice(1);
      if (!id || !document.getElementById(id)) return;
      e.preventDefault();
      scrollToId(id);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  return (
    <LazyMotion features={motionFeatures} strict>
      <MotionConfig reducedMotion="user">
        <a href="#about" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-ink-950">
          Skip to content
        </a>

        <div className="bg-aurora pointer-events-none fixed inset-0 z-0" aria-hidden />
        <SceneBoundary>
          <CosmosCanvas reduced={reduced} />
        </SceneBoundary>
        <div className="grain pointer-events-none fixed inset-0 z-[2] hidden md:block" aria-hidden />
        <CursorGlow />
        <ScrollProgress />
        <Preloader />
        <Primer />

        <Nav />
        <main id="main" className="relative z-10">
          <Hero />
          <Marquee />
          <About />
          <AinMizu />
          <Projects />
          <Experience />
          <Skills />
          <Awards />
          <Contact />
        </main>
        <Footer />
        <Hud />
      </MotionConfig>
    </LazyMotion>
  );
}
