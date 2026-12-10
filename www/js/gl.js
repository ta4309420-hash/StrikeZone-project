'use strict';
// ===== Мини-движок WebGL (без библиотек) =====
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
  lookAt(ex, ey, ez, tx, ty, tz) {
    let fx=tx-ex, fy=ty-ey, fz=tz-ez; const fl=Math.hypot(fx,fy,fz)||1; fx/=fl; fy/=fl; fz/=fl;
    let sx=fy*0-fz*1, sy=fz*0-fx*0, sz=fx*1-fy*0; // f x up(0,1,0)
    const sl=Math.hypot(sx,sy,sz)||1; sx/=sl; sy/=sl; sz/=sl;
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
  // нормаль, 4 угла (в единичном кубе -0.5..0.5)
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
  const n = [0,1,0];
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

const R = {
  gl: null, canvas: null, prog: null, U: {}, cube: null, sphere: null,
  fog: [0.62, 0.74, 0.86], fogDist: 120, w: 1, h: 1, scale: 1,
  init(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' }) ||
               canvas.getContext('experimental-webgl');
    if (!gl) throw new Error('WebGL не поддерживается');
    this.gl = gl;
    const vs = `
attribute vec3 aPos; attribute vec3 aNor; attribute vec3 aCol;
uniform mat4 uVP; uniform mat4 uM; uniform vec3 uTint; uniform vec3 uCam; uniform float uFogD; uniform float uEmis;
varying vec3 vCol; varying float vFog;
void main(){
  vec4 wp = uM * vec4(aPos,1.0);
  vec3 n = normalize(mat3(uM) * aNor);
  float l = max(dot(n, normalize(vec3(0.45,0.85,0.30))), 0.0);
  float shade = 0.50 + 0.50*l + 0.06*abs(n.x);
  shade = mix(shade, 1.0, uEmis);
  vCol = aCol * uTint * shade;
  vFog = clamp(length(wp.xyz - uCam) / uFogD, 0.0, 1.0);
  gl_Position = uVP * wp;
}`;
    const fs = `
precision mediump float;
varying vec3 vCol; varying float vFog;
uniform vec3 uFogC; uniform float uAlpha;
void main(){ gl_FragColor = vec4(mix(vCol, uFogC, vFog*vFog), uAlpha); }`;
    const mk = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); return sh; };
    const p = gl.createProgram();
    gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'aPos'); gl.bindAttribLocation(p, 1, 'aNor'); gl.bindAttribLocation(p, 2, 'aCol');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    gl.useProgram(p); this.prog = p;
    for (const n of ['uVP','uM','uTint','uCam','uFogD','uEmis','uFogC','uAlpha']) this.U[n] = gl.getUniformLocation(p, n);
    gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    const ca = []; pushBox(ca, -0.5,-0.5,-0.5, 0.5,0.5,0.5, [1,1,1]);
    this.cube = this.mesh(ca);
    this.sphere = this.mesh(sphereData(8, 12));
  },
  mesh(arr) {
    const gl = this.gl, b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
    return { buf: b, n: arr.length / 9 };
  },
  resize(scale) {
    if (scale) this.scale = scale;
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * this.scale;
    const w = Math.max(2, Math.floor(window.innerWidth * dpr)), h = Math.max(2, Math.floor(window.innerHeight * dpr));
    this.canvas.width = w; this.canvas.height = h; this.w = w; this.h = h;
    this.gl.viewport(0, 0, w, h);
  },
  begin(vp, cam, fogDist) {
    const gl = this.gl;
    gl.clearColor(this.fog[0], this.fog[1], this.fog[2], 1);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(this.U.uVP, false, vp);
    gl.uniform3f(this.U.uCam, cam[0], cam[1], cam[2]);
    gl.uniform1f(this.U.uFogD, fogDist || this.fogDist);
    gl.uniform3f(this.U.uFogC, this.fog[0], this.fog[1], this.fog[2]);
  },
  setVP(vp, cam) { this.gl.uniformMatrix4fv(this.U.uVP, false, vp); this.gl.uniform3f(this.U.uCam, cam[0], cam[1], cam[2]); },
  clearDepth() { this.gl.clear(this.gl.DEPTH_BUFFER_BIT); },
  draw(mesh, M, tint, alpha, emis) {
    const gl = this.gl, U = this.U;
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 36, 12);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 36, 24);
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
  depthMask(v) { this.gl.depthMask(v); }
};
const IDENT = M4.id();
