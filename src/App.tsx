import { MotionConfig, useReducedMotion } from 'framer-motion';
import { useEffect } from 'react';
import About from './components/About';
import AinMizu from './components/AinMizu';
import Awards from './components/Awards';
import { Contact, Footer } from './components/Contact';
import CosmosCanvas from './components/CosmosCanvas';
import { CursorGlow, Hud, SceneBoundary, ScrollProgress } from './components/Effects';
import Experience from './components/Experience';
import Hero from './components/Hero';
import Marquee from './components/Marquee';
import Nav from './components/Nav';
import Preloader from './components/Preloader';
import Projects from './components/Projects';
import Skills from './components/Skills';
import { useSectionLines } from './components/ui';
import { initSmoothScroll, scrollToId } from './lib/smoothScroll';
import { useIntroDone } from './lib/useSceneState';

export default function App() {
  const reduced = useReducedMotion() ?? false;
  const introDone = useIntroDone();

  useEffect(() => initSmoothScroll(reduced), [reduced]);
  useSectionLines();

  // deep links: /#projects lands on that section once the intro lets go of the scroll
  useEffect(() => {
    if (!introDone) return;
    const id = window.location.hash.slice(1);
    if (!id || !document.getElementById(id)) return;
    const timer = window.setTimeout(() => scrollToId(id), 500);
    return () => window.clearTimeout(timer);
  }, [introDone]);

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
    <MotionConfig reducedMotion="user">
      <a href="#about" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-ink-950">
        Skip to content
      </a>

      <div className="bg-aurora pointer-events-none fixed inset-0 z-0" aria-hidden />
      <SceneBoundary>
        <CosmosCanvas reduced={reduced} />
      </SceneBoundary>
      <div className="grain pointer-events-none fixed inset-0 z-[2]" aria-hidden />
      <CursorGlow />
      <ScrollProgress />
      <Preloader />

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
  );
}
