/**
 * Picks how much the background may draw on this device, before the first frame. The renderer
 * keeps measuring afterwards and steps down (pixel ratio first, then particle count) if the
 * device can't hold a smooth frame rate.
 */
export interface Quality {
  tier: 0 | 1 | 2 | 3;
  particles: number;
  stars: number;
  /** highest drawing-buffer pixel ratio */
  dprMax: number;
  /** full-screen intro energy: 0 = core, flash and shockwaves; 1 = + god rays; 2 = + nebula */
  fx: 0 | 1 | 2;
  /** noise octaves for the nebula */
  octaves: number;
}

type NavigatorExtras = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };

export function detectQuality(gl: WebGLRenderingContext | WebGL2RenderingContext): Quality {
  const nav = navigator as NavigatorExtras;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = window.devicePixelRatio || 1;
  const cores = nav.hardwareConcurrency || 4;
  const mem = nav.deviceMemory ?? 4;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const small = w < 768 || Math.min(w, h) < 560;

  let renderer = '';
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    renderer = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
  } catch {
    /* some browsers hide it */
  }
  const r = renderer.toLowerCase();

  let tier: Quality['tier'] = 2;
  if (/swiftshader|llvmpipe|software|basic render|microsoft basic/.test(r)) tier = 0;
  else if (/nvidia|geforce|quadro|rtx|gtx|radeon rx|radeon pro|apple m\d/.test(r)) tier = 3;
  else if (/apple gpu/.test(r)) tier = coarse ? 2 : 3; // desktop Safari reports M-series as "Apple GPU"
  else if (/intel|uhd|iris|mali|adreno|powervr|videocore/.test(r)) tier = 1;

  if (coarse && small) tier = Math.min(tier, cores >= 8 && mem >= 6 ? 2 : 1) as Quality['tier'];
  if (cores <= 2 || mem <= 2) tier = Math.min(tier, 1) as Quality['tier'];
  if (nav.connection?.saveData) tier = Math.max(0, tier - 1) as Quality['tier'];

  const table: Omit<Quality, 'tier'>[] = [
    { particles: 4500, stars: 450, dprMax: 1, fx: 0, octaves: 0 },
    { particles: small ? 9000 : 12000, stars: 800, dprMax: small ? 1.5 : 1.25, fx: 1, octaves: 0 },
    { particles: 18000, stars: 1200, dprMax: 1.5, fx: 2, octaves: 3 },
    { particles: 24000, stars: 1500, dprMax: 1.75, fx: 2, octaves: 4 },
  ];
  const q = table[tier];
  return { tier, ...q, dprMax: Math.max(1, Math.min(q.dprMax, dpr)) };
}
