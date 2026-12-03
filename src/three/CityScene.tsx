import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mulberry32 } from '../lib/rng';

/** Procedural smart city for UrbanTech: lit windows, traffic, monitored zones and one fire alert. */

const VERT = /* glsl */ `
attribute float aRand;
varying vec3 vLocal;
varying vec3 vN;
varying float vRand;
varying float vH;
varying float vFog;
void main() {
  vec4 local = vec4(position, 1.0);
  #ifdef USE_INSTANCING
    vec4 world = modelMatrix * instanceMatrix * local;
    vH = length(instanceMatrix[1].xyz);
  #else
    vec4 world = modelMatrix * local;
    vH = 1.0;
  #endif
  vLocal = position;
  vN = normal;
  vRand = aRand;
  vec4 mv = viewMatrix * world;
  vFog = smoothstep(15.0, 30.0, -mv.z);
  gl_Position = projectionMatrix * mv;
}
`;

const FRAG = /* glsl */ `
uniform float uTime;
varying vec3 vLocal;
varying vec3 vN;
varying float vRand;
varying float vH;
varying float vFog;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  float top = step(0.5, vN.y);
  float bottom = step(0.5, -vN.y);
  float side = 1.0 - top - bottom;
  vec3 base = mix(vec3(0.03, 0.05, 0.09), vec3(0.07, 0.11, 0.18), vLocal.y);
  float u = abs(vN.x) > 0.5 ? vLocal.z : vLocal.x;
  vec2 g = vec2((u + 0.5) * 4.0, vLocal.y * vH * 2.6);
  vec2 id = floor(g);
  vec2 f = fract(g);
  float win = step(0.22, f.x) * step(f.x, 0.78) * step(0.3, f.y) * step(f.y, 0.78);
  float on = step(0.5, hash(id + vRand * 17.0));
  float flick = 0.8 + 0.2 * sin(uTime * 1.7 + vRand * 40.0 + id.y * 1.3);
  vec3 cool = vec3(0.37, 0.89, 0.75);
  vec3 warm = vec3(1.0, 0.76, 0.48);
  vec3 wc = mix(cool, warm, step(0.6, fract(vRand * 9.7)));
  vec3 col = base + side * win * on * wc * 0.95 * flick;
  col *= 0.55 + 0.45 * clamp(vLocal.y * 1.6, 0.0, 1.0);
  col += top * vec3(0.09, 0.2, 0.25);
  col = mix(col, vec3(0.03, 0.045, 0.08), vFog);
  gl_FragColor = vec4(col, 1.0);
}
`;

const STEP = 1.25;
const N = 11;
const isStreet = (i: number) => i % 4 === 3;

/** Deterministic city layout shared by the buildings and the alert marker. */
const CITY = (() => {
  const rng = mulberry32(42);
  const items: { x: number; z: number; h: number }[] = [];
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      if (isStreet(i) || isStreet(j)) continue;
      const x = (i - (N - 1) / 2) * STEP;
      const z = (j - (N - 1) / 2) * STEP;
      const d = Math.hypot(x, z);
      items.push({ x, z, h: 0.4 + rng() * 1.1 + Math.max(0, 3.8 - d * 0.55) * (0.45 + rng()) });
    }
  const rand = items.map(() => rng());
  // fire alert on a mid-height building, away from the very centre
  const alert = items.filter((it) => Math.hypot(it.x, it.z) > 2 && Math.hypot(it.x, it.z) < 4).sort((a, b) => b.h - a.h)[2] ?? items[0];
  return { items, rand, alert };
})();

function Buildings() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const { geometry, material, items } = useMemo(() => {
    const items = CITY.items;
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    geometry.translate(0, 0.5, 0);
    geometry.setAttribute('aRand', new THREE.InstancedBufferAttribute(new Float32Array(CITY.rand), 1));
    const material = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uTime: { value: 0 } } });
    return { geometry, material, items };
  }, []);

  useEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const o = new THREE.Object3D();
    items.forEach((it, k) => {
      o.position.set(it.x, 0, it.z);
      o.scale.set(0.92, it.h, 0.92);
      o.updateMatrix();
      m.setMatrixAt(k, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  }, [items]);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  useFrame((s) => {
    material.uniforms.uTime.value = s.clock.elapsedTime;
  });
  return <instancedMesh ref={mesh} args={[geometry, material, items.length]} />;
}

/** Small glowing cars driving along the streets (transport module). */
function Traffic({ still }: { still: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const cars = useMemo(() => {
    const rng = mulberry32(7);
    const lanes: number[] = [];
    for (let i = 0; i < N; i++) if (isStreet(i)) lanes.push((i - (N - 1) / 2) * STEP);
    return Array.from({ length: 18 }, (_, k) => ({
      lane: lanes[k % lanes.length] + (rng() < 0.5 ? -0.16 : 0.16),
      alongX: k % 2 === 0,
      offset: rng() * 16,
      speed: (0.9 + rng() * 1.2) * (rng() < 0.5 ? -1 : 1),
      warm: rng() < 0.45,
    }));
  }, []);
  useEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const c = new THREE.Color();
    cars.forEach((car, k) => m.setColorAt(k, c.set(car.warm ? '#ffc37a' : '#86efd3')));
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    (m.material as THREE.Material).needsUpdate = true; // recompile with per-instance colours
  }, [cars]);
  const o = useMemo(() => new THREE.Object3D(), []);
  useFrame((s) => {
    const m = mesh.current;
    if (!m) return;
    const t = still ? 2 : s.clock.elapsedTime;
    cars.forEach((car, k) => {
      const p = (((car.offset + t * car.speed) % 16) + 16) % 16 - 8;
      if (car.alongX) o.position.set(p, 0.08, car.lane);
      else o.position.set(car.lane, 0.08, p);
      o.updateMatrix();
      m.setMatrixAt(k, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, cars.length]}>
      <sphereGeometry args={[0.07, 8, 8]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

function Pulse({ x, z, color, speed = 1, alert = false, top = 0 }: { x: number; z: number; color: string; speed?: number; alert?: boolean; top?: number }) {
  const ring = useRef<THREE.Mesh>(null);
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  useFrame((s) => {
    const t = ((s.clock.elapsedTime * speed) % 2) / 2;
    ring.current?.scale.setScalar(0.6 + t * 2.4);
    if (mat.current) mat.current.opacity = (1 - t) * (alert ? 0.95 : 0.65);
  });
  return (
    <group position={[x, 0.03, z]}>
      <mesh ref={ring} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.5, 0.58, 48]} />
        <meshBasicMaterial ref={mat} color={color} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh position={[0, alert ? top + 0.35 : 0.1, 0]}>
        <sphereGeometry args={[alert ? 0.12 : 0.08, 12, 12]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Fixed camera for still renders: orbit angle (rad), height, distance, look-at height. */
export interface CityView {
  a: number;
  h: number;
  d: number;
  y?: number;
}

function Orbit({ still, view }: { still: boolean; view?: CityView }) {
  useFrame(({ camera, clock }) => {
    if (view) {
      camera.position.set(Math.cos(view.a) * view.d, view.h, Math.sin(view.a) * view.d);
      camera.lookAt(0, view.y ?? 0.9, 0);
      return;
    }
    const a = (still ? 0 : clock.elapsedTime * 0.1) + 0.8;
    camera.position.set(Math.cos(a) * 13.5, 8.6, Math.sin(a) * 13.5);
    camera.lookAt(0, 0.9, 0);
  });
  return null;
}

export default function CityScene({ active, view, dpr }: { active: boolean; view?: CityView; dpr?: number }) {
  const still = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  return (
    <Canvas
      frameloop={active ? 'always' : 'never'}
      dpr={dpr ?? [1, 1.6]}
      camera={{ position: [10, 8, 10], fov: 38, near: 0.1, far: 80 }}
      gl={{ antialias: true, alpha: true, preserveDrawingBuffer: !!view }}
    >
      <fog attach="fog" args={['#070b14', 16, 34]} />
      <mesh rotation-x={-Math.PI / 2} position-y={-0.01}>
        <planeGeometry args={[60, 60]} />
        <meshBasicMaterial color="#060a12" />
      </mesh>
      <gridHelper args={[30, 24, '#1d4a58', '#0f1e2a']} position-y={0.005} />
      <Buildings />
      <Traffic still={still} />
      <Pulse x={-2.5} z={-2.5} color="#5fe3c0" />
      <Pulse x={3.75} z={1.25} color="#7aa2ff" speed={0.8} />
      <Pulse x={CITY.alert.x} z={CITY.alert.z} top={CITY.alert.h} color="#ff5d5d" speed={1.6} alert />
      <Orbit still={still} view={view} />
    </Canvas>
  );
}
