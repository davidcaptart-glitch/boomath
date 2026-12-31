// Motor 3D mínimo: solo dibuja cajas (instanciadas), con sol, sombras y texturas
// pixeladas calculadas en el shader. Sin imágenes ni bibliotecas externas.

export const MAT = { plain: 0, noise: 1, grass: 2, planks: 3, stone: 4, glow: 5 };
const STRIDE = 20;

// ---------- Matrices ----------
const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((n) => n / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export function mul4(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
}
export function lookAt(eye, at, up = [0, 1, 0]) {
  const z = norm([eye[0] - at[0], eye[1] - at[1], eye[2] - at[2]]), x = norm(cross(up, z)), y = cross(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
}
export function perspective(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
}
const ortho = (r, n, f) => new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]);
export function transform(m, x, y, z) {
  const w = m[3] * x + m[7] * y + m[11] * z + m[15];
  return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, w];
}

/** Nodo: matriz 3×4 por filas. Rotación en Y, luego X, luego Z. */
export const ROOT = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
export function node(p, x, y, z, { rx = 0, ry = 0, rz = 0, s = 1, sy = s } = {}) {
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sY = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  const m = [
    (cy * cz + sY * sx * sz) * s, (-cy * sz + sY * sx * cz) * sy, sY * cx * s, x,
    cx * sz * s, cx * cz * sy, -sx * s, y,
    (-sY * cz + cy * sx * sz) * s, (sY * sz + cy * sx * cz) * sy, cy * cx * s, z,
  ];
  if (p === ROOT) return m;
  const o = new Array(12);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o[r * 4 + c] = p[r * 4] * m[c] + p[r * 4 + 1] * m[4 + c] + p[r * 4 + 2] * m[8 + c] + (c === 3 ? p[r * 4 + 3] : 0);
  return o;
}

const cache = new Map();
export function rgb(hex) {
  let c = cache.get(hex);
  if (!c) { const n = parseInt(hex.slice(1), 16); c = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; cache.set(hex, c); }
  return c;
}

class Batch {
  constructor(n = 1024) { this.data = new Float32Array(n * STRIDE); this.n = 0; }
  push(m, x, y, z, sx, sy, sz, color, mat, glow, alpha, seed) {
    if ((this.n + 1) * STRIDE > this.data.length) { const d = new Float32Array(this.data.length * 2); d.set(this.data); this.data = d; }
    const d = this.data, c = rgb(color);
    let o = this.n++ * STRIDE;
    for (let r = 0; r < 12; r += 4) {
      d[o++] = m[r] * sx; d[o++] = m[r + 1] * sy; d[o++] = m[r + 2] * sz;
      d[o++] = m[r] * x + m[r + 1] * y + m[r + 2] * z + m[r + 3];
    }
    d[o++] = c[0]; d[o++] = c[1]; d[o++] = c[2]; d[o++] = alpha;
    d[o++] = mat; d[o++] = glow; d[o++] = seed; d[o] = 0;
  }
}

const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 uv;
layout(location=3) in vec4 m0; layout(location=4) in vec4 m1; layout(location=5) in vec4 m2;
layout(location=6) in vec4 col; layout(location=7) in vec4 ext;
uniform mat4 uVP, uLight;
out vec3 vN; out vec2 vUV; out vec4 vCol; flat out vec4 vExt; out vec4 vShadow; out vec3 vW; flat out vec3 vRaw;
void main(){
  vec4 q = vec4(p,1.); vec3 w = vec3(dot(m0,q),dot(m1,q),dot(m2,q));
  vN = normalize(vec3(dot(m0.xyz,n),dot(m1.xyz,n),dot(m2.xyz,n)));
  vUV=uv; vCol=col; vExt=ext; vW=w; vRaw=n;
  vShadow = uLight*vec4(w+vN*.03,1.);
  gl_Position = uVP*vec4(w,1.);
}`;
const FS = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vN; in vec2 vUV; in vec4 vCol; flat in vec4 vExt; in vec4 vShadow; in vec3 vW; flat in vec3 vRaw;
uniform sampler2DShadow uMap; uniform vec3 uSun, uSky, uSoil, uEye; uniform vec2 uFog; uniform float uTexel;
out vec4 o;
float h(vec2 p){ p=fract(p*vec2(.1031,.1130)+vExt.z*.137); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*43.7); }
void main(){
  vec3 c=vCol.rgb; int m=int(vExt.x+.5);
  vec2 g=floor(vUV*8.), f=floor(vUV*16.);
  float face=vRaw.x*3.+vRaw.y*5.+vRaw.z*7.;
  float r=h(g+face+20.);
  if(m==1) c*=.92+.16*r;
  else if(m==2){
    if(vRaw.y<.5 && g.y < 6.-floor(r*2.)) c=uSoil*(.86+.24*r);
    else c*=.94+.12*r;
  } else if(m==3){
    float row=floor(f.y/4.), x=f.x+mod(row,2.)*6.;
    c*=.9+.14*h(vec2(floor(f.x/3.),f.y)+face);
    if(mod(f.y,4.)<1.||(mod(x,12.)<1.)) c*=.68;
    if(f.x<1.||f.x>14.||f.y>14.) c*=.8;
  } else if(m==4){
    c*=.9+.16*r;
    if(f.y>14.||f.x<1.) c*=1.16; else if(f.y<1.||f.x>14.) c*=.76;
  }
  if(m==5||vExt.y>.99){ o=vec4(c*vCol.a,vCol.a); return; }
  float ndl=max(dot(vN,uSun),0.);
  vec3 s=vShadow.xyz/vShadow.w*.5+.5; s.z-=.0016;
  float sh=0.;
  for(int i=0;i<4;i++) sh+=texture(uMap,s+vec3((float(i%2)-.5)*uTexel*1.4,(float(i/2)-.5)*uTexel*1.4,0.));
  sh*=.25; if(s.x<0.||s.x>1.||s.y<0.||s.y>1.) sh=1.;
  vec3 amb=mix(vec3(.46,.44,.52),vec3(.66,.70,.78),vN.y*.5+.5);
  c*=mix(amb+vec3(.62,.58,.48)*ndl*sh,vec3(1.),vExt.y);
  float d=distance(uEye,vW); c=mix(c,uSky,smoothstep(uFog.x,uFog.y,d));
  o=vec4(c*vCol.a,vCol.a);
}`;
const DVS = `#version 300 es
layout(location=0) in vec3 p; layout(location=3) in vec4 m0; layout(location=4) in vec4 m1; layout(location=5) in vec4 m2; uniform mat4 uVP;
void main(){ vec4 q=vec4(p,1.); gl_Position=uVP*vec4(dot(m0,q),dot(m1,q),dot(m2,q),1.); }`;
const DFS = `#version 300 es
precision mediump float; void main(){}`;

export class Scene3D {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('Este navegador no permite gráficos WebGL 2.');
    this.canvas = canvas;
    this.gl = gl;
    this.solid = new Batch();
    this.clear = new Batch(256);
    this.setup();
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => this.setup());
  }

  setup() {
    const { gl } = this;
    this.main = this.program(VS, FS);
    this.depth = this.program(DVS, DFS);
    const faces = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]], v = [];
    for (const n of faces) {
      const u = n[1] ? [1, 0, 0] : [n[2], 0, -n[0]], t = cross(n, u);
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]])
        v.push(...[0, 1, 2].map((i) => (n[i] + u[i] * a + t[i] * b) / 2), ...n, (a + 1) / 2, (b + 1) / 2);
    }
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o); });
    this.inst = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
    for (let i = 0; i < 5; i++) {
      gl.enableVertexAttribArray(3 + i);
      gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, STRIDE * 4, i * 16);
      gl.vertexAttribDivisor(3 + i, 1);
    }
    const size = (this.mapSize = Math.min(innerWidth, innerHeight) < 600 ? 1024 : 2048);
    this.map = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.map);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
    for (const [k, val] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, k, val);
    this.fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.map, 0);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
  }

  program(vs, fs) {
    const { gl } = this, p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    const u = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  }

  begin() { this.solid.n = this.clear.n = 0; }

  /** Caja centrada en (x,y,z) dentro del nodo m. */
  box(m, x, y, z, sx, sy, sz, color, mat = 0, { glow = 0, alpha = 1, seed = 0 } = {}) {
    (alpha < 1 ? this.clear : this.solid).push(m, x, y, z, sx, sy, sz, color, mat, glow, alpha, seed);
  }

  render({ vp, eye, focus, radius, sky, soil, fog }) {
    const { gl } = this;
    if (gl.isContextLost()) return;
    const sun = norm([-0.5, 1, 0.42]);
    const light = mul4(ortho(radius, 1, 60), lookAt([focus[0] + sun[0] * 30, focus[1] + sun[1] * 30, focus[2] + sun[2] * 30], focus));
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);

    const upload = (b) => gl.bufferData(gl.ARRAY_BUFFER, b.data.subarray(0, b.n * STRIDE), gl.DYNAMIC_DRAW);
    upload(this.solid);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, this.mapSize, this.mapSize);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.depth.p);
    gl.uniformMatrix4fv(this.depth.u.uVP, false, light);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, this.solid.n);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    const s = rgb(sky), { p, u } = this.main;
    gl.clearColor(...s, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(p);
    gl.bindTexture(gl.TEXTURE_2D, this.map);
    gl.uniform1i(u.uMap, 0);
    gl.uniformMatrix4fv(u.uVP, false, vp);
    gl.uniformMatrix4fv(u.uLight, false, light);
    gl.uniform3fv(u.uSun, sun);
    gl.uniform3fv(u.uSky, s);
    gl.uniform3fv(u.uSoil, rgb(soil));
    gl.uniform3fv(u.uEye, eye);
    gl.uniform2fv(u.uFog, fog);
    gl.uniform1f(u.uTexel, 1 / this.mapSize);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, this.solid.n);
    if (this.clear.n) {
      upload(this.clear);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, this.clear.n);
      gl.depthMask(true);
    }
  }
}
