import { Award, Trophy, ZoomIn } from 'lucide-react';
import { srcSet } from '../lib/images';
import { useCallback, useState } from 'react';
import { AWARDS } from '../data/profile';
import { Lightbox } from './Effects';
import { MaskReveal, Reveal, SectionHeading, TiltCard } from './ui';

type Item = (typeof AWARDS)[number];

function AwardCard({ a, onOpen, big }: { a: Item; onOpen: (a: Item) => void; big: boolean }) {
  return (
    <TiltCard max={4} className="h-full overflow-hidden rounded-3xl border border-white/10 bg-ink-900/90">
      <MaskReveal delay={0.2}>
        <button
          type="button"
          onClick={() => onOpen(a)}
          className={`group relative block w-full overflow-hidden border-b border-white/10 bg-white ${big ? 'aspect-[16/10]' : 'aspect-[16/11]'}`}
          aria-label={`Open the ${a.title} certificate`}
        >
          <img src={a.image} srcSet={srcSet(a.image)} sizes={big ? '(min-width: 768px) 46vw, 92vw' : '(min-width: 1280px) 23vw, (min-width: 640px) 46vw, 92vw'} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover object-top transition duration-700 group-hover:scale-[1.04]" />
          <span className="absolute inset-0 bg-gradient-to-t from-ink-950/70 via-transparent to-transparent" />
          <span className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full border border-white/25 bg-ink-950/80 px-3 py-1 text-xs font-medium text-white">
            <ZoomIn size={13} /> view
          </span>
          {big && (
            <span className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-ember-400 px-3 py-1 text-xs font-bold text-ink-950 shadow-lg">
              <Trophy size={13} /> {a.title.includes('Finalist') ? 'Finalist' : '1st place'}
            </span>
          )}
        </button>
      </MaskReveal>
      <div className={big ? 'p-6 md:p-7' : 'p-5'}>
        <div className="flex items-start justify-between gap-3">
          <h3 className={`flex items-start gap-2 font-display font-semibold text-white ${big ? 'text-2xl' : 'text-lg'}`}>
            <Award size={big ? 20 : 17} className="mt-1 shrink-0 text-ember-400" /> {a.title}
          </h3>
          {a.year && <span className="chip chip-mint shrink-0">{a.year}</span>}
        </div>
        <p className="mt-1.5 text-[15px] text-white/85">{a.org}</p>
        {a.detail && <p className={`mt-3 leading-relaxed text-white/85 ${big ? 'text-[16px]' : 'text-[15px]'}`}>{a.detail}</p>}
      </div>
    </TiltCard>
  );
}

export default function Awards() {
  const [open, setOpen] = useState<{ src: string; alt: string } | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const onOpen = useCallback((a: Item) => setOpen({ src: a.image, alt: `${a.title} certificate` }), []);
  const featured = AWARDS.filter((a) => a.featured);
  const rest = AWARDS.filter((a) => !a.featured);
  return (
    <section id="awards" data-formation="4" data-o="0.22" className="section">
      <div className="container-x">
        <SectionHeading index="06" label="Awards & certificates" title={<>Recognition <span className="text-gradient">along the way.</span></>} />
        <div className="grid gap-5 md:grid-cols-2">
          {featured.map((a, i) => (
            <Reveal key={a.title} delay={i * 0.1} tilt={16} y={50}>
              <AwardCard a={a} onOpen={onOpen} big />
            </Reveal>
          ))}
        </div>
        <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {rest.map((a, i) => (
            <Reveal key={a.title} delay={i * 0.07} tilt={16} y={50}>
              <AwardCard a={a} onOpen={onOpen} big={false} />
            </Reveal>
          ))}
        </div>
      </div>
      <Lightbox src={open?.src ?? null} alt={open?.alt ?? ''} onClose={close} />
    </section>
  );
}
