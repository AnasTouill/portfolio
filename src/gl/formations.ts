import { gaussian, mulberry32 } from '../lib/rng';

/**
 * Five point-cloud "formations" the background morphs between while scrolling:
 * 0 neural sphere · 1 k-means clusters (+ outliers) · 2 NDMI crop fields with canals
 * 3 pipeline helix · 4 spiral galaxy. Particle i keeps its index in every formation.
 * The particle order is shuffled at the end, so any prefix (drawArrays with a smaller count) is an
 * even sample of every formation: the renderer can thin the cloud on slow devices without holes.
 */
const FORMATION_COUNT = 5;

type RGB = [number, number, number];
const hex = (h: string): RGB => [
  parseInt(h.slice(1, 3), 16) / 255,
  parseInt(h.slice(3, 5), 16) / 255,
  parseInt(h.slice(5, 7), 16) / 255,
];
const mixc = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const dim = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k];

const PAL = {
  mint: hex('#5fe3c0'),
  blue: hex('#7aa2ff'),
  violet: hex('#b18cff'),
  amber: hex('#ffc37a'),
  rose: hex('#ff8fb1'),
  lime: hex('#c4f27a'),
  white: hex('#eafff8'),
};
// crop-stress classes used by Ain-Mizu: green / yellow / orange / red
const STRESS: RGB[] = [hex('#34d399'), hex('#facc15'), hex('#fb923c'), hex('#f87171')];

export interface Formations {
  positions: Float32Array[];
  colors: Float32Array[];
  rand: Float32Array;
  scale: Float32Array;
}

export interface Layout {
  x: number;
  y: number;
  s: number;
  o: number;
}

/**
 * Where the cloud sits for each formation. On desktop x is a fraction of the visible half-width,
 * and the hero sphere shrinks on narrow (less wide) screens so it stays clear of the text.
 */
const DESKTOP: Layout[] = [
  { x: 0.6, y: 0.05, s: 1, o: 1 },
  { x: -0.58, y: 0, s: 0.9, o: 0.75 },
  { x: 0, y: -0.15, s: 1.05, o: 0.5 },
  { x: 0, y: 0, s: 1, o: 0.42 },
  { x: 0.1, y: 0, s: 1.1, o: 0.55 },
];
const MOBILE: Layout[] = [
  { x: 0.3, y: 1.45, s: 0.46, o: 0.62 },
  { x: 0, y: 0.6, s: 0.42, o: 0.24 },
  { x: 0, y: 0.2, s: 0.36, o: 0.22 },
  { x: 0, y: 0, s: 0.34, o: 0.2 },
  { x: 0, y: 0, s: 0.45, o: 0.24 },
];
let cache: { halfW: number; aspect: number; layouts: Layout[] } | null = null;

export function layoutsFor(mobile: boolean, halfW: number, aspect: number): Layout[] {
  if (mobile) return MOBILE;
  if (cache && cache.halfW === halfW && cache.aspect === aspect) return cache.layouts;
  const fit = Math.min(1, Math.max(0.68, aspect / 1.9));
  let layouts = DESKTOP.map((l, i) => ({ ...l, x: l.x * halfW, s: i === 0 || i === 1 ? l.s * fit : l.s }));
  // upright tablets: text spans the full width, so the sphere moves above it and the rest is dimmer
  if (aspect < 1) layouts = layouts.map((l, i) => (i === 0 ? { ...l, y: 1.25, s: l.s * 0.74 } : { ...l, o: l.o * 0.6 }));
  cache = { halfW, aspect, layouts };
  return layouts;
}

export function buildFormations(n: number, seed = 20261121): Formations {
  const r = mulberry32(seed);
  const g = () => gaussian(r);
  const positions = Array.from({ length: FORMATION_COUNT }, () => new Float32Array(n * 3));
  const colors = Array.from({ length: FORMATION_COUNT }, () => new Float32Array(n * 3));
  const rand = new Float32Array(n);
  const scale = new Float32Array(n);

  const put = (k: number, i: number, x: number, y: number, z: number, c: RGB) => {
    const P = positions[k];
    const C = colors[k];
    P[i * 3] = x;
    P[i * 3 + 1] = y;
    P[i * 3 + 2] = z;
    C[i * 3] = c[0];
    C[i * 3 + 1] = c[1];
    C[i * 3 + 2] = c[2];
  };

  // ---------------------------------------------------------------- 0. neural sphere
  const golden = Math.PI * (3 - Math.sqrt(5));
  const shell = Math.floor(n * 0.72);
  for (let i = 0; i < n; i++) {
    if (i < shell) {
      const yy = 1 - (i / (shell - 1)) * 2;
      const rad = Math.sqrt(Math.max(0, 1 - yy * yy));
      const th = golden * i;
      const R = 1.85 * (1 + (r() - 0.5) * 0.07);
      const t = (yy + 1) / 2;
      const c = t < 0.5 ? mixc(PAL.violet, PAL.blue, t * 2) : mixc(PAL.blue, PAL.mint, (t - 0.5) * 2);
      put(0, i, Math.cos(th) * rad * R, yy * R, Math.sin(th) * rad * R, c);
    } else {
      const R = 1.3 * Math.pow(r(), 0.65);
      const th = r() * Math.PI * 2;
      const ph = Math.acos(2 * r() - 1);
      const c = mixc(PAL.amber, PAL.rose, r() * 0.7);
      put(0, i, R * Math.sin(ph) * Math.cos(th), R * Math.cos(ph), R * Math.sin(ph) * Math.sin(th), dim(c, 0.85));
    }
  }

  // ---------------------------------------------------------------- 1. k-means clusters + anomalies
  const centers: [number, number, number][] = [
    [-1.5, 0.85, 0.2],
    [0.25, 1.3, -0.6],
    [1.65, 0.55, 0.35],
    [-1.05, -0.95, 0.55],
    [0.95, -1.0, -0.35],
    [0.05, 0.05, 0.95],
  ];
  const ccol = [PAL.mint, PAL.blue, PAL.violet, PAL.amber, PAL.rose, PAL.lime];
  for (let i = 0; i < n; i++) {
    if (r() < 0.022) {
      // isolation-forest style outliers
      put(1, i, (r() - 0.5) * 5.6, (r() - 0.5) * 3.6, (r() - 0.5) * 2.4, PAL.white);
      continue;
    }
    const k = Math.min(5, Math.floor((i / n) * 6));
    const s = 0.26 + (k % 3) * 0.07;
    const [cx, cy, cz] = centers[k];
    put(1, i, cx + g() * s, cy + g() * s, cz + g() * s, mixc(ccol[k], PAL.white, r() * 0.18));
  }

  // ---------------------------------------------------------------- 2. NDMI crop fields with canals (tilted landscape)
  const cols = Math.ceil(Math.sqrt(n * 1.7));
  const rows = Math.ceil(n / cols);
  const tilt = 0.62;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  const canalEveryX = Math.max(4, Math.round(cols / 9));
  const canalEveryZ = Math.max(4, Math.round(rows / 6));
  for (let i = 0; i < n; i++) {
    const gx = i % cols;
    const gz = Math.floor(i / cols);
    const x = (gx / (cols - 1) - 0.5) * 7.4 + (r() - 0.5) * 0.015;
    const z = (gz / Math.max(rows - 1, 1) - 0.5) * 4.6;
    const h = 0.3 * Math.sin(1.25 * x + 0.4) + 0.2 * Math.cos(1.6 * z + 0.8) + 0.1 * Math.sin(2.1 * x + 1.7 * z);
    const y0 = h * 0.9 - 0.15;
    // fields: hash of the parcel -> stress class, about 55 / 25 / 15 / 5 %
    const px = Math.floor((x + 3.7) / 0.62);
    const pz = Math.floor((z + 2.3) / 0.55);
    const hv = Math.abs(Math.sin(px * 127.1 + pz * 311.7) * 43758.5453) % 1;
    const cls = hv < 0.55 ? 0 : hv < 0.8 ? 1 : hv < 0.95 ? 2 : 3;
    const canal = gx % canalEveryX === 0 || gz % canalEveryZ === 0;
    const c = canal ? mixc(PAL.mint, PAL.white, 0.25) : dim(STRESS[cls], 0.72 + r() * 0.2);
    put(2, i, x, y0 * ct - z * st, y0 * st + z * ct, c);
  }

  // ---------------------------------------------------------------- 3. pipeline helix
  const L = 7.2;
  const turns = 3.2;
  for (let i = 0; i < n; i++) {
    const strand = i % 3;
    if (strand < 2) {
      const t = r();
      const a = t * turns * Math.PI * 2 + strand * Math.PI;
      const c = strand === 0 ? mixc(PAL.mint, PAL.blue, t) : mixc(PAL.violet, PAL.rose, t);
      put(3, i, (t - 0.5) * L + g() * 0.03, Math.sin(a) * 0.78 + g() * 0.04, Math.cos(a) * 0.78 + g() * 0.04, c);
    } else {
      const steps = 46;
      const ts = Math.round(r() * steps) / steps;
      const a = ts * turns * Math.PI * 2;
      const u = r();
      const y = Math.sin(a) * (1 - u) + Math.sin(a + Math.PI) * u;
      const z = Math.cos(a) * (1 - u) + Math.cos(a + Math.PI) * u;
      put(3, i, (ts - 0.5) * L, y * 0.78, z * 0.78, dim(mixc(PAL.amber, PAL.white, 0.3), 0.6));
    }
  }

  // ---------------------------------------------------------------- 4. spiral galaxy (tilted disc)
  const gt = 1.05;
  const gc = Math.cos(gt);
  const gs = Math.sin(gt);
  for (let i = 0; i < n; i++) {
    const arm = i % 3;
    const rad = 0.12 + 3.1 * Math.pow(r(), 0.85);
    const ang = arm * ((Math.PI * 2) / 3) + rad * 1.35 + (g() * 0.28) / (0.6 + rad * 0.3);
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    const y = g() * 0.1 * (1.25 - rad / 3.3);
    const t = Math.min(1, rad / 3.2);
    const c = t < 0.25 ? mixc(PAL.white, PAL.amber, t / 0.25) : t < 0.6 ? mixc(PAL.amber, PAL.mint, (t - 0.25) / 0.35) : mixc(PAL.mint, PAL.violet, (t - 0.6) / 0.4);
    put(4, i, x, y * gc - z * gs, y * gs + z * gc, c);
  }

  for (let i = 0; i < n; i++) {
    rand[i] = r();
    scale[i] = (0.55 + r() * 1.05) * (r() < 0.03 ? 2.1 : 1);
  }

  // Fisher-Yates over particle indices, applied to every attribute
  const order = new Uint32Array(n);
  for (let i = 0; i < n; i++) order[i] = i;
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    const t = order[i];
    order[i] = order[j];
    order[j] = t;
  }
  const permute3 = (src: Float32Array) => {
    const out = new Float32Array(src.length);
    for (let i = 0; i < n; i++) {
      const o = order[i] * 3;
      out[i * 3] = src[o];
      out[i * 3 + 1] = src[o + 1];
      out[i * 3 + 2] = src[o + 2];
    }
    return out;
  };
  const permute1 = (src: Float32Array) => {
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) out[i] = src[order[i]];
    return out;
  };
  return { positions: positions.map(permute3), colors: colors.map(permute3), rand: permute1(rand), scale: permute1(scale) };
}
