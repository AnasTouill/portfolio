import { AnimatePresence, motion } from 'framer-motion';
import { Boxes, ScanSearch, Timer, TrendingUp, TriangleAlert } from 'lucide-react';
import { useMemo, useState } from 'react';
import { gaussian, mulberry32 } from '../../lib/rng';

/** Olist: toggle between the BI side (star schema -> Power BI) and the ML side (segments + anomalies). */

const FACTS = [70, 130, 190];
const DIMS: [number, number][] = [
  [70, 55],
  [70, 130],
  [70, 205],
  [350, 55],
  [350, 130],
  [350, 205],
];
// each dimension feeds two facts
const LINKS: [number, number][] = [
  [0, 0], [0, 1], [1, 0], [1, 2], [2, 1], [2, 2],
  [3, 0], [3, 2], [4, 1], [4, 0], [5, 2], [5, 1],
];

function StarSchema() {
  return (
    <svg viewBox="0 0 420 260" className="h-full w-full" role="img" aria-label="Star schema with 3 fact tables and 6 dimension tables">
      {LINKS.map(([d, f], i) => {
        const [dx, dy] = DIMS[d];
        const fy = FACTS[f];
        const fromX = dx < 210 ? dx + 42 : dx - 42;
        const toX = dx < 210 ? 164 : 256;
        const mid = (fromX + toX) / 2;
        return (
          <path
            key={i}
            d={`M${fromX},${dy} C${mid},${dy} ${mid},${fy} ${toX},${fy}`}
            fill="none"
            stroke="url(#ol-link)"
            strokeWidth="1.3"
            strokeDasharray="4 6"
            className="animate-dash"
            style={{ animationDuration: `${1 + (i % 4) * 0.25}s` }}
          />
        );
      })}
      <defs>
        <linearGradient id="ol-link" x1="0" x2="1">
          <stop offset="0" stopColor="#7aa2ff" stopOpacity="0.8" />
          <stop offset="1" stopColor="#5fe3c0" stopOpacity="0.8" />
        </linearGradient>
      </defs>
      {DIMS.map(([x, y], i) => (
        <motion.g key={`d${i}`} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.1 + i * 0.06 }} style={{ transformOrigin: `${x}px ${y}px` }}>
          <rect x={x - 42} y={y - 14} width="84" height="28" rx="8" fill="#0f1626" stroke="#7aa2ff" strokeOpacity="0.55" />
          <text x={x} y={y + 4} textAnchor="middle" className="fill-azure-300 font-mono" fontSize="10.5">
            DIM {i + 1}
          </text>
        </motion.g>
      ))}
      {FACTS.map((y, i) => (
        <motion.g key={`f${i}`} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.45 + i * 0.08 }} style={{ transformOrigin: `210px ${y}px` }}>
          <rect x="164" y={y - 17} width="92" height="34" rx="10" fill="rgba(95,227,192,0.10)" stroke="#5fe3c0" strokeOpacity="0.8" />
          <text x="210" y={y + 4} textAnchor="middle" className="fill-mint-200 font-mono" fontSize="11" fontWeight="600">
            FACT {i + 1}
          </text>
        </motion.g>
      ))}
    </svg>
  );
}

function Segments() {
  const pts = useMemo(() => {
    const r = mulberry32(99);
    const centers: [number, number, string][] = [
      [105, 85, '#5fe3c0'],
      [300, 75, '#7aa2ff'],
      [140, 195, '#b18cff'],
      [305, 190, '#ffc37a'],
    ];
    const out: { x: number; y: number; c: string; outlier: boolean }[] = [];
    centers.forEach(([cx, cy, c]) => {
      for (let i = 0; i < 48; i++) out.push({ x: cx + gaussian(r) * 24, y: cy + gaussian(r) * 18, c, outlier: false });
    });
    for (let i = 0; i < 7; i++) out.push({ x: 30 + r() * 360, y: 25 + r() * 210, c: '#ff6b6b', outlier: true });
    return out;
  }, []);
  return (
    <svg viewBox="0 0 420 260" className="h-full w-full" role="img" aria-label="Illustration: K-Means customer segments with Isolation Forest outliers">
      {[60, 130, 200].map((y) => (
        <line key={y} x1="20" x2="400" y1={y} y2={y} stroke="white" strokeOpacity="0.05" />
      ))}
      {pts.map((p, i) => (
        <motion.g key={i} initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: (i % 50) * 0.012, type: 'spring', stiffness: 300, damping: 20 }} style={{ transformOrigin: `${p.x}px ${p.y}px` }}>
          {p.outlier ? (
            <>
              <circle cx={p.x} cy={p.y} r="7" fill="none" stroke={p.c} strokeOpacity="0.8">
                <animate attributeName="r" values="5;9;5" dur="2s" repeatCount="indefinite" />
              </circle>
              <circle cx={p.x} cy={p.y} r="2.6" fill={p.c} />
            </>
          ) : (
            <circle cx={p.x} cy={p.y} r="2.6" fill={p.c} fillOpacity="0.85" />
          )}
        </motion.g>
      ))}
    </svg>
  );
}

const MODELS = [
  { icon: Timer, label: 'Delivery-time regression' },
  { icon: TriangleAlert, label: 'Late-delivery classification' },
  { icon: Boxes, label: 'K-Means segments' },
  { icon: TrendingUp, label: 'Weekly forecasting' },
  { icon: ScanSearch, label: 'Isolation Forest' },
];

export default function OlistViz() {
  const [tab, setTab] = useState<'bi' | 'ml'>('bi');
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
        <div className="flex rounded-full border border-white/10 bg-white/[0.03] p-1" role="tablist" aria-label="Olist project view">
          {(['bi', 'ml'] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={`relative rounded-full px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.15em] transition-colors ${tab === k ? 'text-ink-950' : 'text-white/75 hover:text-white'}`}
            >
              {tab === k && <motion.span layoutId="olist-tab" className="absolute inset-0 rounded-full bg-mint-300" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
              <span className="relative">{k === 'bi' ? 'BI · warehouse' : 'ML · models'}</span>
            </button>
          ))}
        </div>
        <span className="hidden font-mono text-[10.5px] text-white/60 sm:block">~100k orders · 9 raw tables</span>
      </div>

      <div className="relative min-h-0 flex-1">
        <AnimatePresence mode="wait">
          <motion.div key={tab} className="absolute inset-0 p-3" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.35 }}>
            {tab === 'bi' ? <StarSchema /> : <Segments />}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="hidden border-t border-white/10 px-4 py-3 sm:block">
        {tab === 'bi' ? (
          <div className="grid gap-2 sm:grid-cols-3">
            {['Forecast accuracy', 'Slow-moving stock'].map((k) => (
              <div key={k} className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
                <div className="font-mono text-[10px] uppercase tracking-[0.15em] text-white/65">DAX KPI</div>
                <div className="text-sm text-white/80">{k}</div>
              </div>
            ))}
            <div className="rounded-xl border border-mint-300/25 bg-mint-300/[0.06] px-3 py-2">
              <div className="font-mono text-[10px] uppercase tracking-[0.15em] text-mint-300/80">Repeat-rate target</div>
              <div className="flex items-center gap-2 text-sm text-white/85">
                3% <span className="relative h-1 flex-1 overflow-hidden rounded-full bg-white/10"><motion.span className="absolute inset-y-0 left-0 rounded-full bg-mint-300" initial={{ width: '0%' }} whileInView={{ width: '100%' }} transition={{ duration: 1.6, ease: 'easeOut' }} /></span> 5%
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {MODELS.map(({ icon: Icon, label }) => (
              <span key={label} className="chip">
                <Icon size={13} className="text-mint-300" /> {label}
              </span>
            ))}
            <span className="self-center font-mono text-[10px] text-white/55">· chart is illustrative</span>
          </div>
        )}
      </div>
    </div>
  );
}
