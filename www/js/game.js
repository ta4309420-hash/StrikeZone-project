'use strict';
// ===== Ядро игры: игроки, физика, бой, гранаты, бомба, режимы =====
const GRAV = 19, JUMP = 6.4, PR = 0.36, PH = 1.75, PHC = 1.3, EYE = 1.62, EYEC = 1.15;
const TEAM_NAME = { CT: 'Спецназ', T: 'Террористы' };
const BOT_NAMES = ['Дима', 'Артём', 'Макс', 'Влад', 'Кирилл', 'Егор', 'Никита', 'Лёха', 'Ян', 'Тимур', 'Гоша', 'Рома', 'Саня', 'Данил'];
const DIFF = [
  { react: 0.65, err: 5.0, turn: 4.2, acc: 0.7 },
  { react: 0.38, err: 2.8, turn: 6.0, acc: 1.0 },
  { react: 0.2, err: 1.5, turn: 9.0, acc: 1.3 },
  { react: 0.11, err: 0.8, turn: 13.0, acc: 1.7 }
];
const ZOOMS = { sniper: [1, 2.4, 5], rifle: [1, 1.8] };
const BOMB_TIME = 40, PLANT_TIME = 3.2, DEFUSE_TIME = 5, ROUND_TIME = 115, FREEZE_TIME = 7, WIN_ROUNDS = 6;
const TDM_KILLS = 30, TDM_TIME = 360;
// ---- режимы (1.1) ----
const MODES = [
  { id: 'tdm', short: 'Команды', ico: '⚔️', name: 'Командный бой', desc: '5 на 5. До ' + TDM_KILLS + ' убийств, мгновенный респавн, оружие из вашего набора.' },
  { id: 'bomb', short: 'Бомба', ico: '💣', name: 'Закладка бомбы', desc: 'Раунды и экономика. Террористы ставят C4 на A или B, спецназ обезвреживает. До ' + WIN_ROUNDS + ' побед.' },
  { id: 'gun', short: 'Гонка', ico: '🔫', name: 'Гонка вооружений', desc: 'Каждое убийство — новое оружие по лестнице из 13 стволов. Победит тот, кто убьёт ножом последним.' },
  { id: 'snow', short: 'Снежный', ico: '❄️', name: 'Снежный бой', desc: 'Новогодний режим! Снегомёты и снежки на зимней карте, 3 попадания — и ты вне игры. До 25 попаданий.' },
  { id: 'duel', short: 'Дуэль', ico: '🎯', name: 'Дуэль 1×1', desc: 'Один на один против сильного бота. Ваше оружие из набора, до 10 убийств.' }
];
const modeInfo = id => MODES.find(m => m.id === id) || MODES[0];
const mapModeOf = id => id === 'bomb' ? 'bomb' : 'tdm';
const GUN_LADDER = ['r8', 'deagle', 'tec9', 'mac10', 'mp5', 'p90', 'sm1014', 'akr12', 'm4', 'scar', 'svd', 'awm', 'knife'];
function killLimit() { return GM.variant === 'snow' ? 25 : GM.variant === 'duel' ? 10 : TDM_KILLS; }
function giveGun(p) {
  const wid = GUN_LADDER[Math.min(p.gunLvl, GUN_LADDER.length - 1)], w = WEAPONS[wid];
  p.gren = newGren();
  if (w.type === 'knife') { p.slots.primary = null; p.slots.secondary = null; p.slots.knife = p === GM.me ? SAVE.d.loadout.knife : 'knife'; p.cur = 'knife'; }
  else if (w.type === 'pistol') { p.slots.primary = null; setSlot(p, 'secondary', wid); p.cur = 'secondary'; }
  else { p.slots.secondary = null; setSlot(p, 'primary', wid); p.cur = 'primary'; }
  p.armor = 100; p.switchT = 0.45; p.reloading = false;
}
function variantHud(me) {
  if (GM.variant === 'gun') { const n = WEAPONS[GUN_LADDER[Math.min(me.gunLvl, GUN_LADDER.length - 1)]].name; return 'Уровень ' + (me.gunLvl + 1) + '/' + GUN_LADDER.length + ' · ' + n; }
  if (GM.variant === 'snow') return '❄️ Снежный бой · до ' + killLimit();
  if (GM.variant === 'duel') return '🎯 Дуэль · до ' + killLimit() + ' убийств';
  return 'До ' + TDM_KILLS + ' убийств';
}

const WORLD = { team: 'W', name: 'Взрыв', kills: 0, money: 0, x: 0, y: 0, z: 0 };
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const fwdv = (y, p) => [Math.sin(y) * Math.cos(p || 0), Math.sin(p || 0), Math.cos(y) * Math.cos(p || 0)];
const rgt = y => [-Math.cos(y), 0, Math.sin(y)];
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

const GM = {
  variant: null, winter: false, mode: null, state: 'menu', paused: false, players: [], me: null, time: 0,
  grens: [], smokes: [], fires: [], shells: [], decals: [], parts: [], tracers: [], fx: [], bomb: null,
  score: { CT: 0, T: 0 }, round: 0, phase: '', phaseT: 0, matchT: 0, lose: { CT: 0, T: 0 },
  shake: 0, blind: 0, zoom: 0, spec: null, ended: false, stats: { kills: 0, hs: 0 }, pathBudget: 1, lastShotHeard: 0
};
const INP = { mx: 0, my: 0, lx: 0, ly: 0, fire: false, use: false, jumpP: false, reloadP: false, crouchP: false, slotP: null, scopeP: false };

const P3 = p => p === GM.me ? null : [p.x, p.y + 1.0, p.z];
function surfaceAt(p) {
  const c = MAP.g[Math.floor(p.z / 2)] && MAP.g[Math.floor(p.z / 2)][Math.floor(p.x / 2)];
  if (c === '_' || c === '=' ) return p.y > 3 ? (c === '_' ? 'metal' : 'tile') : 'stone';
  if (c === 'A' || c === 'B') return 'tile';
  return MAP.theme.env.step;
}
function eyeH(p) { return p.crouch ? EYEC : EYE; }
function eyePos(p) { return [p.x, p.y + p.eye, p.z]; }
function curWid(p) {
  if (p.cur === 'gren' || p.cur === 'c4') return null;
  let id = p.cur === 'knife' ? p.slots.knife : p.slots[p.cur];
  if (!id) id = p.slots.primary || p.slots.secondary || p.slots.knife || 'knife'; // пустой слот — не оставляем руки пустыми
  return id;
}
function curW(p) { const id = curWid(p); return id ? WEAPONS[id] : null; }
function skinOf(p, wid) {
  if (p === GM.me) return SAVE.skinFor(wid);
  if (!p.skins[wid]) {
    let id = wid + ':d';
    if (Math.random() < 0.35) { const ti = Math.floor(Math.random() * THEMES.length); id = wid + ':' + ti; }
    p.skins[wid] = getSkin(id);
  }
  return p.skins[wid];
}

function mkPlayer(team, bot, name) {
  return {
    id: Math.random(), team, bot, name, hp: 100, armor: 0, alive: false, money: 800, kills: 0, deaths: 0,
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, onGround: true, crouch: false, eye: EYE,
    slots: { primary: null, secondary: null, knife: 'knife' }, ammo: {}, cur: 'secondary', skins: {},
    gren: newGren(), curGren: 'he', hasBomb: false, kit: false, landT: 0, swayX: 0, swayY: 0,
    fireT: 0, reloading: false, reloadT: 0, switchT: 0, throwT: 0, muzzleT: 0, recoilAcc: 0, kickP: 0, kickY: 0,
    walk: 0, deadT: 0, spawnProt: 0, respawnT: 0, blindT: 0, useHold: false, plantP: 0, defP: 0, stepT: 0, vmKick: 0,
    ai: bot ? { path: null, pi: 0, goal: null, repathT: Math.random(), percT: Math.random() * 0.2, target: null, seen: false, lostT: 9,
      reactT: 0, strafeT: 0, strafeD: 1, last: null, heard: null, heardT: 0, stuckT: 0, lp: [0, 0], lpT: 0.5, burstT: 0, pauseT: 0,
      role: 'roam', site: null, aimHead: false, idleT: 0, lookYaw: 0, settle: 0, gT: 0 } : null
  };
}
function addAmmo(p, wid) { const w = WEAPONS[wid]; p.ammo[wid] = { mag: w.mag, res: w.res }; }
function setSlot(p, slot, wid) { p.slots[slot] = wid; addAmmo(p, wid); }

const BOT_PRIMARY = ['m4', 'm4', 'akr', 'akr', 'akr12', 'famas', 'm16', 'fal', 'aug', 'mp7', 'mp5', 'ump', 'p90', 'vector', 'sm1014', 'fp6', 'awm', 'm40', 'm110', 'm60', 'scar', 'scar', 'mac10', 'bizon', 'svd', 'dbl'];
const BOT_SEC = ['g22', 'usp', 'p350', 'tec9', 'fs', 'deagle', 'r8'];

function giveLoadout(p, full) {
  p.gren = newGren(); p.kit = false; p.cur = 'secondary';
  if (GM.variant === 'gun') { if (p.gunLvl === undefined) p.gunLvl = 0; giveGun(p); p.curGren = 'he'; return; }
  if (GM.variant === 'snow') {
    setSlot(p, 'primary', 'snowgun'); setSlot(p, 'secondary', 'snowball'); p.slots.knife = 'knife';
    p.armor = 0; p.cur = 'primary'; p.curGren = 'he'; return;
  }
  if (GM.mode === 'tdm' || full) {
    if (p === GM.me) {
      setSlot(p, 'primary', SAVE.d.loadout.primary); setSlot(p, 'secondary', SAVE.d.loadout.secondary);
      p.slots.knife = SAVE.d.loadout.knife;
    } else {
      setSlot(p, 'primary', BOT_PRIMARY[Math.floor(Math.random() * BOT_PRIMARY.length)]);
      setSlot(p, 'secondary', BOT_SEC[Math.floor(Math.random() * BOT_SEC.length)]);
      p.slots.knife = ['knife', 'knife', 'karambit', 'bayonet'][Math.floor(Math.random() * 4)];
    }
    p.armor = 100; p.gren = Object.assign(newGren(), { he: 1, flash: 1, smoke: 1 }); p.cur = 'primary';
  } else {
    p.slots.primary = null;
    setSlot(p, 'secondary', p.team === 'CT' ? 'usp' : 'g22');
    p.slots.knife = p === GM.me ? SAVE.d.loadout.knife : 'knife';
    p.armor = 0;
  }
  p.curGren = 'he';
}
function spawnPoint(team) {
  const list = team === 'CT' ? MAP.spawnCT : MAP.spawnT;
  let best = null, bd = -1;
  for (let i = 0; i < 6; i++) {
    const s = list[Math.floor(Math.random() * list.length)];
    let md = 1e9;
    for (const q of GM.players) if (q.alive) md = Math.min(md, Math.hypot(q.x - s[0], q.z - s[2]) * (q.team === team ? 0.35 : 1));
    if (md > bd) { bd = md; best = s; }
  }
  return best;
}
function placeAt(p, s) {
  p.x = s[0]; p.y = 0; p.z = s[2]; p.vx = p.vy = p.vz = 0; p.onGround = true; p.crouch = false; p.eye = EYE;
  p.yaw = p.team === 'CT' ? -Math.PI / 2 : Math.PI / 2 + 0.2; p.pitch = 0;
  if (p.team === 'T') p.yaw = Math.PI * 0.5 + Math.PI * 0.5; // на север/запад
}
function spawn(p, s) {
  p.alive = true; p.hp = 100; p.deadT = 0; p.reloading = false; p.fireT = 0; p.switchT = 0.4; p.throwT = 0;
  p.plantP = p.defP = 0; p.useHold = false; p.blindT = 0; p.kickP = 0; p.recoilAcc = 0;
  placeAt(p, s || spawnPoint(p.team));
  // лицом к центру карты
  p.yaw = Math.atan2(MAP.W - p.x, MAP.H - p.z);
  if (p.ai) { p.ai.path = null; p.ai.target = null; p.ai.seen = false; p.ai.goal = null; p.ai.lostT = 9; p.ai.heard = null; p.ai.last = null; p.ai.repathT = Math.random() * 1.2; }
}

function startMatch(modeId, side, mapId) {
  const mode = mapModeOf(modeId);
  GM.winter = modeId === 'snow' || mapId === 'snowtown' || SAVE.d.settings.winter !== false;
  GM.variant = (modeId === 'gun' || modeId === 'snow' || modeId === 'duel') ? modeId : null;
  loadMap(mapId || mapsFor(mode)[0].id); initWorld();
  GM.fires = []; GM.shells = []; GM.decals = []; GM.stains = []; GM.scorch = [];
  GM.mode = mode; GM.players = []; GM.grens = []; GM.smokes = []; GM.parts = []; GM.tracers = []; GM.fx = []; GM.bomb = null;
  GM.score = { CT: 0, T: 0 }; GM.round = 0; GM.ended = false; GM.paused = false; GM.stats = { kills: 0, hs: 0 }; GM.lose = { CT: 0, T: 0 };
  GM.blind = 0; GM.zoom = 0; GM.shake = 0;
  if (side === 'rand') side = Math.random() < 0.5 ? 'CT' : 'T';
  GM.side = side;
  const names = BOT_NAMES.slice().sort(() => Math.random() - 0.5);
  const me = mkPlayer(side, false, SAVE.d.nick || 'Игрок'); GM.me = me; GM.players.push(me);
  const other = side === 'CT' ? 'T' : 'CT';
  const nAlly = GM.variant === 'duel' ? 0 : 4, nEn = GM.variant === 'duel' ? 1 : 5;
  for (let i = 0; i < nAlly; i++) GM.players.push(mkPlayer(side, true, names.pop()));
  for (let i = 0; i < nEn; i++) GM.players.push(mkPlayer(other, true, names.pop()));
  GM.players.forEach((p, i) => { p.idx = i; });
  GM.state = 'play';
  if (mode === 'tdm') {
    GM.matchT = TDM_TIME; GM.phase = 'live'; GM.phaseT = 0;
    for (const p of GM.players) { giveLoadout(p, true); spawn(p); p.spawnProt = 2; }
    UI.banner(modeInfo(modeId).name + (GM.variant === 'gun' ? '' : ' — до ' + killLimit() + ' убийств'), '#ffffff');
  } else {
    GM.round = 0;
    for (const p of GM.players) { p.money = 800; giveLoadout(p, false); }
    startRound(true);
  }
  GM.spec = null; UI.onMatchStart();
}

// ---------- режим «Закладка бомбы» ----------
function startRound(first) {
  GM.round++;
  GM.bomb = { state: 'none', x: 0, y: 0, z: 0, timer: 0, carrier: null, site: null, beep: 0 };
  const sCT = MAP.spawnCT.slice().sort(() => Math.random() - 0.5), sT = MAP.spawnT.slice().sort(() => Math.random() - 0.5);
  let ci = 0, ti = 0;
  for (const p of GM.players) {
    const wasAlive = p.alive;
    if (!first && !wasAlive) { p.armor = 0; giveLoadout(p, false); }
    if (p.team === 'T') p.hasBomb = false;
    spawn(p, p.team === 'CT' ? sCT[ci++ % sCT.length] : sT[ti++ % sT.length]);
    if (wasAlive || first) { p.cur = p.slots.primary ? 'primary' : 'secondary'; } else p.cur = 'secondary';
    p.spawnProt = 0;
    for (const sl of ['primary', 'secondary']) if (p.slots[sl]) addAmmo(p, p.slots[sl]);
    if (p.ai) botBuy(p);
  }
  const ts = GM.players.filter(p => p.team === 'T');
  const carrier = ts[Math.floor(Math.random() * ts.length)];
  carrier.hasBomb = true; GM.bomb.state = 'carried'; GM.bomb.carrier = carrier;
  GM.phase = 'freeze'; GM.phaseT = FREEZE_TIME; GM.zoom = 0;
  UI.banner('Раунд ' + GM.round, '#ffffff');
  UI.showBuy(true);
}
function endRound(winner, why) {
  if (GM.phase === 'post' || GM.ended) return;
  GM.phase = 'post'; GM.phaseT = 4.5;
  GM.score[winner]++;
  const loser = winner === 'CT' ? 'T' : 'CT';
  GM.lose[winner] = 0; GM.lose[loser] = Math.min(4, GM.lose[loser] + 1);
  for (const p of GM.players) {
    if (p.team === winner) p.money = Math.min(16000, p.money + 3250);
    else p.money = Math.min(16000, p.money + 1400 + GM.lose[loser] * 500 - 500);
  }
  UI.banner(why, winner === 'CT' ? '#5aa8ff' : '#ffb84a');
  if (GM.me.team === winner) SND.win(); else SND.lose();
  UI.showBuy(false);
  if (GM.score[winner] >= WIN_ROUNDS) setTimeout(() => endMatch(winner), 3200);
}
function checkRoundEnd() {
  if (GM.mode !== 'bomb' || GM.phase !== 'live') return;
  const ct = GM.players.filter(p => p.team === 'CT' && p.alive).length;
  const t = GM.players.filter(p => p.team === 'T' && p.alive).length;
  const bs = GM.bomb.state;
  if (bs === 'planted') {
    if (ct === 0) endRound('T', 'Спецназ уничтожен — террористы побеждают');
  } else {
    if (ct === 0) endRound('T', 'Спецназ уничтожен');
    else if (t === 0) endRound('CT', 'Террористы уничтожены');
  }
}
function botBuy(p) {
  if (p.team === 'CT' && p.armor < 50 && p.money > 1000) { p.armor = 100; p.money -= ARMOR_PRICE; }
  if (p.team === 'T' && p.armor < 50 && p.money > 1000) { p.armor = 100; p.money -= ARMOR_PRICE; }
  if (!p.slots.primary) {
    const opts = BOT_PRIMARY.filter(id => WEAPONS[id].price <= p.money - 200 && (WEAPONS[id].type !== 'sniper' || Math.random() < 0.3));
    if (opts.length && p.money >= 1200) {
      const rifles = opts.filter(id => WEAPONS[id].price >= 2250);
      const pool = (rifles.length && Math.random() < 0.8) ? rifles : opts;
      const id = pool[Math.floor(Math.random() * pool.length)];
      p.money -= WEAPONS[id].price; setSlot(p, 'primary', id); p.cur = 'primary';
    }
  }
  if (p.money > 800 && p.gren.he === 0 && Math.random() < 0.6) { p.gren.he = 1; p.money -= 300; }
  if (p.money > 600 && p.gren.smoke === 0 && Math.random() < 0.4) { p.gren.smoke = 1; p.money -= 300; }
  if (p.money > 500 && p.gren.flash === 0 && Math.random() < 0.4) { p.gren.flash = 1; p.money -= 200; }
  if (p.money > 900 && p.gren.molotov === 0 && gTotal(p.gren) < GREN_TOTAL_MAX && Math.random() < 0.45) { p.gren.molotov = 1; p.money -= 400; }
  if (p.money > 300 && p.gren.decoy === 0 && gTotal(p.gren) < GREN_TOTAL_MAX && Math.random() < 0.15) { p.gren.decoy = 1; p.money -= 50; }
  if (p.team === 'CT' && p.money > 600 && Math.random() < 0.6) { p.kit = true; p.money -= KIT_PRICE; }
}
function buyItem(p, kind, id) {
  if (GM.mode !== 'bomb' || GM.phase !== 'freeze' && !(GM.phase === 'live' && GM.phaseT > ROUND_TIME - 15)) return false;
  if (!p.alive) return false;
  if (kind === 'armor') { if (p.armor >= 100 || p.money < ARMOR_PRICE) return false; p.money -= ARMOR_PRICE; p.armor = 100; return true; }
  if (kind === 'gren') {
    const g = GREN[id]; if (p.gren[id] >= g.max || p.money < g.price || gTotal(p.gren) >= GREN_TOTAL_MAX) return false;
    p.money -= g.price; p.gren[id]++; return true;
  }
  if (kind === 'kit') { if (p.team !== 'CT' || p.kit || p.money < KIT_PRICE) return false; p.money -= KIT_PRICE; p.kit = true; return true; }
  const w = WEAPONS[id]; if (!w || p.money < w.price) return false;
  if (w.type === 'pistol') { p.money -= w.price; setSlot(p, 'secondary', id); p.cur = 'secondary'; }
  else { p.money -= w.price; setSlot(p, 'primary', id); p.cur = 'primary'; }
  p.switchT = 0.4; p.reloading = false;
  return true;
}
function endMatch(winner) {
  if (GM.ended) return; GM.ended = true; GM.state = 'end';
  const me = GM.me, win = winner === me.team;
  let gold;
  if (GM.mode === 'tdm') gold = (win ? 400 : 150) + me.kills * 8;
  else gold = (win ? 700 : 250) + me.kills * 10 + GM.score[me.team] * 15;
  SAVE.d.stats.matches++; if (win) SAVE.d.stats.wins++;
  SAVE.d.stats.kills += me.kills; SAVE.d.stats.deaths += me.deaths; SAVE.d.stats.hs += GM.stats.hs;
  SAVE.addGold(gold);
  if (win) SND.win(); else SND.lose();
  UI.matchEnd({ win, gold, kills: me.kills, deaths: me.deaths, score: { CT: GM.score.CT, T: GM.score.T }, mode: GM.mode, team: me.team });
}

// ---------- физика тела ----------
function stepBody(p, dt, wx, wz, speed, jump) {
  const acc = p.onGround ? 42 : 7;
  const tx = wx * speed, tz = wz * speed, dvx = tx - p.vx, dvz = tz - p.vz, dl = Math.hypot(dvx, dvz), md = acc * dt;
  if (dl <= md) { p.vx = tx; p.vz = tz; } else { p.vx += dvx / dl * md; p.vz += dvz / dl * md; }
  const wasGround = p.onGround;
  if (jump && p.onGround) { p.vy = JUMP; p.onGround = false; SND.play('jump', P3(p), p === GM.me ? 0.6 : 1); }
  const h = p.crouch ? PHC : PH;
  let nx = p.x + p.vx * dt;
  if (!MAP.collides(nx, p.y, p.z, PR, h)) p.x = nx;
  else {
    const top = p.onGround ? MAP.topAt(nx, p.y, p.z, PR, p.y + 0.56) : -1e9;
    if (top > p.y + 0.001 && !MAP.collides(nx, top + 0.003, p.z, PR, h)) { p.x = nx; p.y = top + 0.003; } else p.vx = 0;
  }
  let nz = p.z + p.vz * dt;
  if (!MAP.collides(p.x, p.y, nz, PR, h)) p.z = nz;
  else {
    const top = p.onGround ? MAP.topAt(p.x, p.y, nz, PR, p.y + 0.56) : -1e9;
    if (top > p.y + 0.001 && !MAP.collides(p.x, top + 0.003, nz, PR, h)) { p.z = nz; p.y = top + 0.003; } else p.vz = 0;
  }
  p.vy -= GRAV * dt;
  const vy0 = p.vy;
  const ny = p.y + p.vy * dt;
  if (MAP.collides(p.x, ny, p.z, PR, h)) {
    if (p.vy < 0) {
      const top = MAP.topAt(p.x, ny, p.z, PR, p.y + 0.7);
      if (top > -1e8) p.y = top + 0.0005;
      p.onGround = true;
    } else p.onGround = false;
    p.vy = 0;
    if (!wasGround && p.onGround && vy0 < -3.5) { const k = clamp(-vy0 / 12, 0.25, 1); p.landT = k; SND.play('land', P3(p), k); if (vy0 < -13 && p === GM.me) GM.shake = Math.max(GM.shake, 0.4); }
  } else { p.y = ny; p.onGround = false; if (p.y < -30) { p.y = 0; } }
}
function setCrouch(p, want) {
  if (want === p.crouch) return;
  if (!want && MAP.collides(p.x, p.y, p.z, PR, PH)) return;
  p.crouch = want; SND.play('crouch', P3(p), 0.7);
}

// ---------- бой ----------
function rayAABB(ox, oy, oz, dx, dy, dz, x0, y0, z0, x1, y1, z1) {
  let t0 = 0, t1 = 1e9;
  const o = [ox, oy, oz], d = [dx, dy, dz], lo = [x0, y0, z0], hi = [x1, y1, z1];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) return -1; }
    else {
      let a = (lo[i] - o[i]) / d[i], b = (hi[i] - o[i]) / d[i];
      if (a > b) { const t = a; a = b; b = t; }
      if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return -1;
    }
  }
  return t0;
}
function raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r) {
  const mx = ox - cx, my = oy - cy, mz = oz - cz;
  const b = mx * dx + my * dy + mz * dz, c = mx * mx + my * my + mz * mz - r * r;
  if (c > 0 && b > 0) return -1;
  const disc = b * b - c; if (disc < 0) return -1;
  const t = -b - Math.sqrt(disc); return t < 0 ? 0 : t;
}
function rayPlayers(att, ox, oy, oz, dx, dy, dz, maxT) {
  let best = null;
  for (const p of GM.players) {
    if (!p.alive || p === att || p.team === att.team) continue;
    const h = p.crouch ? PHC : PH;
    const hc = p.crouch ? 1.08 : 1.58;
    let t = raySphere(ox, oy, oz, dx, dy, dz, p.x, p.y + hc, p.z, 0.2);
    if (t >= 0 && t < maxT && (!best || t < best.t)) best = { p, t, zone: 'head' };
    t = rayAABB(ox, oy, oz, dx, dy, dz, p.x - 0.3, p.y, p.z - 0.3, p.x + 0.3, p.y + h - 0.32, p.z + 0.3);
    if (t >= 0 && t < maxT && (!best || t < best.t)) {
      const hy = oy + dy * t - p.y;
      best = { p, t, zone: hy < (p.crouch ? 0.5 : 0.8) ? 'leg' : 'body' };
    }
  }
  return best;
}
function smokeBlocks(ax, ay, az, bx, by, bz) {
  for (const s of GM.smokes) {
    if (s.t < 0.6) continue;
    const dx = bx - ax, dy = by - ay, dz = bz - az, l2 = dx * dx + dy * dy + dz * dz;
    let t = ((s.x - ax) * dx + (s.y - ay) * dy + (s.z - az) * dz) / (l2 || 1); t = clamp(t, 0, 1);
    const px = ax + dx * t - s.x, py = ay + dy * t - s.y, pz = az + dz * t - s.z;
    if (px * px + py * py + pz * pz < s.r * s.r * 0.7) return true;
  }
  return false;
}
function visible(a, b) {
  const ex = a.x, ey = a.y + eyeH(a), ez = a.z;
  const cy = b.y + (b.crouch ? 0.8 : 1.2), hy = b.y + (b.crouch ? 1.08 : 1.58);
  if (MAP.los(ex, ey, ez, b.x, cy, b.z) && !smokeBlocks(ex, ey, ez, b.x, cy, b.z)) return true;
  return MAP.los(ex, ey, ez, b.x, hy, b.z) && !smokeBlocks(ex, ey, ez, b.x, hy, b.z);
}
function spreadDeg(p, w) {
  let s = w.spread; const sp = Math.hypot(p.vx, p.vz), z = (p === GM.me ? GM.zoom : 0);
  if (w.type === 'sniper') s = z > 0 ? 0.08 : w.spread * 1.3;
  else if (z > 0) s *= 0.5;
  s *= 1 + Math.min(1, sp / 4.5) * (w.type === 'sniper' ? 2.5 : 1.1);
  if (!p.onGround) s *= 3;
  if (p.crouch) s *= 0.6;
  s += p.recoilAcc * 0.3;
  return s;
}
function playerFire(p) {
  const w = curW(p); if (!w || p.fireT > 0 || p.switchT > 0 || p.throwT > 0) return false;
  if (w.type === 'knife') return knifeAttack(p, w);
  const am = p.ammo[w.id];
  if (p.reloading) return false;
  if (am.mag <= 0) { if (am.res > 0) startReload(p); else { p.fireT = 0.3; SND.dry(P3(p)); } return false; }
  am.mag--; p.fireT = 1 / w.rof; p.muzzleT = 0.06; p.vmKick = 1;
  const ox = p.x, oy = p.y + p.eye, oz = p.z;
  const sp = spreadDeg(p, w) * Math.PI / 180;
  const pit = p.pitch + (p === GM.me ? p.kickP : 0), yw = p.yaw + (p === GM.me ? p.kickY : 0);
  const mdl = weaponModel(w);
  for (let i = 0; i < w.pellets; i++) {
    const e1 = (Math.random() + Math.random() - 1) * sp, e2 = (Math.random() + Math.random() - 1) * sp;
    const d = fwdv(yw + e1, pit + e2);
    fireRay(p, w, ox, oy, oz, d[0], d[1], d[2], i === 0);
  }
  // отдача
  if (p === GM.me) {
    const ra = p.recoilAcc, wh = hashStr(w.id);
    p.kickP += w.recoil * 0.0125 * (0.85 + Math.min(ra, 6) * 0.09) * rand(0.85, 1.15) * (p.crouch ? 0.8 : 1);
    p.kickY += (Math.sin(ra * 1.45 + wh) * 0.7 + rand(-0.3, 0.3)) * w.recoil * 0.0045;
    p.recoilAcc = Math.min(9, p.recoilAcc + 1);
    GM.shake = Math.max(GM.shake, w.type === 'sniper' || w.type === 'shotgun' ? 0.25 : w.type === 'lmg' ? 0.14 : 0.06);
  }
  // звук
  const dist = p === GM.me ? 0 : Math.hypot(p.x - GM.me.x, p.z - GM.me.z);
  SND.shot(w.snow ? 'snow' : w.type, 1, p === GM.me ? null : [p.x, p.y + 1.4, p.z], 0.88 + (hashStr(w.id) % 25) / 100);
  if (w.type === 'shotgun') setTimeout(() => SND.play('pump', P3(p), 0.7), 350);
  if (w.type === 'sniper') setTimeout(() => SND.play('bolt', P3(p), 0.7), 450);
  if (!w.snow && w.type !== 'shotgun' && w.type !== 'sniper' && GM.shells && (p === GM.me || dist < 30)) {
    const f0 = fwdv(p.yaw), r0 = rgt(p.yaw);
    GM.shells.push({ x: p.x + f0[0] * 0.45 + r0[0] * 0.2, y: p.y + p.eye - 0.22, z: p.z + f0[2] * 0.45 + r0[2] * 0.2, vx: r0[0] * rand(1.5, 2.6) + f0[0] * 0.3, vy: rand(1.5, 2.8), vz: r0[2] * rand(1.5, 2.6) + f0[2] * 0.3, rx: rand(0, 3), ry: rand(0, 3), life: 2.5, snd: false });
  }
  // враги слышат выстрел
  for (const b of GM.players) if (b.ai && b.alive && b.team !== p.team && Math.hypot(b.x - p.x, b.z - p.z) < 45) { b.ai.heard = [p.x, p.y, p.z]; b.ai.heardT = 5; }
  if (am.mag === 0 && am.res > 0) setTimeout(() => { if (p.alive && curW(p) === w) startReload(p); }, 250);
  return true;
}
const hashStr = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973; return h; };
function hitNormal(x, y, z, dx, dy, dz) {
  const e = 0.04; let best = null, bv = 0;
  const axes = [[1, 0, 0, dx], [0, 1, 0, dy], [0, 0, 1, dz]];
  for (const a of axes) { const s = a[3] > 0 ? -1 : 1; if (Math.abs(a[3]) <= bv) continue; if (!MAP.collides(x + a[0] * e * s, y + a[1] * e * s, z + a[2] * e * s, 0.005, 0.005)) { best = [a[0] * s, a[1] * s, a[2] * s]; bv = Math.abs(a[3]); } }
  return best || [-dx, -dy, -dz];
}
function falloff(w, d) { const r = w.range; return d < r * 0.6 ? 1 : Math.max(0.5, 1 - (d - r * 0.6) / (r * 1.5)); }
function fireRay(p, w, ox, oy, oz, dx, dy, dz, first) {
  // прострел деревянных преград (ящики): до 2 штук, урон падает
  const maxR = w.range * 2.5; let tot = 0, tw = 0, wmul = 1, walls = 0, cx = ox, cy = oy, cz = oz;
  for (;;) {
    tw = MAP.ray(cx, cy, cz, dx, dy, dz, maxR - tot);
    const bx = MAP.RAYI.box;
    if (bx && bx.k === 'wood' && walls < 2 && !w.snow && w.type !== 'shotgun' && tw < maxR - tot - 0.5) {
      const ex = Math.min(MAP.RAYI.exit, tw + 1.6), x1 = cx + dx * tw, y1 = cy + dy * tw, z1 = cz + dz * tw, x2 = cx + dx * ex, y2 = cy + dy * ex, z2 = cz + dz * ex;
      for (const [hx_, hy_, hz_, sgn] of [[x1, y1, z1, -1], [x2, y2, z2, 1]]) {
        const n = hitNormal(hx_, hy_, hz_, dx, dy, dz);
        GM.decals.push({ x: hx_, y: hy_, z: hz_, nx: n[0], ny: n[1], nz: n[2], s: 0.1, c: [0.07, 0.04, 0.02], life: 40 });
        for (let i = 0; i < 4; i++) GM.parts.push({ x: hx_, y: hy_, z: hz_, vx: dx * sgn * -1 + rand(-1, 1), vy: rand(0.2, 1.5), vz: dz * sgn * -1 + rand(-1, 1), life: rand(0.4, 0.8), s: 0.06, c: [0.55, 0.38, 0.2], g: 8 });
      }
      SND.play('hitStone', [x1, y1, z1], 0.8);
      if (GM.decals.length > 90) GM.decals.splice(0, GM.decals.length - 90);
      wmul *= 0.6; walls++; tot += ex + 0.03; cx = ox + dx * tot; cy = oy + dy * tot; cz = oz + dz * tot;
      continue;
    }
    break;
  }
  tw += tot;
  const hit = rayPlayers(p, ox, oy, oz, dx, dy, dz, tw);
  const tend = hit ? hit.t : tw;
  const hx = ox + dx * tend, hy = oy + dy * tend, hz = oz + dz * tend;
  // трасса
  if (first || w.pellets > 1) {
    const f = fwdv(p.yaw), r = rgt(p.yaw);
    const sx = p === GM.me ? ox + f[0] * 0.7 + r[0] * 0.16 : ox + f[0] * 0.6 + r[0] * 0.2, sy = p === GM.me ? oy - 0.16 : oy - 0.2, sz = p === GM.me ? oz + f[2] * 0.7 + r[2] * 0.16 : oz + f[2] * 0.6 + r[2] * 0.2;
    if (tend > 4) GM.tracers.push({ x0: sx, y0: sy, z0: sz, x1: hx, y1: hy, z1: hz, t: 0.07, snow: !!w.snow });
  }
  if (hit) {
    const t = hit.p; let m = hit.zone === 'head' ? w.hs : hit.zone === 'leg' ? 0.75 : 1;
    const dmg = w.dmg * m * falloff(w, tend) * wmul;
    blood(hx, hy, hz, hit.zone === 'head' ? 16 : 10, dx, dz); stain(t.x + dx * 0.6, t.y + 0.012, t.z + dz * 0.6, rand(0.15, 0.35));
    damage(t, dmg, p, hit.zone === 'head', w, w.pen, [ox, oz]);
  } else if (tend < w.range * 2.4) {
    sparks(hx, hy, hz, 5, dx, dy, dz);
    const nrm = hitNormal(hx, hy, hz, dx, dy, dz);
    if (first || Math.random() < 0.3) {
      const st = MAP.theme.env.step;
      if (GM.decals) { GM.decals.push({ x: hx, y: hy, z: hz, nx: nrm[0], ny: nrm[1], nz: nrm[2], s: 0.07 + Math.random() * 0.06, c: w.snow ? [0.96, 0.98, 1] : [0.06, 0.06, 0.06], life: 25 }); if (GM.decals.length > 70) GM.decals.shift(); }
      const sn = st === 'sand' ? 'hitDirt' : (st === 'metal' || hy > 3.2) ? 'hitMetal' : 'hitStone';
      SND.play(sn, [hx, hy, hz], 0.9);
      if (Math.abs(dx * nrm[0] + dy * nrm[1] + dz * nrm[2]) < 0.35 && Math.random() < 0.6) SND.play('ric', [hx, hy, hz], 0.8);
      for (let i = 0; i < 3; i++) GM.parts.push({ x: hx, y: hy, z: hz, vx: nrm[0] * 0.8 + rand(-0.5, 0.5), vy: rand(0.2, 1.2), vz: nrm[2] * 0.8 + rand(-0.5, 0.5), life: rand(0.4, 0.8), s: 0.12, c: st === 'sand' ? [0.8, 0.7, 0.5] : [0.7, 0.7, 0.7], g: -0.5 });
    }
  }
  if (first && p !== GM.me && p.team !== GM.me.team && GM.me.alive) {
    const ex = GM.me.x, ey = GM.me.y + GM.me.eye, ez = GM.me.z, vx = hx - ox, vy = hy - oy, vz = hz - oz, L2 = vx * vx + vy * vy + vz * vz || 1;
    const tt = clamp(((ex - ox) * vx + (ey - oy) * vy + (ez - oz) * vz) / L2, 0, 1);
    const cx = ox + vx * tt, cy = oy + vy * tt, cz = oz + vz * tt, dd = Math.hypot(cx - ex, cy - ey, cz - ez);
    if (dd < 3 && tt > 0.02) SND.play('whiz', [cx, cy, cz], 1 - dd / 4);
  }
}
function knifeAttack(p, w) {
  p.fireT = 1 / w.rof; p.vmKick = 1; SND.shot('knife', 1, P3(p));
  const f = fwdv(p.yaw, p.pitch), ox = p.x, oy = p.y + p.eye, oz = p.z;
  let best = null, bd = w.range;
  for (const t of GM.players) {
    if (!t.alive || t.team === p.team) continue;
    const dx = t.x - ox, dy = (t.y + 1.0) - oy, dz = t.z - oz, d = Math.hypot(dx, dy, dz);
    if (d > bd + 0.3) continue;
    const dot = (dx * f[0] + dy * f[1] + dz * f[2]) / d;
    if (dot > 0.6 && MAP.los(ox, oy, oz, t.x, t.y + 1.0, t.z)) { best = t; bd = d; }
  }
  if (best) {
    const tf = fwdv(best.yaw), back = (tf[0] * f[0] + tf[2] * f[2]) > 0.4;
    damage(best, back ? 120 : w.dmg, p, false, w, 0.8, [ox, oz]);
    blood(best.x, best.y + 1.1, best.z, 8, f[0], f[2]); SND.play('knifehit', [best.x, best.y + 1, best.z], 1);
  }
  return true;
}
function startReload(p) {
  const w = curW(p); if (!w || w.type === 'knife' || p.reloading) return;
  const am = p.ammo[w.id]; if (am.mag >= w.mag || am.res <= 0) return;
  p.reloading = true; p.reloadT = w.reload; if (p === GM.me) GM.zoom = 0; SND.reloadStages(w, P3(p));
}
function updateReload(p, dt) {
  if (!p.reloading) return;
  p.reloadT -= dt;
  if (p.reloadT <= 0) {
    const w = curW(p); p.reloading = false;
    if (w && p.ammo[w.id]) { const am = p.ammo[w.id], need = w.mag - am.mag, take = Math.min(need, am.res); am.mag += take; am.res -= take; }
  }
}
function selectSlot(p, slot) {
  if (!p.alive) return;
  if (slot === 'gren') {
    const keys = GKEYS.filter(k => p.gren[k] > 0);
    if (!keys.length) return;
    if (p.cur === 'gren') { p.curGren = keys[(keys.indexOf(p.curGren) + 1) % keys.length]; }
    else p.curGren = keys.indexOf(p.curGren) >= 0 ? p.curGren : keys[0];
  } else if (slot === 'c4') { if (!p.hasBomb) return; }
  else if (!p.slots[slot]) return;
  if (p.cur !== slot) { p.cur = slot; p.switchT = 0.38; p.reloading = false; if (p === GM.me) GM.zoom = 0; SND.play('draw', P3(p), 0.7); }
}
function throwGrenade(p, speedMul, aimPitch, aimYaw) {
  const t = p.curGren; if (p.gren[t] <= 0) return false;
  p.gren[t]--; p.throwT = 0.5; p.vmKick = 1;
  const pit = aimPitch !== undefined ? aimPitch : p.pitch + 0.12, yw = aimYaw !== undefined ? aimYaw : p.yaw;
  const d = fwdv(yw, pit), sp = 15 * (speedMul || 1);
  GM.grens.push({ type: t, x: p.x + d[0] * 0.5, y: p.y + p.eye - 0.1 + d[1] * 0.3, z: p.z + d[2] * 0.5,
    vx: d[0] * sp + p.vx * 0.5, vy: d[1] * sp + 1.5, vz: d[2] * sp + p.vz * 0.5, t: t === 'he' ? 2.0 : t === 'flash' ? 1.5 : t === 'molotov' ? 3.0 : t === 'decoy' ? 1.2 : 1.6, owner: p, spin: 0, stopped: false, age: 0, bT: 0 });
  SND.play('pin', P3(p), 0.8); setTimeout(() => SND.play('throw', P3(p), 0.8), 200);
  if (p.gren[t] <= 0) {
    const keys = GKEYS.filter(k => p.gren[k] > 0);
    if (keys.length) p.curGren = keys[0];
    else setTimeout(() => { if (p.cur === 'gren') { p.cur = p.slots.primary ? 'primary' : 'secondary'; p.switchT = 0.38; } }, 450);
  }
  return true;
}
function damage(t, dmg, att, head, w, pen, from) {
  if (!t.alive || t.spawnProt > 0 || GM.phase === 'freeze' || GM.ended) return;
  let hp = dmg;
  if (t.armor > 0) {
    hp = dmg * pen; t.armor = Math.max(0, t.armor - dmg * (1 - pen) * 0.5);
  }
  t.hp -= hp;
  if (t === GM.me) {
    SND.hurt(); GM.shake = Math.min(1, GM.shake + 0.25);
    if (from) UI.damage(Math.atan2(from[0] - t.x, from[1] - t.z), hp);
  }
  if (att === GM.me && t !== GM.me) { UI.hitMarker(head); head ? SND.headshot() : SND.hit(); }
  if (t !== GM.me) SND.play(head ? 'hitMetal' : 'flesh', [t.x, t.y + 1.2, t.z], 0.9);
  if (t.ai) { t.ai.heard = [att.x, att.y, att.z]; t.ai.heardT = 5; t.ai.hitT = 0.6; t.ai.hitFrom = [att.x, att.z]; if (!t.ai.target && att !== t) { t.ai.reactT = 0.12; } }
  if (t.hp <= 0) killPlayer(t, att, w, head);
}
function killPlayer(t, att, w, head) {
  for (let i = 0; i < 7; i++) stain(t.x + rand(-0.5, 0.5), t.y + 0.012, t.z + rand(-0.5, 0.5), rand(0.25, 0.55), 0.9);
  t.alive = false; t.hp = 0; t.deaths++; t.deadT = 0; t.useHold = false; t.plantP = t.defP = 0;
  if (att !== t && att.team !== t.team) {
    att.kills++;
    if (att === GM.me) { GM.stats.kills++; if (head) GM.stats.hs++; }
    if (GM.mode === 'bomb') att.money = Math.min(16000, att.money + (w ? w.reward : 300));
  }
  if (GM.mode === 'tdm') { if (att !== t) GM.score[att.team]++; t.respawnT = GM.variant === 'duel' ? 2 : 3; }
  if (GM.variant === 'gun' && att !== t && att.team !== t.team && att.alive) {
    if (att.gunLvl >= GUN_LADDER.length - 1) { setTimeout(() => endMatch(att.team), 50); }
    else { att.gunLvl++; giveGun(att); if (att === GM.me) UI.banner('Уровень ' + (att.gunLvl + 1) + ': ' + WEAPONS[GUN_LADDER[att.gunLvl]].name, '#ffd23a'); }
  }
  if (GM.variant === 'gun' && att !== t && w && w.type === 'knife' && t.gunLvl > 0) { t.gunLvl--; }
  UI.killFeed(att, t, w ? w.name : 'Взрыв', head);
  SND.play('die', P3(t), 0.9);
  if (t.hasBomb) { t.hasBomb = false; GM.bomb.state = 'dropped'; GM.bomb.x = t.x; GM.bomb.y = t.y; GM.bomb.z = t.z; GM.bomb.carrier = null; }
  if (t === GM.me) { GM.zoom = 0; GM.spec = null; UI.showBuy(false); }
  for (let i = 0; i < 6; i++) GM.parts.push({ x: t.x, y: t.y + 1, z: t.z, vx: rand(-2, 2), vy: rand(1, 4), vz: rand(-2, 2), life: 0.8, s: 0.08, c: GM.variant === 'snow' ? [0.95, 0.97, 1] : [0.6, 0.05, 0.05], g: 12 });
  if (GM.mode === 'tdm' && GM.variant !== 'gun') { if (GM.score[att.team] >= killLimit()) endMatch(att.team); }
  else checkRoundEnd();
}

// ---------- гранаты ----------
function explodeHE(g) {
  const o = g.owner; SND.explode(1, [g.x, g.y, g.z]);
  boom(g.x, g.y, g.z, 5, [1, 0.6, 0.2]);
  for (const p of GM.players) {
    if (!p.alive) continue;
    const dx = p.x - g.x, dy = p.y + 1.0 - g.y, dz = p.z - g.z, d = Math.hypot(dx, dy, dz);
    if (d > 9) continue;
    if (!MAP.los(g.x, g.y + 0.3, g.z, p.x, p.y + 1.0, p.z) && d > 1.6) continue;
    if (p.team === o.team && p !== o) continue;
    const dmg = 135 * Math.pow(1 - d / 9, 1.3) * (p === o ? 0.6 : 1);
    damage(p, dmg, o, false, { name: 'Граната', reward: 300 }, 0.5, [g.x, g.z]);
  }
  GM.shake = Math.max(GM.shake, clamp(1 - Math.hypot(g.x - GM.me.x, g.z - GM.me.z) / 25, 0, 1));
}
function explodeFlash(g) {
  SND.flashBang(1, [g.x, g.y, g.z]);
  GM.fx.push({ type: 'boom', x: g.x, y: g.y, z: g.z, t: 0, life: 0.25, r: 3, c: [1, 1, 1] });
  for (const p of GM.players) {
    if (!p.alive) continue;
    const ex = p.x, ey = p.y + p.eye, ez = p.z, dx = g.x - ex, dy = g.y - ey, dz = g.z - ez, d = Math.hypot(dx, dy, dz);
    if (d > 35 || !MAP.los(g.x, g.y, g.z, ex, ey, ez)) continue;
    const f = fwdv(p.yaw, p.pitch), dot = (dx * f[0] + dy * f[1] + dz * f[2]) / (d || 1);
    const dur = (dot > 0 ? 1.2 + dot * 3.6 : 0.5 + (1 + dot) * 0.8) * clamp(1.2 - d / 40, 0.3, 1);
    if (p === GM.me) { GM.blind = Math.max(GM.blind, dur); if (dur > 0.8) SND.ringing(Math.min(4, dur)); }
    p.blindT = Math.max(p.blindT, dur);
  }
}
function updateGrens(dt) {
  for (let i = GM.grens.length - 1; i >= 0; i--) {
    const g = GM.grens[i];
    g.t -= dt;
    if (!g.stopped) {
      g.vy -= GRAV * dt;
      const r = 0.1;
      g.age += dt; g.bT -= dt;
      const bounce = () => { if (g.bT <= 0) { SND.play('bounce', [g.x, g.y, g.z], 0.8); g.bT = 0.12; } if (g.type === 'molotov' && g.age > 0.12) g.t = 0; };
      let nx = g.x + g.vx * dt;
      if (MAP.collides(nx, g.y - r, g.z, r, r * 2)) { g.vx *= -0.45; g.vz *= 0.85; bounce(); } else g.x = nx;
      let nz = g.z + g.vz * dt;
      if (MAP.collides(g.x, g.y - r, nz, r, r * 2)) { g.vz *= -0.45; g.vx *= 0.85; bounce(); } else g.z = nz;
      let ny = g.y + g.vy * dt;
      if (MAP.collides(g.x, ny - r, g.z, r, r * 2)) {
        if (Math.abs(g.vy) > 1.5) bounce();
        if (g.vy < 0) { g.vy *= -0.38; g.vx *= 0.7; g.vz *= 0.7; if (Math.abs(g.vy) < 1.2) { g.vy = 0; } }
        else g.vy *= -0.3;
        if (g.vy === 0 && Math.hypot(g.vx, g.vz) < 0.6) { g.stopped = true; }
      } else g.y = ny;
      g.spin += dt * 10;
    }
    if (g.type === 'decoy') {
      if (g.stopped && !g.active && g.t <= 0.8) { g.active = true; g.dT = 0; g.life = 7; }
      if (g.active) {
        g.life -= dt; g.dT -= dt; g.t = 9;
        if (g.dT <= 0) {
          g.dT = rand(0.07, 0.5); const wt = g.owner && curW(g.owner) ? curW(g.owner).type : 'rifle';
          SND.shot(wt === 'knife' ? 'rifle' : wt, 1, [g.x, g.y + 0.3, g.z], rand(0.9, 1.1));
          GM.fx.push({ type: 'boom', x: g.x, y: g.y + 0.3, z: g.z, t: 0, life: 0.05, r: 0.5, c: [1, 0.8, 0.3] });
          for (const b of GM.players) if (b.ai && b.alive && g.owner && b.team !== g.owner.team && Math.hypot(b.x - g.x, b.z - g.z) < 45) { b.ai.heard = [g.x, g.y, g.z]; b.ai.heardT = 5; }
        }
        if (g.life <= 0) { GM.grens.splice(i, 1); continue; }
      } else if (g.t < 0.05 && !g.stopped) g.t = 0.5;
      continue;
    }
    if (g.t <= 0) {
      if (g.type === 'he') explodeHE(g);
      else if (g.type === 'flash') explodeFlash(g);
      else if (g.type === 'molotov') { GM.scorch.push({ x: g.x, y: Math.max(0, g.y - 0.1) + 0.02, z: g.z, r: 3.3, t: 0, id: Math.random() * 100 }); GM.fires.push({ x: g.x, y: Math.max(0, g.y - 0.1), z: g.z, r: 3.3, t: 0, life: 7, id: Math.random() * 100, owner: g.owner, dmgT: 0, snd: 0 }); SND.play('glass', [g.x, g.y, g.z], 1); SND.play('whoomp', [g.x, g.y, g.z], 1); }
      else { GM.smokes.push({ x: g.x, y: g.y + 1.0, z: g.z, t: 0, life: 16, r: 4.4 }); SND.play('smoke', [g.x, g.y, g.z], 1); }
      GM.grens.splice(i, 1);
    }
  }
  for (let i = GM.smokes.length - 1; i >= 0; i--) { const s = GM.smokes[i]; s.t += dt; if (s.t > s.life) GM.smokes.splice(i, 1); }
  for (let i = GM.fires.length - 1; i >= 0; i--) {
    const f = GM.fires[i]; f.t += dt; f.dmgT -= dt; f.snd -= dt;
    for (const sc of GM.scorch) if (sc.x === f.x && sc.z === f.z) sc.t = f.t;
    if (f.t > f.life) { GM.fires.splice(i, 1); continue; }
    if (f.snd <= 0) { f.snd = rand(0.15, 0.4); SND.play('crackle', [f.x + rand(-2, 2), f.y + 0.3, f.z + rand(-2, 2)], 0.6); }
    if (Math.random() < dt * 20) GM.parts.push({ x: f.x + rand(-f.r, f.r) * 0.7, y: f.y + 0.3, z: f.z + rand(-f.r, f.r) * 0.7, vx: rand(-0.3, 0.3), vy: rand(1.5, 3), vz: rand(-0.3, 0.3), life: rand(0.5, 1.0), s: 0.07, c: [1, 0.55, 0.1], g: -1, e: 1 });
    const tick = f.dmgT <= 0; if (tick) f.dmgT = 0.25;
    for (const p of GM.players) {
      if (!p.alive) continue;
      const dx = p.x - f.x, dz = p.z - f.z, d = Math.hypot(dx, dz);
      if (d > f.r || Math.abs(p.y - f.y) > 1.6) continue;
      if (tick) damage(p, 5, f.owner || WORLD, false, { name: 'Молотов', reward: 300 }, 1, [f.x, f.z]);
      if (p.ai && Math.random() < dt * 3) { const k = 5 / (d || 1); p.ai.goal = [p.x + (dx || 1) * k, p.y, p.z + dz * k]; p.ai.path = null; p.ai.repathT = 0; }
    }
  }
}

// ---------- эффекты ----------
function sparks(x, y, z, n, dx, dy, dz) {
  for (let i = 0; i < n; i++) GM.parts.push({ x, y, z, vx: -dx * 2 + rand(-2, 2), vy: rand(0.5, 3), vz: -dz * 2 + rand(-2, 2), life: rand(0.15, 0.4), s: 0.04, c: i % 2 ? [1, 0.85, 0.4] : [0.7, 0.68, 0.62], g: 10, e: 0.6 });
}
function blood(x, y, z, n, dx, dz) {
  for (let i = 0; i < n; i++) GM.parts.push({ x, y, z, vx: dx * 2 + rand(-1.5, 1.5), vy: rand(0, 2.5), vz: dz * 2 + rand(-1.5, 1.5), life: rand(0.5, 1.0), s: 0.05, c: [0.7, 0.04, 0.04], g: 12, blood: 1 });
}
function stain(x, y, z, s, a) {
  if (!GM.stains) GM.stains = [];
  GM.stains.push({ x, y, z, s, r: Math.random() * 3, a: a || 0.85, c: [0.32 + Math.random() * 0.1, 0.02, 0.02] });
  if (GM.stains.length > 320) GM.stains.shift();
}
function boom(x, y, z, r, col) {
  GM.fx.push({ type: 'boom', x, y, z, t: 0, life: 0.45, r, c: col });
  for (let i = 0; i < 50; i++) {
    const a = Math.random() * 6.28, up = Math.random() * 2 - 0.3, sp = rand(3, 11);
    GM.parts.push({ x, y, z, vx: Math.cos(a) * sp * (1 - Math.abs(up) * 0.3), vy: up * sp * 0.8 + 2, vz: Math.sin(a) * sp * (1 - Math.abs(up) * 0.3), life: rand(0.5, 1.3), s: rand(0.1, 0.3), c: Math.random() < 0.5 ? [1, 0.55, 0.15] : [0.25, 0.23, 0.22], g: 3, e: 0.3 });
  }
}
function updateFx(dt) {
  for (let i = GM.parts.length - 1; i >= 0; i--) {
    const q = GM.parts[i]; q.life -= dt; if (q.life <= 0) { GM.parts.splice(i, 1); continue; }
    q.vy -= q.g * dt; q.rot = (q.rot || 0) + dt * 3; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
    if (q.blood) { const fl = MAP.topAt(q.x, q.y + 0.2, q.z, 0.01, q.y + 0.3); const gy = fl > -1e8 ? fl : 0; if (q.y <= gy + 0.03 && q.vy < 0) { stain(q.x, gy + 0.012, q.z, 0.08 + Math.random() * 0.16); q.life = 0; continue; } }
    if (q.y < 0.02) { q.y = 0.02; q.vy *= -0.3; q.vx *= 0.6; q.vz *= 0.6; }
  }
  if (GM.parts.length > 400) GM.parts.splice(0, GM.parts.length - 400);
  if (GM.shells) for (let i = GM.shells.length - 1; i >= 0; i--) {
    const s = GM.shells[i]; s.life -= dt; if (s.life <= 0) { GM.shells.splice(i, 1); continue; }
    s.vy -= 14 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.rx += dt * 12; s.ry += dt * 7;
    const fl = MAP.topAt(s.x, s.y + 0.1, s.z, 0.01, s.y + 0.15); const gy = fl > -1e8 ? fl : 0;
    if (s.y < gy + 0.01) { s.y = gy + 0.01; if (s.vy < -1) { s.vy *= -0.35; s.vx *= 0.5; s.vz *= 0.5; if (!s.snd && Math.hypot(s.x - GM.me.x, s.z - GM.me.z) < 25) { s.snd = true; SND.casing([s.x, s.y, s.z]); } } else { s.vy = 0; s.vx *= 0.8; s.vz *= 0.8; s.rx = 1.5; } }
  }
  if (GM.decals) for (let i = GM.decals.length - 1; i >= 0; i--) { GM.decals[i].life -= dt; if (GM.decals[i].life <= 0) GM.decals.splice(i, 1); }
  for (let i = GM.tracers.length - 1; i >= 0; i--) { GM.tracers[i].t -= dt; if (GM.tracers[i].t <= 0) GM.tracers.splice(i, 1); }
  for (let i = GM.fx.length - 1; i >= 0; i--) { GM.fx[i].t += dt; if (GM.fx[i].t > GM.fx[i].life) GM.fx.splice(i, 1); }
}

// ---------- бомба ----------
function inSite(p) {
  if (p.y > 1.2) return null;
  for (const s of [MAP.siteA, MAP.siteB]) if (s && p.x > s.x0 && p.x < s.x1 && p.z > s.z0 && p.z < s.z1) return s;
  return null;
}
function updateBomb(dt) {
  const b = GM.bomb; if (!b) return;
  if (b.state === 'dropped') {
    for (const p of GM.players) if (p.alive && p.team === 'T' && Math.hypot(p.x - b.x, p.z - b.z) < 1.3 && Math.abs(p.y - b.y) < 1.5) {
      p.hasBomb = true; b.state = 'carried'; b.carrier = p; if (p === GM.me) UI.banner('Вы подобрали C4', '#ffb84a'); break;
    }
  }
  if (b.state === 'planted') {
    b.timer -= dt;
    b.beep -= dt;
    if (b.beep <= 0) { b.beep = Math.max(0.12, b.timer / 40 * 1.0); const d = Math.hypot(b.x - GM.me.x, b.z - GM.me.z); SND.play('bomb', [b.x, b.y + 0.2, b.z], 1); b.light = 0.1; }
    if (b.light > 0) b.light -= dt;
    if (b.timer <= 0) {
      b.state = 'exploded'; SND.explode(1.3, [b.x, b.y + 0.5, b.z]); boom(b.x, b.y + 0.3, b.z, 18, [1, 0.5, 0.1]); GM.shake = 1;
      for (const p of GM.players) {
        if (!p.alive) continue;
        const d = Math.hypot(p.x - b.x, p.z - b.z);
        if (d < 28) damage(p, 600 * Math.pow(1 - d / 28, 0.8), WORLD, false, { name: 'C4', reward: 0 }, 0, [b.x, b.z]);
      }
      if (GM.phase === 'live') endRound('T', 'Бомба взорвана — террористы побеждают');
    }
  }
}
function updateUse(p, dt) {
  p.airT = p.onGround ? 0 : (p.airT || 0) + dt;
  const b = GM.bomb; if (!b || GM.mode !== 'bomb' || GM.phase !== 'live') { p.plantP = p.defP = 0; return; }
  const moving = Math.hypot(p.vx, p.vz) > 0.6;
  if (p.team === 'T' && p.hasBomb && p.alive) {
    const okPlant = p.useHold && inSite(p) && Math.hypot(p.vx, p.vz) < 1.6 && (p.onGround || (p.airT || 0) < 0.25) && b.state === 'carried';
    if (okPlant) p.plantGrace = 0.3; else p.plantGrace = (p.plantGrace || 0) - dt;
    if (okPlant || (p.useHold && p.plantGrace > 0 && p.plantP > 0)) {
      if (okPlant) p.plantP += dt;
      if (p === GM.me && Math.floor(p.plantP * 6) !== Math.floor((p.plantP - dt) * 6)) SND.tick();
      if (p.plantP >= PLANT_TIME) {
        p.hasBomb = false; p.plantP = 0;
        b.state = 'planted'; b.x = p.x; b.y = p.y; b.z = p.z; b.timer = BOMB_TIME; b.site = inSite(p).name; b.beep = 0; b.carrier = null;
        p.money = Math.min(16000, p.money + 300);
        UI.banner('Бомба установлена — точка ' + b.site, '#ff5a4a'); SND.play('plant', [b.x, b.y, b.z], 1);
        if (p.cur === 'c4') p.cur = p.slots.primary ? 'primary' : 'secondary';
      }
    } else p.plantP = 0;
  } else p.plantP = 0;
  if (p.team === 'CT' && p.alive && b.state === 'planted') {
    const near = Math.hypot(p.x - b.x, p.z - b.z) < 2.0 && Math.abs(p.y - b.y) < 1.6;
    if (p.useHold && near && !moving) {
      p.defP += dt;
      if (p === GM.me && Math.floor(p.defP * 6) !== Math.floor((p.defP - dt) * 6)) SND.tick();
      if (p.defP >= (p.kit ? DEFUSE_TIME * 0.5 : DEFUSE_TIME)) {
        b.state = 'defused'; p.money = Math.min(16000, p.money + 300); p.defP = 0;
        endRound('CT', 'Бомба обезврежена — спецназ побеждает');
      }
    } else p.defP = 0;
  } else p.defP = 0;
}

// ---------- обновление игрока (локального) ----------
function controlMe(p, dt) {
  const sens = 0.0034 * SAVE.d.settings.sens * (GM.zoom > 0 ? (GM.zoom === 2 ? 0.28 : 0.45) : 1);
  p.swayX = clamp(INP.lx * 0.06, -1, 1); p.swayY = clamp(INP.ly * 0.06, -1, 1);
  p.yaw -= INP.lx * sens; p.pitch = clamp(p.pitch - INP.ly * sens, -1.45, 1.45);
  INP.lx = INP.ly = 0;
  const w = curW(p);
  // отдача возвращается
  p.kickP *= Math.exp(-5.5 * dt); p.kickY *= Math.exp(-5.5 * dt); p.recoilAcc = Math.max(0, p.recoilAcc - 7 * dt);
  const frozen = GM.phase === 'freeze' || GM.ended;
  let mx = INP.mx, my = INP.my; const ml = Math.hypot(mx, my); if (ml > 1) { mx /= ml; my /= ml; }
  const f = [Math.sin(p.yaw), Math.cos(p.yaw)], r = [-Math.cos(p.yaw), Math.sin(p.yaw)];
  let wx = f[0] * my + r[0] * mx, wz = f[1] * my + r[1] * mx;
  let speed = 5.0 * (w ? w.spd : 1) * (p.crouch ? 0.5 : 1) * (ml > 0 ? Math.max(0.35, Math.min(1, ml)) : 1);
  if (GM.zoom > 0) speed *= 0.6;
  if (p.plantP > 0 || p.defP > 0) { speed = 0; p.vx = p.vz = 0; }
  if (frozen) { wx = wz = 0; }
  if (INP.crouchP) { setCrouch(p, !p.crouch); }
  stepBody(p, dt, wx, wz, speed, INP.jumpP && !frozen);
  if (INP.reloadP && !frozen) startReload(p);
  if (INP.slotP) selectSlot(p, INP.slotP);
  if (INP.scopeP && w && w.scope && !p.reloading) { const z = ZOOMS[w.type] || [1, 1.8]; GM.zoom = (GM.zoom + 1) % z.length; SND.click(); }
  p.useHold = INP.use;
  if (!w) GM.zoom = 0;
  if (!frozen && p.alive) {
    if (p.cur === 'c4') { /* ставится кнопкой «использовать» */ }
    else if (INP.fire) {
      if (p.cur === 'gren') { if (p.fireT <= 0 && p.switchT <= 0 && p.throwT <= 0) { throwGrenade(p); p.fireT = 0.4; } }
      else if (w && (w.auto || !p.fireHeld)) playerFire(p);
    }
  }
  p.fireHeld = INP.fire;
  INP.jumpP = INP.reloadP = INP.crouchP = INP.scopeP = false; INP.slotP = null;
}

function updatePlayer(p, dt) {
  p.fireT = Math.max(0, p.fireT - dt); p.switchT = Math.max(0, p.switchT - dt); p.throwT = Math.max(0, p.throwT - dt);
  p.muzzleT = Math.max(0, p.muzzleT - dt); p.spawnProt = Math.max(0, p.spawnProt - dt); p.blindT = Math.max(0, p.blindT - dt);
  p.vmKick = Math.max(0, p.vmKick - dt * 6);
  p.eye += (eyeH(p) - p.eye) * Math.min(1, dt * 14);
  updateReload(p, dt);
  if (p === GM.me) { controlMe(p, dt); GM.blind = Math.max(0, GM.blind - dt); }
  else botUpdate(p, dt);
  p.walk += Math.hypot(p.vx, p.vz) * dt * 1.7;
  p.landT = Math.max(0, p.landT - dt * 3);
  { const sp = Math.hypot(p.vx, p.vz);
    if (sp > 2 && p.onGround && !p.crouch) { p.stepT -= dt * sp / 5; if (p.stepT <= 0) { p.stepT = 0.38; SND.step(p === GM.me ? 0.45 : 0.9, p === GM.me ? null : [p.x, p.y + 0.1, p.z], surfaceAt(p)); } } }
  updateUse(p, dt);
}

function updateGame(dt) {
  GM.time += dt;
  if (GM.state !== 'play' && GM.state !== 'end') return;
  GM.shake = Math.max(0, GM.shake - dt * 1.5);
  // фазы
  if (GM.mode === 'bomb' && !GM.ended) {
    GM.phaseT -= dt;
    if (GM.phase === 'freeze' && GM.phaseT <= 0) { GM.phase = 'live'; GM.phaseT = ROUND_TIME; UI.showBuy(false); UI.banner('Раунд начался', '#ffffff'); }
    else if (GM.phase === 'live') {
      if (GM.bomb.state !== 'planted' && GM.phaseT <= 0) endRound('CT', 'Время вышло — спецназ побеждает');
    } else if (GM.phase === 'post' && GM.phaseT <= 0 && !GM.ended) {
      if (GM.score.CT >= WIN_ROUNDS || GM.score.T >= WIN_ROUNDS) { /* матч закончится */ GM.phaseT = 99; }
      else startRound(false);
    }
  } else if (GM.mode === 'tdm' && !GM.ended) {
    GM.matchT -= dt;
    if (GM.matchT <= 0) endMatch(GM.score.CT === GM.score.T ? (Math.random() < 0.5 ? 'CT' : 'T') : (GM.score.CT > GM.score.T ? 'CT' : 'T'));
  }
  for (const p of GM.players) {
    if (p.alive) { if (GM.state === 'play' || p.bot) updatePlayer(p, dt); }
    else {
      p.deadT += dt;
      if (GM.mode === 'tdm' && !GM.ended) {
        p.respawnT -= dt;
        if (p.respawnT <= 0) { giveLoadout(p, true); spawn(p); p.spawnProt = 2; if (p === GM.me) GM.spec = null; }
      }
    }
  }
  if (GM.me && !GM.me.alive) { INP.lx = INP.ly = 0; INP.jumpP = INP.reloadP = INP.crouchP = INP.scopeP = false; INP.slotP = null; }
  updateBomb(dt); updateGrens(dt); updateFx(dt);
  { const v = viewPlayer(); SND.listen(v.x, v.y + v.eye, v.z, v.yaw, v.pitch); }
}
