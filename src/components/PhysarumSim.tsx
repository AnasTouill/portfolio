import { AnimatePresence, motion } from 'framer-motion';
import { MousePointerClick, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

/**
 * Agent-based Physarum polycephalum simulation (Jones, 2010) on a stylised map of central and
 * southern Tunisia. Agents sense the trail ahead, turn toward it, move and deposit; the trail
 * diffuses and decays. Agents stay on land, so the network follows the real coastline.
 * Towns keep emitting "food"; clicking the map adds extra water sources.
 */

// map frame: equal-area-ish (lon span × cos(35°) / lat span = W / H), so the coastline is not stretched
const BBOX = { lon0: 7.1, lon1: 12.1, lat0: 33.2, lat1: 36.2 };
const W = 360;
const H = 264;

type LL = [number, number];
const px = ([lon, lat]: LL): [number, number] => [((lon - BBOX.lon0) / (BBOX.lon1 - BBOX.lon0)) * W, ((BBOX.lat1 - lat) / (BBOX.lat1 - BBOX.lat0)) * H];

// simplified outlines (lon, lat); they extend past the frame and get clipped
const TUNISIA: LL[] = [
  [8.42, 37.2], [8.4, 36.4], [8.3, 36.0], [8.27, 35.75], [8.35, 35.43], [8.3, 35.2], [8.25, 34.95], [8.18, 34.65],
  [7.95, 34.4], [7.7, 34.2], [7.52, 33.8], [7.5, 32.6], [11.6, 32.6], [11.56, 33.17], [11.25, 33.3], [11.11, 33.5],
  [10.9, 33.55], [10.75, 33.55], [10.65, 33.7], [10.45, 33.72], [10.1, 33.89], [10.05, 34.05], [10.07, 34.29],
  [10.35, 34.45], [10.5, 34.53], [10.76, 34.74], [10.95, 34.95], [11.11, 35.24], [11.06, 35.5], [10.83, 35.78],
  [10.64, 35.83], [10.55, 36.1], [10.6, 36.4], [10.9, 37.2],
];
const DJERBA: LL[] = [[10.73, 33.72], [10.8, 33.88], [11.03, 33.85], [11.07, 33.75], [10.93, 33.65], [10.75, 33.66]];
const KERKENNAH: LL[] = [[11.05, 34.65], [11.12, 34.78], [11.3, 34.85], [11.35, 34.78], [11.2, 34.68]];
const CHOTT: LL[] = [[7.95, 33.78], [8.2, 33.98], [8.6, 34.02], [9.05, 33.92], [9.55, 33.98], [9.75, 33.9], [9.5, 33.82], [9.0, 33.72], [8.55, 33.55], [8.15, 33.6]];

const TOWNS: { name: string; lon: number; lat: number; zone?: boolean }[] = [
  { name: 'Kairouan', lon: 10.1, lat: 35.68, zone: true },
  { name: 'Sidi Bouzid', lon: 9.49, lat: 35.04, zone: true },
  { name: 'Kebili', lon: 8.97, lat: 33.7, zone: true },
  { name: 'Gafsa', lon: 8.78, lat: 34.42 },
  { name: 'Tozeur', lon: 8.13, lat: 33.92 },
  { name: 'Sfax', lon: 10.76, lat: 34.74 },
  { name: 'Gabès', lon: 10.1, lat: 33.88 },
  { name: 'Kasserine', lon: 8.84, lat: 35.17 },
  { name: 'Sousse', lon: 10.64, lat: 35.83 },
];

const path = (pts: LL[]) => pts.map((p, k) => `${k ? 'L' : 'M'}${px(p).map((v) => v.toFixed(1)).join(',')}`).join('') + 'Z';

/** colour ramp: deep teal → mint → pale mint (never pure white) */
function ramp(): Uint8ClampedArray {
  const lut = new Uint8ClampedArray(256 * 4);
  const stops: [number, [number, number, number, number]][] = [
    [0, [0, 0, 0, 0]],
    [0.12, [14, 90, 100, 70]],
    [0.35, [30, 170, 160, 170]],
    [0.65, [95, 227, 192, 235]],
    [1, [205, 255, 240, 255]],
  ];
  for (let i = 0; i < 256; i++) {
    const v = i / 255;
    let k = 0;
    while (k < stops.length - 2 && v > stops[k + 1][0]) k++;
    const [a, ca] = stops[k];
    const [b, cb] = stops[k + 1];
    const t = (v - a) / (b - a);
    for (let c = 0; c < 4; c++) lut[i * 4 + c] = ca[c] + (cb[c] - ca[c]) * t;
  }
  return lut;
}

interface Marker {
  id: number;
  x: number;
  y: number;
}

export default function PhysarumSim() {
  const sharpRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLCanvasElement>(null);
  const userFood = useRef<[number, number][]>([]);
  const resetRef = useRef<() => void>(() => {});
  const isLand = useRef<Uint8Array | null>(null);
  const [markers, setMarkers] = useState<Marker[]>([]);
  const [agents, setAgents] = useState(0);

  const shapes = useMemo(() => ({ tunisia: path(TUNISIA), djerba: path(DJERBA), kerkennah: path(KERKENNAH), chott: path(CHOTT) }), []);
  const border = useMemo(() => TUNISIA.slice(0, 12).map((p, k) => `${k ? 'L' : 'M'}${px(p).join(',')}`).join(''), []);

  useEffect(() => {
    const sharp = sharpRef.current;
    const glow = glowRef.current;
    const ctx = sharp?.getContext('2d');
    const gctx = glow?.getContext('2d');
    if (!sharp || !glow || !ctx || !gctx) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const n = window.innerWidth < 768 ? 7000 : 14000;
    setAgents(n);
    for (const c of [sharp, glow]) {
      c.width = W;
      c.height = H;
    }

    // land mask from the outlines
    const mc = document.createElement('canvas');
    mc.width = W;
    mc.height = H;
    const m = mc.getContext('2d')!;
    m.fillStyle = '#fff';
    for (const d of [shapes.tunisia, shapes.djerba, shapes.kerkennah]) m.fill(new Path2D(d));
    const md = m.getImageData(0, 0, W, H).data;
    const land = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) land[i] = md[i * 4 + 3] > 128 ? 1 : 0;
    isLand.current = land;
    const onLand = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && land[(y | 0) * W + (x | 0)] === 1;

    const trail = new Float32Array(W * H);
    const next = new Float32Array(W * H);
    const ax = new Float32Array(n);
    const ay = new Float32Array(n);
    const ah = new Float32Array(n);
    const towns = TOWNS.map((t) => px([t.lon, t.lat]));
    const seed = () => {
      trail.fill(0);
      for (let i = 0; i < n; i++) {
        const [fx, fy] = towns[i % towns.length];
        let x = fx;
        let y = fy;
        for (let tries = 0; tries < 8; tries++) {
          const r = Math.random() * 18;
          const a = Math.random() * Math.PI * 2;
          x = fx + Math.cos(a) * r;
          y = fy + Math.sin(a) * r;
          if (onLand(x, y)) break;
          x = fx;
          y = fy;
        }
        ax[i] = x;
        ay[i] = y;
        ah[i] = Math.random() * Math.PI * 2;
      }
    };
    seed();
    resetRef.current = () => {
      userFood.current = [];
      setMarkers([]);
      seed();
    };

    const lut = ramp();
    const img = ctx.createImageData(W, H);
    const SA = 0.45; // sensor angle
    const SO = 9; // sensor offset
    const RA = 0.42; // rotation angle
    const sense = (x: number, y: number) => (onLand(x, y) ? trail[(y | 0) * W + (x | 0)] : -1);

    const step = () => {
      for (const [fx, fy] of towns.concat(userFood.current)) {
        for (let dy = -2; dy <= 2; dy++)
          for (let dx = -2; dx <= 2; dx++) {
            const x = Math.round(fx) + dx;
            const y = Math.round(fy) + dy;
            if (onLand(x, y)) trail[y * W + x] += 4;
          }
      }
      for (let i = 0; i < n; i++) {
        const h = ah[i];
        const f = sense(ax[i] + Math.cos(h) * SO, ay[i] + Math.sin(h) * SO);
        const l = sense(ax[i] + Math.cos(h - SA) * SO, ay[i] + Math.sin(h - SA) * SO);
        const r = sense(ax[i] + Math.cos(h + SA) * SO, ay[i] + Math.sin(h + SA) * SO);
        if (f < l && f < r) ah[i] += (Math.random() < 0.5 ? -1 : 1) * RA;
        else if (l > r) ah[i] -= RA;
        else if (r > l) ah[i] += RA;
        const nx = ax[i] + Math.cos(ah[i]);
        const ny = ay[i] + Math.sin(ah[i]);
        if (onLand(nx, ny)) {
          ax[i] = nx;
          ay[i] = ny;
          trail[(ny | 0) * W + (nx | 0)] += 1.1;
        } else {
          ah[i] += Math.PI * (0.5 + Math.random()); // bounce off the coast / map edge
        }
      }
      for (let y = 1; y < H - 1; y++) {
        const ym = (y - 1) * W;
        const y0 = y * W;
        const yp = (y + 1) * W;
        for (let x = 1; x < W - 1; x++) {
          const s = trail[ym + x - 1] + trail[ym + x] + trail[ym + x + 1] + trail[y0 + x - 1] + trail[y0 + x] + trail[y0 + x + 1] + trail[yp + x - 1] + trail[yp + x] + trail[yp + x + 1];
          next[y0 + x] = (s / 9) * 0.9 * land[y0 + x];
        }
      }
      trail.set(next);
    };

    const draw = () => {
      const d = img.data;
      for (let i = 0; i < W * H; i++) {
        const v = Math.min(255, Math.floor((1 - Math.exp(-trail[i] * 0.09)) * 255));
        d[i * 4] = lut[v * 4];
        d[i * 4 + 1] = lut[v * 4 + 1];
        d[i * 4 + 2] = lut[v * 4 + 2];
        d[i * 4 + 3] = lut[v * 4 + 3];
      }
      ctx.putImageData(img, 0, 0);
      gctx.putImageData(img, 0, 0);
    };

    if (reduced) {
      for (let k = 0; k < 300; k++) step();
      draw();
      return;
    }

    let raf = 0;
    let visible = false;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { rootMargin: '120px' });
    io.observe(sharp);
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!visible || document.hidden) return;
      step();
      draw();
    };
    for (let k = 0; k < 80; k++) step(); // warm up: the network is already visible when scrolled into view
    draw();
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [shapes]);

  const addSource = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const fx = ((e.clientX - rect.left) / rect.width) * W;
    const fy = ((e.clientY - rect.top) / rect.height) * H;
    const land = isLand.current;
    if (land && !land[(fy | 0) * W + (fx | 0)]) return; // water sources go on land only
    userFood.current = [...userFood.current, [fx, fy] as [number, number]].slice(-4);
    setMarkers((m) => [...m, { id: Date.now(), x: (fx / W) * 100, y: (fy / H) * 100 }].slice(-4));
  };

  const [sx, sy] = px([11.5, 34.15]); // open sea in the Gulf of Gabès, fully inside the frame
  const [ax2, ay2] = px([7.55, 35.0]);
  return (
    <div className="relative overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#04070d] shadow-[0_40px_120px_-40px_rgba(95,227,192,0.35)]">
      <div className="relative aspect-[360/264] w-full cursor-crosshair select-none" onPointerDown={addSource} role="img" aria-label="Live slime-mold network simulation on a map of central and southern Tunisia">
        {/* the map */}
        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" preserveAspectRatio="none" aria-hidden>
          <defs>
            <linearGradient id="ps-sea" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#071a2b" />
              <stop offset="1" stopColor="#04101c" />
            </linearGradient>
            <linearGradient id="ps-land" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#0d1522" />
              <stop offset="1" stopColor="#120f10" />
            </linearGradient>
            <pattern id="ps-grid" width={W / 5} height={H / 3} patternUnits="userSpaceOnUse">
              <path d={`M${W / 5} 0H0V${H / 3}`} fill="none" stroke="#ffffff" strokeOpacity="0.05" strokeWidth="0.5" />
            </pattern>
            <filter id="ps-coast" x="-10%" y="-10%" width="120%" height="120%">
              <feGaussianBlur stdDeviation="2.2" />
            </filter>
          </defs>
          <rect width={W} height={H} fill="url(#ps-sea)" />
          {/* Algeria (everything west of the border) */}
          <path d={`M-10,-10 L${px([8.42, 37.2])[0]},-10 ${border.replace(/^M/, 'L')} L${px([7.5, 32.6])[0]},${H + 10} L-10,${H + 10}Z`} fill="#0a0e15" />
          <path d={shapes.tunisia} fill="url(#ps-land)" />
          <path d={shapes.djerba} fill="url(#ps-land)" />
          <path d={shapes.kerkennah} fill="url(#ps-land)" />
          <path d={shapes.tunisia} fill="none" stroke="#5fe3c0" strokeOpacity="0.35" strokeWidth="2.5" filter="url(#ps-coast)" />
          <path d={shapes.chott} fill="#e9dcc0" fillOpacity="0.06" stroke="#e9dcc0" strokeOpacity="0.18" strokeWidth="0.5" strokeDasharray="2 2" />
          <path d={border} fill="none" stroke="#ffffff" strokeOpacity="0.25" strokeWidth="0.6" strokeDasharray="3 3" />
          <rect width={W} height={H} fill="url(#ps-grid)" />
          <text x={sx} y={sy} fill="#7aa2ff" fillOpacity="0.4" fontSize="6" fontStyle="italic" letterSpacing="1.2" textAnchor="middle">
            MEDITERRANEAN
          </text>
          <text x={ax2} y={ay2} fill="#ffffff" fillOpacity="0.18" fontSize="6.5" letterSpacing="3" textAnchor="middle">
            ALGERIA
          </text>
          <text x={px([8.55, 33.78])[0]} y={px([8.55, 33.78])[1]} fill="#e9dcc0" fillOpacity="0.4" fontSize="4.6" fontStyle="italic" textAnchor="middle">
            Chott el Djerid
          </text>
        </svg>

        {/* the slime mold: sharp layer + blurred glow layer */}
        <canvas ref={glowRef} className="absolute inset-0 h-full w-full opacity-80 mix-blend-screen" style={{ filter: 'blur(7px) saturate(1.3)' }} aria-hidden />
        <canvas ref={sharpRef} className="absolute inset-0 h-full w-full mix-blend-screen" style={{ imageRendering: 'auto' }} aria-hidden />

        {/* towns */}
        {TOWNS.map((t) => {
          const [x, y] = px([t.lon, t.lat]);
          return (
            <div key={t.name} className="pointer-events-none absolute" style={{ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` }}>
              {t.zone && <span className="absolute h-7 w-7 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full border border-ember-400/70" />}
              <span
                className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#04070d] ${
                  t.zone ? 'h-3.5 w-3.5 bg-ember-400 shadow-[0_0_16px_rgba(255,195,122,0.95)]' : 'h-2.5 w-2.5 bg-white/90'
                }`}
              />
              <span
                className={`absolute ms-3 -translate-y-1/2 whitespace-nowrap rounded-full border px-2 py-0.5 font-medium backdrop-blur-sm ${
                  t.zone
                    ? 'border-ember-400/50 bg-[#04070d]/85 text-[10.5px] text-ember-300 sm:text-[12px]'
                    : 'hidden border-white/15 bg-[#04070d]/75 text-[10.5px] text-white/85 sm:block'
                }`}
              >
                {t.name}
              </span>
            </div>
          );
        })}
        <AnimatePresence>
          {markers.map((mk) => (
            <motion.span
              key={mk.id}
              className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-mint-200 bg-mint-400/50 shadow-[0_0_14px_rgba(95,227,192,0.9)]"
              style={{ left: `${mk.x}%`, top: `${mk.y}%` }}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
            />
          ))}
        </AnimatePresence>

        {/* legend */}
        <div className="pointer-events-none absolute left-3 top-3 hidden flex-col gap-1 rounded-xl border border-white/10 bg-[#04070d]/80 px-3 py-2 text-[11px] text-white/80 backdrop-blur-sm sm:flex">
          <span className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-ember-400" /> Ain-Mizu zones
          </span>
          <span className="flex items-center gap-2">
            <span className="h-[3px] w-4 rounded-full bg-mint-300 shadow-[0_0_6px_#5fe3c0]" /> slime-mold network
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-4 py-3 font-mono text-[12px] text-white/75 sm:px-5">
        <span className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-mint-400 opacity-70" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-mint-400" />
          </span>
          live · {agents.toLocaleString('en-US')} agents
        </span>
        <span className="hidden items-center gap-1.5 sm:flex">
          <MousePointerClick size={13} /> click the land to add a water source
        </span>
        <button
          type="button"
          onClick={() => resetRef.current()}
          className="flex items-center gap-1.5 rounded-full border border-white/20 px-3 py-1 text-white/85 transition hover:border-mint-300/60 hover:text-mint-200"
        >
          <RotateCcw size={12} /> reset
        </button>
      </div>
    </div>
  );
}
