import { Award, Trophy, ZoomIn } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AWARDS } from '../data/profile';
import { preload, srcSet } from '../lib/images';
import { Lightbox } from './Effects';
import { MaskReveal, Reveal, SectionHeading, TiltCard } from './ui';

type Item = (typeof AWARDS)[number];

/** `big` cards show the certificate large; the others are compact rows on phones and cards from tablets up. */
function AwardCard({ a, onOpen, big, near }: { a: Item; onOpen: (a: Item) => void; big: boolean; near: boolean }) {
  return (
    <TiltCard max={4} className={`h-full overflow-hidden rounded-3xl border border-white/10 bg-ink-900/90 ${big ? '' : 'grid grid-cols-[7.25rem_minmax(0,1fr)] content-start gap-x-4 gap-y-3 p-3.5 sm:block sm:p-0'}`}>
      <MaskReveal fast>
        <button
          type="button"
          onClick={() => onOpen(a)}
          onPointerEnter={() => preload(a.image)}
          onFocus={() => preload(a.image)}
          className={`group relative block w-full overflow-hidden bg-white ${big ? 'aspect-[16/10] border-b border-white/10' : 'aspect-[16/12] rounded-xl sm:aspect-[16/11] sm:rounded-none sm:border-b sm:border-white/10'}`}
          aria-label={`Open the ${a.title} certificate`}
        >
          <img src={a.image} srcSet={srcSet(a.image)} sizes={big ? '(min-width: 1344px) 620px, (min-width: 768px) 46vw, 92vw' : '(min-width: 1280px) 23vw, (min-width: 640px) 46vw, 120px'} alt="" loading={near ? 'eager' : 'lazy'} decoding="async" className="h-full w-full object-cover object-top transition duration-700 group-hover:scale-[1.04]" />
          <span className={`absolute inset-0 bg-gradient-to-t from-ink-950/70 via-transparent to-transparent ${big ? '' : 'hidden sm:block'}`} />
          <span className={`absolute flex items-center gap-1.5 rounded-full border border-white/25 bg-ink-950/80 text-xs font-medium text-white ${big ? 'bottom-3 right-3 px-3 py-1' : 'bottom-1.5 right-1.5 p-1.5 sm:bottom-3 sm:right-3 sm:px-3 sm:py-1'}`}>
            <ZoomIn size={13} /> <span className={big ? '' : 'hidden sm:inline'}>view</span>
          </span>
          {big && (
            <span className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-ember-400 px-3 py-1 text-xs font-bold text-ink-950 shadow-lg">
              <Trophy size={13} /> {a.title.includes('Finalist') ? 'Finalist' : '1st place'}
            </span>
          )}
        </button>
      </MaskReveal>
      <div className={big ? 'p-5 pb-0 sm:p-6 sm:pb-0 md:p-7 md:pb-0' : 'self-center sm:p-5 sm:pb-0'}>
        <div className={`flex items-start justify-between gap-3 ${big ? '' : 'flex-col-reverse gap-1.5 sm:flex-row sm:gap-3'}`}>
          <h3 className={`flex items-start gap-2 font-display font-semibold text-white ${big ? 'text-[1.35rem] leading-tight sm:text-2xl' : 'text-[16.5px] leading-snug sm:text-lg'}`}>
            <Award size={big ? 20 : 17} className={`mt-1 shrink-0 text-ember-400 ${big ? '' : 'hidden sm:block'}`} /> {a.title}
          </h3>
          {a.year && <span className={`chip chip-mint shrink-0 ${big ? '' : '!py-0.5 !text-xs sm:!py-1 sm:!text-[13.5px]'}`}>{a.year}</span>}
        </div>
        <p className={`text-white/85 ${big ? 'mt-1.5 text-[15px]' : 'mt-1 text-[13.5px] leading-snug sm:mt-1.5 sm:text-[15px] sm:leading-normal'}`}>{a.org}</p>
      </div>
      {a.detail && <p className={`leading-relaxed text-white/85 ${big ? 'mt-3 px-5 text-[15px] sm:px-6 sm:text-[16px] md:px-7' : 'col-span-2 text-[14px] sm:mt-3 sm:px-5 sm:text-[15px]'}`}>{a.detail}</p>}
      <div className={big ? 'h-5 sm:h-6 md:h-7' : 'hidden h-5 sm:block'} />
    </TiltCard>
  );
}

export default function Awards() {
  const [open, setOpen] = useState<{ src: string; alt: string } | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const onOpen = useCallback((a: Item) => setOpen({ src: a.image, alt: `${a.title} certificate` }), []);
  // the pictures are fetched two screens ahead, so they are there when their cards open
  const section = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near || !section.current) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: '200% 0px' });
    io.observe(section.current);
    return () => io.disconnect();
  }, [near]);
  const featured = AWARDS.filter((a) => a.featured);
  const rest = AWARDS.filter((a) => !a.featured);
  return (
    <section ref={section} id="awards" data-formation="4" data-o="0.22" className="section">
      <div className="container-x">
        <SectionHeading index="06" label="Awards & certificates" title={<>Recognition <span className="text-gradient">along the way.</span></>} />
        <div className="grid gap-4 sm:gap-5 md:grid-cols-2">
          {featured.map((a, i) => (
            <Reveal key={a.title} delay={i * 0.05} tilt={10} y={36} duration={0.7}>
              <AwardCard a={a} onOpen={onOpen} near={near} big />
            </Reveal>
          ))}
        </div>
        <div className="mt-4 grid gap-4 sm:mt-5 sm:grid-cols-2 sm:gap-5 xl:grid-cols-4">
          {rest.map((a, i) => (
            <Reveal key={a.title} delay={i * 0.04} tilt={10} y={36} duration={0.7}>
              <AwardCard a={a} onOpen={onOpen} near={near} big={false} />
            </Reveal>
          ))}
        </div>
      </div>
      <Lightbox src={open?.src ?? null} alt={open?.alt ?? ''} onClose={close} />
    </section>
  );
}
