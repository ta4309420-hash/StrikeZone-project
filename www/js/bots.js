'use strict';
// ===== Боты =====
function randNode() {
  const n = MAP.nodes; for (let i = 0; i < 20; i++) { const k = n[Math.floor(Math.random() * n.length)]; if (k.y < 0.5) return [k.x, k.y, k.z]; }
  return [MAP.W, 0, MAP.H];
}
function perceive(p, D) {
  const ai = p.ai; let best = null, bd = 1e9;
  if (p.blindT > 0) { ai.seen = false; return; }
  const f = fwdv(p.yaw);
  for (const e of GM.players) {
    if (!e.alive || e.team === p.team) continue;
    const dx = e.x - p.x, dz = e.z - p.z, dy = e.y - p.y, hd = Math.hypot(dx, dz), d = Math.hypot(hd, dy);
    if (d > 95) continue;
    const dot = (dx * f[0] + dz * f[2]) / Math.max(0.001, hd);
    if (dot < 0.3 && d > 6) continue;
    if (d < bd && visible(p, e)) { bd = d; best = e; }
  }
  // слышим бегущих врагов (шаги)
  if (!best && !(ai.heardT > 0)) {
    for (const e of GM.players) {
      if (!e.alive || e.team === p.team) continue;
      const sp = Math.hypot(e.vx || 0, e.vz || 0), d = Math.hypot(e.x - p.x, e.z - p.z);
      if (sp > 3.4 && !e.crouch && d < 20 && Math.abs(e.y - p.y) < 3.5 && Math.random() < 0.5) { ai.heard = [e.x, e.y, e.z]; ai.heardT = 3; break; }
    }
  }
  if (best) {
    if (ai.target !== best) {
      // «колл-аут»: сообщаем напарникам, где враг
      for (const m of GM.players) {
        if (m === p || !m.ai || !m.alive || m.team !== p.team || m.ai.seen) continue;
        if (Math.hypot(m.x - p.x, m.z - p.z) < 40 && Math.random() < 0.7) { m.ai.heard = [best.x, best.y, best.z]; m.ai.heardT = 4; if (!m.ai.target) { m.ai.last = [best.x, best.y, best.z]; m.ai.lostT = 0; } }
      }
      ai.target = best; ai.reactT = D.react * rand(0.7, 1.3); ai.aimHead = Math.random() < 0.3;
      const w = curW(p); if (w && w.type === 'sniper') ai.reactT += 0.35;
    }
    ai.seen = true; ai.last = [best.x, best.y, best.z]; ai.lostT = 0;
  } else ai.seen = false;
}
function botWeapon(p) {
  const ai = p.ai;
  if (p.cur === 'gren' || p.cur === 'c4') { p.cur = p.slots.primary ? 'primary' : 'secondary'; }
  if (p.switchT > 0 || p.reloading) return;
  let want = p.cur;
  const pw = p.slots.primary ? p.ammo[p.slots.primary] : null, sw = p.ammo[p.slots.secondary];
  if (p.slots.primary && pw && (pw.mag > 0 || pw.res > 0)) want = 'primary';
  else if (sw && (sw.mag > 0 || sw.res > 0)) want = 'secondary';
  else want = 'knife';
  if (ai.target && ai.seen && ai.target && Math.hypot(ai.target.x - p.x, ai.target.z - p.z) < 2.6) want = 'knife';
  if (want !== p.cur) selectSlot(p, want);
  // перезарядка вне боя
  const w = curW(p);
  if (w && w.type !== 'knife' && !ai.seen) { const am = p.ammo[w.id]; if (am && am.mag < w.mag * 0.5 && am.res > 0) startReload(p); }
}
function botThrow(p, tx, tz, type) {
  if (p.gren[type] <= 0 || p.throwT > 0) return;
  const d = Math.hypot(tx - p.x, tz - p.z); if (d < 6 || d > 34) return;
  const th = 0.65, v = Math.sqrt(19 * d / Math.sin(2 * th));
  p.curGren = type;
  throwGrenade(p, Math.min(1.7, v / 15), th, Math.atan2(tx - p.x, tz - p.z));
}
function botChooseGoal(p) {
  const ai = p.ai, b = GM.bomb;
  if (GM.mode === 'tdm') {
    if (ai.heard && ai.heardT > 0 && Math.random() < 0.5) return ai.heard;
    if (ai.last && ai.lostT < 6 && Math.random() < 0.6) return ai.last;
    const en = GM.players.filter(e => e.alive && e.team !== p.team);
    if (en.length && Math.random() < 0.8) {
      const e = en[Math.floor(Math.random() * en.length)];
      return [e.x + rand(-6, 6), 0, e.z + rand(-6, 6)];
    }
    return randNode();
  }
  // бомба
  if (p.team === 'T') {
    if (!ai.site) ai.site = Math.random() < 0.5 ? MAP.siteA : MAP.siteB;
    if (b.state === 'planted') {
      ai.role = 'guard';
      return [b.x + rand(-9, 9), 0, b.z + rand(-9, 9)];
    }
    if (p.hasBomb) { ai.role = 'plant'; return [ai.site.cx + rand(-3, 3), 0, ai.site.cz + rand(-3, 3)]; }
    if (b.state === 'dropped') {
      const ts = GM.players.filter(q => q.alive && q.team === 'T').sort((u, v) => Math.hypot(u.x - b.x, u.z - b.z) - Math.hypot(v.x - b.x, v.z - b.z));
      if (ts[0] === p) { ai.role = 'pick'; return [b.x, b.y, b.z]; }
    }
    ai.role = 'escort';
    if (ai.heard && ai.heardT > 0 && Math.random() < 0.3) return ai.heard;
    const s = ai.site; return [s.x0 + 2 + Math.random() * (s.x1 - s.x0 - 4), 0, s.z0 + 2 + Math.random() * (s.z1 - s.z0 - 4)];
  }
  // CT
  if (b.state === 'planted') {
    const cts = GM.players.filter(q => q.alive && q.team === 'CT').sort((u, v) => Math.hypot(u.x - b.x, u.z - b.z) - Math.hypot(v.x - b.x, v.z - b.z));
    if (cts[0] === p || (cts[1] === p && Math.random() < 0.3)) { ai.role = 'defuse'; return [b.x, b.y, b.z]; }
    ai.role = 'cover'; return [b.x + rand(-8, 8), 0, b.z + rand(-8, 8)];
  }
  if (!ai.site) { const k = p.idx % 3; ai.site = k === 0 ? 'A' : k === 1 ? 'B' : 'M'; }
  ai.role = 'hold';
  if (ai.last && ai.lostT < 4 && Math.hypot(ai.last[0] - p.x, ai.last[2] - p.z) < 22) return ai.last;
  const hs = (MAP.holds[ai.site] && MAP.holds[ai.site].length) ? MAP.holds[ai.site] : MAP.holds.M; const h = hs[Math.floor(Math.random() * hs.length)];
  return [h[0] + rand(-1.5, 1.5), 0, h[2] + rand(-1.5, 1.5)];
}
function botUpdate(p, dt) {
  const ai = p.ai, D = DIFF[Math.min(3, (SAVE.d.settings.diff | 0) + (GM.variant === 'duel' ? 1 : 0))];
  ai.percT -= dt; ai.heardT -= dt; ai.reactT -= dt; ai.strafeT -= dt; ai.repathT -= dt; ai.idleT -= dt; ai.gT -= dt;
  const frozen = GM.phase === 'freeze' || GM.ended;
  if (frozen) { stepBody(p, dt, 0, 0, 0, false); return; }
  if (ai.percT <= 0) { ai.percT = 0.14 + Math.random() * 0.06; perceive(p, D); }
  if (!ai.seen) ai.lostT += dt;
  if (ai.target && (!ai.target.alive || ai.lostT > 3)) ai.target = null;
  botWeapon(p);
  const w = curW(p);
  if (ai.hitT > 0) { ai.hitT -= dt; if (!ai.seen && ai.hitFrom) { const wy = Math.atan2(ai.hitFrom[0] - p.x, ai.hitFrom[1] - p.z); p.yaw += clamp(angDiff(p.yaw, wy), -9 * dt, 9 * dt); } }
  let wx = 0, wz = 0, sp = 1, jump = false, wantCrouch = false, advance = false;
  p.useHold = false;

  if (ai.target && ai.seen && ai.target.alive) {
    // ---- бой ----
    const t = ai.target, dx = t.x - p.x, dz = t.z - p.z, hd = Math.hypot(dx, dz);
    const ty = t.y + (ai.aimHead ? (t.crouch ? 1.08 : 1.58) : (t.crouch ? 0.8 : 1.2)), dy = ty - (p.y + p.eye);
    const wy = Math.atan2(dx, dz), wp = Math.atan2(dy, hd), turn = D.turn * dt;
    p.yaw += clamp(angDiff(p.yaw, wy), -turn, turn); p.pitch += clamp(wp - p.pitch, -turn, turn);
    if (p.blindT > 0) p.yaw += (Math.random() - 0.5) * 0.2;
    const aimErr = Math.abs(angDiff(p.yaw, wy)) + Math.abs(wp - p.pitch);
    if (w && ai.reactT <= 0 && p.blindT <= 0 && !p.reloading) {
      if (w.type === 'knife') { if (hd < 2.4) playerFire(p); }
      else if (aimErr < 0.1) {
        if (ai.pauseT > 0) ai.pauseT -= dt;
        else {
          if (ai.burstT <= 0) ai.burstT = w.auto ? rand(0.25, 0.6) : 0.01;
          const er = D.err * Math.PI / 180 * (0.5 + hd / 35), sy = p.yaw, spi = p.pitch;
          p.yaw += (Math.random() - 0.5) * 2 * er; p.pitch += (Math.random() - 0.5) * 2 * er * 0.7;
          playerFire(p); p.yaw = sy; p.pitch = spi;
          ai.burstT -= dt;
          if (ai.burstT <= 0) ai.pauseT = w.type === 'sniper' ? rand(0.5, 1.1) : w.auto ? rand(0.12, 0.4) / D.acc : rand(0.06, 0.28);
        }
      }
    }
    // гранаты
    if (ai.gT <= 0 && hd > 10 && hd < 28 && p.gren.he > 0 && Math.random() < 0.012) { botThrow(p, t.x, t.z, 'he'); ai.gT = 8; }
    if (ai.gT <= 0 && hd > 8 && hd < 26 && p.gren.molotov > 0 && Math.random() < 0.01) { botThrow(p, t.x, t.z, 'molotov'); ai.gT = 8; }
    if (ai.gT <= 0 && hd > 8 && hd < 24 && p.gren.flash > 0 && Math.random() < 0.008) { botThrow(p, t.x, t.z, 'flash'); ai.gT = 6; }
    // движение
    if (w && w.type === 'sniper' && hd > 15) { wantCrouch = Math.random() < 0.02 ? !p.crouch : p.crouch; sp = 0; }
    else if (hd > 24) {
      advance = true;
      if (!ai.goal || Math.hypot(ai.goal[0] - t.x, ai.goal[2] - t.z) > 6) { ai.goal = [t.x, t.y, t.z]; ai.path = null; ai.repathT = 0; ai.goalT = 6; ai.waitSet = false; }
    } else {
      if (ai.strafeT <= 0) { ai.strafeT = rand(0.3, 0.9); ai.strafeD = [-1, -1, 0, 1, 1][Math.floor(Math.random() * 5)]; if (D.acc > 1.2 && Math.random() < 0.45) ai.strafeD = 0; }
      const r = rgt(p.yaw); wx = r[0] * ai.strafeD; wz = r[2] * ai.strafeD; sp = 0.62;
      // контр-стрейф: перед очередью останавливаемся, на дальней дистанции приседаем
      if (ai.strafeD === 0 && hd > 12 && w && w.type !== 'knife') wantCrouch = Math.random() < 0.7 ? true : p.crouch;
      if (hd < 9 && w && (w.type === 'smg' || w.type === 'shotgun') && Math.random() < 0.012) jump = true;
      if (p.hp < 35 && hd > 7 && w && w.type !== 'sniper') { const f = fwdv(p.yaw); wx -= f[0] * 0.9; wz -= f[2] * 0.9; }
      if (hd < 3.5) { const f = fwdv(p.yaw); wx -= f[0] * 0.8; wz -= f[2] * 0.8; }
      else if (hd > 14 && w && w.range < 40) { const f = fwdv(p.yaw); wx += f[0] * 0.6; wz += f[2] * 0.6; }
    }
    if (p.plantP > 0) p.plantP = 0;
  }
  // тактика: флешка в последнюю известную позицию врага перед штурмом, дым на сайте перед закладкой
  if (!(ai.target && ai.seen) && ai.gT <= 0 && GM.mode && GM.phase === 'live') {
    if (ai.last && ai.lostT < 5 && p.gren.flash > 0 && Math.random() < 0.02) {
      const d = Math.hypot(ai.last[0] - p.x, ai.last[2] - p.z);
      if (d > 9 && d < 24) { botThrow(p, ai.last[0], ai.last[2], 'flash'); ai.gT = 7; }
    }
    if (GM.mode === 'bomb' && p.team === 'T' && ai.role === 'plant' && ai.site && p.gren.smoke > 0 && Math.random() < 0.02) {
      const d = Math.hypot(ai.site.cx - p.x, ai.site.cz - p.z);
      if (d > 9 && d < 22) { botThrow(p, ai.site.cx + rand(-3, 3), ai.site.cz + rand(-3, 3), 'smoke'); ai.gT = 9; }
    }
  }
  if (!(ai.target && ai.seen && ai.target.alive) || advance) {
    // ---- навигация ----
    const b = GM.bomb;
    if (ai.bs !== (b && b.state) || p.hasBomb !== ai.hadBomb) { ai.bs = b && b.state; ai.hadBomb = p.hasBomb; ai.goal = null; ai.path = null; ai.repathT = Math.random() * 0.8; }
    ai.goalT -= dt; if (ai.wait > 0) ai.wait -= dt;
    let atGoal = !!(ai.path && ai.pi >= ai.path.length);
    if (!ai.goal) { ai.goal = botChooseGoal(p); ai.goalT = rand(8, 14); ai.path = null; ai.waitSet = false; ai.repathT = 0; }
    else if (atGoal) {
      if (!ai.waitSet) {
        ai.waitSet = true;
        ai.wait = (ai.role === 'plant' || ai.role === 'defuse') ? 99 : (GM.mode === 'bomb' ? rand(3, 8) : rand(0, 1.5));
      } else if (ai.wait <= 0) { ai.goal = botChooseGoal(p); ai.goalT = rand(8, 14); ai.path = null; ai.waitSet = false; ai.repathT = 0; atGoal = false; }
    } else if (ai.goalT <= 0 && ai.role !== 'plant' && ai.role !== 'defuse') { ai.goal = botChooseGoal(p); ai.goalT = rand(8, 14); ai.path = null; ai.waitSet = false; ai.repathT = 0; }
    // посадка / разминирование
    const si = inSite(p);
    if (p.team === 'T' && p.hasBomb && si && b.state === 'carried' && (ai.role === 'plant')) { p.useHold = true; sp = 0; }
    else if (p.team === 'CT' && ai.role === 'defuse' && b.state === 'planted' && Math.hypot(p.x - b.x, p.z - b.z) < 1.7) { p.useHold = true; sp = 0; }
    else if (atGoal && ai.wait > 0) {
      sp = 0;
      if (ai.idleT <= 0) { ai.idleT = rand(1.2, 3); ai.lookYaw = p.yaw + rand(-1.2, 1.2); }
      p.yaw += clamp(angDiff(p.yaw, ai.lookYaw), -2 * dt, 2 * dt);
      p.pitch += (0 - p.pitch) * Math.min(1, dt * 4);
    } else {
      if ((!ai.path || ai.repathT <= 0) && ai.goal && GM.pathBudget > 0) {
        GM.pathBudget--; ai.path = MAP.findPath(p.x, p.y, p.z, ai.goal[0], ai.goal[1], ai.goal[2]); ai.pi = 0; ai.repathT = rand(2, 4);
        if (!ai.path) { ai.goal = null; }
      }
      if (ai.path && ai.pi < ai.path.length) {
        // «подтяжка» пути: пропускаем узлы, если прямая видимость
        if (ai.pi + 1 < ai.path.length) {
          const n2 = ai.path[ai.pi + 1];
          if (Math.abs(n2[1] - p.y) < 0.2 && Math.hypot(n2[0] - p.x, n2[2] - p.z) < 9 &&
              MAP.los(p.x, p.y + 0.5, p.z, n2[0], n2[1] + 0.5, n2[2]) && MAP.los(p.x, p.y + 1.2, p.z, n2[0], n2[1] + 1.2, n2[2]) &&
              !MAP.collides((p.x + n2[0]) / 2, p.y + 0.05, (p.z + n2[2]) / 2, PR + 0.05, 1.7)) ai.pi++;
        }
        const n = ai.path[ai.pi], dx = n[0] - p.x, dz = n[2] - p.z, d = Math.hypot(dx, dz);
        if (d < 0.55 && Math.abs(n[1] - p.y) < 1.0) ai.pi++;
        else { wx = dx / d; wz = dz / d; }
        if (d > 0.5) { const wy = Math.atan2(dx, dz); p.yaw += clamp(angDiff(p.yaw, wy), -7 * dt, 7 * dt); p.pitch += (0 - p.pitch) * Math.min(1, dt * 4); }
      }
      // отряд: отталкивание от союзников
      for (const o of GM.players) {
        if (o === p || !o.alive) continue;
        const ox = p.x - o.x, oz = p.z - o.z, od = Math.hypot(ox, oz);
        if (od < 0.9 && od > 0.001) { wx += ox / od * 0.6; wz += oz / od * 0.6; }
      }
    }
    // застревание
    ai.lpT -= dt;
    if (ai.lpT <= 0) {
      ai.lpT = 0.5;
      const mv = Math.hypot(p.x - ai.lp[0], p.z - ai.lp[1]); ai.lp = [p.x, p.z];
      if ((wx !== 0 || wz !== 0) && sp > 0 && mv < 0.15) {
        ai.stuckT++;
        if (ai.stuckT >= 2) { jump = true; ai.path = null; ai.repathT = 0; }
        if (ai.stuckT >= 4) { ai.stuckT = 0; ai.goal = null; }
      } else ai.stuckT = 0;
    }
  }
  const l = Math.hypot(wx, wz); if (l > 1) { wx /= l; wz /= l; }
  let speed = 4.9 * (w ? w.spd : 1) * sp * (p.crouch ? 0.5 : 1);
  if (p.plantP > 0 || p.defP > 0) speed = 0;
  if (wantCrouch !== p.crouch && ai.target) setCrouch(p, wantCrouch); else if (!ai.target && p.crouch) setCrouch(p, false);
  stepBody(p, dt, wx * Math.min(1, l), wz * Math.min(1, l), speed, jump);
}
