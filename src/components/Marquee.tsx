import { MARQUEE } from '../data/profile';

export default function Marquee() {
  const row = [...MARQUEE, ...MARQUEE];
  return (
    <div className="relative z-10 border-y border-white/[0.07] bg-ink-950/40 py-5 backdrop-blur-sm" aria-hidden>
      <div className="marquee-mask overflow-hidden">
        <div className="flex w-max animate-marquee gap-10 hover:[animation-play-state:paused]">
          {row.map((w, i) => (
            <span key={i} className="flex items-center gap-10 whitespace-nowrap font-display text-2xl font-medium text-white/55 md:text-3xl">
              {w}
              <span className="text-base text-mint-300/60">✦</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
