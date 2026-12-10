'use strict';
// ===== Отрисовка кадра =====
let WORLD_MESH = null;
const SKY = [0.62, 0.76, 0.9], MENU_BG = [0.05, 0.06, 0.09];
function initWorld() { WORLD_MESH = R.mesh(MAP.mesh); }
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
const TEAM_COL = { CT: [[0.22, 0.34, 0.52], [0.12, 0.17, 0.25]], T: [[0.52, 0.4, 0.22], [0.2, 0.17, 0.13]] };
const SKIN_TONE = [0.86, 0.66, 0.52];

function drawHuman(p, vp) {
  const ct = p.team === 'CT', hip = p.crouch ? 0.56 : 0.82;
  let base = M4.mul(M4.T(p.x, p.y, p.z), M4.Ry(p.yaw));
  const col = TEAM_COL[p.team];
  if (!p.alive) {
    const k = Math.min(1, p.deadT * 3.5);
    base = M4.mul(base, M4.T(0, 0.1 * k, -0.15 * k)); base = M4.mul(base, M4.Rx(-k * 1.5));
  } else {
    R.cubeAt(M4.T(p.x, p.y + 0.03, p.z), 0, 0, 0, 0.8, 0.02, 0.8, [0, 0, 0], 0, 0, 0, 0.3, 0);
  }
  const mv = Math.min(1, Math.hypot(p.vx, p.vz) / 3), sw = Math.sin(p.walk) * 0.75 * mv;
  for (const s of [-1, 1]) {
    let pv = M4.mul(M4.mul(base, M4.T(s * 0.11, hip, 0)), M4.Rx(s * sw));
    R.cubeAt(pv, 0, -hip / 2, 0, 0.17, hip, 0.2, col[1]);
    R.cubeAt(pv, 0, -hip + 0.05, 0.04, 0.18, 0.1, 0.28, [0.1, 0.1, 0.1]);
  }
  R.cubeAt(base, 0, hip + 0.33, 0, 0.46, 0.64, 0.27, col[0]);
  if (p.armor > 0) R.cubeAt(base, 0, hip + 0.37, 0.0, 0.5, 0.42, 0.3, ct ? [0.1, 0.13, 0.18] : [0.2, 0.19, 0.16]);
  if (p.hasBomb) R.cubeAt(base, 0, hip + 0.4, -0.22, 0.3, 0.36, 0.14, [0.3, 0.35, 0.2]);
  R.sphereAt(base, 0, hip + 0.8, 0, 0.26, 0.3, 0.27, SKIN_TONE);
  if (ct) { R.cubeAt(base, 0, hip + 0.92, -0.01, 0.31, 0.15, 0.33, [0.11, 0.15, 0.22]); R.cubeAt(base, 0, hip + 0.8, 0.14, 0.26, 0.05, 0.05, [0.05, 0.05, 0.08]); }
  else { R.cubeAt(base, 0, hip + 0.76, 0.0, 0.28, 0.2, 0.29, [0.07, 0.07, 0.07]); R.cubeAt(base, 0, hip + 0.88, 0.0, 0.3, 0.05, 0.31, [0.7, 0.08, 0.08]); }
  // оружие и руки
  const ab = M4.mul(M4.mul(base, M4.T(0, hip + 0.56, 0)), M4.Rx(p.alive ? -p.pitch * 0.8 : 0));
  R.cubeAt(ab, 0.2, -0.02, 0.27, 0.1, 0.1, 0.5, col[0]);
  R.cubeAt(ab, -0.12, -0.02, 0.3, 0.1, 0.1, 0.5, col[0], 0, 0.3, 0);
  R.cubeAt(ab, 0.2, -0.02, 0.55, 0.075, 0.075, 0.08, SKIN_TONE);
  if (p.cur === 'gren') R.sphereAt(ab, 0.17, -0.04, 0.5, 0.12, 0.12, 0.12, hex(GREN[p.curGren].color));
  else if (p.cur === 'c4') R.cubeAt(ab, 0.1, -0.05, 0.5, 0.18, 0.08, 0.26, [0.3, 0.35, 0.2]);
  else {
    const w = curW(p);
    if (w) { const gb = M4.mul(M4.mul(ab, M4.T(0.1, -0.1, 0.36)), M4.Ry(Math.PI)); drawWeapon(gb, w, skinOf(p, w.id), GM.time, p.muzzleT > 0 && p.alive); }
  }
  if (p.alive && vp && p.team === vp.team && p !== vp) {
    R.cubeAt(M4.T(p.x, p.y + hip + 1.45, p.z), 0, 0, 0, 0.18, 0.18, 0.18, [0.3, 0.7, 1], 0.6, GM.time * 2, 0.6, 0.95, 1);
  }
}

function drawViewmodel(p, proj) {
  R.clearDepth();
  R.setVP(proj, [0, 0, 0]);
  const w = curW(p), skin = w ? skinOf(p, w.id) : null, t = GM.time;
  const mv = Math.min(1, Math.hypot(p.vx, p.vz) / 4.5) * (p.onGround ? 1 : 0.2);
  const bobx = Math.cos(p.walk * 1.0) * 0.012 * mv, boby = Math.abs(Math.sin(p.walk * 1.0)) * 0.014 * mv;
  const idle = Math.sin(t * 1.3) * 0.002;
  let ox = 0.15 + bobx, oy = -0.15 + boby + idle, oz = -0.28, rx = 0, rz = 0;
  const col = TEAM_COL[p.team];
  const sw = p.switchT > 0 ? p.switchT / 0.38 : 0; oy -= sw * 0.35; rx -= sw * 0.4;
  if (p.reloading && w) {
    const ph = 1 - p.reloadT / w.reload, dip = Math.sin(ph * Math.PI);
    oy -= dip * 0.2; rx += dip * 0.55; rz += dip * 0.25; ox -= dip * 0.03;
  }
  oz += p.vmKick * 0.045; rx += p.vmKick * 0.05;
  if (p.cur === 'gren') {
    const tt = p.throwT > 0 ? 1 - p.throwT / 0.5 : 0;
    const base = M4.mul(M4.T(0.14 + bobx, -0.14 + boby - Math.sin(tt * Math.PI) * 0.05 - sw * 0.3, -0.3 - Math.sin(tt * Math.PI) * 0.18), M4.Rx(-tt * 0.5));
    R.sphereAt(base, 0, 0, 0, 0.1, 0.12, 0.1, hex(GREN[p.curGren].color));
    R.cubeAt(base, 0, 0.075, 0.0, 0.03, 0.04, 0.05, [0.7, 0.7, 0.72]);
    R.cubeAt(base, 0.0, -0.1, 0.12, 0.08, 0.08, 0.36, col[0], -0.4);
    R.cubeAt(base, 0.0, -0.05, 0.02, 0.075, 0.08, 0.09, SKIN_TONE);
    return;
  }
  if (p.cur === 'c4') {
    const base = M4.T(0.12 + bobx, -0.14 + boby - sw * 0.3, -0.32);
    R.cubeAt(base, 0, 0, 0, 0.16, 0.06, 0.24, [0.3, 0.34, 0.2]);
    R.cubeAt(base, 0, 0.035, -0.04, 0.1, 0.012, 0.06, [0.05, 0.05, 0.05]);
    R.cubeAt(base, 0.04, 0.04, 0.07, 0.02, 0.02, 0.02, [1, 0.1, 0.1], 0, 0, 0, 1, 1);
    R.cubeAt(base, 0.0, -0.1, 0.22, 0.08, 0.08, 0.36, col[0], -0.4);
    R.cubeAt(base, 0.0, -0.05, 0.1, 0.075, 0.08, 0.09, SKIN_TONE);
    return;
  }
  if (!w || (GM.zoom > 0 && w.scope)) return;
  let base = M4.mul(M4.T(ox, oy, oz), M4.Rx(rx)); base = M4.mul(base, M4.Rz(rz));
  if (w.type === 'knife') base = M4.mul(base, M4.mul(M4.Rz(-p.vmKick * 0.9), M4.Rx(p.vmKick * 0.6)));
  drawWeapon(base, w, skin, t, p.muzzleT > 0.02);
  // руки
  const grip = { pistol: [0, -0.09, 0.07], smg: [0, -0.1, 0.07], rifle: [0, -0.11, 0.1], sniper: [0, -0.1, 0.1], shotgun: [0, -0.1, 0.12], lmg: [0, -0.1, 0.13], knife: [0, -0.04, 0.05] }[w.type];
  const sup = { pistol: [-0.03, -0.1, 0.07], smg: [0, -0.04, -0.22], rifle: [0, -0.04, -0.34], sniper: [0, -0.04, -0.3], shotgun: [0, -0.05, -0.32], lmg: [0, -0.05, -0.36] }[w.type];
  R.cubeAt(base, grip[0], grip[1], grip[2], 0.065, 0.075, 0.1, SKIN_TONE);
  R.cubeAt(base, grip[0] + 0.02, grip[1] - 0.1, grip[2] + 0.3, 0.085, 0.085, 0.46, col[0], -0.3);
  if (sup) {
    R.cubeAt(base, sup[0], sup[1], sup[2], 0.07, 0.07, 0.1, SKIN_TONE);
    R.cubeAt(base, sup[0] - 0.08, sup[1] - 0.12, sup[2] + 0.28, 0.08, 0.08, 0.5, col[0], -0.3, -0.25);
  }
}

function drawWorldFx() {
  // гранаты
  for (const g of GM.grens) R.sphereAt(M4.T(g.x, g.y, g.z), 0, 0, 0, 0.2, 0.24, 0.2, hex(GREN[g.type].color));
  // бомба
  const b = GM.bomb;
  if (b && (b.state === 'planted' || b.state === 'dropped')) {
    const m = M4.T(b.x, b.y + 0.12, b.z);
    R.cubeAt(m, 0, 0, 0, 0.5, 0.2, 0.34, [0.3, 0.34, 0.2]);
    R.cubeAt(m, 0, 0.11, -0.05, 0.3, 0.02, 0.14, [0.05, 0.05, 0.06]);
    const on = b.state === 'planted' && b.light > 0;
    R.cubeAt(m, 0.15, 0.12, 0.1, 0.05, 0.04, 0.05, on ? [1, 0.2, 0.2] : [0.3, 0.05, 0.05], 0, 0, 0, 1, on ? 1 : 0);
  }
  // частицы
  for (const q of GM.parts) R.cubeAt(M4.T(q.x, q.y, q.z), 0, 0, 0, q.s, q.s, q.s, q.c, 0, 0, 0, Math.min(1, q.life * 3), q.e || 0);
  // трассеры
  for (const t of GM.tracers) {
    const dx = t.x1 - t.x0, dy = t.y1 - t.y0, dz = t.z1 - t.z0, len = Math.hypot(dx, dy, dz) || 1;
    const yaw = Math.atan2(dx, dz), pit = Math.asin(dy / len), k = t.t / 0.07;
    R.draw(R.cube, M4.part(IDENT, (t.x0 + t.x1) / 2, (t.y0 + t.y1) / 2, (t.z0 + t.z1) / 2, -pit, yaw, 0, 0.014, 0.014, len), [1, 0.9, 0.5], 0.8 * k, 1);
  }
  // вспышки взрывов
  for (const f of GM.fx) {
    if (f.type !== 'boom') continue;
    const k = f.t / f.life, s = f.r * (0.4 + k * 1.2);
    R.sphereAt(M4.T(f.x, f.y, f.z), 0, 0, 0, s, s, s, f.c, (1 - k) * 0.85, 1);
  }
}
function drawSmokes() {
  if (!GM.smokes.length) return;
  const gl = R.gl; gl.disable(gl.CULL_FACE); R.depthMask(false);
  for (const s of GM.smokes) {
    const grow = Math.min(1, s.t / 1.3), fade = Math.min(1, (s.life - s.t) / 3), a = 0.9 * fade, r = s.r * (0.3 + 0.7 * grow);
    const offs = [[0, 0, 0, 1], [1.6, -0.4, 0.8, 0.62], [-1.5, -0.3, -1.1, 0.64], [0.4, 0.7, -1.6, 0.58], [-0.5, -0.5, 1.8, 0.6]];
    for (const o of offs) { const rr = r * o[3] * 2; R.sphereAt(M4.T(s.x + o[0] * grow, s.y + o[1] * grow, s.z + o[2] * grow), 0, 0, 0, rr, rr * 0.85, rr, [0.72, 0.75, 0.77], a, 0.25); }
  }
  R.depthMask(true); gl.enable(gl.CULL_FACE);
}

let lastAspect = 1;
function renderGame() {
  const me = GM.me, vp = viewPlayer();
  const dead = vp === me && !me.alive;
  R.fog = SKY;
  let eye = [vp.x, vp.y + (dead ? 0.4 : vp.eye), vp.z];
  const sh = GM.shake * 0.06;
  if (sh > 0) { eye[0] += (Math.random() - 0.5) * sh; eye[1] += (Math.random() - 0.5) * sh; eye[2] += (Math.random() - 0.5) * sh; }
  const pitch = vp.pitch + (vp === me ? vp.kickP : 0), yaw = vp.yaw + (vp === me ? vp.kickY : 0);
  const f = fwdv(yaw, pitch);
  const asp = R.w / R.h, zf = zoomFactor(vp);
  const fov0 = SAVE.d.settings.fov * Math.PI / 180, fov = 2 * Math.atan(Math.tan(fov0 / 2) / zf);
  const proj = M4.persp(fov, asp, 0.08, 260);
  const view = M4.lookAt(eye[0], eye[1], eye[2], eye[0] + f[0], eye[1] + f[1], eye[2] + f[2]);
  R.begin(M4.mul(proj, view), eye, 150);
  R.draw(WORLD_MESH, IDENT, [1, 1, 1]);
  for (const p of GM.players) {
    if (p === vp && vp.alive) continue;
    if (!p.alive && p.deadT > 9) continue;
    drawHuman(p, vp);
  }
  drawWorldFx();
  drawSmokes();
  if (vp.alive) drawViewmodel(vp, M4.persp(1.05, asp, 0.01, 6));
}
function renderPreview(wid, skin, time, aspect) {
  R.fog = MENU_BG;
  const w = WEAPONS[wid]; if (!w) { R.begin(IDENT, [0, 0, 0], 100); return; }
  const proj = M4.persp(0.6, R.w / R.h, 0.05, 20), view = M4.lookAt(0.5, 0.05, 2.0, 0.5, 0, 0);
  R.begin(M4.mul(proj, view), [0, 0, 2], 100);
  const sc = w.type === 'knife' ? 2.4 : w.type === 'pistol' ? 2.2 : 1.25;
  const m = M4.mul(M4.mul(M4.Ry(Math.PI / 2 + Math.sin(time * 0.7) * 0.9), M4.Rx(0.12)), M4.S(sc, sc, sc));
  drawWeapon(m, w, skin, time, false);
}
function renderEmpty() { R.fog = MENU_BG; R.begin(IDENT, [0, 0, 0], 100); }
