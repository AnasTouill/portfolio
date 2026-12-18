/** Minimal WebGL helpers: shader programs, buffers and the two matrices the background needs. */

export type GL = WebGLRenderingContext | WebGL2RenderingContext;

export interface Program {
  prog: WebGLProgram;
  attr: Record<string, number>;
  uni: Record<string, WebGLUniformLocation | null>;
}

/** A program the driver is still building. */
export interface Pending {
  prog: WebGLProgram;
  shaders: WebGLShader[];
}

/**
 * Hands a program to the driver without waiting for it. Asking for any status blocks until the
 * compiler is done, so errors are only looked at in finishProgram: drivers that compile in the
 * background can then work on every program at once, with the page still running.
 */
export function startProgram(gl: GL, vs: string, fs: string): Pending {
  const prog = gl.createProgram();
  if (!prog) throw new Error('createProgram failed');
  const shaders = [vs, fs].map((src, i) => {
    const sh = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
    if (!sh) throw new Error('createShader failed');
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    gl.attachShader(prog, sh);
    return sh;
  });
  gl.linkProgram(prog);
  return { prog, shaders };
}

/** True once a program can be finished without blocking (always true where the browser can't tell). */
export function programReady(gl: GL, p: Pending): boolean {
  const ext = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null;
  return !ext || gl.isContextLost() || Boolean(gl.getProgramParameter(p.prog, ext.COMPLETION_STATUS_KHR));
}

/** Checks the link and looks up every active attribute and uniform once. */
export function finishProgram(gl: GL, { prog, shaders }: Pending): Program {
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS) && !gl.isContextLost()) {
    throw new Error(`shader program failed: ${[...shaders.map((s) => gl.getShaderInfoLog(s)), gl.getProgramInfoLog(prog)].filter(Boolean).join(' | ')}`);
  }
  shaders.forEach((s) => gl.deleteShader(s));
  const attr: Record<string, number> = {};
  const uni: Record<string, WebGLUniformLocation | null> = {};
  const na = gl.getProgramParameter(prog, gl.ACTIVE_ATTRIBUTES) as number;
  for (let i = 0; i < na; i++) {
    const a = gl.getActiveAttrib(prog, i);
    if (a) attr[a.name] = gl.getAttribLocation(prog, a.name);
  }
  const nu = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < nu; i++) {
    const u = gl.getActiveUniform(prog, i);
    if (u) uni[u.name] = gl.getUniformLocation(prog, u.name);
  }
  return { prog, attr, uni };
}

export function createBuffer(gl: GL, data: Float32Array): WebGLBuffer {
  const b = gl.createBuffer();
  if (!b) throw new Error('createBuffer failed');
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  return b;
}

/** Points an attribute at a buffer (skipped when the shader optimised the attribute away). */
export function bindAttr(gl: GL, loc: number | undefined, buf: WebGLBuffer, size: number): void {
  if (loc === undefined || loc < 0) return;
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
}

/** Column-major perspective projection (like gl-matrix). */
export function perspective(out: Float32Array, fovy: number, aspect: number, near: number, far: number): Float32Array {
  const f = 1 / Math.tan(fovy / 2);
  const nf = 1 / (near - far);
  out.fill(0);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = 2 * far * near * nf;
  return out;
}

/**
 * Model-view matrix: translate * rotate (Euler XYZ, like three.js) * uniform scale, then the camera's
 * offset (the camera never rotates, so the view matrix is a plain translation).
 */
export function modelView(out: Float32Array, tx: number, ty: number, tz: number, rx: number, ry: number, rz: number, s: number, camX: number, camY: number, camZ: number): Float32Array {
  const a = Math.cos(rx);
  const b = Math.sin(rx);
  const c = Math.cos(ry);
  const d = Math.sin(ry);
  const e = Math.cos(rz);
  const f = Math.sin(rz);
  const ae = a * e;
  const af = a * f;
  const be = b * e;
  const bf = b * f;
  out[0] = c * e * s;
  out[1] = (af + be * d) * s;
  out[2] = (bf - ae * d) * s;
  out[3] = 0;
  out[4] = -c * f * s;
  out[5] = (ae - bf * d) * s;
  out[6] = (be + af * d) * s;
  out[7] = 0;
  out[8] = d * s;
  out[9] = -b * c * s;
  out[10] = a * c * s;
  out[11] = 0;
  out[12] = tx - camX;
  out[13] = ty - camY;
  out[14] = tz - camZ;
  out[15] = 1;
  return out;
}
