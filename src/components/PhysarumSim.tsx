import { RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { isTouch } from '../lib/motion';
import { addTick, ORDER } from '../lib/ticker';
import { mulberry32 } from '../lib/rng';
import { scrollState } from '../lib/smoothScroll';

/**
 * The Ain-Mizu idea in one loop: from a slime mold to smart irrigation.
 *  1. a slime mold (Physarum polycephalum) grows out of its body and searches for food: the fields that need water;
 *  2. it keeps only the thick tubes that reach the fields and drops the rest;
 *  3. over the farm those tubes turn into the blue pipe plan, water runs, the sprinklers start and the dry fields turn green.
 * Everything is drawn on canvas. The farm is painted once per resize and the grown mold is cached.
 */

const W = 360;
const H = 264;
type P = [number, number];

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
const easeOut = (v: number) => 1 - (1 - clamp01(v)) ** 3;
const easeOutBack = (v: number) => {
  const x = clamp01(v) - 1;
  return 1 + 2.7 * x * x * x + 1.7 * x * x;
};
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',');

// camera over the farm: ground point (gx across, gz depth) → screen
const HY = 50; // horizon
const VX = 262; // vanishing point
const F = 214;
const proj = (gx: number, gz: number): P => [VX + (gx * F) / gz, HY + F / gz];
const nearness = (y: number) => clamp01((y - HY) / (H - HY)); // 0 on the horizon, 1 at the bottom edge

const BODY: P = [98, 146];
const BODY_R = 24;

// timeline, in seconds
const T_GROW = 5; // the tubes reach every field
const T_PRUNE = 7.6; // the extra tubes are gone
const T_MORPH = 7.8; // the tubes over the farm start turning into pipes
const T_WATER = 9.4;
const WATER_SPEED = 120;
const GREEN_DUR = 3.2;
const T_ALL = 14.2; // the whole farm greens up
const T_END = 17.2;
const T_FADE = 18.6;

const STEPS = [
  'The slime mold grows out and searches for food: the fields that need water',
  'It keeps only the shortest tubes that reach the fields',
  'Ain-Mizu turns those tubes into the pipe plan',
];

const VEIN = [255, 206, 32];
const VEIN_CORE = [255, 246, 186];
const PIPE = [38, 132, 255];
const PIPE_CORE = [205, 242, 255];

/** The network the mold settles on (screen units). Edge 0 leaves the mold; edges without children end at a sprinkler. */
const NET: { parent: number; w: number; pts: P[] }[] = [
  { parent: -1, w: 5, pts: [[114, 146], [140, 147], [160, 149], [178, 150]] },
  { parent: 0, w: 3.8, pts: [[178, 150], [196, 138], [214, 124], [232, 112]] },
  { parent: 1, w: 2.8, pts: [[232, 112], [248, 100], [262, 88], [276, 78]] },
  { parent: 1, w: 2.8, pts: [[232, 112], [258, 106], [292, 100], [326, 96]] },
  { parent: 0, w: 3.8, pts: [[178, 150], [205, 152], [235, 152], [262, 151]] },
  { parent: 4, w: 2.8, pts: [[262, 151], [278, 143], [290, 134], [302, 128]] },
  { parent: 4, w: 2.8, pts: [[262, 151], [292, 156], [320, 158], [346, 160]] },
  { parent: 0, w: 3.8, pts: [[178, 150], [194, 166], [208, 184], [224, 200]] },
  { parent: 7, w: 2.8, pts: [[224, 200], [236, 214], [250, 226], [264, 234]] },
  { parent: 7, w: 2.8, pts: [[224, 200], [252, 206], [288, 206], [320, 204]] },
];

/** How far a point at screen x has turned from mold tube (0) into pipe (1): only over the farm, sweeping left to right. */
const morphAt = (x: number, t: number) =>
  t < T_MORPH ? 0 : smooth((x - 132) / 55) * smooth((130 + (t - T_MORPH) * 170 - x) / 40);

/** Catmull-Rom curve through the control points, sampled every `step` units. */
function sampleCurve(ctrl: P[], before: P | null, step: number): P[] {
  const pts = [before ?? ctrl[0], ...ctrl, ctrl[ctrl.length - 1]];
  const out: P[] = [];
  for (let i = 1; i < pts.length - 2; i++) {
    const [p0, p1, p2, p3] = [pts[i - 1], pts[i], pts[i + 1], pts[i + 2]];
    const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < n; k++) {
      const u = k / n;
      const c = (j: 0 | 1) =>
        0.5 *
        (2 * p1[j] +
          (p2[j] - p0[j]) * u +
          (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * u * u +
          (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * u * u * u);
      out.push([c(0), c(1)]);
    }
  }
  out.push(ctrl[ctrl.length - 1]);
  return out;
}

// ---- mold veins: branching strands grown breadth-first, stored by thickness so each frame strokes a few paths

interface Seg {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  b: number; // time it starts growing
  d: number; // time it takes to grow
  c: boolean; // continues the previous segment in its bucket
}
interface Spec {
  x: number;
  y: number;
  th: number;
  w: number;
  len: number;
  depth: number;
  b: number;
  speed: number;
  food?: boolean;
}
interface Food {
  x: number;
  y: number;
  b: number;
  bubbles: [number, number, number][];
}
interface Veins {
  buckets: Seg[][];
  end: number;
}

const BW = [0.42, 0.68, 1.02, 1.5, 2.05, Infinity]; // bucket upper widths
const BUCKET_W = [0.3, 0.55, 0.85, 1.25, 1.75, 2.4];
const P_BRANCH = [0.14, 0.24, 0.3, 0.3, 0.24, 0];
const STEP = 2.4;

function growVeins(rand: () => number, roots: Spec[], budget: number, foods?: Food[]): Veins {
  const buckets: Seg[][] = BW.map(() => []);
  let n = 0;
  let end = 0;
  const q = roots.slice();
  for (let qi = 0; qi < q.length; qi++) {
    const sp = q[qi];
    let { x, y, th, b } = sp;
    const steps = Math.max(1, Math.round(sp.len / STEP));
    let last = -1;
    for (let k = 0; k < steps; k++) {
      if (sp.depth > 0 && n >= budget) break;
      th += (rand() - 0.5) * 0.5 + (sp.th - th) * 0.08;
      const nx = x + Math.cos(th) * STEP;
      const ny = y + Math.sin(th) * STEP;
      if (nx < -6 || ny < -6 || nx > W + 6 || ny > H + 6) break;
      const w = sp.w * (1 - 0.5 * (k / steps));
      let kb = 0;
      while (w > BW[kb]) kb++;
      const d = STEP / sp.speed;
      buckets[kb].push({ x0: x, y0: y, x1: nx, y1: ny, b, d, c: kb === last });
      last = kb;
      n++;
      b += d;
      end = Math.max(end, b);
      x = nx;
      y = ny;
      if (sp.depth < 5 && n < budget && w * 0.62 >= 0.2 && rand() < P_BRANCH[sp.depth]) {
        const side = rand() < 0.5 ? -1 : 1;
        q.push({ x, y, th: th + side * (0.45 + rand() * 0.6), w: w * 0.62, len: sp.len * (0.42 + rand() * 0.2), depth: sp.depth + 1, b, speed: sp.speed });
      }
    }
    if (sp.food && foods) {
      const bubbles: [number, number, number][] = [];
      const count = 7 + ((rand() * 5) | 0);
      for (let i = 0; i < count; i++) bubbles.push([(rand() - 0.5) * 15, (rand() - 0.5) * 15, 2.6 + rand() * 3]);
      foods.push({ x, y, b, bubbles });
    }
    // fine capillaries fanning out at the tips
    if (sp.depth >= 2 && sp.depth < 5 && n < budget)
      for (let f = 0; f < 3; f++)
        q.push({ x, y, th: th + (rand() - 0.5) * 1.6, w: sp.w * 0.45, len: Math.max(5, sp.len * 0.45), depth: sp.depth + 1, b, speed: sp.speed });
  }
  return { buckets, end };
}

// ---- the network edges (mold tubes that become pipes)

interface Edge {
  bx: Float32Array;
  by: Float32Array;
  nx: Float32Array;
  ny: Float32Array;
  off: Float32Array; // organic wiggle along the normal
  s: Float32Array; // distance along the edge
  px: Float32Array; // per-frame positions and morph
  py: Float32Array;
  pm: Float32Array;
  count: number;
  start: number; // distance from the mold to the edge start
  len: number;
  wPipe: number;
  wOrg: number;
  junction: boolean;
  coup: number[]; // coupling positions (point indices)
}
interface Leaf {
  x: number;
  y: number;
  ds: number; // size with depth
  rmax: number; // watered radius
  dist: number;
  arrive: number; // the mold reaches it
  wet: number; // the water reaches it
  phase: number;
}

function buildScene() {
  const rand = mulberry32(21);
  const edges: Edge[] = [];
  NET.forEach((def, i) => {
    const parent = def.parent >= 0 ? edges[def.parent] : null;
    const ppts = def.parent >= 0 ? NET[def.parent].pts : null;
    const pts = sampleCurve(def.pts, ppts ? ppts[ppts.length - 2] : null, 2.2);
    const count = pts.length;
    const f = () => new Float32Array(count);
    const e: Edge = {
      bx: f(), by: f(), nx: f(), ny: f(), off: f(), s: f(), px: f(), py: f(), pm: f(),
      count, start: parent ? parent.start + parent.len : 0, len: 0, wPipe: def.w, wOrg: def.w * 0.55, junction: !!parent, coup: [],
    };
    pts.forEach(([x, y], k) => {
      e.bx[k] = x;
      e.by[k] = y;
      if (k) e.s[k] = e.s[k - 1] + Math.hypot(x - pts[k - 1][0], y - pts[k - 1][1]);
    });
    e.len = e.s[count - 1];
    const amp = i === 0 ? 1.4 : 2.2;
    const ph = [rand() * 6.3, rand() * 6.3, rand() * 6.3];
    for (let k = 0; k < count; k++) {
      const a = pts[Math.max(0, k - 1)];
      const b = pts[Math.min(count - 1, k + 1)];
      const tl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      e.nx[k] = -(b[1] - a[1]) / tl;
      e.ny[k] = (b[0] - a[0]) / tl;
      const s = e.s[k];
      const env = Math.min(1, s / 10, (e.len - s) / 10);
      e.off[k] = amp * env * (0.7 * Math.sin(s * 0.13 + ph[0]) + 0.3 * Math.sin(s * 0.29 + ph[1]) + 0.12 * Math.sin(s * 0.7 + ph[2]));
    }
    for (let d = 14, k = 0; d < e.len - 5; d += 30) {
      while (e.s[k] < d) k++;
      e.coup.push(k);
    }
    edges.push(e);
  });

  const leaves: Leaf[] = edges
    .filter((_, i) => !NET.some((d) => d.parent === i))
    .map((e, k) => {
      const x = e.bx[e.count - 1];
      const y = e.by[e.count - 1];
      const near = nearness(y);
      return { x, y, ds: 0.45 + 0.75 * near, rmax: 26 + 80 * near, dist: e.start + e.len, arrive: 0, wet: 0, phase: k * 1.7 };
    });
  const netSpeed = Math.max(...leaves.map((l) => l.dist)) / (T_GROW - 0.3);
  for (const l of leaves) {
    l.arrive = l.dist / netSpeed;
    l.wet = T_WATER + l.dist / WATER_SPEED;
  }

  // the mold's own arms, all around its body except toward the farm; some end in food
  const foods: Food[] = [];
  const FOOD_ARMS = [1, 3, 5, 6];
  const decor = growVeins(
    rand,
    [64, 102, 140, 176, 210, 244, 280, 316].map((deg, i): Spec => {
      const th = ((deg + (rand() - 0.5) * 16) * Math.PI) / 180;
      return {
        x: BODY[0] + Math.cos(th) * (BODY_R - 4),
        y: BODY[1] + Math.sin(th) * (BODY_R - 4),
        th, w: 2.5, len: 88 + rand() * 30, depth: 0, b: 0.1 + rand() * 0.2, speed: 30, food: FOOD_ARMS.includes(i),
      };
    }),
    5200,
    foods,
  );

  // strands that explore the farm and are dropped later: free arms plus side shoots of the network
  const roots: Spec[] = [-34, -16, 13, 31].map((deg) => {
    const th = (deg * Math.PI) / 180;
    return { x: BODY[0] + Math.cos(th) * (BODY_R - 4), y: BODY[1] + Math.sin(th) * (BODY_R - 4), th, w: 1.6, len: 125, depth: 0, b: 0.2, speed: 46 };
  });
  for (const e of edges)
    for (let s = 6, k = 0; s < e.len - 4; s += 8) {
      while (e.s[k] < s) k++;
      if (rand() > 0.6) continue;
      const th = Math.atan2(-e.nx[k], e.ny[k]) + (rand() < 0.5 ? -1 : 1) * (0.7 + rand() * 0.6);
      roots.push({
        x: e.bx[k] + e.nx[k] * e.off[k], y: e.by[k] + e.ny[k] * e.off[k],
        th, w: 0.9, len: 12 + rand() * 20, depth: 2, b: (e.start + s) / netSpeed, speed: netSpeed * 0.5,
      });
    }
  const explore = growVeins(rand, roots, 1300);

  return { edges, leaves, decor, explore, foods, netSpeed };
}

// ---- static art

/** The farm at sunset, dry or green. Both versions consume the same random numbers so they line up exactly. */
/** A round gradient from radius `r0` to `r1`. It always starts at the centre: the browser prepares any other kind separately, which froze the page for a moment on the first visit. */
function radial(g: CanvasRenderingContext2D, x: number, y: number, r0: number, r1: number, stops: [number, string][]) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r1);
  for (const [at, color] of stops) gr.addColorStop((r0 + at * (r1 - r0)) / r1, color);
  return gr;
}

function paintFarm(g: CanvasRenderingContext2D, green: boolean) {
  const r = mulberry32(5);
  g.fillStyle = '#030508';
  g.fillRect(0, 0, W, H);
  // a low sun in the top-right corner
  g.fillStyle = radial(g, 350, HY - 6, 0, 175, [
    [0, 'rgba(255,226,160,1)'],
    [0.06, 'rgba(255,180,90,0.8)'],
    [0.3, 'rgba(190,90,40,0.28)'],
    [1, 'rgba(60,30,20,0)'],
  ]);
  g.fillRect(0, 0, W, HY + 1);
  ([['#1b1a22', 13, 0.9], ['#0e1016', 7, 2.1]] as const).forEach(([col, amp, ph]) => {
    g.beginPath();
    g.moveTo(130, HY + 1);
    for (let x = 130; x <= W + 4; x += 3)
      g.lineTo(x, HY - amp * (0.55 + 0.3 * Math.sin(x * 0.031 + ph) + 0.15 * Math.sin(x * 0.087 + ph * 2)) * smooth((x - 150) / 90));
    g.lineTo(W + 4, HY + 1);
    g.closePath();
    g.fillStyle = col;
    g.fill();
  });

  // fields seen from above at an angle: a grid turned against the view, with crop rows and orchards
  const ROT = 0.5;
  const CR = Math.cos(ROT);
  const SR = Math.sin(ROT);
  const ground = (u: number, v: number): P => proj(u * CR - v * SR, u * SR + v * CR);
  const depth = (u: number, v: number) => u * SR + v * CR;
  g.fillStyle = green ? '#1a2410' : '#28231a';
  g.fillRect(0, HY, W, H - HY);
  const greens = ['#2f6b1f', '#3c7d22', '#27601c', '#4a8a26', '#336f2a', '#5a952e', '#6a9a32', '#2a5a26'];
  const drys = ['#4d4329', '#5a4d2d', '#433b25', '#5f5332', '#4e4731', '#665838', '#6b5a3a', '#3f3a28'];
  for (let k = 0; k < 140; k++) {
    // distant fields: strips along the horizon
    const y = HY + 0.5 + r() ** 1.4 * 22;
    const x = 120 + r() * 250;
    g.fillStyle = (green ? greens : drys)[(r() * 8) | 0];
    g.fillRect(x, y, 5 + r() * 26, 0.4 + (y - HY) * 0.05);
  }
  const S = 0.32;
  const E = 0.014;
  const roads = new Path2D();
  const quad = (p: Path2D, q: P[]) => {
    q.forEach(([x, y], k) => (k ? p.lineTo(x, y) : p.moveTo(x, y)));
    p.closePath();
  };
  for (let j = 0; j < 36; j++)
    for (let i = 0; i < 34; i++) {
      const pick = (r() * 8) | 0;
      const along = r() < 0.5;
      const shade = r();
      const kind = r(); // < 0.07 fallow, < 0.17 orchard, else crop rows
      const u0 = -2.1 + i * S;
      const v0 = 0.3 + j * S;
      const u1 = u0 + S;
      const v1 = v0 + S;
      const zs = [depth(u0, v0), depth(u1, v0), depth(u1, v1), depth(u0, v1)];
      if (Math.min(...zs) < 0.35 || Math.min(...zs) > 10.5) continue;
      const q = [ground(u0 + E, v0 + E), ground(u1 - E, v0 + E), ground(u1 - E, v1 - E), ground(u0 + E, v1 - E)];
      if (Math.max(...q.map((p) => p[0])) < 105 || Math.min(...q.map((p) => p[0])) > W || Math.min(...q.map((p) => p[1])) > H) continue;
      if (i % 5 === 0) quad(roads, [ground(u0 - 0.028, v0), ground(u0 + 0.028, v0), ground(u0 + 0.028, v1), ground(u0 - 0.028, v1)]);
      if (j % 6 === 0) quad(roads, [ground(u0, v0 - 0.028), ground(u1, v0 - 0.028), ground(u1, v0 + 0.028), ground(u0, v0 + 0.028)]);
      const cell = new Path2D();
      quad(cell, q);
      g.fillStyle = kind < 0.07 ? '#4a3a26' : (green ? greens : drys)[pick];
      g.fill(cell);
      if (shade > 0.55) {
        g.fillStyle = `rgba(0,0,0,${(shade - 0.55) * 0.4})`;
        g.fill(cell);
      }
      const zm = (zs[0] + zs[2]) / 2;
      if (kind >= 0.07 && kind < 0.17) {
        // orchard: rows of round trees
        const n = Math.max(2, Math.min(6, Math.round(Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) / 3)));
        const rr = Math.max(0.35, 1.5 / zm);
        const crowns = new Path2D();
        const lit = new Path2D();
        for (let a = 0; a < n; a++)
          for (let b = 0; b < n; b++) {
            const [x, y] = ground(u0 + (S * (a + 0.5)) / n, v0 + (S * (b + 0.5)) / n);
            crowns.moveTo(x + rr, y);
            crowns.arc(x, y, rr, 0, Math.PI * 2);
            lit.moveTo(x + rr * 0.25, y - rr * 0.35);
            lit.arc(x - rr * 0.2, y - rr * 0.35, rr * 0.45, 0, Math.PI * 2);
          }
        g.fillStyle = green ? '#143a14' : '#2c2c1a';
        g.fill(crowns);
        g.fillStyle = green ? 'rgba(110,180,70,0.6)' : 'rgba(150,140,90,0.4)';
        g.fill(lit);
        continue;
      }
      const [a0, a1] = along ? [ground(u0, v0), ground(u0, v1)] : [ground(u0, v0), ground(u1, v0)];
      const n = Math.max(2, Math.min(12, Math.round(Math.hypot(a1[0] - a0[0], a1[1] - a0[1]) / 2)));
      const light = new Path2D();
      const dark = new Path2D();
      for (let k = 1; k < n; k++) {
        const f = (k / n) * S;
        const h = ((k - 0.5) / n) * S;
        if (along) {
          light.moveTo(...ground(u0 + E, v0 + f));
          light.lineTo(...ground(u1 - E, v0 + f));
          dark.moveTo(...ground(u0 + E, v0 + h));
          dark.lineTo(...ground(u1 - E, v0 + h));
        } else {
          light.moveTo(...ground(u0 + f, v0 + E));
          light.lineTo(...ground(u0 + f, v1 - E));
          dark.moveTo(...ground(u0 + h, v0 + E));
          dark.lineTo(...ground(u0 + h, v1 - E));
        }
      }
      g.lineWidth = Math.max(0.2, Math.min(0.8, 1.6 / zm));
      g.strokeStyle = kind < 0.07 ? 'rgba(120,90,60,0.35)' : green ? 'rgba(150,220,95,0.4)' : 'rgba(200,180,120,0.22)';
      g.stroke(light);
      g.strokeStyle = 'rgba(8,14,6,0.3)';
      g.stroke(dark);
    }
  g.fillStyle = '#3a2f20';
  g.fill(roads);

  // trees on the horizon and in groves along the tracks
  const tree = (x: number, y: number, rr: number) => {
    g.fillStyle = '#0c1f0e';
    g.beginPath();
    g.arc(x, y - rr * 0.6, rr, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(60,110,45,0.55)';
    g.beginPath();
    g.arc(x - rr * 0.3, y - rr * 0.9, rr * 0.5, 0, Math.PI * 2);
    g.fill();
  };
  for (let x = 140; x < W + 4; x += 2.2 + r() * 2.5) tree(x, HY + 1.5 + r() * 1.5, 0.9 + r() * 1.6);
  for (let k = 0; k < 30; k++) {
    const u = -2.1 + ((r() * 7) | 0) * 5 * S + (r() - 0.5) * 0.04;
    const v = 0.3 + r() * 11;
    const z = depth(u, v);
    if (z < 1.1 || z > 9) continue;
    const [x, y] = ground(u, v);
    if (x < 150 || x > W + 10 || y > H + 4) continue;
    const rr = (4.2 / z) * (0.7 + r() * 0.6);
    for (let c = 0; c < 3; c++) tree(x + (r() - 0.5) * rr * 2.2, y + (r() - 0.5) * rr * 0.6, rr * (0.7 + r() * 0.4));
  }

  // sunset haze, then the farm fades into the dark on the mold's side
  const haze = g.createLinearGradient(0, HY - 2, 0, HY + 40);
  haze.addColorStop(0, 'rgba(255,170,100,0.3)');
  haze.addColorStop(1, 'rgba(255,170,100,0)');
  g.fillStyle = haze;
  g.fillRect(0, HY - 2, W, 42);
  const fade = g.createLinearGradient(112, 196, 232, 126);
  fade.addColorStop(0, 'rgba(3,5,8,1)');
  fade.addColorStop(0.45, 'rgba(3,5,8,0.82)');
  fade.addColorStop(1, 'rgba(3,5,8,0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, W, H);
  g.fillStyle = radial(g, BODY[0], BODY[1], 0, 120, [
    [0, 'rgba(255,190,40,0.08)'],
    [1, 'rgba(255,190,40,0)'],
  ]);
  g.fillRect(0, 0, W, H);
  const bottom = g.createLinearGradient(0, H - 44, 0, H);
  bottom.addColorStop(0, 'rgba(3,5,8,0)');
  bottom.addColorStop(1, 'rgba(3,5,8,0.5)');
  g.fillStyle = bottom;
  g.fillRect(0, H - 44, W, 44);
}

/** A glossy yellow sphere: food blobs and the bumps on the mold's rim. */
function makeBubble() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  if (!g) return c;
  g.fillStyle = radial(g, 24, 22, 0, 42, [
    [0, '#fffbe0'],
    [0.22, '#ffe14a'],
    [0.58, '#f2a800'],
    [1, '#a86200'],
  ]);
  g.beginPath();
  g.arc(32, 32, 31, 0, Math.PI * 2);
  g.fill();
  return c;
}

/** The mold's body: a lumpy, porous yellow sponge with a warm glow. */
function makeBody(scale: number, bubble: HTMLCanvasElement) {
  const size = BODY_R * 3.2;
  const c = document.createElement('canvas');
  c.width = c.height = Math.ceil(size * scale);
  const g = c.getContext('2d');
  if (!g) return { c, size };
  const r = mulberry32(3);
  g.setTransform(scale, 0, 0, scale, (size * scale) / 2, (size * scale) / 2);
  g.fillStyle = radial(g, 0, 0, BODY_R * 0.6, size / 2, [
    [0, 'rgba(255,196,40,0.4)'],
    [1, 'rgba(255,170,0,0)'],
  ]);
  g.fillRect(-size / 2, -size / 2, size, size);
  const ph = [r() * 6, r() * 6, r() * 6];
  const rad = (a: number) => BODY_R * (1 + 0.05 * Math.sin(5 * a + ph[0]) + 0.035 * Math.sin(9 * a + ph[1]) + 0.02 * Math.sin(17 * a + ph[2]));
  const blob = new Path2D();
  for (let i = 0; i <= 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    if (i) blob.lineTo(Math.cos(a) * rad(a), Math.sin(a) * rad(a));
    else blob.moveTo(rad(0), 0);
  }
  blob.closePath();
  g.fillStyle = radial(g, -BODY_R * 0.3, -BODY_R * 0.35, 0, BODY_R * 1.5, [
    [0, '#fff0a0'],
    [0.24, '#ffd23a'],
    [0.6, '#f2a90c'],
    [1, '#c87a00'],
  ]);
  g.fill(blob);
  g.save();
  g.clip(blob);
  for (let i = 0; i < 130; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * BODY_R * 0.97;
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    const pr = (0.7 + r() * 1.9) * (1 - (0.35 * d) / BODY_R);
    g.beginPath();
    g.arc(x, y, pr, 0, Math.PI * 2);
    g.fillStyle = `rgba(140,66,0,${0.45 + r() * 0.25})`;
    g.fill();
    g.beginPath();
    g.arc(x + pr * 0.2, y + pr * 0.25, pr * 0.85, Math.PI * 0.05, Math.PI * 0.75);
    g.strokeStyle = 'rgba(255,236,150,0.65)';
    g.lineWidth = 0.45;
    g.stroke();
  }
  g.fillStyle = radial(g, -BODY_R * 0.38, -BODY_R * 0.42, 0, BODY_R * 0.7, [
    [0, 'rgba(255,255,235,0.35)'],
    [1, 'rgba(255,255,235,0)'],
  ]);
  g.fillRect(-BODY_R * 1.2, -BODY_R * 1.2, BODY_R * 2.4, BODY_R * 2.4);
  g.fillStyle = radial(g, 0, 0, BODY_R * 0.75, BODY_R * 1.05, [
    [0, 'rgba(120,60,0,0)'],
    [1, 'rgba(120,60,0,0.45)'],
  ]);
  g.fillRect(-BODY_R * 1.2, -BODY_R * 1.2, BODY_R * 2.4, BODY_R * 2.4);
  g.restore();
  for (let i = 0; i < 22; i++) {
    const a = r() * Math.PI * 2;
    const rr = rad(a) * 0.98;
    const br = 1.6 + r() * 2;
    g.drawImage(bubble, Math.cos(a) * rr - br, Math.sin(a) * rr - br, br * 2, br * 2);
  }
  return { c, size };
}

export default function PhysarumSim() {
  const bgRef = useRef<HTMLCanvasElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const replayRef = useRef<() => void>(() => {});
  const [stage, setStage] = useState(0);

  useEffect(() => {
    const cv = canvasRef.current;
    const bg = bgRef.current;
    const ctx = cv?.getContext('2d');
    const bctx = bg?.getContext('2d');
    if (!cv || !bg || !ctx || !bctx) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const { edges, leaves, decor, explore, foods, netSpeed } = buildScene();
    const bubble = makeBubble();

    // ---- canvases: the dry farm sits on its own canvas; the green farm is revealed around the sprinklers
    const greenCv = document.createElement('canvas');
    const maskCv = document.createElement('canvas');
    const mctx = maskCv.getContext('2d');
    let decorCache: HTMLCanvasElement | null = null;
    let body = makeBody(1, bubble);
    let maskSig = -1;
    let scale = 1;
    let greenAt = 0; // canvas width the green farm was last painted for
    /** Sizes the canvases and paints the dry farm. False when nothing changed: painting takes a while. */
    const fit = (): boolean => {
      if (!cv.clientWidth) return false;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(cv.clientWidth * dpr);
      const h = Math.round(cv.clientHeight * dpr);
      if (w === cv.width && h === cv.height) return false;
      scale = w / W;
      for (const c of [cv, bg, greenCv, maskCv]) {
        c.width = w;
        c.height = h;
      }
      bctx.setTransform(scale, 0, 0, scale, 0, 0);
      paintFarm(bctx, false);
      body = makeBody(scale, bubble);
      decorCache = null;
      maskSig = -1;
      window.clearTimeout(greenTimer);
      greenTimer = window.setTimeout(paintGreen, 400);
      return true;
    };
    /** The green farm isn't seen until the water runs, so it is painted on its own a moment later. */
    const paintGreen = () => {
      const gctx = greenCv.getContext('2d');
      if (!gctx || greenAt === greenCv.width) return;
      greenAt = greenCv.width;
      gctx.setTransform(scale, 0, 0, scale, 0, 0);
      paintFarm(gctx, true);
    };
    let greenTimer = 0;

    // ---- drawing helpers
    const strokeVeins = (g: CanvasRenderingContext2D, v: Veins, t: number, alpha: number) => {
      v.buckets.forEach((segs, k) => {
        const path = new Path2D();
        let any = false;
        let joined = false;
        for (const s of segs) {
          if (t <= s.b) {
            joined = false;
            continue;
          }
          if (!(s.c && joined)) path.moveTo(s.x0, s.y0);
          if (t >= s.b + s.d) {
            path.lineTo(s.x1, s.y1);
            joined = true;
          } else {
            const u = (t - s.b) / s.d;
            path.lineTo(s.x0 + (s.x1 - s.x0) * u, s.y0 + (s.y1 - s.y0) * u);
            joined = false;
          }
          any = true;
        }
        if (!any) return;
        const w = BUCKET_W[k];
        if (k >= 3) {
          g.lineWidth = w * 3.4;
          g.strokeStyle = `rgba(255,176,0,${0.13 * alpha})`;
          g.stroke(path);
        }
        g.lineWidth = w;
        g.strokeStyle = `rgba(255,${200 + k * 5},${24 + k * 8},${Math.min(1, 0.34 + k * 0.14) * alpha})`;
        g.stroke(path);
        if (k >= 3) {
          g.lineWidth = w * 0.36;
          g.strokeStyle = `rgba(255,246,190,${0.8 * alpha})`;
          g.stroke(path);
        }
      });
    };
    const drawFoods = (g: CanvasRenderingContext2D, t: number) => {
      for (const f of foods) {
        if (t <= f.b) continue;
        const pop = easeOutBack((t - f.b) / 0.5);
        for (const [dx, dy, r] of f.bubbles) {
          const rr = r * pop;
          g.drawImage(bubble, f.x + dx * pop - rr, f.y + dy * pop - rr, rr * 2, rr * 2);
        }
      }
    };
    const buildDecorCache = () => {
      const c = document.createElement('canvas');
      c.width = cv.width;
      c.height = cv.height;
      const g = c.getContext('2d');
      if (!g) return null;
      g.setTransform(scale, 0, 0, scale, 0, 0);
      g.lineCap = 'round';
      g.lineJoin = 'round';
      strokeVeins(g, decor, Infinity, 1);
      drawFoods(g, Infinity);
      return c;
    };

    /** Green fields where the water has reached, then the whole farm. */
    const drawGreen = (t: number, fade: number) => {
      if (!mctx) return;
      const all = smooth((t - T_ALL) / 2.2);
      const radii = leaves.map((l) => l.rmax * easeOut((t - l.wet) / GREEN_DUR));
      const sig = all + radii.reduce((a, b) => a + b, 0);
      if (sig <= 0) return;
      paintGreen();
      if (sig !== maskSig) {
        maskSig = sig;
        mctx.setTransform(1, 0, 0, 1, 0, 0);
        mctx.globalCompositeOperation = 'source-over';
        mctx.clearRect(0, 0, maskCv.width, maskCv.height);
        mctx.setTransform(scale, 0, 0, scale, 0, 0);
        if (all > 0) {
          mctx.fillStyle = `rgba(255,255,255,${all})`;
          mctx.fillRect(0, 0, W, H);
        }
        leaves.forEach((l, k) => {
          const r = radii[k];
          if (r <= 0) return;
          mctx.save();
          mctx.translate(l.x, l.y);
          mctx.scale(1, 0.42);
          const gr = mctx.createRadialGradient(0, 0, 0, 0, 0, r);
          gr.addColorStop(0, 'rgba(255,255,255,1)');
          gr.addColorStop(0.65, 'rgba(255,255,255,0.9)');
          gr.addColorStop(1, 'rgba(255,255,255,0)');
          mctx.fillStyle = gr;
          mctx.beginPath();
          mctx.arc(0, 0, r, 0, Math.PI * 2);
          mctx.fill();
          mctx.restore();
        });
        mctx.globalCompositeOperation = 'source-in';
        mctx.setTransform(1, 0, 0, 1, 0, 0);
        mctx.drawImage(greenCv, 0, 0);
        mctx.globalCompositeOperation = 'source-over';
      }
      ctx.globalAlpha = fade;
      ctx.drawImage(maskCv, 0, 0, W, H);
      ctx.globalAlpha = 1;
    };

    /** The fields the mold is looking for, until a pipe reaches them. */
    const drawTargets = (t: number, fade: number) => {
      ctx.setLineDash([1.6, 1.6]);
      ctx.lineWidth = 0.7;
      for (const l of leaves) {
        const a = (1 - morphAt(l.x, t)) * fade;
        if (a < 0.02) continue;
        ctx.strokeStyle = `rgba(255,200,96,${0.8 * a * (0.75 + 0.25 * Math.sin(t * 3 + l.phase))})`;
        ctx.beginPath();
        ctx.ellipse(l.x, l.y, 8 * l.ds, 3.4 * l.ds, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      for (const l of leaves) {
        const a = (1 - morphAt(l.x, t)) * fade;
        if (a < 0.02) continue;
        ctx.fillStyle = `rgba(255,200,96,${0.9 * a})`;
        ctx.beginPath();
        ctx.arc(l.x, l.y, l.ds, 0, Math.PI * 2);
        ctx.fill();
        const k = t - l.arrive; // food found
        if (k > 0 && k < 1.3) {
          ctx.lineWidth = 1;
          ctx.strokeStyle = `rgba(255,226,120,${(1 - k / 1.3) * 0.9})`;
          ctx.beginPath();
          ctx.ellipse(l.x, l.y, (4 + k * 14) * l.ds, (4 + k * 14) * l.ds * 0.42, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    };

    /** The network: wiggly mold tubes that straighten into glowing pipes over the farm, then carry water. */
    const runs: number[] = [];
    const drawNet = (t: number, fade: number) => {
      const reach = t * netSpeed;
      const g = 0.55 + 0.45 * smooth((t - (T_GROW - 1)) / (T_PRUNE - T_GROW + 1));
      const stream = smooth((t - (T_GROW - 0.5)) / 0.8) * (1 - smooth((t - T_MORPH) / 0.8));
      const wetAt = (t - T_WATER) * WATER_SPEED;
      const dark = new Path2D();
      const silver = new Path2D();
      const joints: [number, number, number][] = [];
      ctx.globalAlpha = fade;
      for (const e of edges) {
        const vis = reach - e.start;
        if (vis <= 0) continue;
        let n = 0;
        for (; n < e.count && e.s[n] <= vis; n++) {
          const m = morphAt(e.bx[n], t);
          const o = e.off[n] * (1 - m);
          e.px[n] = e.bx[n] + e.nx[n] * o;
          e.py[n] = e.by[n] + e.ny[n] * o;
          e.pm[n] = m;
        }
        if (n < 2) continue;
        // runs of points that share a colour and width: [from, to, morph, width]
        runs.length = 0;
        for (let i = 0; i < n - 1; i += 4) {
          const j = Math.min(i + 4, n - 1);
          const m = (e.pm[i] + e.pm[j]) / 2;
          const ws = 1 - 0.4 * (1 - clamp01(((e.py[i] + e.py[j]) / 2 - 70) / 130)) * m; // pipes thin out in the distance
          const w = (e.wOrg * g + (e.wPipe - e.wOrg * g) * m) * ws;
          const mq = Math.round(m * 16) / 16;
          const wq = Math.round(w * 6) / 6;
          const L = runs.length;
          if (L && runs[L - 2] === mq && runs[L - 1] === wq) runs[L - 3] = j;
          else runs.push(i, j, mq, wq);
        }
        const paths: Path2D[] = [];
        for (let r = 0; r < runs.length; r += 4) {
          const p = new Path2D();
          p.moveTo(e.px[runs[r]], e.py[runs[r]]);
          for (let i = runs[r] + 1; i <= runs[r + 1]; i++) p.lineTo(e.px[i], e.py[i]);
          paths.push(p);
        }
        const each = (fn: (p: Path2D, m: number, w: number) => void) => paths.forEach((p, k) => fn(p, runs[k * 4 + 2], runs[k * 4 + 3]));
        each((p, m, w) => {
          ctx.lineWidth = w * 3.6;
          ctx.strokeStyle = `rgba(${mix([255, 170, 0], [50, 140, 255], m)},${0.1 + 0.22 * m})`;
          ctx.stroke(p);
        });
        each((p, m, w) => {
          if (m < 0.25) return;
          ctx.lineWidth = w + 0.9;
          ctx.strokeStyle = `rgba(4,14,34,${0.6 * m})`;
          ctx.stroke(p);
        });
        each((p, m, w) => {
          ctx.lineWidth = w;
          ctx.strokeStyle = `rgb(${mix(VEIN, PIPE, m)})`;
          ctx.stroke(p);
        });
        each((p, m, w) => {
          ctx.lineWidth = w * 0.4;
          ctx.strokeStyle = `rgb(${mix(VEIN_CORE, PIPE_CORE, m)})`;
          ctx.stroke(p);
        });

        // cytoplasm streaming through the tubes the mold keeps
        if (stream > 0.01) {
          const p = new Path2D();
          p.moveTo(e.px[0], e.py[0]);
          for (let i = 1; i < n; i++) p.lineTo(e.px[i], e.py[i]);
          ctx.setLineDash([1.4, 9]);
          ctx.lineDashOffset = e.start - t * 30;
          ctx.lineWidth = e.wOrg * g * 0.5;
          ctx.strokeStyle = `rgba(255,253,225,${0.9 * stream})`;
          ctx.stroke(p);
          ctx.setLineDash([]);
        }

        // water, from where the tube has become a pipe
        const wet = wetAt - e.start;
        if (wet > 0) {
          let i0 = 0;
          while (i0 < n && e.pm[i0] < 0.5) i0++;
          if (i0 < n - 1 && e.s[i0] < wet) {
            const p = new Path2D();
            p.moveTo(e.px[i0], e.py[i0]);
            let i = i0 + 1;
            for (; i < n && e.s[i] <= wet; i++) p.lineTo(e.px[i], e.py[i]);
            if (i < n) {
              const u = (wet - e.s[i - 1]) / (e.s[i] - e.s[i - 1]);
              p.lineTo(e.px[i - 1] + (e.px[i] - e.px[i - 1]) * u, e.py[i - 1] + (e.py[i] - e.py[i - 1]) * u);
            }
            const w = e.wPipe * (0.6 + 0.4 * clamp01((e.by[e.count >> 1] - 70) / 130));
            ctx.lineWidth = w * 0.55;
            ctx.strokeStyle = 'rgb(130,215,255)';
            ctx.stroke(p);
            ctx.setLineDash([3, 7]);
            ctx.lineDashOffset = e.start - t * 55;
            ctx.lineWidth = w * 0.3;
            ctx.strokeStyle = 'rgba(245,253,255,0.95)';
            ctx.stroke(p);
            ctx.setLineDash([]);
          }
        }

        // couplings along the finished pipes
        for (const k of e.coup) {
          if (k >= n || e.pm[k] < 0.9) continue;
          const w = e.wPipe * (0.6 + 0.4 * clamp01((e.py[k] - 70) / 130)) * 0.62;
          for (const path of [dark, silver]) {
            path.moveTo(e.px[k] - e.nx[k] * w, e.py[k] - e.ny[k] * w);
            path.lineTo(e.px[k] + e.nx[k] * w, e.py[k] + e.ny[k] * w);
          }
        }
        if (e.junction && e.pm[0] > 0.9) joints.push([e.px[0], e.py[0], e.wPipe * (0.6 + 0.4 * clamp01((e.py[0] - 70) / 130))]);
      }
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#3d4856';
      ctx.stroke(dark);
      ctx.lineWidth = 1.3;
      ctx.strokeStyle = '#dbe4ee';
      ctx.stroke(silver);
      for (const [x, y, w] of joints) {
        ctx.beginPath();
        ctx.arc(x, y, w * 0.8, 0, Math.PI * 2);
        ctx.fillStyle = '#d5dee9';
        ctx.fill();
        ctx.lineWidth = 0.8;
        ctx.strokeStyle = '#3d4856';
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };

    /** Sprinklers rise where the pipes end and spray once the water arrives. */
    const drawSprinklers = (t: number, fade: number) => {
      leaves.forEach((l) => {
        const m = morphAt(l.x, t);
        if (m < 0.85) return;
        const ds = l.ds;
        const hx = l.x;
        const hy = l.y - 6 * ds;
        ctx.globalAlpha = smooth((m - 0.85) / 0.15) * fade;
        ctx.lineWidth = 1.1 * ds;
        ctx.strokeStyle = '#cfd9e4';
        ctx.beginPath();
        ctx.moveTo(l.x, l.y);
        ctx.lineTo(hx, hy);
        ctx.stroke();
        ctx.fillStyle = '#eef5fb';
        ctx.beginPath();
        ctx.arc(hx, hy, 1.2 * ds, 0, Math.PI * 2);
        ctx.fill();
        const wet = t - l.wet;
        if (wet <= 0) return;
        const a = smooth(wet / 0.6);
        const R = 20 * ds;
        ctx.save();
        ctx.translate(hx, hy);
        ctx.scale(1, 0.45);
        const mist = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
        mist.addColorStop(0, `rgba(235,248,255,${0.3 * a})`);
        mist.addColorStop(1, 'rgba(235,248,255,0)');
        ctx.fillStyle = mist;
        ctx.beginPath();
        ctx.arc(0, 0, R, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        const spin = t * 2.4 + l.phase;
        const bins = [new Path2D(), new Path2D(), new Path2D()];
        for (let j = 0; j < 30; j++) {
          const ph = (t * 0.8 + j * 0.383) % 1;
          const ang = spin + j * 2.4;
          const x = hx + Math.cos(ang) * ph * R;
          const y = hy + Math.sin(ang) * ph * R * 0.45 - Math.sin(ph * Math.PI) * 5 * ds;
          const bin = bins[ph < 0.33 ? 0 : ph < 0.66 ? 1 : 2];
          bin.moveTo(x + 0.6 * ds, y);
          bin.arc(x, y, 0.6 * ds, 0, Math.PI * 2);
        }
        bins.forEach((p, i) => {
          ctx.fillStyle = `rgba(240,250,255,${[0.9, 0.6, 0.3][i] * a})`;
          ctx.fill(p);
        });
        ctx.lineWidth = 0.6 * ds;
        ctx.strokeStyle = `rgba(240,250,255,${0.55 * a})`;
        for (const off of [0, Math.PI]) {
          const ang = spin * 0.7 + off;
          const ex = hx + Math.cos(ang) * R;
          const ey = hy + Math.sin(ang) * R * 0.45;
          ctx.beginPath();
          ctx.moveTo(hx, hy);
          ctx.quadraticCurveTo((hx + ex) / 2, (hy + ey) / 2 - 6 * ds, ex, ey);
          ctx.stroke();
        }
      });
      ctx.globalAlpha = 1;
    };

    const draw = (t: number) => {
      const fade = t > T_END ? 1 - smooth((t - T_END) / (T_FADE - T_END)) : 1;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      drawGreen(t, fade);
      drawTargets(t, fade);
      // the mold: live while it grows, then from a cached bitmap with a slow shimmer
      if (t >= decor.end) {
        decorCache ??= buildDecorCache();
        if (decorCache) {
          ctx.globalAlpha = fade * (0.93 + 0.07 * Math.sin(t * 2.3));
          ctx.drawImage(decorCache, 0, 0, W, H);
          ctx.globalAlpha = 1;
        }
      } else {
        strokeVeins(ctx, decor, t, 1);
        drawFoods(ctx, t);
      }
      const keep = 1 - smooth((t - (T_GROW - 0.6)) / (T_PRUNE - T_GROW + 0.6));
      if (keep > 0) strokeVeins(ctx, explore, t, keep * fade);
      drawNet(t, fade);
      const s = 1 + 0.025 * Math.sin(t * 1.9); // the body breathes
      const bs = body.size * s;
      ctx.drawImage(body.c, BODY[0] - bs / 2, BODY[1] - bs / 2, bs, bs);
      drawSprinklers(t, fade);
    };

    // ---- clock
    let t = 0;
    let shown = -1;
    const report = () => {
      const s = t < T_GROW ? 0 : t < T_MORPH ? 1 : 2;
      if (s !== shown) {
        shown = s;
        setStage(s);
      }
    };
    fit();
    replayRef.current = () => {
      t = 0;
      report();
      draw(t);
    };
    const ro = new ResizeObserver(() => {
      if (fit()) draw(t);
    });
    ro.observe(cv);
    if (reduced) {
      t = T_END - 0.4;
      report();
      draw(t);
      return () => {
        ro.disconnect();
        window.clearTimeout(greenTimer);
      };
    }

    const full = isTouch() ? 60 : 120;
    let owed = 0; // time since the last redraw
    let started = false;
    let off: (() => void) | null = null;
    // on the shared ticker, and only while the card is on screen (no idle loop off-screen)
    const tick = (_now: number, dt: number) => {
      if (document.hidden) return;
      t += dt;
      if (t >= T_FADE) t = 0;
      report();
      // redrawing is the costliest thing on the page: a computer gets up to 120 a second, a phone 60,
      // and half of that while thousands of strands are growing or the page is scrolling
      owed += dt;
      const busy = t < decor.end || Math.abs(scrollState.velocity) > 150;
      if (owed < (busy ? 2 : 1) / full - 0.002) return;
      owed = 0;
      draw(t);
    };
    // the story starts when the card scrolls into view
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          if (!started) {
            started = true;
            t = 0;
          }
          if (!off) off = addTick(tick, ORDER.dom);
        } else if (off) {
          off();
          off = null;
        }
      },
      { threshold: 0.25 },
    );
    io.observe(cv);
    report();
    draw(t);
    return () => {
      off?.();
      io.disconnect();
      ro.disconnect();
      window.clearTimeout(greenTimer);
    };
  }, []);

  return (
    <div className="relative overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#04070d] shadow-[0_40px_120px_-40px_rgba(95,227,192,0.35)]">
      <div
        className="relative aspect-[360/264] w-full select-none"
        role="img"
        aria-label="Animation: a yellow slime mold grows toward the fields that need water, keeps only the shortest tubes, and over the farm those tubes become blue irrigation pipes whose sprinklers turn the fields green"
      >
        <canvas ref={bgRef} className="absolute inset-0 h-full w-full" aria-hidden />
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden />

        {/* legend */}
        <div className="pointer-events-none absolute left-3 top-3 hidden flex-col gap-1 rounded-xl border border-white/10 bg-[#04070d]/85 px-3 py-2 text-[11px] text-white/80 sm:flex">
          <span className="flex items-center gap-2">
            <span className="h-[3px] w-4 rounded-full bg-[#ffce20] shadow-[0_0_6px_#ffb000]" /> slime mold (Physarum)
          </span>
          <span className="flex items-center gap-2">
            <span className="h-[4px] w-4 rounded-full bg-[#2684ff] shadow-[0_0_6px_#2684ff]" /> Ain-Mizu pipe plan
          </span>
          <span className="flex items-center gap-2">
            <span className="h-2 w-3.5 rounded-[50%] border border-dashed border-[#ffc860]" /> field that needs water
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-t border-white/10 px-4 py-2.5 font-mono text-[12px] leading-[18px] sm:gap-3 sm:py-3 text-white/75 sm:px-5">
        <span className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-70 ${stage === 2 ? 'bg-azure-400' : 'bg-[#ffce20]'}`} />
            <span className={`relative inline-flex h-2 w-2 rounded-full ${stage === 2 ? 'bg-azure-400' : 'bg-[#ffce20]'}`} />
          </span>
          step {stage + 1}/3
        </span>
        <span className="order-last min-h-[36px] min-w-0 basis-full text-white/80 sm:order-none sm:min-h-0 sm:flex-1 sm:basis-0 sm:text-center">{STEPS[stage]}</span>
        <button
          type="button"
          onClick={() => replayRef.current()}
          className="flex h-11 items-center gap-1.5 rounded-full border border-white/20 px-4 text-white/85 sm:h-auto sm:px-3 sm:py-1 transition hover:border-mint-300/60 hover:text-mint-200"
        >
          <RotateCcw size={12} /> replay
        </button>
      </div>
    </div>
  );
}
