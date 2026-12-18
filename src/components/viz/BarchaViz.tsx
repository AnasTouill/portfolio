import { AnimatePresence, motion, useInView } from 'framer-motion';
import { Bot, CreditCard, Handshake, ImagePlus, Mic, ScanFace } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

/** BarchaThon: a race route drawn on a map, a runner, and the three AI assistants taking turns. */

const ROUTE = 'M52,198 C82,120 132,206 182,150 S272,56 326,104 S392,206 300,214 S158,236 52,198';
const ASSISTANTS = [
  { icon: Bot, title: 'Registration assistant', line: 'Hi! Want help choosing your race and signing up?' },
  { icon: Handshake, title: 'Sponsor assistant', line: "Let's prepare a sponsorship offer for your brand." },
  { icon: ImagePlus, title: 'Poster generator', line: 'Your race poster is ready to download.' },
];

export default function BarchaViz() {
  const ref = useRef<HTMLDivElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const inView = useInView(ref, { margin: '-20% 0px' });
  const [k, setK] = useState(0);
  const [marks, setMarks] = useState<{ x: number; y: number; label: string }[]>([]);

  useEffect(() => {
    const p = pathRef.current;
    if (!p) return;
    const L = p.getTotalLength();
    setMarks(
      [0.2, 0.45, 0.7, 0.93].map((f, i) => {
        const pt = p.getPointAtLength(L * f);
        return { x: pt.x, y: pt.y, label: ['10K', '21K', '30K', '42K'][i] };
      }),
    );
  }, []);

  useEffect(() => {
    if (inView) svgRef.current?.unpauseAnimations(); // the runner stops while off screen
    else svgRef.current?.pauseAnimations();
    if (!inView) return;
    const id = window.setInterval(() => setK((v) => (v + 1) % ASSISTANTS.length), 2600);
    return () => window.clearInterval(id);
  }, [inView]);

  const A = ASSISTANTS[k];
  return (
    <div ref={ref} className="relative h-full overflow-hidden">
      <svg ref={svgRef} viewBox="0 0 420 260" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <defs>
          <pattern id="bt-grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M20 0H0V20" fill="none" stroke="white" strokeOpacity="0.045" />
          </pattern>
          <linearGradient id="bt-route" x1="0" x2="1">
            <stop offset="0" stopColor="#5fe3c0" />
            <stop offset="0.5" stopColor="#7aa2ff" />
            <stop offset="1" stopColor="#ff8fb1" />
          </linearGradient>
          <filter id="bt-glow">
            <feGaussianBlur stdDeviation="3" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <rect width="420" height="260" fill="url(#bt-grid)" />
        {/* stylised streets */}
        <path d="M0,70 C120,90 260,40 420,60 M0,170 C140,150 300,190 420,160 M120,0 C140,90 100,180 150,260 M300,0 C280,100 320,170 290,260" stroke="white" strokeOpacity="0.06" strokeWidth="6" fill="none" />
        <path ref={pathRef} d={ROUTE} fill="none" stroke="white" strokeOpacity="0.08" strokeWidth="8" strokeLinecap="round" />
        <path
          d={ROUTE}
          fill="none"
          stroke="url(#bt-route)"
          strokeWidth="3"
          strokeLinecap="round"
          filter="url(#bt-glow)"
          pathLength={1}
          className={`draw-path ${inView ? 'is-drawn' : ''}`}
        />
        {marks.map((m) => (
          <g key={m.label}>
            <circle cx={m.x} cy={m.y} r="4" fill="#05070d" stroke="white" strokeOpacity="0.5" />
            <text x={m.x + 7} y={m.y - 7} className="fill-white/50 font-mono" fontSize="9">
              {m.label}
            </text>
          </g>
        ))}
        <circle r="6" fill="#ffc37a" filter="url(#bt-glow)">
          <animateMotion dur="7s" repeatCount="indefinite" path={ROUTE} />
        </circle>
      </svg>

      <div className="absolute left-4 right-4 top-4 sm:right-auto sm:w-[270px]">
        <AnimatePresence mode="wait">
          <motion.div
            key={A.title}
            className="rounded-2xl rounded-tl-sm border border-white/10 bg-ink-850/90 p-3 shadow-[0_12px_40px_-12px_rgba(0,0,0,0.8)]"
            initial={{ opacity: 0, y: 10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.4 }}
          >
            <div className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.15em] text-mint-300">
              <A.icon size={13} /> {A.title}
            </div>
            <p className="mt-1.5 text-sm text-white/80">{A.line}</p>
            <p className="mt-1 font-mono text-[10px] text-white/55">Groq LLaMA 3.3 · Claude</p>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="absolute bottom-3 left-3 right-3 flex flex-wrap gap-2">
        <span className="chip !bg-ink-900/80">
          <ScanFace size={13} className="text-lilac-400" /> Face ID · 128-d
        </span>
        <span className="chip !bg-ink-900/80">
          <Mic size={13} className="text-ember-400" /> 50+ voice commands
        </span>
        <span className="chip !bg-ink-900/80">
          <CreditCard size={13} className="text-azure-400" /> Stripe
        </span>
      </div>
    </div>
  );
}
