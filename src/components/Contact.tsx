import { AnimatePresence, motion } from 'framer-motion';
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
        <h2 className="mx-auto mt-6 max-w-5xl font-display text-[clamp(2.8rem,8vw,6.5rem)] font-semibold leading-[0.95] tracking-[-0.035em] text-white">
          <SplitReveal tilt delay={0.1}>
            Let&rsquo;s build something <span className="text-gradient">with data.</span>
          </SplitReveal>
        </h2>
        <Reveal delay={0.14}>
          <p className="mx-auto mt-6 max-w-xl text-lg text-white/80">Have a project, a role or a dataset in mind? My inbox is open.</p>
        </Reveal>

        <Reveal delay={0.2}>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <Magnetic>
              <a href={`mailto:${PROFILE.email}`} className="btn-primary text-base">
                <Mail size={18} /> {PROFILE.email}
              </a>
            </Magnetic>
            <button type="button" onClick={copy} className="btn-ghost" aria-live="polite">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span key={copied ? 'ok' : 'copy'} className="flex items-center gap-2" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
                  {copied ? <Check size={16} className="text-mint-300" /> : <Copy size={16} />}
                  {copied ? 'Copied' : 'Copy email'}
                </motion.span>
              </AnimatePresence>
            </button>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <a href={PROFILE.linkedin} target="_blank" rel="noreferrer" className="btn-ghost">
              <LinkedinIcon size={16} /> {PROFILE.linkedinLabel} <ArrowUpRight size={15} />
            </a>
            <a href={PROFILE.github} target="_blank" rel="noreferrer" className="btn-ghost">
              <Github size={16} /> {PROFILE.githubLabel} <ArrowUpRight size={15} />
            </a>
            <a href={PROFILE.cv} download className="btn-ghost">
              <Download size={16} /> Download CV
            </a>
          </div>
        </Reveal>

        <Reveal delay={0.26}>
          <p className="mt-12 font-mono text-xs uppercase tracking-[0.22em] text-white/60">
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
          <a href={PROFILE.linkedin} target="_blank" rel="noreferrer" className="icon-btn !h-9 !w-9" aria-label="LinkedIn">
            <LinkedinIcon size={15} />
          </a>
          <a href={PROFILE.github} target="_blank" rel="noreferrer" className="icon-btn !h-9 !w-9" aria-label="GitHub">
            <Github size={16} />
          </a>
          <a href={`mailto:${PROFILE.email}`} className="icon-btn !h-9 !w-9" aria-label="Email">
            <Mail size={16} />
          </a>
        </div>
        <button type="button" onClick={scrollToTop} className="link-underline text-white/80 hover:text-white">
          Back to top ↑
        </button>
      </div>
    </footer>
  );
}
