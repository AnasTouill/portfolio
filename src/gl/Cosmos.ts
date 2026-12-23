import { detectQuality, type Quality } from '../lib/quality';
import { mulberry32 } from '../lib/rng';
import { emit, INTRO, sceneState } from '../lib/sceneState';
import { viewport } from '../lib/layout';
import { scrollState } from '../lib/smoothScroll';
import { damp, displayRate } from '../lib/ticker';
import { bindAttr, createBuffer, finishProgram, modelView, perspective, programReady, startProgram, type GL, type Pending, type Program } from './core';
import { buildFormations, layoutsFor, type Formations, type Layout } from './formations';
import { FX_FS, FX_VS, PARTICLE_FS, PARTICLE_VS, STAR_FS, STAR_VS } from './shaders';

/** A page section that drives the background: data-formation="n" plus optional data-x / data-y / data-s / data-o. */
export interface Anchor {
  top: number;
  f: number;
  x?: number;
  y?: number;
  s?: number;
  o?: number;
}

/** resting camera distance; the detonation starts closer and pulls back to it */
const CAM_Z = 6;
const FOV = (45 * Math.PI) / 180;
/** the camera sits further back while the disk forms */
const CAM_BUILD = 7.2;
const DISK_RADIUS = 3.4;

/** The next section's formation fades in during the last 75% of a viewport before it reaches mid-screen. */
function formationAt(anchors: Anchor[], scrollY: number, vh: number) {
  if (!anchors.length) return { a: undefined, b: undefined, from: 0, to: 0, mix: 0 };
  const y = scrollY + vh * 0.5;
  let i = 0;
  for (let k = 0; k < anchors.length; k++) if (anchors[k].top <= y) i = k;
  const cur = anchors[i];
  const next = anchors[i + 1];
  if (!next) return { a: cur, b: cur, from: cur.f, to: cur.f, mix: 0 };
  const win = vh * 0.75;
  return { a: cur, b: next, from: cur.f, to: next.f, mix: Math.min(1, Math.max(0, (y - (next.top - win)) / win)) };
}

/** Section layout: the formation's default, with the section's data-* overrides on top. */
function sectionLayout(base: Layout, anchor: Anchor | undefined, halfW: number, mobile: boolean): Layout {
  if (!anchor) return base;
  if (mobile) return { ...base, o: anchor.o !== undefined ? Math.min(base.o, anchor.o) : base.o };
  return { x: anchor.x !== undefined ? anchor.x * halfW : base.x, y: anchor.y ?? base.y, s: anchor.s ?? base.s, o: anchor.o ?? base.o };
}

/**
 * The whole background in raw WebGL (no three.js on the critical path): a star field with real
 * parallax depth, ~24k particles that morph between data formations while you scroll, and a
 * full-screen energy pass that only exists during the intro. One draw call per layer.
 */
export class Cosmos {
  private gl: GL;
  private canvas: HTMLCanvasElement;
  private q: Quality;
  private reduced: boolean;
  private data: Formations;
  private stars: { pos: Float32Array; seed: Float32Array };

  private pP!: Program;
  private pS!: Program;
  private pF!: Program;
  /** programs the driver is still compiling; nothing is drawn until they are done */
  private pending: Pending[] = [];
  private shaders: 'none' | 'compiling' | 'ready' = 'none';
  private posBuf: WebGLBuffer[] = [];
  private colBuf: WebGLBuffer[] = [];
  private randBuf!: WebGLBuffer;
  private scaleBuf!: WebGLBuffer;
  private starPosBuf!: WebGLBuffer;
  private starSeedBuf!: WebGLBuffer;
  private triBuf!: WebGLBuffer;

  private count: number;
  private drawCount: number;
  private maxPoint = 64;
  private proj = new Float32Array(16);
  private mv = new Float32Array(16);
  private cssW = 1;
  private cssH = 1;
  /** target pixel ratio (the quality ladder moves it) */
  private dpr: number;
  /** pixel ratio actually in the drawing buffer: the target, capped while the intro plays */
  private bufDpr = 1;
  /** while true, the drawing buffer holds at most introPixels: the blast looks the same soft, at a steady cost on any screen */
  private introRes: boolean;
  private introPixels: number;
  private anchors: Anchor[] = [];
  private sm = { x: 0, y: 0, s: 1, o: 0, px: 0, py: 0, rx: 0, ry: 0, rz: 0, energy: 0, mouse: 0 };
  private lost = false;
  private drawn = false;
  private dirty = true;
  private lastScroll = -1;
  /** quality ladder: pixel ratio steps first, then particle count; index 0 = best */
  private ladder: { dpr: number; count: number }[] = [];
  private rung = 0;
  private perf = { t: 0, frames: 0, good: 0, patience: 8 };
  /** frame rate while the disk builds, used once to start the detonation light enough to stay fluid */
  private pre = { t: 0, frames: 0, done: false };

  constructor(canvas: HTMLCanvasElement, opts: { reduced: boolean }) {
    const attrs: WebGLContextAttributes = {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    };
    const gl = (canvas.getContext('webgl2', attrs) ?? canvas.getContext('webgl', attrs)) as GL | null;
    if (!gl) throw new Error('WebGL unavailable');
    this.gl = gl;
    this.canvas = canvas;
    this.reduced = opts.reduced;
    this.q = detectQuality(gl);
    const range = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE) as Float32Array | null;
    if (range) this.maxPoint = range[1];
    this.dpr = this.q.dprMax;
    this.introRes = !opts.reduced;
    this.introPixels = [0.8e6, 1.0e6, 1.3e6, 1.7e6][this.q.tier];
    this.count = this.q.particles;
    this.drawCount = this.count;
    for (let d = this.q.dprMax; d > 1.01; d -= 0.25) this.ladder.push({ dpr: d, count: this.count });
    for (let c = this.count; c >= this.count * 0.4; c = Math.floor(c * 0.75)) this.ladder.push({ dpr: 1, count: c });
    this.data = buildFormations(this.count);
    this.stars = buildStars(this.q.stars);
    canvas.addEventListener('webglcontextlost', this.onLost, false);
    canvas.addEventListener('webglcontextrestored', this.onRestored, false);
    this.setup();
  }

  private setup() {
    const gl = this.gl;
    this.posBuf = this.data.positions.map((p) => createBuffer(gl, p));
    this.colBuf = this.data.colors.map((c) => createBuffer(gl, c));
    this.randBuf = createBuffer(gl, this.data.rand);
    this.scaleBuf = createBuffer(gl, this.data.scale);
    this.starPosBuf = createBuffer(gl, this.stars.pos);
    this.starSeedBuf = createBuffer(gl, this.stars.seed);
    this.triBuf = createBuffer(gl, new Float32Array([-1, -1, 3, -1, -1, 3]));
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);
    this.shaders = 'none';
    this.dirty = true;
  }

  /** CSS size of the canvas; the drawing buffer follows it times the current pixel ratio. */
  resize(cssW: number, cssH: number): void {
    this.cssW = Math.max(1, cssW);
    this.cssH = Math.max(1, cssH);
    this.applySize();
  }

  private applySize() {
    let r = this.dpr;
    if (this.introRes) r = Math.min(r, Math.max(0.75, Math.sqrt(this.introPixels / (this.cssW * this.cssH))));
    this.bufDpr = r;
    const w = Math.round(this.cssW * r);
    const h = Math.round(this.cssH * r);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.dirty = true;
  }

  setAnchors(anchors: Anchor[]): void {
    this.anchors = anchors;
    this.dirty = true;
  }

  /** Picks up the compiled shaders. False while there is nothing to draw with yet. */
  private compiled(): boolean {
    if (this.shaders === 'ready') return true;
    if (this.shaders === 'none') {
      // started on the first frame, after the buffers and the canvas size: any question put to the
      // GPU behind the compiler waits for it, and would hold up the whole page
      const gl = this.gl;
      this.pending = [startProgram(gl, PARTICLE_VS, PARTICLE_FS), startProgram(gl, STAR_VS, STAR_FS), startProgram(gl, FX_VS, FX_FS)];
      this.shaders = 'compiling';
      return false;
    }
    if (!this.pending.every((p) => programReady(this.gl, p))) return false;
    try {
      [this.pP, this.pS, this.pF] = this.pending.map((p) => finishProgram(this.gl, p));
      this.pending = [];
      this.shaders = 'ready';
      return true;
    } catch (err) {
      // a driver that rejects the shaders: carry on with the CSS background, and let the intro finish
      this.lost = true;
      this.pending = [];
      sceneState.ready = true;
      sceneState.gl = false;
      emit();
      if (import.meta.env.DEV) console.warn('[cosmos] shaders failed, keeping the CSS background.', err);
      return false;
    }
  }

  frame(t: number, dt: number): void {
    if (this.lost || !this.compiled()) return;
    const gl = this.gl;
    const s = sceneState;
    const sm = this.sm;
    const reduced = this.reduced;

    // ------------------------------------------------ intro clock (shared with the DOM)
    if (s.t0 < 0) s.t0 = t;
    const tb = s.tDet >= 0 ? t - s.tDet : -1;
    const intro = !reduced && (s.tDet < 0 || tb < INTRO.settle + 1.2);
    const fxOn = !reduced && (s.tDet < 0 || tb < INTRO.fx);
    const collapse = s.tCollapse >= 0 ? Math.min(1, (t - s.tCollapse) / INTRO.collapse) : 0;
    const acc = t - s.t0;
    this.preflight(t, dt);
    // the intro's energy pass has ended and the matter has settled: back to full sharpness
    if (this.introRes && tb >= INTRO.fx) {
      this.introRes = false;
      this.applySize();
    }

    // ------------------------------------------------ layout: which formation, where
    const vh = viewport.h;
    const aspect = this.cssW / this.cssH;
    const halfH = Math.tan(FOV / 2) * CAM_Z;
    const halfW = halfH * aspect;
    const mobile = this.cssW < 768;
    const L = layoutsFor(mobile, halfW, aspect);
    const { a: anchorA, b: anchorB, from, to, mix } = formationAt(this.anchors, scrollState.y, vh);
    const e = mix * mix * (3 - 2 * mix);
    const A = sectionLayout(L[from], anchorA, halfW, mobile);
    const B = sectionLayout(L[to], anchorB, halfW, mobile);
    const tx = A.x + (B.x - A.x) * e;
    const ty = A.y + (B.y - A.y) * e;
    const ts = A.s + (B.s - A.s) * e;
    const to_ = A.o + (B.o - A.o) * e;

    // reduced motion: nothing moves on its own, so only redraw when the page moved
    if (reduced && this.drawn && !this.dirty && Math.abs(scrollState.y - this.lastScroll) < 0.5 && Math.abs(sm.o - to_) < 0.002) return;
    this.lastScroll = scrollState.y;
    this.dirty = false;

    const settled = tb >= INTRO.settle;
    if (reduced) {
      sm.x = tx;
      sm.y = ty;
      sm.s = ts;
      sm.o = damp(sm.o, to_, 6, dt);
    } else {
      // the cloud stays centred through the build and the first instant of the blast, then the
      // expanding matter drifts to its resting place (so the hero text clears quickly)
      const glide = tb < 0 ? 0 : tb < INTRO.settle ? 3 * smooth01((tb - 0.45) / 1.6) : 3.5;
      sm.x = damp(sm.x, tx, glide, dt);
      sm.y = damp(sm.y, ty, glide, dt);
      sm.s = tb < 0 ? ts : damp(sm.s, ts, 3.5, dt);
      sm.o = damp(sm.o, intro && !settled ? Math.max(to_, 0.95) : to_, 3, dt);
    }

    const p = s.pointer;
    sm.px = damp(sm.px, p.x, 5, dt);
    sm.py = damp(sm.py, p.y, 5, dt);
    sm.energy = damp(sm.energy, reduced ? 0 : Math.min(1, Math.abs(scrollState.velocity) / 2600), 6, dt);
    sm.mouse = damp(sm.mouse, p.active && !reduced && tb > 0.8 ? 1 : 0, 3, dt);
    if (!reduced && tb >= 0) sm.ry += dt * (0.05 + sm.energy * 0.25);
    sm.rx = damp(sm.rx, reduced ? 0 : sm.py * (tb < 0 ? 0.22 : 0.16), 3, dt);
    sm.rz = damp(sm.rz, reduced ? 0 : -sm.px * (tb < 0 ? 0.12 : 0.05), 3, dt);

    const dominant = mix > 0.5 ? to : from;
    if (dominant !== s.formation) {
      s.formation = dominant;
      emit();
    }

    // ------------------------------------------------ camera
    let camZ = CAM_Z;
    let camX = 0;
    let camY = 0;
    let fov = FOV;
    let groupScale = sm.s;
    if (!reduced && tb < 0) {
      camZ = CAM_BUILD - 0.9 * collapse * collapse; // the camera leans in as matter falls
      const halfWBuild = Math.tan(FOV / 2) * CAM_BUILD * aspect;
      groupScale = Math.min(1, (0.85 * halfWBuild) / DISK_RADIUS);
    } else if (!reduced) {
      const k = Math.min(1, tb / 2.6);
      const z0 = aspect < 1 ? 4.6 : 3.6; // portrait screens start further back, so the blast doesn't white out the screen
      camZ = z0 + (CAM_Z - z0) * (1 - (1 - k) ** 3); // dolly out of the blast
      // a low, quickly damped rumble (a fast jitter reads as dropped frames, not as force)
      const shake = 0.035 * smooth01(tb / 0.05) * Math.exp(-tb / 0.22);
      camX = shake * Math.sin(tb * 41) * Math.cos(tb * 17);
      camY = shake * Math.cos(tb * 37) * Math.sin(tb * 19 + 1);
      fov = FOV * (1 + 0.12 * smooth01(tb / 0.12) * Math.exp(-tb / 0.5)); // the shock breathes in, then out
    }
    perspective(this.proj, fov, aspect, 0.1, 80);
    const gx = tb < 0 ? 0 : sm.x;
    const gy = tb < 0 ? 0 : sm.y;
    modelView(this.mv, gx, gy, 0, sm.rx, tb < 0 ? 0 : sm.ry, sm.rz, groupScale, camX, camY, camZ);

    // ------------------------------------------------ draw
    const W = this.canvas.width;
    const H = this.canvas.height;
    gl.viewport(0, 0, W, H);
    gl.clear(gl.COLOR_BUFFER_BIT);

    if (fxOn) {
      const P = this.pF;
      const u = P.uni;
      gl.useProgram(P.prog);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      bindAttr(gl, P.attr.aPos, this.triBuf, 2);
      gl.uniform1f(u.uAspect, aspect);
      gl.uniform1f(u.uT, acc);
      gl.uniform1f(u.uAccAmt, smooth01(acc / 0.5));
      gl.uniform1f(u.uBuild, Math.min(1, acc / (INTRO.minBuild + 1)));
      gl.uniform1f(u.uCollapse, collapse);
      gl.uniform1f(u.uBang, tb);
      gl.uniform1f(u.uQ, this.q.fx);
      gl.uniform1f(u.uOct, this.q.octaves);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // additive light; alpha keeps "over" coverage so the page behind composites correctly
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    {
      const P = this.pS;
      const u = P.uni;
      gl.useProgram(P.prog);
      bindAttr(gl, P.attr.aPos, this.starPosBuf, 3);
      bindAttr(gl, P.attr.aSeed, this.starSeedBuf, 1);
      gl.uniformMatrix4fv(u.uProj, false, this.proj);
      gl.uniform3f(u.uCam, camX, camY, camZ - CAM_Z);
      gl.uniform2f(u.uParallax, reduced ? 0 : sm.px, reduced ? 0 : sm.py);
      gl.uniform1f(u.uScroll, scrollState.y / vh);
      gl.uniform1f(u.uTime, t);
      gl.uniform1f(u.uMotion, reduced ? 0 : 1);
      gl.uniform1f(u.uPixelRatio, this.bufDpr);
      gl.uniform1f(u.uAlpha, mobile ? 0.6 : 0.85);
      gl.uniform1f(u.uAspect, aspect);
      gl.uniform1f(u.uIntro, intro ? 1 : 0);
      gl.uniform1f(u.uBang, tb);
      gl.drawArrays(gl.POINTS, 0, this.stars.seed.length);
    }

    {
      const P = this.pP;
      const u = P.uni;
      const a = P.attr;
      gl.useProgram(P.prog);
      bindAttr(gl, a.aFrom, this.posBuf[from], 3);
      bindAttr(gl, a.aTo, this.posBuf[to], 3);
      bindAttr(gl, a.cFrom, this.colBuf[from], 3);
      bindAttr(gl, a.cTo, this.colBuf[to], 3);
      bindAttr(gl, a.aRand, this.randBuf, 1);
      bindAttr(gl, a.aScale, this.scaleBuf, 1);
      gl.uniformMatrix4fv(u.uProj, false, this.proj);
      gl.uniformMatrix4fv(u.uMV, false, this.mv);
      gl.uniform2f(u.uViewport, W, H);
      gl.uniform1f(u.uAspect, aspect);
      gl.uniform1f(u.uTime, t);
      gl.uniform1f(u.uMotion, reduced ? 0 : 1);
      gl.uniform1f(u.uMix, mix);
      gl.uniform1f(u.uBurst, from === to || reduced ? 0 : 1);
      // sprite size follows the viewport height, so the cloud looks the same on a phone and a 4K screen
      gl.uniform1f(u.uSize, (mobile ? 22 : 30) * Math.min(1.25, Math.max(0.72, this.cssH / 860)));
      gl.uniform1f(u.uPixelRatio, this.bufDpr);
      gl.uniform1f(u.uMaxSize, Math.min(this.maxPoint, 130 * this.bufDpr));
      gl.uniform1f(u.uOpacity, sm.o);
      // where the cloud is only a faint backdrop (behind the projects) a third of it fades out: the
      // look is the same and the GPU has more time for the content scrolling over it
      gl.uniform1f(u.uDensity, reduced ? 1 : 0.64 + 0.36 * smooth01((sm.o - 0.2) / 0.4));
      gl.uniform1f(u.uEnergy, sm.energy);
      gl.uniform3f(u.uMouse, sm.px * halfW, sm.py * halfH, 0);
      gl.uniform1f(u.uMouseStrength, sm.mouse);
      gl.uniform1f(u.uIntro, intro ? 1 : 0);
      gl.uniform1f(u.uAcc, acc);
      gl.uniform1f(u.uAccAmt, smooth01(acc / 0.5));
      gl.uniform1f(u.uBuild, Math.min(1, acc / (INTRO.minBuild + 1)));
      gl.uniform1f(u.uCollapse, collapse);
      gl.uniform1f(u.uCollapseRate, 1 / INTRO.collapse);
      gl.uniform1f(u.uBang, tb);
      gl.drawArrays(gl.POINTS, 0, this.drawCount);
    }

    if (!this.drawn) {
      this.drawn = true;
      s.ready = true;
      s.gl = true;
      s.particles = this.drawCount;
      emit();
    }
    this.govern(dt, tb);
  }

  /**
   * Keeps the frame rate up once the intro is over: below ~50 fps it steps down the ladder (pixel
   * ratio, then particles), and on a 90 or 120 Hz screen it trades pixel ratio for the extra frames; after a long stretch at a full frame rate it tries one step back up, so
   * a temporary slowdown (battery saver, a busy tab) doesn't cost quality for the rest of the visit.
   * A step up that fails makes the next attempt wait twice as long.
   */
  private govern(dt: number, tb: number) {
    if (this.reduced || document.hidden || dt > 0.2 || tb < INTRO.settle) return;
    const pf = this.perf;
    pf.t += dt;
    pf.frames += 1;
    if (pf.t < 2.5) return;
    const fps = pf.frames / pf.t;
    const span = pf.t;
    pf.t = 0;
    pf.frames = 0;
    const target = Math.min(120, displayRate());
    const next = this.ladder[this.rung + 1];
    if (next && (fps < 50 || (fps < target * 0.82 && next.count === this.count))) {
      if (pf.good < 0) pf.patience = Math.min(60, pf.patience * 2); // the last step up didn't hold
      pf.good = 0;
      this.setRung(this.rung + 1);
    } else if (fps >= target * 0.94) {
      pf.good = Math.max(0, pf.good) + span;
      if (pf.good >= pf.patience && this.rung > 0) {
        this.setRung(this.rung - 1);
        pf.good = -1; // marks a fresh step up
      }
    } else pf.good = Math.max(0, pf.good);
  }

  /**
   * The blast costs roughly twice what the build does. If the build already runs below ~50 fps,
   * step down the ladder as the collapse starts (hidden by the converging matter), so the
   * detonation itself doesn't stutter. The governor steps back up after the intro if it can.
   */
  private preflight(t: number, dt: number) {
    const pf = this.pre;
    const s = sceneState;
    if (pf.done || this.reduced) return;
    if (s.tCollapse < 0) {
      // skip the first frames (shader warm-up) and anything a background tab or long task distorted
      if (s.t0 >= 0 && t - s.t0 > 0.2 && dt < 0.1 && !document.hidden) {
        pf.t += dt;
        pf.frames += 1;
      }
      return;
    }
    pf.done = true;
    if (pf.t < 0.35) return; // too few samples to judge
    const fps = pf.frames / pf.t;
    const steps = fps < 34 ? 2 : fps < 50 ? 1 : 0;
    if (steps) this.setRung(Math.min(this.ladder.length - 1, this.rung + steps));
  }

  private setRung(i: number) {
    this.rung = i;
    const r = this.ladder[i];
    if (r.dpr !== this.dpr) {
      this.dpr = r.dpr;
      this.applySize();
    }
    if (r.count !== this.drawCount) {
      this.drawCount = r.count;
      sceneState.particles = r.count;
      emit();
    }
  }

  private onLost = (e: Event) => {
    e.preventDefault();
    this.lost = true;
  };

  private onRestored = () => {
    this.setup();
    this.applySize();
    this.lost = false;
  };

  dispose(): void {
    this.canvas.removeEventListener('webglcontextlost', this.onLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onRestored);
    const gl = this.gl;
    [...this.posBuf, ...this.colBuf, this.randBuf, this.scaleBuf, this.starPosBuf, this.starSeedBuf, this.triBuf].forEach((b) => gl.deleteBuffer(b));
    [...this.pending, this.pP, this.pS, this.pF].forEach((p) => p && gl.deleteProgram(p.prog));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

const smooth01 = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};

/** Stars in a deep slab behind the particles; more of them far away. */
function buildStars(n: number) {
  const r = mulberry32(7);
  const pos = new Float32Array(n * 3);
  const seed = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const depth = 10 + 24 * Math.pow(r(), 0.7);
    const spread = (depth + CAM_Z) * Math.tan(FOV / 2) * 2.6;
    pos[i * 3] = (r() - 0.5) * 2 * spread;
    pos[i * 3 + 1] = (r() - 0.5) * 60;
    pos[i * 3 + 2] = -depth;
    seed[i] = r();
  }
  return { pos, seed };
}

