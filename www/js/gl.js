'use strict';
// ===== Мини-движок WebGL: текстуры, тени, небо, без библиотек =====
const M4 = {
  id() { return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]); },
  mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      o[c*4+r] = a[r]*b[c*4] + a[4+r]*b[c*4+1] + a[8+r]*b[c*4+2] + a[12+r]*b[c*4+3];
    }
    return o;
  },
  T(x, y, z) { const o = M4.id(); o[12]=x; o[13]=y; o[14]=z; return o; },
  S(x, y, z) { const o = M4.id(); o[0]=x; o[5]=y; o[10]=z; return o; },
  Rx(a) { const o = M4.id(), c=Math.cos(a), s=Math.sin(a); o[5]=c; o[6]=s; o[9]=-s; o[10]=c; return o; },
  Ry(a) { const o = M4.id(), c=Math.cos(a), s=Math.sin(a); o[0]=c; o[2]=-s; o[8]=s; o[10]=c; return o; },
  Rz(a) { const o = M4.id(), c=Math.cos(a), s=Math.sin(a); o[0]=c; o[1]=s; o[4]=-s; o[5]=c; return o; },
  persp(fovy, asp, n, f) {
    const t = 1/Math.tan(fovy/2), o = new Float32Array(16);
    o[0]=t/asp; o[5]=t; o[10]=(f+n)/(n-f); o[11]=-1; o[14]=2*f*n/(n-f); return o;
  },
  ortho(l, r, b, t, n, f) {
    const o = M4.id(); o[0]=2/(r-l); o[5]=2/(t-b); o[10]=-2/(f-n); o[12]=-(r+l)/(r-l); o[13]=-(t+b)/(t-b); o[14]=-(f+n)/(f-n); return o;
  },
  lookAt(ex, ey, ez, tx, ty, tz) {
    let fx=tx-ex, fy=ty-ey, fz=tz-ez; const fl=Math.hypot(fx,fy,fz)||1; fx/=fl; fy/=fl; fz/=fl;
    let sx=-fz, sy=0, sz=fx; // f x up(0,1,0)
    let sl=Math.hypot(sx,sy,sz); if (sl < 1e-6) { sx = 1; sz = 0; sl = 1; } sx/=sl; sy/=sl; sz/=sl;
    const ux=sy*fz-sz*fy, uy=sz*fx-sx*fz, uz=sx*fy-sy*fx;
    const o = M4.id();
    o[0]=sx; o[4]=sy; o[8]=sz;
    o[1]=ux; o[5]=uy; o[9]=uz;
    o[2]=-fx; o[6]=-fy; o[10]=-fz;
    o[12]=-(sx*ex+sy*ey+sz*ez); o[13]=-(ux*ex+uy*ey+uz*ez); o[14]=(fx*ex+fy*ey+fz*ez);
    return o;
  },
  // родитель * T(off) * Ry * Rx * Rz * S
  part(parent, ox, oy, oz, rx, ry, rz, sx, sy, sz) {
    let m = M4.mul(parent, M4.T(ox, oy, oz));
    if (ry) m = M4.mul(m, M4.Ry(ry));
    if (rx) m = M4.mul(m, M4.Rx(rx));
    if (rz) m = M4.mul(m, M4.Rz(rz));
    return M4.mul(m, M4.S(sx, sy, sz));
  }
};

function hex(c) {
  if (Array.isArray(c)) return c;
  const n = parseInt(c.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

// ---- геометрия ----
const FACES = [
  [[0,1,0],  [[-1,1,-1],[-1,1,1],[1,1,1],[1,1,-1]]],
  [[0,-1,0], [[-1,-1,1],[-1,-1,-1],[1,-1,-1],[1,-1,1]]],
  [[1,0,0],  [[1,-1,-1],[1,1,-1],[1,1,1],[1,-1,1]]],
  [[-1,0,0], [[-1,-1,1],[-1,1,1],[-1,1,-1],[-1,-1,-1]]],
  [[0,0,1],  [[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]],
  [[0,0,-1], [[1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1]]],
];
function pushBox(arr, x0, y0, z0, x1, y1, z1, col, skip) {
  const cx=(x0+x1)/2, cy=(y0+y1)/2, cz=(z0+z1)/2, hx=(x1-x0)/2, hy=(y1-y0)/2, hz=(z1-z0)/2;
  for (let f = 0; f < 6; f++) {
    if (skip && skip[f]) continue;
    const n = FACES[f][0], q = FACES[f][1];
    const idx = [0,1,2, 0,2,3];
    for (let i = 0; i < 6; i++) {
      const p = q[idx[i]];
      arr.push(cx + p[0]*hx, cy + p[1]*hy, cz + p[2]*hz, n[0], n[1], n[2], col[0], col[1], col[2]);
    }
  }
}
function pushQuadTop(arr, x0, z0, x1, z1, y, col) {
  const v = [[x0,z0],[x0,z1],[x1,z1],[x0,z0],[x1,z1],[x1,z0]];
  for (const p of v) arr.push(p[0], y, p[1], 0, 1, 0, col[0], col[1], col[2]);
}
function sphereData(lat, lon) {
  const arr = [];
  const P = (i, j) => {
    const th = i/lat*Math.PI, ph = j/lon*Math.PI*2;
    const x = Math.sin(th)*Math.cos(ph), y = Math.cos(th), z = Math.sin(th)*Math.sin(ph);
    return [x*0.5, y*0.5, z*0.5, x, y, z];
  };
  for (let i = 0; i < lat; i++) for (let j = 0; j < lon; j++) {
    const a=P(i,j), b=P(i+1,j), c=P(i+1,j+1), d=P(i,j+1);
    for (const p of [a,b,c, a,c,d]) arr.push(p[0],p[1],p[2],p[3],p[4],p[5],1,1,1);
  }
  return arr;
}
function cylData(seg) {
  const arr = [];
  for (let i = 0; i < seg; i++) {
    const a0 = i/seg*Math.PI*2, a1 = (i+1)/seg*Math.PI*2;
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    const P = (c, s, y) => [c*0.5, y, s*0.5];
    const q = [[c0,s0,-0.5],[c0,s0,0.5],[c1,s1,0.5],[c1,s1,-0.5]];
    for (const k of [0,1,2, 0,2,3]) { const v = q[k]; const nn = (k === 0 || k === 1) ? [c0,0,s0] : [c1,0,s1];
      arr.push(v[0]*0.5, v[2], v[1]*0.5, nn[0], 0, nn[2], 1, 1, 1); }
    // верх и низ
    arr.push(0, 0.5, 0, 0, 1, 0, 1,1,1, c1*0.5, 0.5, s1*0.5, 0, 1, 0, 1,1,1, c0*0.5, 0.5, s0*0.5, 0, 1, 0, 1,1,1);
    arr.push(0, -0.5, 0, 0, -1, 0, 1,1,1, c0*0.5, -0.5, s0*0.5, 0, -1, 0, 1,1,1, c1*0.5, -0.5, s1*0.5, 0, -1, 0, 1,1,1);
  }
  return arr;
}

const R = {
  gl: null, canvas: null, prog: null, dprog: null, sprog: null, U: {}, DU: {}, SU: {}, cube: null, sphere: null, cyl: null,
  fog: [0.62, 0.74, 0.86], fogDist: 120, w: 1, h: 1, scale: 1,
  env: { sunDir: [0.45, 0.80, 0.38], sunCol: [0.85, 0.78, 0.66], ambSky: [0.5, 0.58, 0.7], ambGnd: [0.34, 0.31, 0.28], skyTop: [0.28, 0.52, 0.86], skyHor: [0.74, 0.84, 0.94] },
  shadow: { on: false, size: 1024, fbo: null, tex: null, vp: null, ok: false, q: 0 },
  dyn: { on: false, size: 1024, fbo: null, tex: null, vp: null, ok: false },
  post: { on: false, fbo: null, ctex: null, dtex: null, w: 0, h: 0, prog: null, U: {}, quad: null, ssao: 0, bloom: 0, rays: 0, fxaa: 0 },
  depthPass: false, spec: 0.05, _sp: -1, lightN: 0,
  texs: {}, macro: null, curTex: null, timeU: 0, aniso: null, msaa: false, hiP: true,
  init(canvas, aa) {
    this.canvas = canvas;
    const opt = { antialias: !!aa, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false };
    const gl = canvas.getContext('webgl', opt) || canvas.getContext('experimental-webgl', opt);
    if (!gl) throw new Error('WebGL не поддерживается');
    this.gl = gl;
    const hp = gl.getShaderPrecisionFormat && gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    this.hiP = !!(hp && hp.precision > 0);
    this.depthExt = gl.getExtension('WEBGL_depth_texture');
    this.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    const FP = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;
    const vs = `
attribute vec3 aPos; attribute vec3 aNor; attribute vec3 aCol;
uniform mat4 uVP; uniform mat4 uM; uniform vec3 uTint;
varying vec3 vCol; varying vec3 vWP; varying vec3 vN;
void main(){
  vec4 wp = uM * vec4(aPos,1.0);
  vWP = wp.xyz; vN = normalize(mat3(uM) * aNor); vCol = aCol * uTint;
  gl_Position = uVP * wp;
}`;
    const fs = FP + `
varying vec3 vCol; varying vec3 vWP; varying vec3 vN;
uniform sampler2D uTex; uniform sampler2D uMacro; uniform sampler2D uShadow; uniform sampler2D uDyn;
uniform float uTexOn; uniform float uTexScale; uniform float uShadowOn; uniform mat4 uShadowVP; uniform float uShadowTex;
uniform float uDynOn; uniform mat4 uDynVP; uniform float uDynTex; uniform float uShQ; uniform float uSpec;
uniform vec3 uCam; uniform float uFogD; uniform vec3 uFogC; uniform float uAlpha; uniform float uEmis;
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uAmbSky; uniform vec3 uAmbGnd; uniform vec3 uSkyTop; uniform vec3 uSkyHor;
uniform vec4 uLP[4]; uniform vec3 uLC[4]; uniform float uLn;
float sh(vec2 uv, float d){ return texture2D(uShadow, uv).r < d ? 0.0 : 1.0; }
float shD(vec2 uv, float d){ return texture2D(uDyn, uv).r < d ? 0.0 : 1.0; }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main(){
  vec3 n = normalize(vN);
  vec3 base = vCol;
  if (uTexOn > 0.5) {
    vec3 an = abs(n);
    vec2 uv = an.y > 0.6 ? vWP.xz : (an.x > an.z ? vWP.zy : vWP.xy);
    base *= texture2D(uTex, uv * uTexScale).rgb * 1.55;
    float m = texture2D(uMacro, vWP.xz * 0.018).r;
    base *= 0.78 + 0.5 * m;
  }
  float ndl = max(dot(n, uSunDir), 0.0);
  float s = 1.0;
  float rot = ign(gl_FragCoord.xy) * 6.2831;
  if (uShadowOn > 0.5 && ndl > 0.0) {
    vec4 sp = uShadowVP * vec4(vWP + n * 0.06, 1.0);
    vec3 pc = sp.xyz / sp.w * 0.5 + 0.5;
    if (pc.x > 0.0 && pc.x < 1.0 && pc.y > 0.0 && pc.y < 1.0 && pc.z < 1.0) {
      float d = pc.z - 0.0012; float e = 1.0 / uShadowTex;
      if (uShQ < 0.5) {
        s = (sh(pc.xy, d) + sh(pc.xy + vec2(e,0.0), d) + sh(pc.xy - vec2(e,0.0), d) + sh(pc.xy + vec2(0.0,e), d) + sh(pc.xy - vec2(0.0,e), d)
           + sh(pc.xy + vec2(e,e), d) + sh(pc.xy - vec2(e,e), d) + sh(pc.xy + vec2(e,-e), d) + sh(pc.xy + vec2(-e,e), d)) / 9.0;
      } else {
        float acc = 0.0;
        for (int i = 0; i < 12; i++) {
          float fi = float(i); float r = sqrt((fi + 0.5) / 12.0) * 2.1 * e; float a = fi * 2.39996 + rot;
          acc += sh(pc.xy + vec2(cos(a), sin(a)) * r, d);
        }
        s = acc / 12.0;
      }
    }
  }
  if (uDynOn > 0.5 && ndl > 0.0) {
    vec4 dp = uDynVP * vec4(vWP + n * 0.05, 1.0);
    vec3 dc = dp.xyz / dp.w * 0.5 + 0.5;
    if (dc.x > 0.0 && dc.x < 1.0 && dc.y > 0.0 && dc.y < 1.0 && dc.z < 1.0) {
      float d = dc.z - 0.0018; float e = 1.0 / uDynTex; float acc = 0.0;
      for (int i = 0; i < 8; i++) {
        float fi = float(i); float r = sqrt((fi + 0.5) / 8.0) * 2.0 * e; float a = fi * 2.39996 + rot;
        acc += shD(dc.xy + vec2(cos(a), sin(a)) * r, d);
      }
      s = min(s, acc / 8.0);
    }
  }
  vec3 amb = mix(uAmbGnd, uAmbSky, n.y * 0.5 + 0.5);
  // подсветка от тени: в тени остаётся небесный свет
  vec3 light = amb + uSunCol * ndl * s;
  float ao = n.y < 0.5 ? 0.74 + 0.26 * clamp(vWP.y / 1.6, 0.0, 1.0) : 1.0;
  // динамические источники света (вспышки выстрелов, взрывы, огонь)
  vec3 dl = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    if (float(i) < uLn) {
      vec3 d = uLP[i].xyz - vWP; float L = length(d);
      float att = clamp(1.0 - L / uLP[i].w, 0.0, 1.0); att *= att;
      dl += uLC[i] * att * (max(dot(n, d / max(L, 0.001)), 0.0) * 0.85 + 0.2);
    }
  }
  light += dl;
  vec3 c = base * light * ao;
  // блики: Blinn-Phong от солнца + отражение неба по Френелю
  if (uSpec > 0.001) {
    vec3 V = normalize(uCam - vWP); vec3 H = normalize(uSunDir + V);
    float sp = pow(max(dot(n, H), 0.0), 56.0) * uSpec * 2.4 * s * step(0.001, ndl);
    float fr = pow(1.0 - max(dot(n, V), 0.0), 4.0) * uSpec;
    vec3 rf = reflect(-V, n);
    vec3 refl = mix(uSkyHor, uSkyTop, clamp(rf.y, 0.0, 1.0)) * (0.55 + 0.45 * s);
    c += uSunCol * sp + refl * fr * 0.7;
    for (int i = 0; i < 4; i++) { if (float(i) < uLn) { vec3 d = uLP[i].xyz - vWP; float L = length(d); float att = clamp(1.0 - L / uLP[i].w, 0.0, 1.0);
      c += uLC[i] * att * att * pow(max(dot(n, normalize(normalize(d) + V)), 0.0), 40.0) * uSpec; } }
  }
  c = c * (1.0 + c / 2.6) / (1.0 + c);
  c = mix(c, base, uEmis);
  float f = clamp(length(vWP - uCam) / uFogD, 0.0, 1.0);
  c = mix(c, uFogC, f * f);
  gl_FragColor = vec4(c, uAlpha);
}`;
    const mk = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); return sh; };
    const link = (v, f) => {
      const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, v)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, f));
      gl.bindAttribLocation(p, 0, 'aPos'); gl.bindAttribLocation(p, 1, 'aNor'); gl.bindAttribLocation(p, 2, 'aCol');
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p;
    };
    this.prog = link(vs, fs);
    const U = (p, names, o) => { for (const n of names) o[n] = gl.getUniformLocation(p, n); };
    U(this.prog, ['uVP','uM','uTint','uCam','uFogD','uEmis','uFogC','uAlpha','uTex','uMacro','uShadow','uTexOn','uTexScale','uShadowOn','uShadowVP','uShadowTex','uSunDir','uSunCol','uAmbSky','uAmbGnd','uDyn','uDynOn','uDynVP','uDynTex','uShQ','uSpec','uSkyTop','uSkyHor','uLn'], this.U);
    this.U.uLP = gl.getUniformLocation(this.prog, 'uLP[0]'); this.U.uLC = gl.getUniformLocation(this.prog, 'uLC[0]');
    this.lpArr = new Float32Array(16); this.lcArr = new Float32Array(12);
    // тени (глубина)
    this.dprog = link(`attribute vec3 aPos; attribute vec3 aNor; attribute vec3 aCol; uniform mat4 uVP; uniform mat4 uM; void main(){ gl_Position = uVP * uM * vec4(aPos,1.0); }`,
      FP + `void main(){ gl_FragColor = vec4(1.0); }`);
    U(this.dprog, ['uVP', 'uM'], this.DU);
    // небо
    this.sprog = link(`attribute vec3 aPos; attribute vec3 aNor; attribute vec3 aCol; uniform mat4 uVP; uniform vec3 uCam; varying vec3 vD;
void main(){ vD = aPos; gl_Position = uVP * vec4(aPos * 600.0 + uCam, 1.0); gl_Position.z = gl_Position.w * 0.9999; }`,
      FP + `varying vec3 vD; uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uSun; uniform vec3 uSunC; uniform float uT;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float nz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
void main(){
  vec3 d = normalize(vD);
  float y = d.y;
  vec3 col = mix(uHor, uTop, pow(clamp(y, 0.0, 1.0), 0.55));
  if (y < 0.0) col = mix(uHor, uHor * 0.8, clamp(-y * 3.0, 0.0, 1.0));
  float sd = max(dot(d, uSun), 0.0);
  col += uSunC * (pow(sd, 700.0) * 3.0 + pow(sd, 16.0) * 0.28);
  if (y > 0.02) {
    vec2 q = d.xz / (y + 0.25) * 1.6 + vec2(uT * 0.01, 0.0);
    float c = nz(q) * 0.55 + nz(q * 2.1) * 0.3 + nz(q * 4.3) * 0.15;
    c = smoothstep(0.52, 0.85, c) * smoothstep(0.02, 0.25, y);
    col = mix(col, vec3(1.0) * (0.85 + 0.15 * sd), c * 0.75);
  }
  gl_FragColor = vec4(col, 1.0);
}`);
    U(this.sprog, ['uVP', 'uCam', 'uTop', 'uHor', 'uSun', 'uSunC', 'uT'], this.SU);
    gl.useProgram(this.prog);
    gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    const ca = []; pushBox(ca, -0.5,-0.5,-0.5, 0.5,0.5,0.5, [1,1,1]);
    this.cube = this.mesh(ca);
    this.sphere = this.mesh(sphereData(10, 14));
    this.cyl = this.mesh(cylData(10));
    this.skySphere = this.mesh(sphereData(12, 18).map((v, i) => v)); // позиции ±0.5 → *2 ниже в шейдере 600
    gl.uniform1i(this.U.uTex, 0); gl.uniform1i(this.U.uMacro, 1); gl.uniform1i(this.U.uShadow, 2); gl.uniform1i(this.U.uDyn, 3);
    this.white = this.makeTex(2, 2, new Uint8Array(16).fill(255), false);
  },
  mesh(arr) {
    const gl = this.gl, b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
    return { buf: b, n: arr.length / 9 };
  },
  freeMesh(m) { if (m && m.buf) this.gl.deleteBuffer(m.buf); },
  makeTex(w, h, data, mip) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (data instanceof Uint8Array) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (mip) {
      gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, gl.getParameter(this.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return t;
  },
  resize(scale) {
    if (scale) this.scale = scale;
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * this.scale;
    const w = Math.max(2, Math.floor(window.innerWidth * dpr)), h = Math.max(2, Math.floor(window.innerHeight * dpr));
    this.canvas.width = w; this.canvas.height = h; this.w = w; this.h = h;
    this.gl.viewport(0, 0, w, h);
    if (this.post.on) this._sizePost();
  },
  // ----- тени -----
  setShadow(on, size, q) {
    this.shadow.q = q || 0;
    const gl = this.gl, S = this.shadow;
    on = on && this.depthExt && this.hiP;
    if (S.fbo && (S.size !== size || !on)) { gl.deleteFramebuffer(S.fbo); gl.deleteTexture(S.tex); S.fbo = S.tex = null; S.ok = false; }
    S.on = !!on; S.size = size;
    if (!on || S.fbo) return;
    S.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, S.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT, size, size, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    S.fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, S.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, S.tex, 0);
    const rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA4, size, size);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { S.on = false; S.fbo = null; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  },
  bakeShadow(groups, cx, cz, half) {
    const gl = this.gl, S = this.shadow; S.ok = false;
    if (!S.on || !S.fbo) return;
    const L = this.env.sunDir, d = 130;
    const view = M4.lookAt(cx + L[0] * d, L[1] * d, cz + L[2] * d, cx, 0, cz);
    S.vp = M4.mul(M4.ortho(-half, half, -half, half, 10, 300), view);
    gl.bindFramebuffer(gl.FRAMEBUFFER, S.fbo); gl.viewport(0, 0, S.size, S.size);
    gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.dprog); gl.uniformMatrix4fv(this.DU.uVP, false, S.vp); gl.uniformMatrix4fv(this.DU.uM, false, IDENT);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2.0, 4.0);
    gl.colorMask(false, false, false, false); gl.disable(gl.BLEND);
    for (const g of groups) { gl.bindBuffer(gl.ARRAY_BUFFER, g.mesh.buf); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 36, 12); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 36, 24); gl.drawArrays(gl.TRIANGLES, 0, g.mesh.n); }
    gl.colorMask(true, true, true, true); gl.enable(gl.BLEND); gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.w, this.h);
    gl.useProgram(this.prog); S.ok = true;
  },
  // ----- динамические тени (персонажи) -----
  setDyn(on, size) {
    const gl = this.gl, D = this.dyn;
    on = on && this.depthExt && this.hiP;
    if (D.fbo && (D.size !== size || !on)) { gl.deleteFramebuffer(D.fbo); gl.deleteTexture(D.tex); D.fbo = D.tex = null; D.ok = false; }
    D.on = !!on; D.size = size;
    if (!on || D.fbo) return;
    D.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, D.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT, size, size, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    D.fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, D.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, D.tex, 0);
    const rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA4, size, size);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { D.on = false; D.fbo = null; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  },
  // начало прохода глубины для динамических теней: центр — позиция камеры, half — радиус области
  beginDyn(cx, cz, half) {
    const gl = this.gl, D = this.dyn; D.ok = false;
    if (!D.on || !D.fbo) return false;
    const L = this.env.sunDir, d = 60;
    const view = M4.lookAt(cx + L[0] * d, L[1] * d, cz + L[2] * d, cx, 0, cz);
    // привязка к сетке текселей — тени не «ползают» при движении
    const tx = view[12], ty = view[13]; // центр сцены в пространстве света: (0,0) после lookAt, поэтому берём мировой центр
    const c0 = view[0] * cx + view[4] * 0 + view[8] * cz + view[12], c1 = view[1] * cx + view[5] * 0 + view[9] * cz + view[13];
    const tex = 2 * half / D.size;
    const l = Math.floor((c0 - half) / tex) * tex, b = Math.floor((c1 - half) / tex) * tex;
    D.vp = M4.mul(M4.ortho(l, l + 2 * half, b, b + 2 * half, 5, 125), view);
    gl.bindFramebuffer(gl.FRAMEBUFFER, D.fbo); gl.viewport(0, 0, D.size, D.size);
    gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.dprog); gl.uniformMatrix4fv(this.DU.uVP, false, D.vp);
    gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3.0);
    gl.colorMask(false, false, false, false); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.enable(gl.CULL_FACE);
    this.depthPass = true; return true;
  },
  endDyn() {
    const gl = this.gl, D = this.dyn;
    this.depthPass = false;
    gl.colorMask(true, true, true, true); gl.enable(gl.BLEND); gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.post.on && this.post.fbo ? this.post.fbo : null); gl.viewport(0, 0, this.w, this.h);
    gl.useProgram(this.prog); D.ok = true;
  },
  // ----- динамические источники света (до 4) -----
  setLights(list) {
    const n = Math.min(4, list.length); this.lightN = n;
    for (let i = 0; i < n; i++) {
      const l = list[i];
      this.lpArr[i * 4] = l.x; this.lpArr[i * 4 + 1] = l.y; this.lpArr[i * 4 + 2] = l.z; this.lpArr[i * 4 + 3] = l.r;
      this.lcArr[i * 3] = l.c[0]; this.lcArr[i * 3 + 1] = l.c[1]; this.lcArr[i * 3 + 2] = l.c[2];
    }
  },
  // ----- пост-обработка: SSAO, bloom, лучи, FXAA, виньетка -----
  setPost(cfg) {
    const gl = this.gl, P = this.post;
    const on = !!(cfg && cfg.post) && !!this.depthExt && this.hiP;
    P.ssao = on ? (cfg.ssao || 0) : 0; P.bloom = on ? (cfg.bloom || 0) : 0; P.rays = on ? (cfg.rays || 0) : 0; P.fxaa = on ? (cfg.fxaa || 0) : 0;
    if (!on) { this._freePost(); P.on = false; return; }
    if (!P.prog) this._mkPostProg();
    P.on = true; this._sizePost();
  },
  _freePost() {
    const gl = this.gl, P = this.post;
    if (P.fbo) { gl.deleteFramebuffer(P.fbo); gl.deleteTexture(P.ctex); gl.deleteTexture(P.dtex); P.fbo = P.ctex = P.dtex = null; P.w = P.h = 0; }
  },
  _sizePost() {
    const gl = this.gl, P = this.post;
    if (!P.on || (P.fbo && P.w === this.w && P.h === this.h)) return;
    this._freePost();
    const w = this.w, h = this.h;
    P.ctex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, P.ctex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    P.dtex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, P.dtex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    P.fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, P.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, P.ctex, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, P.dtex, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (!ok) { this._freePost(); P.on = false; return; }
    P.w = w; P.h = h;
  },
  _mkPostProg() {
    const gl = this.gl, P = this.post;
    const FP = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;
    const vs = `attribute vec3 aPos; attribute vec3 aNor; attribute vec3 aCol; varying vec2 vUV; void main(){ vUV = aPos.xy * 0.5 + 0.5; gl_Position = vec4(aPos.xy, 0.0, 1.0); }`;
    const fs = FP + `
varying vec2 vUV; uniform sampler2D uC; uniform sampler2D uD;
uniform vec2 uPx; uniform vec2 uNF; uniform float uFocal; uniform float uAsp;
uniform float uSSAO; uniform float uBloom; uniform float uRays; uniform float uFxaa; uniform vec2 uSun; uniform float uSunV; uniform vec3 uSunC;
float lin(float d){ return 2.0 * uNF.x * uNF.y / (uNF.y + uNF.x - (2.0 * d - 1.0) * (uNF.y - uNF.x)); }
float luma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
float inside(vec2 p){ return (p.x > 0.0 && p.x < 1.0 && p.y > 0.0 && p.y < 1.0) ? 1.0 : 0.0; }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec3 tx(vec2 uv){ return texture2D(uC, uv).rgb; }
void main(){
  vec2 uv = vUV;
  vec3 col;
  if (uFxaa > 0.5) {
    vec3 nw = tx(uv + vec2(-1.0, -1.0) * uPx), ne = tx(uv + vec2(1.0, -1.0) * uPx), sw = tx(uv + vec2(-1.0, 1.0) * uPx), se = tx(uv + vec2(1.0, 1.0) * uPx), m = tx(uv);
    float lnw = luma(nw), lne = luma(ne), lsw = luma(sw), lse = luma(se), lm = luma(m);
    float lmin = min(lm, min(min(lnw, lne), min(lsw, lse))), lmax = max(lm, max(max(lnw, lne), max(lsw, lse)));
    vec2 dir = vec2(-((lnw + lne) - (lsw + lse)), ((lnw + lsw) - (lne + lse)));
    float dr = max((lnw + lne + lsw + lse) * 0.03125, 0.0078125);
    float rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + dr);
    dir = clamp(dir * rcp, vec2(-6.0), vec2(6.0)) * uPx;
    vec3 a = 0.5 * (tx(uv + dir * (1.0 / 3.0 - 0.5)) + tx(uv + dir * (2.0 / 3.0 - 0.5)));
    vec3 b = a * 0.5 + 0.25 * (tx(uv + dir * -0.5) + tx(uv + dir * 0.5));
    float lb = luma(b);
    col = (lb < lmin || lb > lmax) ? a : b;
  } else col = tx(uv);
  float d0 = texture2D(uD, uv).r;
  float sky = step(0.99995, d0);
  // SSAO
  if (uSSAO > 0.5 && sky < 0.5) {
    float z0 = lin(d0); float rad = 0.8 + z0 * 0.02; float occ = 0.0;
    float rot = ign(gl_FragCoord.xy) * 6.2831;
    vec2 rp = vec2(rad * uFocal / (z0 * uAsp), rad * uFocal / z0) * 0.5;
    for (int i = 0; i < 14; i++) {
      float fi = float(i); float r = (fi + 0.6) / 14.0; float a = fi * 2.39996 + rot;
      vec2 o = vec2(cos(a), sin(a)) * rp * r;
      float z1 = lin(texture2D(uD, uv + o).r);
      float df = z0 - z1;
      occ += (df > 0.05 * (1.0 + z0 * 0.05) ? 1.0 : 0.0) * clamp(rad / max(abs(df) * 2.2, 0.001), 0.0, 1.0) ;
    }
    float ao = 1.0 - clamp(occ / 14.0 * 1.35, 0.0, 0.7);
    // у дальних объектов AO слабее
    ao = mix(ao, 1.0, clamp(z0 / 90.0, 0.0, 0.8));
    col *= ao;
  }
  // bloom
  if (uBloom > 0.5) {
    vec3 acc = vec3(0.0); float rot = ign(gl_FragCoord.xy + 7.0) * 6.2831;
    for (int i = 0; i < 12; i++) {
      float fi = float(i); float r = (fi + 0.5) / 12.0; float a = fi * 2.39996 + rot;
      vec3 sm = tx(uv + vec2(cos(a), sin(a)) * uPx * (3.0 + 16.0 * r));
      acc += max(sm - vec3(0.72), vec3(0.0));
    }
    col += acc / 12.0 * 1.7;
  }
  // лучи солнца
  if (uRays > 0.5 && uSunV > 0.01) {
    vec2 dl = (uSun - uv) * (1.0 / 18.0) * 0.85; vec2 p = uv + dl * ign(gl_FragCoord.xy); float acc = 0.0; float w = 1.0;
    for (int i = 0; i < 18; i++) {
      p += dl; float msk = step(0.99995, texture2D(uD, p).r) * (inside(p));
      acc += msk * w; w *= 0.93;
    }
    col += uSunC * acc / 18.0 * 0.55 * uSunV;
  }
  // цветокоррекция и виньетка
  col = mix(col, col * col * (3.0 - 2.0 * col), 0.22);
  float l = luma(col); col = mix(vec3(l), col, 1.06);
  vec2 q = uv - 0.5; col *= 1.0 - dot(q, q) * 0.55;
  gl_FragColor = vec4(col, 1.0);
}`;
    const mk = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); return sh; };
    const pr = gl.createProgram(); gl.attachShader(pr, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(pr, 0, 'aPos'); gl.bindAttribLocation(pr, 1, 'aNor'); gl.bindAttribLocation(pr, 2, 'aCol');
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    P.prog = pr;
    for (const n of ['uC', 'uD', 'uPx', 'uNF', 'uFocal', 'uAsp', 'uSSAO', 'uBloom', 'uRays', 'uFxaa', 'uSun', 'uSunV', 'uSunC']) P.U[n] = gl.getUniformLocation(pr, n);
    const q = []; for (const p of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]) q.push(p[0], p[1], 0, 0, 0, 1, 1, 1, 1);
    P.quad = this.mesh(q);
  },
  beginPost() {
    const gl = this.gl, P = this.post;
    this._sizePost();
    if (!P.on || !P.fbo) return false;
    gl.bindFramebuffer(gl.FRAMEBUFFER, P.fbo); gl.viewport(0, 0, this.w, this.h);
    return true;
  },
  endPost(VP, eye, near, far, fov, asp) {
    const gl = this.gl, P = this.post, U = P.U, e = this.env;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.w, this.h);
    gl.useProgram(P.prog);
    gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(false);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, P.ctex); gl.uniform1i(U.uC, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, P.dtex); gl.uniform1i(U.uD, 1);
    gl.uniform2f(U.uPx, 1 / this.w, 1 / this.h); gl.uniform2f(U.uNF, near, far); gl.uniform1f(U.uFocal, 1 / Math.tan(fov / 2)); gl.uniform1f(U.uAsp, asp);
    gl.uniform1f(U.uSSAO, P.ssao ? 1 : 0); gl.uniform1f(U.uBloom, P.bloom ? 1 : 0); gl.uniform1f(U.uRays, P.rays ? 1 : 0); gl.uniform1f(U.uFxaa, P.fxaa ? 1 : 0);
    // положение солнца на экране
    const sx = eye[0] + e.sunDir[0] * 500, sy = eye[1] + e.sunDir[1] * 500, sz = eye[2] + e.sunDir[2] * 500;
    const cx = VP[0] * sx + VP[4] * sy + VP[8] * sz + VP[12], cy = VP[1] * sx + VP[5] * sy + VP[9] * sz + VP[13], cw = VP[3] * sx + VP[7] * sy + VP[11] * sz + VP[15];
    let sv = 0, su = 0.5, svv = 0.5;
    if (cw > 0.1) { su = cx / cw * 0.5 + 0.5; svv = cy / cw * 0.5 + 0.5; const ed = Math.max(Math.abs(su - 0.5), Math.abs(svv - 0.5)); sv = Math.max(0, Math.min(1, (1.1 - ed * 1.3))); }
    gl.uniform2f(U.uSun, su, svv); gl.uniform1f(U.uSunV, sv); gl.uniform3f(U.uSunC, e.sunCol[0], e.sunCol[1], e.sunCol[2]);
    gl.bindBuffer(gl.ARRAY_BUFFER, P.quad.buf);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 36, 12); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 36, 24);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    // вернуть состояние основной программы
    gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.enable(gl.BLEND);
    gl.useProgram(this.prog); gl.activeTexture(gl.TEXTURE0);
    gl.clear(gl.DEPTH_BUFFER_BIT);
  },
  // ----- кадр -----
  begin(vp, cam, fogDist, time) {
    const gl = this.gl, U = this.U, e = this.env;
    gl.useProgram(this.prog);
    gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2);
    gl.clearColor(this.fog[0], this.fog[1], this.fog[2], 1);
    gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(U.uVP, false, vp);
    gl.uniform3f(U.uCam, cam[0], cam[1], cam[2]);
    gl.uniform1f(U.uFogD, fogDist || this.fogDist);
    gl.uniform3f(U.uFogC, this.fog[0], this.fog[1], this.fog[2]);
    gl.uniform3f(U.uSunDir, e.sunDir[0], e.sunDir[1], e.sunDir[2]); gl.uniform3f(U.uSunCol, e.sunCol[0], e.sunCol[1], e.sunCol[2]);
    gl.uniform3f(U.uAmbSky, e.ambSky[0], e.ambSky[1], e.ambSky[2]); gl.uniform3f(U.uAmbGnd, e.ambGnd[0], e.ambGnd[1], e.ambGnd[2]);
    gl.uniform3f(U.uSkyTop, e.skyTop[0], e.skyTop[1], e.skyTop[2]); gl.uniform3f(U.uSkyHor, e.skyHor[0], e.skyHor[1], e.skyHor[2]);
    gl.uniform1f(U.uShQ, this.shadow.q || 0);
    this._sp = -1; this.spec = 0.05;
    gl.uniform1f(U.uLn, this.lightN);
    if (this.lightN > 0) { gl.uniform4fv(U.uLP, this.lpArr); gl.uniform3fv(U.uLC, this.lcArr); }
    const Dy = this.dyn, dOn = Dy.on && Dy.ok;
    gl.uniform1f(U.uDynOn, dOn ? 1 : 0); gl.uniform1f(U.uDynTex, Dy.size);
    if (dOn) { gl.uniformMatrix4fv(U.uDynVP, false, Dy.vp); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, Dy.tex); }
    const S = this.shadow, on = S.on && S.ok;
    gl.uniform1f(U.uShadowOn, on ? 1 : 0); gl.uniform1f(U.uShadowTex, S.size);
    if (on) { gl.uniformMatrix4fv(U.uShadowVP, false, S.vp); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, S.tex); }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.macro || this.white);
    gl.activeTexture(gl.TEXTURE0); this.curTex = null; gl.uniform1f(U.uTexOn, 0);
    this.timeU = time || 0;
  },
  drawSky(vp, cam) {
    const gl = this.gl, e = this.env, U = this.SU;
    gl.useProgram(this.sprog);
    gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2);
    gl.uniformMatrix4fv(U.uVP, false, vp); gl.uniform3f(U.uCam, cam[0], cam[1], cam[2]);
    gl.uniform3f(U.uTop, e.skyTop[0], e.skyTop[1], e.skyTop[2]); gl.uniform3f(U.uHor, e.skyHor[0], e.skyHor[1], e.skyHor[2]);
    gl.uniform3f(U.uSun, e.sunDir[0], e.sunDir[1], e.sunDir[2]); gl.uniform3f(U.uSunC, e.sunCol[0], e.sunCol[1], e.sunCol[2]); gl.uniform1f(U.uT, this.timeU);
    gl.disable(gl.CULL_FACE); gl.depthMask(false);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skySphere.buf);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 36, 12); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 36, 24);
    gl.drawArrays(gl.TRIANGLES, 0, this.skySphere.n);
    gl.depthMask(true); gl.enable(gl.CULL_FACE); gl.useProgram(this.prog);
  },
  setVP(vp, cam) { if (this.depthPass) return; this.gl.uniformMatrix4fv(this.U.uVP, false, vp); this.gl.uniform3f(this.U.uCam, cam[0], cam[1], cam[2]); },
  shadowOff() { if (this.depthPass) return; this.gl.uniform1f(this.U.uShadowOn, 0); this.gl.uniform1f(this.U.uDynOn, 0); },
  clearDepth() { this.gl.clear(this.gl.DEPTH_BUFFER_BIT); },
  useTex(tex, scale) {
    const gl = this.gl, U = this.U;
    if (this.depthPass) return;
    if (!tex) { if (this.curTex !== null) { gl.uniform1f(U.uTexOn, 0); this.curTex = null; } return; }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1f(U.uTexOn, 1); gl.uniform1f(U.uTexScale, scale); this.curTex = tex;
  },
  draw(mesh, M, tint, alpha, emis) {
    const gl = this.gl, U = this.U;
    if (this.depthPass) {
      if (alpha !== undefined && alpha < 0.6) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 36, 12); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 36, 24);
      gl.uniformMatrix4fv(this.DU.uM, false, M); gl.drawArrays(gl.TRIANGLES, 0, mesh.n); return;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 36, 12);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 36, 24);
    if (this._sp !== this.spec) { gl.uniform1f(U.uSpec, this.spec); this._sp = this.spec; }
    gl.uniformMatrix4fv(U.uM, false, M);
    gl.uniform3f(U.uTint, tint[0], tint[1], tint[2]);
    gl.uniform1f(U.uAlpha, alpha === undefined ? 1 : alpha);
    gl.uniform1f(U.uEmis, emis || 0);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.n);
  },
  cubeAt(parent, ox, oy, oz, sx, sy, sz, tint, rx, ry, rz, alpha, emis) {
    this.draw(this.cube, M4.part(parent, ox, oy, oz, rx || 0, ry || 0, rz || 0, sx, sy, sz), tint, alpha, emis);
  },
  sphereAt(parent, ox, oy, oz, sx, sy, sz, tint, alpha, emis) {
    this.draw(this.sphere, M4.part(parent, ox, oy, oz, 0, 0, 0, sx, sy, sz), tint, alpha, emis);
  },
  // цилиндр вдоль локальной оси Y (sx,sz — диаметры, sy — длина)
  cylAt(parent, ox, oy, oz, sx, sy, sz, tint, rx, ry, rz, alpha, emis) {
    this.draw(this.cyl, M4.part(parent, ox, oy, oz, rx || 0, ry || 0, rz || 0, sx, sy, sz), tint, alpha, emis);
  },
  depthMask(v) { this.gl.depthMask(v); }
};
const IDENT = M4.id();
