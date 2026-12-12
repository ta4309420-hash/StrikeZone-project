'use strict';
// ===== Отрисовка кадра: мир с текстурами/тенями/небом, скелетные модели, вьюмодель =====
let WORLD_GROUPS = [];
const SNOWF = [];
const MENU_BG = [0.05, 0.06, 0.09];
const ENV_MENU = { sunDir: [0.4, 0.7, 0.6], sunCol: [0.9, 0.88, 0.8], ambSky: [0.5, 0.55, 0.62], ambGnd: [0.3, 0.3, 0.34], skyTop: MENU_BG, skyHor: MENU_BG };
const GFX_PRESETS = {
  0: { name: 'Низкое', scale: 0.6, shadow: 0, shSize: 512, shQ: 0, dyn: 0, dynSize: 512, tex: 0, texSize: 128, aa: 0, parts: 0.4, sky: 0, fx: 0, spec: 0, lights: 0, post: 0 },
  1: { name: 'Среднее', scale: 0.8, shadow: 1, shSize: 1024, shQ: 0, dyn: 0, dynSize: 512, tex: 1, texSize: 128, aa: 0, parts: 0.7, sky: 1, fx: 1, spec: 0, lights: 1, post: 0 },
  2: { name: 'Высокое', scale: 1.0, shadow: 1, shSize: 2048, shQ: 1, dyn: 1, dynSize: 1024, tex: 1, texSize: 256, aa: 0, parts: 1, sky: 1, fx: 2, spec: 1, lights: 3, post: 0 },
  3: { name: 'Ультра', scale: 1.1, shadow: 1, shSize: 2048, shQ: 1, dyn: 1, dynSize: 1536, tex: 1, texSize: 256, aa: 0, parts: 1.5, sky: 1, fx: 3, spec: 1, lights: 4, post: 1, ssao: 1, fxaa: 1 },
  5: { name: 'ИМБА', scale: 1.25, shadow: 1, shSize: 4096, shQ: 1, dyn: 1, dynSize: 2048, tex: 1, texSize: 256, aa: 0, parts: 2, sky: 1, fx: 3, spec: 1, lights: 4, post: 1, ssao: 1, bloom: 1, rays: 1, fxaa: 1 }
};
function gfxCfg() {
  const S = SAVE.d.settings, p = GFX_PRESETS[S.q === undefined ? 5 : (S.q === 4 ? 2 : S.q)] || GFX_PRESETS[5];
  const c = Object.assign({}, p);
  if (S.q === 4 || S.custom) { // своё
    c.scale = S.gfx || c.scale; c.shadow = S.shadow === undefined ? c.shadow : S.shadow; c.tex = S.texOn === undefined ? c.tex : S.texOn;
  }
  return c;
}
function applyGfx() {
  const c = gfxCfg(), S = SAVE.d.settings;
  R.resize(c.scale);
  TEX.build(c.texSize);
  R.setShadow(!!c.shadow, c.shSize, c.shQ);
  R.setDyn(!!c.dyn && !!c.shadow, c.dynSize);
  R.setPost(c);
  const cv = R.canvas;
  cv.style.filter = `contrast(${S.contrast || 1.08}) saturate(${S.sat || 0.98})`;
  if (WORLD_GROUPS.length) bakeWorldShadow();
}
function bakeWorldShadow() {
  if (!MAP) return;
  const half = Math.max(MAP.W, MAP.H) * MAP.CS * 0.62;
  R.bakeShadow(WORLD_GROUPS.filter(g => g.mat !== 'water' && g.mat !== 'glass'), MAP.W * MAP.CS / 2, MAP.H * MAP.CS / 2, half);
}
const mixc = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
function applyEnv(th) {
  let e = th.env;
  if (GM.winter) { // зимнее небо и дымка
    e = Object.assign({}, e, { top: mixc(e.top, [0.42, 0.55, 0.78], 0.7), hor: mixc(e.hor, [0.86, 0.9, 0.96], 0.75), sunCol: mixc(e.sunCol, [0.95, 0.95, 1], 0.5),
      ambSky: mixc(e.ambSky, [0.66, 0.72, 0.85], 0.6), ambGnd: mixc(e.ambGnd, [0.5, 0.52, 0.6], 0.5), fog: mixc(e.fog, [0.84, 0.88, 0.94], 0.8), fogDist: e.fogDist * 0.85 });
  }
  const n = Math.hypot(...e.sun);
  R.env = { sunDir: e.sun.map(v => v / n), sunCol: e.sunCol, ambSky: e.ambSky, ambGnd: e.ambGnd, skyTop: e.top, skyHor: e.hor };
  R.fog = e.fog; R.fogDist = e.fogDist;
}
// снег на всех горизонтальных поверхностях + холодный оттенок стен
function winterize(groups) {
  const out = {}, SNOW = [0.94, 0.97, 1.0];
  for (const mat in groups) {
    const a = groups[mat];
    if (mat === 'water' || mat === 'glass' || mat === 'lamp') { out[mat] = a; continue; }
    const keep = out[mat] || (out[mat] = []), snow = out.snow || (out.snow = []);
    for (let i = 0; i + 26 < a.length; i += 27) {
      const ny = (a[i + 4] + a[i + 13] + a[i + 22]) / 3;
      if (ny > 0.7) { for (let k = 0; k < 27; k += 9) snow.push(a[i + k], a[i + k + 1], a[i + k + 2], a[i + k + 3], a[i + k + 4], a[i + k + 5], SNOW[0], SNOW[1], SNOW[2]); }
      else for (let k = 0; k < 27; k++) keep.push(k % 9 >= 6 ? Math.min(1, a[i + k] * (k % 9 === 8 ? 1.04 : 0.96) + 0.03) : a[i + k]);
    }
  }
  return out;
}
function initWorld() {
  for (const g of WORLD_GROUPS) R.freeMesh(g.mesh);
  WORLD_GROUPS = [];
  if (!MAP) return;
  const src = GM.winter ? winterize(MAP.groups) : MAP.groups;
  for (const mat in src) if (src[mat].length) WORLD_GROUPS.push({ mat, mesh: R.mesh(src[mat]) });
  applyEnv(MAP.theme);
  applyGfx();
}
function zoomFactor(p) {
  if (p !== GM.me || GM.zoom <= 0) return 1;
  const w = curW(p); if (!w) return 1;
  const z = ZOOMS[w.type] || [1, 1.8]; return z[GM.zoom] || 1;
}
function viewPlayer() {
  const me = GM.me;
  if (me.alive) return me;
  let t = GM.spec;
  if (!t || !t.alive) { t = GM.players.find(p => p.alive && p.team === me.team) || GM.players.find(p => p.alive) || null; GM.spec = t; }
  return t || me;
}

// ---------- векторные помощники ----------
const lerp = (a, b, t) => a + (b - a) * t;
const tp = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
function seg(parent, a, b, w, col, emis, wb) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dy, dz) || 1e-4;
  const yv = [dx / len, dy / len, dz / len];
  const rf = Math.abs(yv[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
  let xv = [rf[1] * yv[2] - rf[2] * yv[1], rf[2] * yv[0] - rf[0] * yv[2], rf[0] * yv[1] - rf[1] * yv[0]];
  const xl = Math.hypot(xv[0], xv[1], xv[2]); xv = [xv[0] / xl, xv[1] / xl, xv[2] / xl];
  const zv = [xv[1] * yv[2] - xv[2] * yv[1], xv[2] * yv[0] - xv[0] * yv[2], xv[0] * yv[1] - xv[1] * yv[0]];
  const w2 = wb || w;
  const m = new Float32Array([xv[0] * w, xv[1] * w, xv[2] * w, 0, yv[0] * len, yv[1] * len, yv[2] * len, 0, zv[0] * w2, zv[1] * w2, zv[2] * w2, 0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 1]);
  R.draw(R.cyl, M4.mul(parent, m), col, 1, emis || 0);
}
// двухзвенный IK: возвращает локоть/колено
function ik(S, H, l1, l2, pole) {
  let dx = H[0] - S[0], dy = H[1] - S[1], dz = H[2] - S[2], d = Math.hypot(dx, dy, dz);
  const mx = (l1 + l2) * 0.998; if (d > mx) { const k = mx / d; dx *= k; dy *= k; dz *= k; d = mx; H = [S[0] + dx, S[1] + dy, S[2] + dz]; }
  if (d < 0.05) d = 0.05;
  const n = [dx / d, dy / d, dz / d];
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const dp = pole[0] * n[0] + pole[1] * n[1] + pole[2] * n[2];
  let px = pole[0] - n[0] * dp, py = pole[1] - n[1] * dp, pz = pole[2] - n[2] * dp; const pl = Math.hypot(px, py, pz) || 1;
  px /= pl; py /= pl; pz /= pl;
  return { E: [S[0] + n[0] * a + px * h, S[1] + n[1] * a + py * h, S[2] + n[2] * a + pz * h], H };
}
function limb(parent, S, H, l1, l2, pole, w1, w2, c1, c2, endCol, endSize) {
  const r = ik(S, H, l1, l2, pole);
  seg(parent, S, r.E, w1, c1); seg(parent, r.E, r.H, w2, c2);
  R.sphereAt(parent, r.E[0], r.E[1], r.E[2], w1 * 0.92, w1 * 0.92, w1 * 0.92, c1);
  if (endCol) R.cubeAt(M4.mul(parent, M4.T(r.H[0], r.H[1], r.H[2])), 0, 0, 0, endSize[0], endSize[1], endSize[2], endCol);
  return r;
}

// ---------- внешний вид команд ----------
const OUT = {
  CT: { shirt: [0.16, 0.22, 0.34], pants: [0.12, 0.15, 0.22], vest: [0.2, 0.22, 0.26], helmet: [0.1, 0.14, 0.2], boots: [0.06, 0.06, 0.07], glove: [0.08, 0.08, 0.09] },
  T: { shirt: [0.38, 0.34, 0.2], pants: [0.34, 0.3, 0.2], vest: [0.28, 0.24, 0.16], helmet: [0.07, 0.07, 0.07], boots: [0.15, 0.1, 0.07], glove: [0.12, 0.1, 0.08] }
};
const SKIN_TONES = [[0.86, 0.66, 0.52], [0.72, 0.52, 0.38], [0.58, 0.4, 0.3], [0.92, 0.75, 0.62]];
const HOLD = { // точки хвата в локальных координатах оружия (вперёд = -Z)
  pistol: { g: [0, -0.07, 0.06], s: [0.0, -0.08, 0.02] },
  smg: { g: [0, -0.1, 0.07], s: [0, -0.07, -0.2] },
  rifle: { g: [0, -0.1, 0.1], s: [0, -0.05, -0.34] },
  sniper: { g: [0, -0.1, 0.1], s: [0, -0.06, -0.3] },
  shotgun: { g: [0, -0.1, 0.12], s: [0, -0.06, -0.3] },
  lmg: { g: [0, -0.1, 0.13], s: [0, -0.05, -0.34] },
  knife: { g: [0, -0.04, 0.05], s: null }
};
function pstate(p) {
  let s = p._r; if (!s) s = p._r = { c: 0, air: 0, run: 0, lean: 0, id: p.id || 0 };
  const dt = R.dt;
  s.c += ((p.crouch ? 1 : 0) - s.c) * Math.min(1, dt * 12);
  s.air += ((p.onGround === false ? 1 : 0) - s.air) * Math.min(1, dt * 10);
  const sp = Math.hypot(p.vx || 0, p.vz || 0);
  s.run += (Math.min(1, sp / 4.2) - s.run) * Math.min(1, dt * 10);
  return s;
}
function hashN(n) { return ((Math.sin(n * 127.1) * 43758.5453) % 1 + 1) % 1; }

function drawHuman(p, vp) {
  const st = pstate(p), O = OUT[p.team], ct = p.team === 'CT';
  const skin = SKIN_TONES[(p.idx !== undefined ? p.idx : (p.name ? p.name.length : 0)) % SKIN_TONES.length];
  const c = st.c, run = st.run, air = st.air, t = GM.time;
  const k = p.alive ? 0 : Math.min(1, p.deadT * 2.6);
  let base = M4.mul(M4.T(p.x, p.y, p.z), M4.Ry(p.yaw));
  if (!p.alive) {
    base = M4.mul(base, M4.mul(M4.T(0, 0, -0.1 * k), M4.mul(M4.Rx(-k * 1.45), M4.Rz(Math.sin(p.x * 3) * 0.25 * k))));
  } else {
    R.cubeAt(M4.T(p.x, p.y + 0.02, p.z), 0, 0, 0, 0.85, 0.01, 0.85, [0, 0, 0], 0, p.yaw, 0, 0.28, 0);
  }
  const breathe = Math.sin(t * 1.8 + p.x) * 0.006;
  const hipY = (lerp(0.9, 0.6, c) - air * 0.04) + breathe;
  const lean = 0.1 * run + 0.35 * c + (p.plantP > 0 ? 0.25 : 0);
  const ph = p.walk || 0;
  // ноги
  const stride = (0.34 - c * 0.18) * run;
  for (const s of [-1, 1]) {
    const phs = ph + (s > 0 ? 0 : Math.PI), sw = Math.sin(phs), lift = Math.max(0, Math.cos(phs));
    let fz = sw * stride + (c * 0.1), fy = 0.08 + lift * 0.13 * run;
    let fx = s * (0.1 + c * 0.04);
    if (air > 0.1) { fz = lerp(fz, s * 0.1 + 0.05, air); fy = lerp(fy, 0.3 + (s > 0 ? 0.1 : 0), air); }
    if (!p.alive) { fz = s * 0.05 - 0.1; fy = 0.1; }
    const hip = [s * 0.1, hipY, 0];
    limb(base, hip, [fx, fy, fz], 0.44, 0.44, [0, 0.1, 1], 0.13, 0.1, O.pants, O.pants);
    R.cubeAt(base, fx, fy - 0.03, fz + 0.06, 0.11, 0.1, 0.27, O.boots);
  }
  // торс
  const Tm = M4.mul(M4.mul(base, M4.T(0, hipY, 0)), M4.Rx(lean));
  R.cubeAt(Tm, 0, 0.0, 0, 0.34, 0.2, 0.23, O.pants);
  R.cubeAt(Tm, 0, 0.3, 0, 0.37, 0.46, 0.23, O.shirt);
  R.cubeAt(Tm, 0, 0.5, 0.0, 0.43, 0.14, 0.25, mulc(O.shirt, 1.1));
  if (p.armor > 0 || ct) {
    R.cubeAt(Tm, 0, 0.34, 0.025, 0.4, 0.36, 0.27, O.vest);
    R.cubeAt(Tm, 0, 0.34, -0.03, 0.4, 0.36, 0.22, mulc(O.vest, 0.85));
    for (const x of [-0.12, 0, 0.12]) R.cubeAt(Tm, x, 0.19, 0.16, 0.09, 0.1, 0.06, mulc(O.vest, 0.7));
    R.cubeAt(Tm, 0, 0.0, 0.0, 0.37, 0.05, 0.25, [0.1, 0.1, 0.1]);
  }
  if (p.hasBomb) { R.cubeAt(Tm, 0, 0.35, -0.2, 0.3, 0.34, 0.14, [0.28, 0.34, 0.2]); R.cubeAt(Tm, 0.08, 0.5, -0.28, 0.05, 0.04, 0.02, [1, 0.1, 0.1], 0, 0, 0, 1, 1); }
  else R.cubeAt(Tm, 0, 0.3, -0.17, 0.26, 0.3, 0.1, mulc(O.shirt, 0.7));
  // голова
  let pit = p.alive ? p.pitch : 0.3;
  const Hm = M4.mul(M4.mul(Tm, M4.T(0, 0.6, 0.0)), M4.Rx(-pit * 0.7 - lean * 0.8));
  R.cylAt(Hm, 0, -0.02, 0, 0.1, 0.12, 0.1, skin);
  R.sphereAt(Hm, 0, 0.13, 0.01, 0.2, 0.25, 0.23, skin);
  if (ct) {
    R.sphereAt(Hm, 0, 0.17, 0.0, 0.25, 0.22, 0.28, O.helmet);
    R.cubeAt(Hm, 0, 0.12, 0.12, 0.22, 0.06, 0.04, [0.04, 0.05, 0.08], 0, 0, 0, 1, 0);
    R.cubeAt(Hm, 0, 0.12, 0.139, 0.2, 0.04, 0.01, [0.2, 0.55, 0.9], 0, 0, 0, 0.9, 0.5);
    R.cubeAt(Hm, 0.13, 0.12, 0, 0.03, 0.06, 0.12, [0.08, 0.08, 0.1]);
  } else {
    R.sphereAt(Hm, 0, 0.13, 0.0, 0.235, 0.26, 0.255, O.helmet);
    R.cubeAt(Hm, 0, 0.16, 0.115, 0.17, 0.04, 0.03, skin);
    R.cubeAt(Hm, 0, 0.24, 0.0, 0.245, 0.05, 0.26, [0.62, 0.08, 0.08]);
  }
  if (GM.winter) { // новогодняя шапка
    R.cylAt(Hm, 0, 0.26, 0.0, 0.29, 0.06, 0.29, [0.97, 0.97, 1]);
    R.cylAt(Hm, 0.0, 0.34, -0.02, 0.2, 0.12, 0.2, [0.82, 0.1, 0.12]);
    R.cylAt(Hm, 0.0, 0.43, -0.07, 0.13, 0.1, 0.13, [0.82, 0.1, 0.12]);
    R.sphereAt(Hm, 0.0, 0.49, -0.13, 0.085, 0.085, 0.085, [1, 1, 1]);
  }
  // оружие
  const pivot = M4.mul(base, M4.T(0, hipY + 0.5 * Math.cos(lean), 0.5 * Math.sin(lean)));
  let aimP = p.alive ? -p.pitch * 0.85 : 0;
  const ab = M4.mul(pivot, M4.Rx(aimP));
  const SR = [-0.22, 0, 0], SL = [0.22, 0, 0];
  let rh, lh;
  const w = curW(p);
  let drawn = false;
  const dead = !p.alive;
  const slv = O.shirt, gl = O.glove;
  if (dead) {
    limb(pivot, SR, [-0.32, -0.5, 0.1], 0.3, 0.3, [0, 0, -1], 0.1, 0.085, slv, slv, gl, [0.07, 0.09, 0.07]);
    limb(pivot, SL, [0.32, -0.5, 0.1], 0.3, 0.3, [0, 0, -1], 0.1, 0.085, slv, slv, gl, [0.07, 0.09, 0.07]);
  } else if (p.cur === 'gren') {
    const tt = p.throwT > 0 ? 1 - p.throwT / 0.5 : 0;
    const wind = Math.sin(Math.min(1, tt * 2) * Math.PI * 0.5), rel = tt > 0.45 ? (tt - 0.45) / 0.55 : 0;
    rh = [-0.25, lerp(-0.3, 0.45, wind) - rel * 0.7, lerp(0.35, -0.1, wind) + rel * 0.8];
    lh = [0.1, -0.25, 0.3];
    limb(ab, SR, rh, 0.3, 0.3, [-1, -0.3, -0.5], 0.1, 0.085, slv, slv, gl, [0.08, 0.09, 0.09]);
    limb(ab, SL, lh, 0.3, 0.3, [1, -0.3, -0.5], 0.1, 0.085, slv, slv, gl, [0.08, 0.09, 0.09]);
    if (tt < 0.5) { const m = M4.mul(ab, M4.T(rh[0], rh[1] - 0.02, rh[2] + 0.06)); drawGrenModel(m, p.curGren, 1); }
    drawn = true;
  } else if (p.cur === 'c4' || p.plantP > 0) {
    rh = [-0.12, -0.38, 0.38]; lh = [0.12, -0.38, 0.38];
    limb(ab, SR, rh, 0.3, 0.3, [-1, -0.3, -0.5], 0.1, 0.085, slv, slv, gl, [0.08, 0.09, 0.09]);
    limb(ab, SL, lh, 0.3, 0.3, [1, -0.3, -0.5], 0.1, 0.085, slv, slv, gl, [0.08, 0.09, 0.09]);
    R.cubeAt(ab, 0, -0.42, 0.4, 0.2, 0.07, 0.28, [0.28, 0.34, 0.2]);
    R.cubeAt(ab, 0.06, -0.38, 0.45, 0.025, 0.02, 0.025, [1, 0.1, 0.1], 0, 0, 0, 1, 1);
  } else if (w) {
    let kx = 0, kz = 0, kr = 0;
    if (w.type === 'knife') { const q = p.vmKick; kx = -Math.sin(q * 3) * 0.3; kz = q * 0.25; kr = q * 1.2; }
    const sw = p.switchT > 0 ? p.switchT / 0.38 : 0;
    const gb = M4.mul(M4.mul(M4.mul(ab, M4.T(-0.1 + kx, -0.12 - sw * 0.3, 0.3 + kz - p.vmKick * 0.04)), M4.Ry(Math.PI)), M4.Rx(kr));
    const hd = HOLD[w.type] || HOLD.rifle;
    let supT = hd.s;
    let reloadK = 0;
    if (p.reloading) reloadK = Math.sin(Math.min(1, (1 - p.reloadT / w.reload)) * Math.PI);
    rh = tp(gb, hd.g);
    if (supT) { lh = tp(gb, supT); if (reloadK > 0) lh = [lerp(lh[0], 0.0, reloadK), lerp(lh[1], -0.38, reloadK), lerp(lh[2], 0.28, reloadK)]; }
    else lh = [0.22, -0.4, 0.15];
    limb(ab, SR, rh, 0.3, 0.3, [-1, -0.4, -0.3], 0.1, 0.085, slv, slv, gl, [0.075, 0.09, 0.09]);
    limb(ab, SL, lh, 0.3, 0.3, [1, -0.4, -0.3], 0.1, 0.085, slv, slv, gl, [0.075, 0.09, 0.09]);
    drawWeapon(gb, w, skinOf(p, w.id), GM.time, p.muzzleT > 0 && p.alive, { rel: reloadK, kick: p.vmKick, mag: p.reloading ? (1 - p.reloadT / w.reload) : -1 });
  } else {
    rh = [-0.24, -0.4, 0.12]; lh = [0.24, -0.4, 0.12];
    limb(ab, SR, rh, 0.3, 0.3, [-1, -0.3, -0.3], 0.1, 0.085, slv, slv, gl, [0.075, 0.09, 0.09]);
    limb(ab, SL, lh, 0.3, 0.3, [1, -0.3, -0.3], 0.1, 0.085, slv, slv, gl, [0.075, 0.09, 0.09]);
  }
  if (p.alive && vp && p.team === vp.team && p !== vp) {
    R.cubeAt(M4.T(p.x, p.y + hipY + 1.15, p.z), 0, 0, 0, 0.16, 0.16, 0.16, [0.3, 0.7, 1], 0.6, GM.time * 2, 0.6, 0.95, 1);
  }
}
function mulc(c, k) { return [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)]; }

// модели гранат (используется в руке, в полёте и в инвентаре)
function drawGrenModel(m, type, sc) {
  const s = sc || 1;
  switch (type) {
    case 'he':
      R.sphereAt(m, 0, 0, 0, 0.09 * s, 0.11 * s, 0.09 * s, [0.28, 0.34, 0.2]);
      R.cylAt(m, 0, 0.065 * s, 0, 0.04 * s, 0.03 * s, 0.04 * s, [0.6, 0.6, 0.62]);
      R.cubeAt(m, 0.03 * s, 0.07 * s, 0, 0.012 * s, 0.012 * s, 0.07 * s, [0.65, 0.65, 0.68], 0, 0, 0.2);
      break;
    case 'flash':
      R.cylAt(m, 0, 0, 0, 0.065 * s, 0.14 * s, 0.065 * s, [0.55, 0.57, 0.6]);
      R.cylAt(m, 0, 0.07 * s, 0, 0.05 * s, 0.03 * s, 0.05 * s, [0.2, 0.2, 0.22]);
      R.cylAt(m, 0, -0.01 * s, 0, 0.068 * s, 0.02 * s, 0.068 * s, [0.9, 0.85, 0.3]);
      break;
    case 'smoke':
      R.cylAt(m, 0, 0, 0, 0.07 * s, 0.17 * s, 0.07 * s, [0.5, 0.55, 0.58]);
      R.cylAt(m, 0, 0.09 * s, 0, 0.05 * s, 0.03 * s, 0.05 * s, [0.2, 0.2, 0.22]);
      R.cylAt(m, 0, 0.0, 0, 0.074 * s, 0.025 * s, 0.074 * s, [0.3, 0.7, 0.35]);
      break;
    case 'molotov':
      R.cylAt(m, 0, 0, 0, 0.08 * s, 0.17 * s, 0.08 * s, [0.35, 0.5, 0.3], 0, 0, 0, 1, 0.1);
      R.cylAt(m, 0, 0.11 * s, 0, 0.035 * s, 0.07 * s, 0.035 * s, [0.35, 0.5, 0.3]);
      R.cylAt(m, 0, -0.02 * s, 0, 0.074 * s, 0.1 * s, 0.074 * s, [0.9, 0.5, 0.15], 0, 0, 0, 0.8, 0.3);
      R.cubeAt(m, 0, 0.16 * s, 0, 0.03 * s, 0.07 * s, 0.03 * s, [1, 0.6, 0.15], 0, 0, 0, 0.9, 1);
      break;
    case 'decoy':
      R.cylAt(m, 0, 0, 0, 0.065 * s, 0.14 * s, 0.065 * s, [0.12, 0.12, 0.13]);
      R.cylAt(m, 0, 0.075 * s, 0, 0.05 * s, 0.03 * s, 0.05 * s, [0.5, 0.5, 0.52]);
      R.cylAt(m, 0, 0.0, 0, 0.068 * s, 0.02 * s, 0.068 * s, [0.8, 0.2, 0.15]);
      break;
    default:
      R.sphereAt(m, 0, 0, 0, 0.1 * s, 0.1 * s, 0.1 * s, hex(GREN[type] ? GREN[type].color : '#888888'));
  }
}

// ---------- вид от первого лица ----------
function drawViewmodel(p, proj) {
  R.clearDepth();
  R.setVP(proj, [0, 0, 0]); R.shadowOff(); R.useTex(null);
  const st = pstate(p), w = curW(p), skin = w ? skinOf(p, w.id) : null, t = GM.time, O = OUT[p.team];
  const sp = Math.hypot(p.vx || 0, p.vz || 0);
  const mv = Math.min(1, sp / 4.5) * (p.onGround === false ? 0.15 : 1);
  const sprint = st.run > 0.85 && !p.crouch && !GM.zoom && !p.reloading ? 1 : 0;
  const vm = p._vm || (p._vm = { sx: 0, sy: 0, land: 0, vy: 0, spr: 0 });
  vm.spr += (sprint - vm.spr) * Math.min(1, R.dt * 8);
  if (p.landT > 0) vm.land = Math.max(vm.land, p.landT);
  vm.land = Math.max(0, vm.land - R.dt * 3.5);
  vm.sx += ((p.swayX || 0) - vm.sx) * Math.min(1, R.dt * 14); vm.sy += ((p.swayY || 0) - vm.sy) * Math.min(1, R.dt * 14);
  const bobx = Math.cos(p.walk) * 0.012 * mv * (1 + vm.spr), boby = Math.abs(Math.sin(p.walk)) * 0.016 * mv * (1 + vm.spr);
  const idle = Math.sin(t * 1.4) * 0.0025, idleX = Math.cos(t * 0.9) * 0.0015;
  const scopeK = GM.zoom > 0 ? 1 : 0;
  let ox = 0.15 + bobx + idleX - vm.sx * 0.02, oy = -0.15 + boby + idle - st.c * 0.012 - vm.land * 0.05 + vm.sy * 0.02 - Math.max(-0.03, Math.min(0.03, (p.vy || 0) * 0.004)), oz = -0.28, rx = 0, rz = 0, ry = 0;
  if (vm.spr > 0) { ox -= 0.03 * vm.spr; oy -= 0.05 * vm.spr; rx -= 0.35 * vm.spr; ry += 0.55 * vm.spr; rz += 0.2 * vm.spr; }
  const sw = p.switchT > 0 ? p.switchT / 0.38 : 0; oy -= sw * 0.34; rx -= sw * 0.7; rz += sw * 0.3;
  oz += p.vmKick * 0.05; rx += p.vmKick * 0.06; oy += p.vmKick * 0.004;
  const handL = [-0.1, -0.42, -0.1]; // плечи в пространстве камеры (за экраном)
  const SR = [0.36, -0.42, 0.12], SL = [-0.3, -0.42, 0.12];
  const slv = mulc(O.shirt, 1.7), gl = [0.16, 0.16, 0.17];
  // ---- гранаты ----
  if (p.cur === 'gren') {
    const tt = p.throwT > 0 ? 1 - p.throwT / 0.5 : 0;
    const wind = Math.sin(Math.min(1, tt * 2) * Math.PI * 0.5), rel = tt > 0.4 ? (tt - 0.4) / 0.6 : 0;
    const pin = sw === 0 && tt === 0 ? Math.max(0, Math.sin(t * 0.0)) : 0;
    const hp = [0.15 + bobx - wind * 0.0, -0.17 + boby - sw * 0.3 + wind * 0.14 - rel * 0.34, -0.32 + wind * 0.12 - rel * 0.34];
    const hand = [hp[0], hp[1], hp[2]];
    limb(IDENT, SR, hand, 0.4, 0.4, [1, -0.5, 0.2], 0.09, 0.078, slv, mulc(slv, 1.15), gl, [0.08, 0.085, 0.1]);
    const lhand = [-0.12 - wind * 0.1 + rel * 0.15, -0.22 - (tt > 0.05 ? 0.1 : 0), -0.3];
    limb(IDENT, SL, lhand, 0.4, 0.4, [-1, -0.5, 0.2], 0.09, 0.078, slv, mulc(slv, 1.15), gl, [0.08, 0.085, 0.1]);
    if (tt < 0.6) drawGrenModel(M4.mul(M4.T(hand[0], hand[1] + 0.07, hand[2] - 0.01), M4.Rx(0.3)), p.curGren, 1.15);
    return;
  }
  if (p.cur === 'c4') {
    const k = p.plantP > 0 ? 1 : 0;
    const base = M4.T(0.02, -0.18 - sw * 0.3 - k * 0.04, -0.34);
    R.cubeAt(base, 0, 0, 0, 0.2, 0.06, 0.28, [0.28, 0.34, 0.2]);
    R.cubeAt(base, 0, 0.034, -0.05, 0.12, 0.012, 0.07, [0.05, 0.05, 0.05]);
    R.cubeAt(base, 0.04, 0.04, 0.08, 0.02, 0.02, 0.02, [1, 0.1, 0.1], 0, 0, 0, 1, 1);
    for (let i = 0; i < 3; i++) R.cubeAt(base, -0.05 + i * 0.05, 0.04, 0.0, 0.02, 0.012, 0.02, [0.2, 0.9, 0.3], 0, 0, 0, 1, 0.8);
    limb(IDENT, SR, [0.1 + Math.sin(t * 20) * 0.003 * k, -0.18 - k * 0.04, -0.3 + (k ? Math.sin(t * 16) * 0.015 : 0)], 0.4, 0.4, [1, -0.5, 0.2], 0.09, 0.078, slv, mulc(slv, 1.15), gl, [0.08, 0.085, 0.1]);
    limb(IDENT, SL, [-0.1, -0.18, -0.3], 0.4, 0.4, [-1, -0.5, 0.2], 0.09, 0.078, slv, mulc(slv, 1.15), gl, [0.08, 0.085, 0.1]);
    return;
  }
  if (!w) return;
  const hideBody = scopeK && w.scope;
  if (hideBody) return;
  // ---- перезарядка ----
  let magOff = 0, magAlpha = 1, handToMag = 0, ph = -1;
  if (p.reloading) {
    ph = Math.min(1, 1 - p.reloadT / w.reload);
    const dip = Math.sin(Math.min(1, ph / 0.2) * Math.PI * 0.5) * (ph > 0.8 ? 1 - (ph - 0.8) / 0.2 : 1);
    oy -= dip * 0.07; rx += dip * 0.28; rz += dip * 0.22; ry -= dip * 0.15; ox -= dip * 0.03;
    if (ph < 0.3) { handToMag = ph / 0.3; magOff = -ph / 0.3 * 0.05; }
    else if (ph < 0.45) { handToMag = 1; magOff = -0.05 - (ph - 0.3) / 0.15 * 0.35; magAlpha = 1 - (ph - 0.3) / 0.15; }
    else if (ph < 0.78) { handToMag = 1; magOff = -0.4 + (ph - 0.45) / 0.33 * 0.4; magAlpha = Math.min(1, (ph - 0.45) / 0.08); }
    else { handToMag = 1 - (ph - 0.78) / 0.22; }
    if (ph > 0.8 && ph < 0.9) rx += Math.sin((ph - 0.8) / 0.1 * Math.PI) * 0.12;
  }
  if (p.inspT > 0) {
    p.inspT -= R.dt; if (p.vmKick > 0.05 || p.reloading || p.switchT > 0 || sprint) p.inspT = 0;
    const k = 1 - Math.max(0, p.inspT) / 2.4, a = Math.sin(Math.min(1, k) * Math.PI), wv = Math.sin(k * Math.PI * 2);
    ox -= 0.1 * a; oy += 0.035 * a; oz += 0.04 * a; ry += a * 0.7 + wv * 0.6; rz += wv * 0.7 * a; rx += a * 0.3 + Math.sin(k * Math.PI * 4) * 0.12 * a;
  }
  let base = M4.mul(M4.mul(M4.mul(M4.T(ox, oy, oz), M4.Ry(ry)), M4.Rx(rx)), M4.Rz(rz));
  if (w.type === 'knife') {
    const q = p.vmKick, a = Math.sin(q * Math.PI);
    base = M4.mul(base, M4.mul(M4.mul(M4.T(-q * 0.1, 0, -a * 0.12), M4.Rz(-q * 1.1)), M4.Rx(q * 0.7)));
  }
  drawWeapon(base, w, skin, t, p.muzzleT > 0.02, { kick: p.vmKick, mag: ph, magOff, magAlpha, bolt: w.type === 'sniper' || w.type === 'shotgun' ? p.vmKick : 0 });
  // руки
  const hd = HOLD[w.type] || HOLD.rifle;
  const rh = tp(base, [hd.g[0] + 0.0, hd.g[1] - 0.005, hd.g[2]]);
  limb(IDENT, SR, rh, 0.45, 0.45, [1, -0.6, 0.2], 0.09, 0.075, slv, mulc(slv, 1.15), gl, [0.075, 0.085, 0.11]);
  if (hd.s) {
    let lh = tp(base, [hd.s[0], hd.s[1] - 0.01, hd.s[2]]);
    if (handToMag > 0) {
      const magP = tp(base, [0, -0.2 + magOff * 1.0, 0.05]);
      lh = [lerp(lh[0], magP[0] - 0.02, handToMag), lerp(lh[1], magP[1], handToMag), lerp(lh[2], magP[2], handToMag)];
    }
    limb(IDENT, SL, lh, 0.45, 0.45, [-1, -0.6, 0.2], 0.09, 0.075, slv, mulc(slv, 1.15), gl, [0.08, 0.085, 0.11]);
  } else {
    limb(IDENT, SL, [-0.2, -0.3, -0.2], 0.45, 0.45, [-1, -0.6, 0.2], 0.09, 0.075, slv, mulc(slv, 1.15), gl, [0.08, 0.085, 0.11]);
  }
}

// ---------- эффекты мира ----------
function fireTongues(f, k) {
  const n = Math.round(14 * (R.fxLevel > 1 ? 1.4 : 1));
  for (let i = 0; i < n; i++) {
    const a = hashN(i * 3.1 + f.id) * 6.283, rr = Math.sqrt(hashN(i * 7.7 + f.id)) * f.r * 0.9;
    const x = f.x + Math.cos(a) * rr, z = f.z + Math.sin(a) * rr;
    const fl = 0.6 + 0.4 * Math.sin(GM.time * (9 + i % 5) + i);
    const h = (0.5 + hashN(i + 9 + f.id) * 0.9) * fl * k;
    R.sphereAt(M4.T(x, f.y + h * 0.4, z), 0, 0, 0, 0.5 * k, h * 1.1, 0.5 * k, [1, 0.35 + 0.4 * fl, 0.05], 0.55, 1);
    R.sphereAt(M4.T(x, f.y + h * 0.3, z), 0, 0, 0, 0.26 * k, h * 0.7, 0.26 * k, [1, 0.85, 0.35], 0.7, 1);
  }
  R.cubeAt(M4.T(f.x, f.y + 0.02, f.z), 0, 0, 0, f.r * 2.1, 0.01, f.r * 2.1, [0.04, 0.03, 0.02], 0, 0, 0, 0.5 * k, 0);
}
function drawWorldFx() {
  for (const g of GM.grens) {
    const m = M4.mul(M4.T(g.x, g.y + 0.06, g.z), M4.mul(M4.Ry(g.spin || 0), M4.Rx((g.spin || 0) * 1.3)));
    drawGrenModel(m, g.type, 1.2);
    if (g.type === 'decoy' && g.active) R.sphereAt(M4.T(g.x, g.y + 0.25, g.z), 0, 0, 0, 0.1, 0.1, 0.1, [1, 0.5, 0.2], 0.8 * Math.abs(Math.sin(GM.time * 30)), 1);
  }
  if (GM.fires) for (const f of GM.fires) { const k = Math.min(1, f.t / 0.5) * Math.min(1, (f.life - f.t) / 1.0); fireTongues(f, Math.max(0.05, k)); }
  const b = GM.bomb;
  if (b && (b.state === 'planted' || b.state === 'dropped')) {
    const m = M4.T(b.x, b.y + 0.12, b.z);
    R.cubeAt(m, 0, 0, 0, 0.5, 0.2, 0.34, [0.28, 0.34, 0.2]);
    R.cubeAt(m, 0, 0.11, -0.05, 0.3, 0.02, 0.14, [0.05, 0.05, 0.06]);
    for (let i = 0; i < 4; i++) R.cylAt(m, -0.18 + i * 0.12, 0.0, 0.18, 0.05, 0.12, 0.05, [0.5, 0.2, 0.15], Math.PI / 2);
    const on = b.state === 'planted' && b.light > 0;
    R.cubeAt(m, 0.15, 0.12, 0.1, 0.05, 0.04, 0.05, on ? [1, 0.2, 0.2] : [0.3, 0.05, 0.05], 0, 0, 0, 1, on ? 1 : 0);
    if (on) R.sphereAt(m, 0.15, 0.14, 0.1, 0.25, 0.25, 0.25, [1, 0.1, 0.1], 0.25, 1);
  }
  // кровь на земле
  const _v = viewPlayer(), eyeX = _v.x, eyeZ = _v.z;
  if (GM.stains) for (const s of GM.stains) {
    if (Math.abs(s.x - eyeX) > 40 || Math.abs(s.z - eyeZ) > 40) continue;
    R.cylAt(M4.T(s.x, s.y, s.z), 0, 0, 0, s.s, 0.004, s.s * 0.85, s.c, 0, s.r, 0, s.a, 0);
    R.cylAt(M4.T(s.x, s.y + 0.001, s.z), s.s * 0.5, 0, s.s * 0.3, s.s * 0.45, 0.004, s.s * 0.4, s.c, 0, 0, 0, s.a, 0);
    R.cylAt(M4.T(s.x, s.y + 0.001, s.z), -s.s * 0.4, 0, -s.s * 0.5, s.s * 0.3, 0.004, s.s * 0.35, s.c, 0, 0, 0, s.a, 0);
  }
  // серый след от молотова
  if (GM.scorch) for (const f of GM.scorch) {
    const k = Math.min(1, f.t / 1.2) * 0.9 + 0.1;
    for (let i = 0; i < 7; i++) {
      const a = hashN(i * 2.3 + f.id) * 6.283, rr = Math.sqrt(hashN(i * 5.1 + f.id)) * f.r * 0.55 * k, sz = (0.9 + hashN(i + f.id) * 1.2) * f.r * 0.5 * k;
      const g = 0.16 + hashN(i * 1.7 + f.id) * 0.1;
      R.cylAt(M4.T(f.x + Math.cos(a) * rr, f.y, f.z + Math.sin(a) * rr), 0, 0, 0, sz, 0.004 + i * 0.0004, sz, [g, g, g + 0.01], 0, 0, 0, 0.55, 0);
    }
  }
  // следы пуль
  if (GM.decals) for (const d of GM.decals) {
    const a = Math.min(1, d.life * 0.5);
    R.cubeAt(M4.T(d.x + d.nx * 0.012, d.y + d.ny * 0.012, d.z + d.nz * 0.012), 0, 0, 0, d.s, d.s, 0.004, d.c, -Math.asin(Math.max(-1, Math.min(1, d.ny))), Math.atan2(d.nx, d.nz), 0, a * 0.9, 0);
  }
  // гильзы
  if (GM.shells) for (const s of GM.shells) R.cylAt(M4.T(s.x, s.y, s.z), 0, 0, 0, 0.012, 0.045, 0.012, [0.85, 0.65, 0.2], s.rx, s.ry, 0);
  // снегопад
  if (GM.winter && MAP) {
    const v = viewPlayer(), cc = gfxCfg(), n = Math.floor(200 * (cc.parts || 1)), dt = Math.min(0.05, R.dt || 0.016);
    const cy = v.y + v.eye;
    while (SNOWF.length < n) SNOWF.push({ x: v.x + rand(-24, 24), y: cy + rand(-4, 18), z: v.z + rand(-24, 24), vx: rand(-0.6, 0.6), vy: rand(-2.6, -1.2), vz: rand(-0.4, 0.4), s: rand(0.035, 0.07) });
    if (SNOWF.length > n) SNOWF.length = n;
    for (const f of SNOWF) {
      f.x += (f.vx + Math.sin(GM.time * 0.8 + f.y) * 0.3) * dt; f.y += f.vy * dt; f.z += (f.vz + Math.cos(GM.time * 0.7 + f.x) * 0.25) * dt;
      const gnd = MAP.topAt(f.x, 0, f.z, 0.05, f.y + 0.05);
      if (f.y < gnd + 0.05 || f.y < cy - 6 || Math.abs(f.x - v.x) > 26 || Math.abs(f.z - v.z) > 26) { f.x = v.x + rand(-24, 24); f.z = v.z + rand(-24, 24); f.y = cy + rand(6, 18); }
      R.cubeAt(M4.T(f.x, f.y, f.z), 0, 0, 0, f.s, f.s, f.s, [1, 1, 1], 0, 0, 0, 0.9, 0.4);
    }
  }
  // частицы
  for (const q of GM.parts) R.cubeAt(M4.T(q.x, q.y, q.z), 0, 0, 0, q.s, q.s, q.s, q.c, q.rot || 0, q.rot || 0, 0, Math.min(1, q.life * 3), q.e || 0);
  // трассеры
  for (const t of GM.tracers) {
    const dx = t.x1 - t.x0, dy = t.y1 - t.y0, dz = t.z1 - t.z0, len = Math.hypot(dx, dy, dz) || 1;
    const yaw = Math.atan2(dx, dz), pit = Math.asin(dy / len), k = t.t / 0.07;
    R.draw(R.cube, M4.part(IDENT, (t.x0 + t.x1) / 2, (t.y0 + t.y1) / 2, (t.z0 + t.z1) / 2, -pit, yaw, 0, 0.012, 0.012, len), t.snow ? [0.95, 0.98, 1] : [1, 0.9, 0.5], 0.8 * k, 1);
  }
  for (const f of GM.fx) {
    if (f.type !== 'boom') continue;
    const k = f.t / f.life, s = f.r * (0.4 + k * 1.2);
    R.sphereAt(M4.T(f.x, f.y, f.z), 0, 0, 0, s, s, s, f.c, (1 - k) * 0.85, 1);
    if (k < 0.5) R.sphereAt(M4.T(f.x, f.y, f.z), 0, 0, 0, s * 0.55, s * 0.55, s * 0.55, [1, 0.95, 0.7], (1 - k * 2) * 0.9, 1);
  }
}
function drawSmokes() {
  if (!GM.smokes.length) return;
  const gl = R.gl; gl.disable(gl.CULL_FACE); R.depthMask(false);
  for (const s of GM.smokes) {
    const grow = Math.min(1, s.t / 1.3), fade = Math.min(1, (s.life - s.t) / 3), a = 0.9 * fade, r = s.r * (0.3 + 0.7 * grow);
    const offs = [[0, 0, 0, 1], [1.6, -0.4, 0.8, 0.62], [-1.5, -0.3, -1.1, 0.64], [0.4, 0.7, -1.6, 0.58], [-0.5, -0.5, 1.8, 0.6], [1.2, 0.5, -0.9, 0.5], [-1.1, 0.6, 1.0, 0.5]];
    let i = 0;
    for (const o of offs) { const wob = Math.sin(GM.time * 0.8 + i++) * 0.15; const rr = r * o[3] * 2; R.sphereAt(M4.T(s.x + (o[0] + wob) * grow, s.y + o[1] * grow, s.z + o[2] * grow), 0, 0, 0, rr, rr * 0.85, rr, [0.72, 0.75, 0.77], a, 0.2); }
  }
  R.depthMask(true); gl.enable(gl.CULL_FACE);
}

const MAT_SPEC = { metal: 0.6, glass: 0.9, water: 0.75, snow: 0.32, asphalt: 0.12, tile: 0.22, paving: 0.1, conc: 0.06, concrete: 0.08, lamp: 0.3, wood: 0.05, brick: 0.05, plaster: 0.04, sand: 0.03, grass: 0.03, rock: 0.07 };
function drawWorld() {
  const c = gfxCfg();
  for (const g of WORLD_GROUPS) {
    if (c.tex && TEX.list[g.mat]) R.useTex(TEX.list[g.mat], TEX.scale[g.mat]); else R.useTex(null);
    R.spec = c.spec ? (MAT_SPEC[g.mat] || 0.05) : 0;
    R.draw(g.mesh, IDENT, [1, 1, 1]);
  }
  R.useTex(null); R.spec = c.spec ? 0.16 : 0;
}
// динамические источники света: вспышки выстрелов, взрывы, огонь
function gatherLights(eye, maxN) {
  const L = [];
  const add = (x, y, z, r, c, k) => { const d2 = (x - eye[0]) ** 2 + (y - eye[1]) ** 2 + (z - eye[2]) ** 2; L.push({ x, y, z, r, c: [c[0] * k, c[1] * k, c[2] * k], pr: k / (d2 + 12) }); };
  for (const p of GM.players) {
    if (!p.alive || !(p.muzzleT > 0.01)) continue;
    const f = fwdv(p.yaw, p.pitch), k = Math.min(1, p.muzzleT / 0.04);
    add(p.x + f[0] * 0.9, p.y + p.eye + f[1] * 0.9 - 0.1, p.z + f[2] * 0.9, 8, [1, 0.72, 0.38], 1.5 * k);
  }
  for (const f of GM.fx) {
    if (f.type !== 'boom') continue;
    const k = 1 - f.t / f.life; if (k <= 0 || f.r < 1) continue;
    add(f.x, f.y + 0.8, f.z, f.r * 3.2, f.c[0] > 0.9 && f.c[1] > 0.9 ? [0.9, 0.95, 1] : [1, 0.62, 0.25], 2.6 * k * k);
  }
  if (GM.fires) for (const f of GM.fires) { const k = Math.min(1, f.t / 0.5) * Math.min(1, (f.life - f.t) / 1.0); add(f.x, 1.1, f.z, 8, [1, 0.5, 0.15], 1.1 * k * (0.8 + 0.2 * Math.sin(GM.time * 17 + f.x))); }
  const b = GM.bomb; if (b && b.state === 'planted' && b.light > 0) add(b.x, b.y + 0.4, b.z, 5, [1, 0.1, 0.1], 1.3);
  L.sort((a, c) => c.pr - a.pr);
  return L.slice(0, maxN);
}

let lastAspect = 1, lastRT = 0;
function renderGame() {
  const now = performance.now(); R.dt = Math.min(0.05, (now - lastRT) / 1000 || 0.016); lastRT = now;
  const me = GM.me, vp = viewPlayer();
  const dead = vp === me && !me.alive;
  const cfg = gfxCfg(); R.fxLevel = cfg.fx;
  const crouchOff = vp._r ? vp._r.c * 0.0 : 0;
  let eye = [vp.x, vp.y + (dead ? 0.4 : vp.eye), vp.z];
  const sh = GM.shake * 0.06;
  if (sh > 0) { eye[0] += (Math.random() - 0.5) * sh; eye[1] += (Math.random() - 0.5) * sh; eye[2] += (Math.random() - 0.5) * sh; }
  if (vp.alive) { const mv = Math.min(1, Math.hypot(vp.vx || 0, vp.vz || 0) / 4.5) * (vp.onGround === false ? 0 : 1); eye[1] += Math.abs(Math.sin(vp.walk)) * 0.025 * mv - (vp._vm ? vp._vm.land * 0.09 : 0); }
  const pitch = vp.pitch + (vp === me ? vp.kickP : 0), yaw = vp.yaw + (vp === me ? vp.kickY : 0);
  const f = fwdv(yaw, pitch);
  const asp = R.w / R.h, zf = zoomFactor(vp);
  const fov0 = SAVE.d.settings.fov * Math.PI / 180, fov = 2 * Math.atan(Math.tan(fov0 / 2) / zf);
  const far = Math.max(260, R.fogDist * 2);
  const proj = M4.persp(fov, asp, 0.08, far);
  const view = M4.lookAt(eye[0], eye[1], eye[2], eye[0] + f[0], eye[1] + f[1], eye[2] + f[2]);
  const VP = M4.mul(proj, view);
  // свет и тени от персонажей
  R.setLights(cfg.lights ? gatherLights(eye, cfg.lights) : []);
  if (cfg.dyn && R.dyn.on) {
    if (R.beginDyn(eye[0], eye[2], 26)) {
      for (const p of GM.players) {
        if (!p.alive) continue;
        if (Math.hypot(p.x - eye[0], p.z - eye[2]) > 32) continue;
        drawHuman(p, vp);
      }
      R.endDyn();
    }
  } else R.dyn.ok = false;
  const usePost = cfg.post && R.post.on && R.beginPost();
  R.begin(VP, eye, R.fogDist, GM.time);
  if (cfg.sky) R.drawSky(VP, eye);
  drawWorld();
  R.spec = cfg.spec ? 0.14 : 0;
  for (const p of GM.players) {
    if (p === vp && vp.alive) continue;
    if (!p.alive && p.deadT > 9) continue;
    drawHuman(p, vp);
  }
  drawWorldFx();
  drawSmokes();
  if (usePost) R.endPost(VP, eye, 0.08, far, fov, asp);
  if (vp.alive) drawViewmodel(vp, M4.persp(1.05, asp, 0.01, 6));
}
function renderPreview(wid, skin, time, aspect) {
  const now = performance.now(); R.dt = Math.min(0.05, (now - lastRT) / 1000 || 0.016); lastRT = now;
  R.fog = MENU_BG; R.env = ENV_MENU; R.setLights([]);
  const w = WEAPONS[wid]; if (!w) { R.begin(IDENT, [0, 0, 0], 100); return; }
  const proj = M4.persp(0.6, R.w / R.h, 0.05, 20), view = M4.lookAt(0.5, 0.05, 2.0, 0.5, 0, 0);
  R.begin(M4.mul(proj, view), [0, 0, 2], 100);
  R.shadowOff();
  const sc = w.type === 'knife' ? 2.4 : w.type === 'pistol' ? 2.2 : 1.25;
  const m = M4.mul(M4.mul(M4.Ry(Math.PI / 2 + Math.sin(time * 0.7) * 0.9), M4.Rx(0.12)), M4.S(sc, sc, sc));
  drawWeapon(m, w, skin, time, false);
}
function renderEmpty() { R.fog = MENU_BG; R.env = ENV_MENU; R.setLights([]); R.begin(IDENT, [0, 0, 0], 100); }
