/**
 * Shaders for the cosmic background. GLSL ES 1.00, so they run on WebGL 1 and 2.
 * The particles, the stars and the full-screen energy pass share one shockwave curve, so the
 * light, the matter and the stars all react to the same wave.
 */

const COMMON = /* glsl */ `
const float PI = 3.14159265;
// radius of the main shockwave (1.0 = half the screen height) t seconds after the detonation
float waveRadius(float t) { return 1.9 * (1.0 - exp(-2.4 * t)); }
`;

const HIGHP_FS = /* glsl */ `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;

/* ------------------------------------------------------------------ particles */

export const PARTICLE_VS = /* glsl */ `
precision highp float;
${COMMON}
attribute vec3 aFrom;
attribute vec3 aTo;
attribute vec3 cFrom;
attribute vec3 cTo;
attribute float aRand;
attribute float aScale;

uniform mat4 uProj;
uniform mat4 uMV;
uniform vec2 uViewport;
uniform float uAspect;
uniform float uTime;
uniform float uMotion;
uniform float uMix;
uniform float uBurst;
uniform float uSize;
uniform float uPixelRatio;
uniform float uMaxSize;
uniform float uOpacity;
uniform float uDensity;
uniform float uEnergy;
uniform vec3 uMouse;
uniform float uMouseStrength;
// intro
uniform float uIntro;
uniform float uAcc;
uniform float uAccAmt;
uniform float uBuild;
uniform float uCollapse;
uniform float uCollapseRate;
uniform float uBang;

varying vec3 vColor;
varying float vAlpha;
varying vec2 vDir;
varying float vLen;
varying float vThick;

const float TRAIL = 0.035; // seconds of motion blur

float h1;
float h2;
float h3;
float gBeam; // set by diskPos: how much the orbit moves toward the camera (-1..1)

float hash(float n) { return fract(sin(n) * 43758.5453123); }
vec2 rot(vec2 v, float a) { float c = cos(a); float s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }

// accretion disk, seen from just above its plane: inner matter orbits faster (Kepler), and the
// collapse spins everything up into the singularity
vec3 diskPos(float acc, float collapse) {
  float r0 = 0.5 + 2.9 * pow(h1, 0.8);
  float ce = collapse * collapse * collapse;
  float r = r0 * (1.0 - 0.22 * uBuild) * (1.0 - ce);
  float th = h2 * 6.2831853 + acc * 0.75 / pow(r0, 1.5) + ce * (5.0 / r0 + 3.0);
  gBeam = cos(th);
  vec3 p = vec3(cos(th) * r, (h3 - 0.5) * 0.12 * r0 * (1.0 - ce), sin(th) * r);
  p.yz = rot(p.yz, 0.3);
  return p;
}

// explosion: impulsive launch from the singularity, overshoot, turbulence and a swirl that unwinds
vec3 bangPos(vec3 target, float tb) {
  float te = clamp((tb - aRand * 0.06) / (1.4 + h2 * 1.4), 0.0, 1.0);
  float e = (1.0 - exp(-4.5 * te)) / 0.98889;
  float over = sin(PI * min(te * 1.6, 1.0)) * (1.0 - te) * (0.25 + h1 * 0.9);
  vec3 p = target * (e + over);
  vec3 turb = vec3(sin(h1 * 40.0 + tb * 2.7), cos(h2 * 37.0 + tb * 2.3), sin(h3 * 29.0 + tb * 1.9));
  p += turb * sin(PI * min(te * 1.2, 1.0)) * (0.18 + 0.12 * length(target));
  p.xz = rot(p.xz, (1.0 - e) * (1.4 + h3 * 1.8));
  return p;
}

vec3 introPos(vec3 target, float acc, float collapse, float tb) {
  return tb >= 0.0 ? bangPos(target, tb) : diskPos(acc, collapse);
}

void main() {
  h1 = hash(aRand * 91.7 + 0.31);
  h2 = hash(aRand * 47.3 + 1.73);
  h3 = hash(aRand * 13.1 + 4.11);

  // staggered morph between the two formations on screen
  float m = clamp((uMix - aRand * 0.35) / 0.65, 0.0, 1.0);
  m = m * m * (3.0 - 2.0 * m);
  vec3 target = mix(aFrom, aTo, m);
  vec3 col = mix(cFrom, cTo, m);
  float burst = sin(m * PI) * uBurst;
  target += normalize(target + vec3(1e-4, 2e-4, 3e-4)) * burst * (0.25 + aRand * 0.6);
  // scroll energy: the cloud breathes outward while the page moves fast
  target *= 1.0 + uEnergy * 0.08 * (0.3 + aRand);

  vec3 pos = target;
  vec3 prev = target;
  float heat = 0.0;
  float vis = 1.0;
  if (uIntro > 0.5) {
    pos = introPos(target, uAcc, uCollapse, uBang);
    float beam = gBeam;
    prev = introPos(target, uAcc - TRAIL, max(uCollapse - TRAIL * uCollapseRate, 0.0), uBang - TRAIL);
    if (uBang >= 0.0) {
      float te = clamp(uBang / (1.0 + h2 * 1.1), 0.0, 1.0);
      heat = (1.0 - te) * (1.0 - te);
      vis = smoothstep(0.0, 0.07, uBang);
      // fewer sparks in the blast: ~40% of the matter stays dark and only fades in as the scene settles
      float h4 = hash(aRand * 71.9 + 2.57);
      vis *= mix(step(0.4, h4), 1.0, smoothstep(2.0 + h4, 3.0 + h4, uBang));
    } else {
      // temperature falls with radius: white-hot, amber, rose, violet, blue at the rim
      float k = smoothstep(0.5, 3.4, 0.5 + 2.9 * pow(h1, 0.8));
      vec3 dc = mix(vec3(1.0, 0.94, 0.82), vec3(1.0, 0.7, 0.42), smoothstep(0.0, 0.25, k));
      dc = mix(dc, vec3(0.98, 0.5, 0.62), smoothstep(0.2, 0.5, k));
      dc = mix(dc, vec3(0.62, 0.52, 1.0), smoothstep(0.45, 0.75, k));
      dc = mix(dc, vec3(0.42, 0.62, 1.0), smoothstep(0.7, 1.0, k));
      // relativistic beaming: the side orbiting toward the camera burns brighter
      col = dc * (1.0 + 0.7 * beam) * (1.3 - 0.55 * k);
      vis = step(h3, 0.42) * uAccAmt * (1.0 - smoothstep(0.86, 1.0, uCollapse));
      heat = 0.15 + 0.85 * uCollapse * uCollapse * uCollapse;
    }
  }

  // thins the cloud evenly, each particle fading on its own as the density moves past it
  vis *= 1.0 - smoothstep(uDensity, uDensity + 0.06, hash(aRand * 57.1 + 3.19) * 0.94);

  if (vis < 0.004) {
    // hidden matter (most of the disk, the thinned blast): a zero-size point costs no fill rate
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vColor = vec3(0.0);
    vAlpha = 0.0;
    vLen = 0.0;
    vThick = 1.0;
    vDir = vec2(1.0, 0.0);
    return;
  }

  // idle drift
  float t = uTime * uMotion;
  vec3 drift = vec3(sin(t * 0.7 + aRand * 31.0), cos(t * 0.55 + aRand * 17.0), sin(t * 0.45 + aRand * 11.0)) * 0.035;
  vec4 mv = uMV * vec4(pos + drift, 1.0);
  vec4 mvPrev = uMV * vec4(prev + drift, 1.0);

  // mouse lens: push particles away from the cursor and light them up
  vec2 d = mv.xy - uMouse.xy;
  float dist = length(d);
  float push = uMouseStrength * (1.0 - smoothstep(0.0, 1.15, dist));
  vec2 shove = d / max(dist, 1e-4) * push * 0.45;
  mv.xy += shove;
  mvPrev.xy += shove;

  vec4 clip = uProj * mv;
  vec4 clipPrev = uProj * mvPrev;

  // the first shockwave shoves matter outward and lights it as it passes
  float wave = 0.0;
  if (uIntro > 0.5 && uBang > 0.0) {
    vec2 q = clip.xy / clip.w * vec2(uAspect, 1.0);
    float rho = length(q);
    float x = (rho - waveRadius(uBang)) / (0.06 + 0.2 * uBang);
    wave = exp(-x * x) * exp(-uBang / 1.1);
    vec2 dir = q / max(rho, 1e-4);
    clip.xy += vec2(dir.x / uAspect, dir.y) * wave * 0.05 * clip.w;
  }
  gl_Position = clip;

  // motion blur: the sprite stretches along the distance travelled in the last TRAIL seconds
  vec2 dpx = (clip.xy / clip.w - clipPrev.xy / max(clipPrev.w, 1e-4)) * 0.5 * uViewport;
  float base = uSize * aScale * uPixelRatio / max(-mv.z, 0.1) * (1.0 + burst * 0.6 + heat * 0.3);
  base = min(base, 40.0 * uPixelRatio); // fill-rate guard for sprites right in front of the camera
  float len = uIntro > 0.5 ? min(length(dpx), 64.0 * uPixelRatio) : 0.0;
  float size = base + len;
  float k = min(1.0, uMaxSize / max(size, 1e-3));
  size *= k;
  gl_PointSize = size;
  vThick = base * k / max(size, 1e-3);
  vLen = len * k / max(size, 1e-3);
  vDir = len > 0.5 ? normalize(dpx) * vec2(1.0, -1.0) : vec2(1.0, 0.0);

  float tw = 0.72 + 0.28 * sin(t * (1.3 + aRand * 2.2) + aRand * 40.0);
  // white-hot at the detonation, cooling through amber to the formation colours
  vec3 hot = mix(vec3(1.0, 0.56, 0.24), vec3(1.0, 0.97, 0.92), smoothstep(0.35, 0.9, heat));
  vec3 c = mix(col, hot, smoothstep(0.03, 0.7, heat));
  vColor = c * (1.0 + push * 0.9 + heat * 1.0 + wave * 1.8);
  // dense white-hot matter overlaps a lot: thin it so the blast stays luminous instead of clipping to white
  vAlpha = uOpacity * tw * vis / (1.0 + vLen * 2.0) * (1.0 - 0.5 * heat);
}
`;

export const PARTICLE_FS = /* glsl */ `
precision mediump float;
varying vec3 vColor;
varying float vAlpha;
varying vec2 vDir;
varying float vLen;
varying float vThick;

void main() {
  vec2 p = gl_PointCoord - 0.5;
  // distance to the motion-blur segment (a plain round sprite when vLen is 0)
  float h = clamp(dot(p, vDir), -0.5 * vLen, 0.5 * vLen);
  float d = length(p - vDir * h) / max(0.5 * vThick, 1e-3);
  if (d > 1.0) discard;
  float glow = pow(1.0 - smoothstep(0.0, 1.0, d), 2.2);
  gl_FragColor = vec4(vColor * (0.55 + glow * 0.9), glow * vAlpha);
}
`;

/* ------------------------------------------------------------------ stars */

export const STAR_VS = /* glsl */ `
precision highp float;
${COMMON}
attribute vec3 aPos;
attribute float aSeed;
uniform mat4 uProj;
uniform vec3 uCam;
uniform vec2 uParallax;
uniform float uScroll;
uniform float uTime;
uniform float uMotion;
uniform float uPixelRatio;
uniform float uAlpha;
uniform float uAspect;
uniform float uIntro;
uniform float uBang;
varying float vA;
varying vec3 vC;

void main() {
  vec3 p = aPos;
  float par = 9.0 / -p.z; // nearer stars drift more: real depth while scrolling
  p.y = mod(p.y + uScroll * par * 2.4 + 30.0, 60.0) - 30.0;
  p.xy += uParallax * par * 0.35;
  vec4 clip = uProj * vec4(p - uCam, 1.0);
  gl_Position = clip;
  float tw = 0.6 + 0.4 * sin(uTime * uMotion * (0.6 + aSeed * 2.0) + aSeed * 60.0);
  float rev = 1.0;
  if (uIntro > 0.5) {
    // the universe appears behind the first shockwave
    float rho = length(clip.xy / clip.w * vec2(uAspect, 1.0));
    rev = step(0.0, uBang) * smoothstep(rho - 0.15, rho, waveRadius(max(uBang, 0.0)));
  }
  gl_PointSize = (1.0 + aSeed * aSeed * 2.2) * uPixelRatio;
  vA = uAlpha * tw * rev * (0.35 + 0.65 * aSeed);
  vC = mix(vec3(0.75, 0.85, 1.0), vec3(0.76, 1.0, 0.92), fract(aSeed * 7.3));
}
`;

export const STAR_FS = /* glsl */ `
precision mediump float;
varying float vA;
varying vec3 vC;
void main() {
  float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
  gl_FragColor = vec4(vC, a * a * vA);
}
`;

/* ------------------------------------------------------------------ full-screen energy (intro only) */

export const FX_VS = /* glsl */ `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

export const FX_FS = /* glsl */ `
${HIGHP_FS}
${COMMON}
uniform float uAspect;
uniform float uT;
uniform float uAccAmt;
uniform float uBuild;
uniform float uCollapse;
uniform float uBang;
uniform float uQ;
uniform float uOct;
varying vec2 vUv;

float hash2(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    if (float(i) >= uOct) break;
    s += a * noise(p);
    p = p * 2.03 + vec2(11.7, 5.3);
    a *= 0.5;
  }
  return s;
}
float ring(float rho, float r, float w) {
  float x = (rho - r) / w;
  return exp(-x * x);
}

void main() {
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) * 2.0;
  float rho = length(p);
  vec3 mint = vec3(0.37, 0.89, 0.75);
  vec3 azure = vec3(0.48, 0.64, 1.0);
  vec3 lilac = vec3(0.69, 0.55, 1.0);
  vec3 amber = vec3(1.0, 0.76, 0.48);
  vec3 col = vec3(0.0);
  float veil = 0.0;

  if (uBang < 0.0) {
    float c = uCollapse;
    float ce = c * c * c;
    veil = 0.6 * uAccAmt;
    // the singularity: a hot point that flickers and brightens as matter falls in
    float flick = 0.86 + 0.14 * sin(uT * 23.0) * sin(uT * 7.3);
    float I = (0.3 + 0.7 * uAccAmt + 3.2 * ce) * flick;
    col += vec3(1.0, 0.95, 0.88) * exp(-rho / (0.016 + 0.03 * uBuild * (1.0 - ce))) * I;
    // gravitational lensing halo and the photon ring: light bent around the singularity
    col += azure * exp(-rho / (0.16 + 0.1 * uBuild)) * 0.15 * uAccAmt * (1.0 - 0.5 * ce);
    col += vec3(1.0, 0.9, 0.76) * ring(rho, 0.06 + 0.035 * uBuild * (1.0 - ce), 0.0045 + 0.004 * (1.0 - ce)) * (0.3 + 0.45 * uBuild) * uAccAmt * (1.0 - ce);
    // the disk's own glow (hot gas between the particles), squashed by the viewing angle
    float dr = length(vec2(p.x, p.y / 0.3)) / max(1.0 - ce, 0.05);
    col += mix(amber, lilac, smoothstep(0.15, 0.9, dr)) * exp(-dr * 2.4) * (0.14 + 0.2 * ce) * uAccAmt;
    // light falling in: a thin, uneven ring converging on the singularity during the collapse
    float ang = atan(p.y, p.x);
    float uneven = 0.55 + 0.45 * sin(ang * 5.0 + uT * 2.1) * sin(ang * 3.0 - uT * 1.3 + 1.7);
    col += mix(mint, vec3(0.9, 1.0, 0.97), c) * ring(rho, 1.5 * (1.0 - pow(c, 1.4)), 0.006 + 0.022 * (1.0 - c)) * smoothstep(0.0, 0.2, c) * 0.36 * uneven;
    // thin lens flare across the core
    col += vec3(0.75, 0.85, 1.0) * exp(-abs(p.y) / 0.004) * exp(-abs(p.x) / (0.08 + 0.55 * ce)) * (0.22 + 1.3 * ce) * uAccAmt;
  } else {
    float t = uBang;
    // flash (bright, but short enough not to blind)
    col += vec3(1.0, 0.98, 0.94) * smoothstep(0.0, 0.07, t) * exp(-t / 0.18) * 0.7;
    // core bloom, white-hot cooling to mint
    col += mix(mint, vec3(1.0, 0.93, 0.82), exp(-t / 0.35)) * exp(-rho / (0.04 + 0.85 * t)) * exp(-t / 0.6) * 1.5;
    // main shockwave with chromatic edges
    float r1 = waveRadius(t);
    float w1 = 0.012 + 0.07 * t;
    float s1 = 0.012 * (1.0 + t);
    col += vec3(ring(rho, r1 - s1, w1), ring(rho, r1, w1), ring(rho, r1 + s1, w1)) * exp(-t / 1.2) * smoothstep(0.0, 0.09, t) * 1.1;
    // second, slower wave
    float t2 = t - 0.11;
    if (t2 > 0.0) col += azure * ring(rho, 1.45 * (1.0 - exp(-1.9 * t2)), 0.02 + 0.09 * t2) * exp(-t2) * 0.6;
    // equatorial wave in the plane of the old disk
    float t3 = t - 0.05;
    if (t3 > 0.0) col += lilac * ring(length(vec2(p.x, p.y / 0.26)), 2.6 * (1.0 - exp(-2.2 * t3)), 0.03 + 0.12 * t3) * exp(-t3 / 0.9) * 0.55;
    // anamorphic streak
    col += vec3(0.7, 0.82, 1.0) * exp(-abs(p.y) / (0.005 + 0.01 * t)) * exp(-abs(p.x) / (0.2 + 3.2 * t)) * exp(-t / 0.45) * smoothstep(0.0, 0.06, t) * 1.4;
    if (uQ > 0.5) {
      // god rays
      float a = atan(p.y, p.x);
      float rays = max(sin(a * 13.0 + 1.3) * sin(a * 7.0 - 0.7 + t * 0.6) * sin(a * 29.0 + 2.1), 0.0);
      col += vec3(1.0, 0.92, 0.8) * pow(rays, 1.5) * exp(-rho / (0.15 + 1.6 * t)) * exp(-t / 0.55) * 0.9;
    }
    if (uQ > 1.5) {
      // cosmic dust thrown out by the blast, fading into the background
      vec2 q = p / (0.3 + 1.5 * (1.0 - exp(-1.5 * t)));
      float m = smoothstep(1.25, 0.1, length(q)) * smoothstep(0.0, 0.2, t) * (1.0 - smoothstep(1.0, 3.6, t));
      if (m > 0.001) {
        float n = fbm(q * 2.4 + vec2(t * 0.12, -t * 0.09));
        float n2 = fbm(q * 4.1 - vec2(t * 0.07, t * 0.11) + 5.2);
        vec3 neb = mix(mint, lilac, smoothstep(0.35, 0.75, n2));
        neb = mix(neb, azure, smoothstep(0.55, 0.85, n));
        neb = mix(neb, amber, exp(-length(q) * 2.2) * exp(-t / 0.7));
        col += neb * pow(n, 2.2) * m * 0.55;
      }
    }
    // the lights come on: the veil lifts as the blast expands
    veil = 0.6 * (1.0 - smoothstep(0.0, 1.5, t));
  }
  // dither so the soft gradients never band
  col += (hash2(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(max(col, 0.0), veil);
}
`;
