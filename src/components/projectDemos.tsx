import { useInView } from 'framer-motion';
import { Building2, Flame, Radar, ShieldCheck } from 'lucide-react';
import { lazy, Suspense, useRef, type ReactNode } from 'react';

const CityScene = lazy(() => import('../three/CityScene'));
const OlistViz = lazy(() => import('./viz/OlistViz'));
const BarchaViz = lazy(() => import('./viz/BarchaViz'));

const demo = (node: ReactNode) => (
  <Suspense fallback={<div className="grid h-full min-h-[240px] w-full place-items-center font-mono text-xs text-white/50">loading demo…</div>}>{node}</Suspense>
);

function CityViz() {
  const ref = useRef<HTMLDivElement>(null);
  const active = useInView(ref, { margin: '120px' });
  return (
    <div ref={ref} className="relative h-full w-full">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(29,74,88,0.35),transparent_70%)]" />
      <Suspense fallback={null}>
        <CityScene active={active} />
      </Suspense>
      <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-2">
        <span className="chip !bg-ink-900/90">
          <Building2 size={13} className="text-mint-300" /> three.js
        </span>
        <span className="chip !bg-ink-900/90">
          <Radar size={13} className="text-mint-300" /> zones
        </span>
        <span className="chip !bg-ink-900/90">
          <Flame size={13} className="text-[#ff5d5d]" /> fire alert
        </span>
        <span className="hidden sm:inline-flex chip !bg-ink-900/90">
          <ShieldCheck size={13} className="text-azure-400" /> RFID
        </span>
      </div>
    </div>
  );
}

/** Interactive demos that join a project's gallery as its last slide. */
const DEMOS: Record<string, () => ReactNode> = {
  olist: () => demo(<OlistViz />),
  barchathon: () => demo(<BarchaViz />),
  urbantech: () => <CityViz />,
};

export const demoOf = (id: string): (() => ReactNode) | undefined => DEMOS[id];
