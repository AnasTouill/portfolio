/** GPU morphing between the five formations, with a mouse "lens", idle drift and an intro fly-in. */
export const PARTICLE_VERT = /* glsl */ `
uniform float uTime;
uniform float uFrom;
uniform float uTo;
uniform float uMix;
uniform float uBurst;
uniform float uIntro;
uniform float uSize;
uniform float uPixelRatio;
uniform float uOpacity;
uniform float uMotion;
uniform vec3 uMouse;
uniform float uMouseStrength;

attribute vec3 p0;
attribute vec3 p1;
attribute vec3 p2;
attribute vec3 p3;
attribute vec3 p4;
attribute vec3 c0;
attribute vec3 c1;
attribute vec3 c2;
attribute vec3 c3;
attribute vec3 c4;
attribute float aRand;
attribute float aScale;

varying vec3 vColor;
varying float vAlpha;

float sel(float k, float idx) { return 1.0 - step(0.5, abs(k - idx)); }

vec3 pickP(float idx) {
  return p0 * sel(0.0, idx) + p1 * sel(1.0, idx) + p2 * sel(2.0, idx) + p3 * sel(3.0, idx) + p4 * sel(4.0, idx);
}

vec3 pickC(float idx) {
  return c0 * sel(0.0, idx) + c1 * sel(1.0, idx) + c2 * sel(2.0, idx) + c3 * sel(3.0, idx) + c4 * sel(4.0, idx);
}

void main() {
  // staggered per-particle morph: each particle leaves a little later than the previous one
  float m = clamp((uMix - aRand * 0.35) / 0.65, 0.0, 1.0);
  m = m * m * (3.0 - 2.0 * m);

  vec3 pos = mix(pickP(uFrom), pickP(uTo), m);
  vec3 col = mix(pickC(uFrom), pickC(uTo), m);

  // particles swirl outwards half-way through a morph
  float burst = sin(m * 3.14159265) * uBurst;
  vec3 dir = normalize(pos + vec3(0.0001, 0.0002, 0.0003));
  pos += dir * burst * (0.25 + aRand * 0.6);

  // intro: fly in from a wide halo
  float it = clamp((uIntro - aRand * 0.4) / 0.6, 0.0, 1.0);
  it = 1.0 - pow(1.0 - it, 3.0);
  pos = mix(p4 * 2.6 + dir * 3.0, pos, it);

  // idle drift
  float t = uTime * uMotion;
  pos += vec3(sin(t * 0.7 + aRand * 31.0), cos(t * 0.55 + aRand * 17.0), sin(t * 0.45 + aRand * 11.0)) * 0.035;

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);

  // mouse lens: push particles away from the cursor and light them up
  vec2 d = mv.xy - uMouse.xy;
  float dist = length(d);
  float push = uMouseStrength * (1.0 - smoothstep(0.0, 1.15, dist));
  mv.xy += (d / max(dist, 0.0001)) * push * 0.45;

  gl_Position = projectionMatrix * mv;

  float twinkle = 0.72 + 0.28 * sin(t * (1.3 + aRand * 2.2) + aRand * 40.0);
  gl_PointSize = uSize * aScale * uPixelRatio * (1.0 + burst * 0.6) / max(-mv.z, 0.1);
  vColor = col * (1.0 + push * 0.9);
  vAlpha = uOpacity * twinkle * it;
}
`;

export const PARTICLE_FRAG = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;

void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  if (d > 0.5) discard;
  float core = 1.0 - smoothstep(0.0, 0.5, d);
  float glow = pow(core, 2.2);
  gl_FragColor = vec4(vColor * (0.55 + glow * 0.9), glow * vAlpha);
}
`;
