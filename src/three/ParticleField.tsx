import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { DETONATE, emit, sceneState } from '../lib/sceneState';
import { buildFormations, FORMATION_COUNT, layoutsFor, type Layout } from './formations';
import { PARTICLE_FRAG, PARTICLE_VERT } from './particleShaders';

interface Anchor {
  top: number;
  f: number;
  /** optional per-section overrides: data-x (fraction of half-width), data-y, data-s, data-o */
  x?: number;
  y?: number;
  s?: number;
  o?: number;
}

const num = (v: string | undefined) => (v === undefined || v === '' ? undefined : Number(v));

/** resting camera distance; the big bang starts closer and pulls back to it */
const CAM_Z = 6;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Page sections carry data-formation="n"; their document offsets drive the morph. */
function useAnchors() {
  const anchors = useRef<Anchor[]>([]);
  useEffect(() => {
    const measure = () => {
      anchors.current = Array.from(document.querySelectorAll<HTMLElement>('[data-formation]'))
        .map((el) => ({
          top: el.getBoundingClientRect().top + window.scrollY,
          f: Number(el.dataset.formation) || 0,
          x: num(el.dataset.x),
          y: num(el.dataset.y),
          s: num(el.dataset.s),
          o: num(el.dataset.o),
        }))
        .sort((a, b) => a.top - b.top);
    };
    measure();
    // the body grows as images load: one observer covers that, no polling (each measure forces a layout)
    const ro = new ResizeObserver(measure);
    ro.observe(document.body);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);
  return anchors;
}

/** The next section's formation fades in during the last 75% of a viewport before it reaches mid-screen. */
function formationAt(anchors: Anchor[], scrollY: number, vh: number): { a?: Anchor; b?: Anchor; from: number; to: number; mix: number } {
  if (!anchors.length) return { from: 0, to: 0, mix: 0 };
  const y = scrollY + vh * 0.5;
  let i = 0;
  for (let k = 0; k < anchors.length; k++) if (anchors[k].top <= y) i = k;
  const cur = anchors[i];
  const next = anchors[i + 1];
  if (!next) return { a: cur, b: cur, from: cur.f, to: cur.f, mix: 0 };
  const win = vh * 0.75;
  return { a: cur, b: next, from: cur.f, to: next.f, mix: THREE.MathUtils.clamp((y - (next.top - win)) / win, 0, 1) };
}

/** Section layout: the formation's default, with the section's data-* overrides on top. */
function sectionLayout(base: Layout, anchor: Anchor | undefined, halfW: number, mobile: boolean): Layout {
  if (!anchor) return base;
  if (mobile) return { ...base, o: anchor.o !== undefined ? Math.min(base.o, anchor.o) : base.o };
  return {
    x: anchor.x !== undefined ? anchor.x * halfW : base.x,
    y: anchor.y ?? base.y,
    s: anchor.s ?? base.s,
    o: anchor.o ?? base.o,
  };
}

function Particles({ count }: { count: number }) {
  const { size, camera, gl } = useThree();
  const setDpr = useThree((s) => s.setDpr);
  // auto quality: if the device can't hold ~45 fps after the intro, render at 1x pixel ratio
  const perf = useRef({ t: 0, frames: 0, lowered: false });
  const anchors = useAnchors();
  const group = useRef<THREE.Group>(null);
  const reduced = useMemo(reducedMotion, []);
  const smooth = useRef({ x: 0, y: 0, s: 1, o: 0, px: 0, py: 0, introStart: -1 });

  const geometry = useMemo(() => {
    const f = buildFormations(count);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(f.positions[0], 3));
    for (let k = 0; k < FORMATION_COUNT; k++) {
      geo.setAttribute(`p${k}`, new THREE.BufferAttribute(f.positions[k], 3));
      geo.setAttribute(`c${k}`, new THREE.BufferAttribute(f.colors[k], 3));
    }
    geo.setAttribute('aRand', new THREE.BufferAttribute(f.rand, 1));
    geo.setAttribute('aScale', new THREE.BufferAttribute(f.scale, 1));
    return geo;
  }, [count]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: PARTICLE_VERT,
        fragmentShader: PARTICLE_FRAG,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uFrom: { value: 0 },
          uTo: { value: 0 },
          uMix: { value: 0 },
          uBurst: { value: 0 },
          uIntro: { value: 0 },
          uSize: { value: 30 },
          uPixelRatio: { value: 1 },
          uOpacity: { value: 0 },
          uMotion: { value: reduced ? 0 : 1 },
          uMouse: { value: new THREE.Vector3() },
          uMouseStrength: { value: 0 },
        },
      }),
    [reduced],
  );

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => {
    sceneState.particles = count;
    emit();
  }, [count]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const pf = perf.current;
    if (!pf.lowered && smooth.current.introStart >= 0 && state.clock.elapsedTime - smooth.current.introStart > 5 && !document.hidden && delta < 0.25) {
      pf.t += delta;
      pf.frames += 1;
      if (pf.t > 3) {
        if (pf.frames / pf.t < 45 && gl.getPixelRatio() > 1) {
          setDpr(1);
          pf.lowered = true;
        }
        pf.t = 0;
        pf.frames = 0;
      }
    }
    const u = material.uniforms;
    const sm = smooth.current;
    const clock = state.clock.elapsedTime;

    const { a: anchorA, b: anchorB, from, to, mix } = formationAt(anchors.current, window.scrollY, window.innerHeight);
    u.uFrom.value = from;
    u.uTo.value = to;
    u.uMix.value = mix;
    u.uBurst.value = from === to || reduced ? 0 : 1;
    u.uTime.value = clock;

    if (sceneState.introDone && sm.introStart < 0) sm.introStart = clock;
    // the explosion waits for the detonation of the DOM flash (BigBang.tsx)
    const since = sm.introStart < 0 ? -1 : clock - sm.introStart - (reduced ? 0 : DETONATE);
    const intro = since < 0 ? 0 : Math.min(1, since / (reduced ? 0.01 : 3.2));
    u.uIntro.value = intro;

    const cam = camera as THREE.PerspectiveCamera;
    if (reduced) cam.position.set(0, 0, CAM_Z);
    else {
      // dolly: start inside the blast and pull back as it settles
      const k = Math.min(1, intro / 0.85);
      cam.position.z = 4.2 + (CAM_Z - 4.2) * (1 - (1 - k) ** 3);
      // camera shake right after the detonation
      const shake = since > 0 && since < 0.6 ? 0.06 * (1 - since / 0.6) ** 2 : 0;
      cam.position.x = shake * Math.sin(since * 71) * Math.cos(since * 23);
      cam.position.y = shake * Math.cos(since * 63) * Math.sin(since * 31 + 1);
    }

    const dominant = mix > 0.5 ? to : from;
    if (dominant !== sceneState.formation) {
      sceneState.formation = dominant;
      emit();
    }

    // layouts use the resting distance, so the intro dolly doesn't move the targets
    const halfH = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * CAM_Z;
    const mobile = size.width < 768;
    const halfW = halfH * cam.aspect;
    const L = layoutsFor(mobile, halfW, cam.aspect);
    const e = mix * mix * (3 - 2 * mix);
    const a = sectionLayout(L[from], anchorA, halfW, mobile);
    const b = sectionLayout(L[to], anchorB, halfW, mobile);
    const damp = THREE.MathUtils.damp;
    // during the big bang the cloud stays centred on screen, then glides to its place
    const glide = intro < 0.55 ? 0 : intro < 1 ? 1.6 : 3.5;
    sm.x = damp(sm.x, a.x + (b.x - a.x) * e, glide, dt);
    sm.y = damp(sm.y, a.y + (b.y - a.y) * e, glide, dt);
    sm.s = damp(sm.s, a.s + (b.s - a.s) * e, 3.5, dt);
    sm.o = damp(sm.o, intro < 1 ? Math.max(a.o + (b.o - a.o) * e, 0.95) : a.o + (b.o - a.o) * e, 3, dt);

    const p = sceneState.pointer;
    sm.px = damp(sm.px, p.x, 5, dt);
    sm.py = damp(sm.py, p.y, 5, dt);

    const grp = group.current;
    if (grp) {
      grp.position.set(sm.x, sm.y, 0);
      grp.scale.setScalar(sm.s);
      if (!reduced) grp.rotation.y += dt * 0.05;
      grp.rotation.x = damp(grp.rotation.x, reduced ? 0 : sm.py * 0.16, 3, dt);
      grp.rotation.z = damp(grp.rotation.z, reduced ? 0 : -sm.px * 0.05, 3, dt);
    }

    u.uMouse.value.set(sm.px * halfH * cam.aspect, sm.py * halfH, 0);
    u.uMouseStrength.value = damp(u.uMouseStrength.value, p.active && !reduced ? 1 : 0, 3, dt);
    u.uOpacity.value = sm.o;
    u.uPixelRatio.value = gl.getPixelRatio();
    u.uSize.value = mobile ? 22 : 30;
  });

  return (
    <group ref={group}>
      <points geometry={geometry} material={material} frustumCulled={false} />
    </group>
  );
}

/** Tells the preloader that the first WebGL frame is on screen. */
function ReadySignal() {
  const sent = useRef(false);
  useFrame(() => {
    if (sent.current) return;
    sent.current = true;
    sceneState.ready = true;
    emit();
  });
  return null;
}

export default function ParticleField() {
  const count = useMemo(() => {
    const w = window.innerWidth;
    const cores = navigator.hardwareConcurrency || 4;
    if (w < 768) return 9000;
    if (cores <= 4) return 14000;
    return 22000;
  }, []);

  useEffect(() => {
    const move = (e: PointerEvent) => {
      sceneState.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      sceneState.pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
      sceneState.pointer.active = true;
    };
    const leave = () => {
      sceneState.pointer.active = false;
    };
    const up = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') sceneState.pointer.active = false;
    };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerup', up, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    window.addEventListener('blur', leave);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      document.documentElement.removeEventListener('pointerleave', leave);
      window.removeEventListener('blur', leave);
    };
  }, []);

  return (
    <Canvas
      dpr={[1, 1.5]}
      gl={{ antialias: false, alpha: true, powerPreference: 'high-performance', depth: false, stencil: false }}
      camera={{ position: [0, 0, CAM_Z], fov: 45, near: 0.1, far: 60 }}
      onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
      style={{ pointerEvents: 'none' }}
    >
      <Particles count={count} />
      <ReadySignal />
    </Canvas>
  );
}
