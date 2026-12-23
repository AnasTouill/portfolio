import { useEffect, useRef } from 'react';
import {
  ACESFilmicToneMapping,
  BoxGeometry,
  Color,
  Fog,
  GridHelper,
  InstancedBufferAttribute,
  InstancedMesh,
  type Material,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  RingGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  WebGLRenderer,
} from 'three';
import { prefersReducedMotion } from '../lib/motion';
import { mulberry32 } from '../lib/rng';
import { addTick } from '../lib/ticker';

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

type Animate = (t: number) => void;

function addBuildings(scene: Scene): Animate {
  const geometry = new BoxGeometry(1, 1, 1);
  geometry.translate(0, 0.5, 0);
  geometry.setAttribute('aRand', new InstancedBufferAttribute(new Float32Array(CITY.rand), 1));
  const material = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uTime: { value: 0 } } });
  const mesh = new InstancedMesh(geometry, material, CITY.items.length);
  const o = new Object3D();
  CITY.items.forEach((it, k) => {
    o.position.set(it.x, 0, it.z);
    o.scale.set(0.92, it.h, 0.92);
    o.updateMatrix();
    mesh.setMatrixAt(k, o.matrix);
  });
  scene.add(mesh);
  return (t) => {
    material.uniforms.uTime.value = t;
  };
}

/** Small glowing cars driving along the streets (transport module). */
function addTraffic(scene: Scene): Animate {
  const rng = mulberry32(7);
  const lanes: number[] = [];
  for (let i = 0; i < N; i++) if (isStreet(i)) lanes.push((i - (N - 1) / 2) * STEP);
  const cars = Array.from({ length: 18 }, (_, k) => ({
    lane: lanes[k % lanes.length] + (rng() < 0.5 ? -0.16 : 0.16),
    alongX: k % 2 === 0,
    offset: rng() * 16,
    speed: (0.9 + rng() * 1.2) * (rng() < 0.5 ? -1 : 1),
    warm: rng() < 0.45,
  }));
  const mesh = new InstancedMesh(new SphereGeometry(0.07, 8, 8), new MeshBasicMaterial({ toneMapped: false }), cars.length);
  mesh.frustumCulled = false; // they move, and the whole city is in view anyway
  const c = new Color();
  cars.forEach((car, k) => mesh.setColorAt(k, c.set(car.warm ? '#ffc37a' : '#86efd3')));
  scene.add(mesh);
  const o = new Object3D();
  return (t) => {
    cars.forEach((car, k) => {
      const p = ((((car.offset + t * car.speed) % 16) + 16) % 16) - 8;
      if (car.alongX) o.position.set(p, 0.08, car.lane);
      else o.position.set(car.lane, 0.08, p);
      o.updateMatrix();
      mesh.setMatrixAt(k, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
}

/** A monitored zone: a dot with a ring spreading out from it. */
function addPulse(scene: Scene, { x, z, color, speed = 1, alert = false, top = 0 }: { x: number; z: number; color: string; speed?: number; alert?: boolean; top?: number }): Animate {
  const mat = new MeshBasicMaterial({ color, transparent: true, depthWrite: false, toneMapped: false });
  const ring = new Mesh(new RingGeometry(0.5, 0.58, 48), mat);
  ring.position.set(x, 0.03, z);
  ring.rotation.x = -Math.PI / 2;
  const dot = new Mesh(new SphereGeometry(alert ? 0.12 : 0.08, 12, 12), new MeshBasicMaterial({ color, toneMapped: false }));
  dot.position.set(x, 0.03 + (alert ? top + 0.35 : 0.1), z);
  scene.add(ring, dot);
  return (time) => {
    const t = ((time * speed) % 2) / 2;
    ring.scale.setScalar(0.6 + t * 2.4);
    mat.opacity = (1 - t) * (alert ? 0.95 : 0.65);
  };
}

/** Builds the city inside `host`. It is drawn on the site's shared frame loop, and only while `run(true)`. */
function createCity(host: HTMLElement) {
  const still = prefersReducedMotion();
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.setPixelRatio(Math.min(1.6, Math.max(1, window.devicePixelRatio || 1)));
  const canvas = renderer.domElement;
  canvas.className = 'block';
  host.appendChild(canvas);

  const scene = new Scene();
  scene.fog = new Fog('#070b14', 16, 34);
  const camera = new PerspectiveCamera(38, 1, 0.1, 80);
  const ground = new Mesh(new PlaneGeometry(60, 60), new MeshBasicMaterial({ color: '#060a12' }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.01;
  const grid = new GridHelper(30, 24, '#1d4a58', '#0f1e2a');
  grid.position.y = 0.005;
  scene.add(ground, grid);
  const animate: Animate[] = [
    addBuildings(scene),
    addTraffic(scene),
    addPulse(scene, { x: -2.5, z: -2.5, color: '#5fe3c0' }),
    addPulse(scene, { x: 3.75, z: 1.25, color: '#7aa2ff', speed: 0.8 }),
    addPulse(scene, { x: CITY.alert.x, z: CITY.alert.z, top: CITY.alert.h, color: '#ff5d5d', speed: 1.6, alert: true }),
  ];

  let time = still ? 2 : 0;
  const draw = () => {
    const a = (still ? 0 : time * 0.1) + 0.8;
    camera.position.set(Math.cos(a) * 13.5, 8.6, Math.sin(a) * 13.5);
    camera.lookAt(0, 0.9, 0);
    animate.forEach((fn) => fn(time));
    renderer.render(scene, camera);
  };

  let ready = false;
  let wanted = false;
  let gone = false;
  let off: (() => void) | null = null;
  const update = () => {
    const go = ready && wanted && !still;
    if (go && !off)
      off = addTick((_t, dt) => {
        time += dt;
        draw();
      });
    else if (!go && off) {
      off();
      off = null;
    }
  };

  const fit = () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (ready) draw(); // resizing wipes the canvas
  };
  const ro = new ResizeObserver(fit);
  ro.observe(host);
  fit();

  // the driver builds the shaders in the background; the page keeps running meanwhile
  renderer.compileAsync(scene, camera).then(() => {
    if (gone) return;
    ready = true;
    draw();
    update();
  });

  return {
    run(on: boolean) {
      wanted = on;
      update();
    },
    dispose() {
      gone = true;
      off?.();
      ro.disconnect();
      scene.traverse((n) => {
        if (n instanceof InstancedMesh) n.dispose();
        const m = n as Mesh;
        m.geometry?.dispose();
        (m.material as Material | undefined)?.dispose();
      });
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}

export default function CityScene({ active }: { active: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const city = useRef<ReturnType<typeof createCity> | null>(null);
  useEffect(() => {
    if (!host.current) return;
    try {
      city.current = createCity(host.current);
    } catch {
      return; // no WebGL: the soft glow behind the city stays
    }
    return () => {
      city.current?.dispose();
      city.current = null;
    };
  }, []);
  useEffect(() => city.current?.run(active), [active]);
  return <div ref={host} className="absolute inset-0 overflow-hidden" />;
}
