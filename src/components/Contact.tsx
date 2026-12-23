import { AnimatePresence, m } from 'framer-motion';
import { ArrowUpRight, Check, Copy, Download, Github, Mail } from 'lucide-react';
import { useState } from 'react';
import { LANGUAGES, PROFILE } from '../data/profile';
import { scrollToTop } from '../lib/smoothScroll';
import { LinkedinIcon, Magnetic, Reveal, Scramble, SplitReveal } from './ui';

export function Contact() {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(PROFILE.email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      window.location.href = `mailto:${PROFILE.email}`;
    }
  };

  return (
    <section id="contact" data-formation="0" data-x="0" data-y="0" data-s="1.3" data-o="0.3" className="section relative overflow-hidden">
      <div className="container-x text-center">
        <Reveal>
          <div className="flex items-center justify-center gap-3 font-mono text-xs uppercase tracking-[0.28em] text-mint-300">
            <span>07</span>
            <span className="h-px w-10 bg-mint-300/50" />
            <Scramble text="Contact" className="text-white/75" delay={0.1} />
          </div>
        </Reveal>
        <h2 className="mx-auto mt-6 max-w-5xl text-balance font-display text-[clamp(2.3rem,8vw,6.5rem)] font-semibold leading-[0.95] tracking-[-0.035em] text-white">
          <SplitReveal tilt delay={0.1}>
            Let&rsquo;s build something <span className="text-gradient">with data.</span>
          </SplitReveal>
        </h2>
        <Reveal delay={0.14}>
          <p className="mx-auto mt-5 max-w-xl text-balance text-[17px] text-white/80 sm:mt-6 sm:text-lg">Have a project, a role or a dataset in mind? My inbox is open.</p>
        </Reveal>

        <Reveal delay={0.2}>
          <div className="mx-auto mt-8 grid max-w-sm gap-3 sm:mt-10 sm:flex sm:max-w-none sm:flex-wrap sm:items-center sm:justify-center">
            <Magnetic className="w-full sm:w-auto">
              <a href={`mailto:${PROFILE.email}`} className="btn-primary w-full justify-center text-base sm:w-auto">
                <Mail size={18} /> {PROFILE.email}
              </a>
            </Magnetic>
            <button type="button" onClick={copy} className="btn-ghost justify-center" aria-live="polite">
              <AnimatePresence mode="wait" initial={false}>
                <m.span key={copied ? 'ok' : 'copy'} className="flex items-center gap-2" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
                  {copied ? <Check size={16} className="text-mint-300" /> : <Copy size={16} />}
                  {copied ? 'Copied' : 'Copy email'}
                </m.span>
              </AnimatePresence>
            </button>
          </div>
          <div className="mx-auto mt-3 grid max-w-sm grid-cols-2 gap-3 sm:mt-4 sm:flex sm:max-w-none sm:flex-wrap sm:items-center sm:justify-center">
            <a href={PROFILE.linkedin} target="_blank" rel="noreferrer" className="btn-ghost justify-center">
              <LinkedinIcon size={16} /> <span className="sm:hidden">LinkedIn</span><span className="hidden sm:inline">{PROFILE.linkedinLabel}</span> <ArrowUpRight size={15} />
            </a>
            <a href={PROFILE.github} target="_blank" rel="noreferrer" className="btn-ghost justify-center">
              <Github size={16} /> <span className="sm:hidden">GitHub</span><span className="hidden sm:inline">{PROFILE.githubLabel}</span> <ArrowUpRight size={15} />
            </a>
            <a href={PROFILE.cv} download className="btn-ghost col-span-2 justify-center">
              <Download size={16} /> Download CV
            </a>
          </div>
        </Reveal>

        <Reveal delay={0.26}>
          <p className="mt-10 text-balance font-mono text-xs uppercase leading-relaxed tracking-[0.12em] text-white/60 sm:mt-12 sm:tracking-[0.22em]">
            Based in {PROFILE.location} · {LANGUAGES.filter((l) => l.name !== 'Arabic').map((l) => l.name).join(' · ')}
          </p>
        </Reveal>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="relative z-10 border-t border-white/[0.07]">
      <div className="container-x flex flex-col items-center justify-between gap-4 py-8 text-sm text-white/65 sm:flex-row">
        <span>© {new Date().getFullYear()} {PROFILE.name}</span>
        <div className="flex items-center gap-2">
          <a href={PROFILE.linkedin} target="_blank" rel="noreferrer" className="icon-btn sm:!h-9 sm:!w-9" aria-label="LinkedIn">
            <LinkedinIcon size={15} />
          </a>
          <a href={PROFILE.github} target="_blank" rel="noreferrer" className="icon-btn sm:!h-9 sm:!w-9" aria-label="GitHub">
            <Github size={16} />
          </a>
          <a href={`mailto:${PROFILE.email}`} className="icon-btn sm:!h-9 sm:!w-9" aria-label="Email">
            <Mail size={16} />
          </a>
        </div>
        <button type="button" onClick={scrollToTop} className="link-underline min-h-11 px-3 text-white/80 hover:text-white">
          Back to top ↑
        </button>
      </div>
    </footer>
  );
}
