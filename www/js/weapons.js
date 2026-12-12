'use strict';
// ===== Оружие, скины, кейсы, сохранение =====
const WEAPONS = {};
const WLIST = [];
function defW(id, name, type, price, o) {
  const w = Object.assign({
    id, name, type, price, dmg: 25, rof: 8, mag: 30, res: 90, reload: 2.2, spread: 1.5, recoil: 1,
    range: 50, auto: true, pellets: 1, hs: 4, pen: 0.55, spd: 1, scope: 0, reward: 300, L: 1,
    base: ['#3a3f47', '#6b7380']
  }, o || {});
  WEAPONS[id] = w; WLIST.push(w); return w;
}
// пистолеты
defW('g22', 'G22', 'pistol', 0,    { dmg: 25, rof: 6.5, mag: 17, res: 51, reload: 1.8, spread: 1.2, recoil: 1.0, range: 40, auto: false, hs: 3.5, L: 0.95, base: ['#30343a', '#4a4f58'] });
defW('usp', 'USP', 'pistol', 0,    { dmg: 29, rof: 5.5, mag: 12, res: 36, reload: 1.9, spread: 0.9, recoil: 1.1, range: 40, auto: false, hs: 3.6, L: 1.05, base: ['#2f3338', '#555b66'] });
defW('p350', 'P350', 'pistol', 300, { dmg: 31, rof: 5.0, mag: 13, res: 39, reload: 2.0, spread: 1.0, recoil: 1.2, range: 40, auto: false, hs: 3.6, base: ['#3a3d42', '#7a808c'] });
defW('tec9', 'TEC-9', 'pistol', 500, { dmg: 21, rof: 8, mag: 24, res: 72, reload: 2.2, spread: 1.8, recoil: 0.8, range: 32, auto: false, hs: 3.2, L: 1.1, base: ['#2b2e33', '#d0a24a'] });
defW('fs', 'F/S-7', 'pistol', 500, { dmg: 25, rof: 6.5, mag: 20, res: 60, reload: 2.0, spread: 1.0, recoil: 0.9, range: 42, auto: false, hs: 3.6, pen: 0.9, base: ['#33373d', '#4c7a8a'] });
defW('deagle', 'Desert Eagle', 'pistol', 700, { dmg: 56, rof: 2.3, mag: 7, res: 28, reload: 2.2, spread: 1.4, recoil: 4.2, range: 50, auto: false, hs: 4.0, L: 1.25, pen: 0.8, base: ['#b9b9b0', '#2f2f2f'] });
// пистолеты-пулемёты
defW('mp7', 'MP7', 'smg', 1300, { dmg: 21, rof: 15, mag: 30, res: 120, reload: 2.1, spread: 2.1, recoil: 0.85, range: 32, spd: 0.97, reward: 600, base: ['#2f3236', '#5a6068'] });
defW('mp5', 'MP5', 'smg', 1500, { dmg: 23, rof: 14, mag: 30, res: 120, reload: 2.2, spread: 2.0, recoil: 0.8, range: 34, spd: 0.97, reward: 600, base: ['#34383e', '#6a7078'] });
defW('ump', 'UMP45', 'smg', 1200, { dmg: 28, rof: 11, mag: 25, res: 100, reload: 2.5, spread: 2.2, recoil: 1.0, range: 34, spd: 0.97, reward: 600, base: ['#3d4046', '#7b7f86'] });
defW('p90', 'P90', 'smg', 2300, { dmg: 20, rof: 16, mag: 50, res: 100, reload: 3.0, spread: 2.5, recoil: 0.7, range: 32, spd: 0.97, reward: 600, L: 0.95, base: ['#40443a', '#2b2d2a'] });
defW('vector', 'Vector', 'smg', 1700, { dmg: 19, rof: 18, mag: 30, res: 120, reload: 2.0, spread: 2.8, recoil: 0.7, range: 28, spd: 0.97, reward: 600, base: ['#262a2e', '#c0562b'] });
// штурмовые винтовки
defW('m4', 'M4', 'rifle', 3100, { dmg: 29, rof: 11, mag: 30, res: 90, reload: 2.4, spread: 1.5, recoil: 1.0, range: 70, spd: 0.9, base: ['#2e3238', '#59606a'] });
defW('akr', 'AKR', 'rifle', 2700, { dmg: 36, rof: 9.5, mag: 30, res: 90, reload: 2.5, spread: 1.8, recoil: 1.5, range: 70, spd: 0.9, base: ['#5a3b22', '#2b2d30'] });
defW('akr12', 'AKR12', 'rifle', 2900, { dmg: 33, rof: 10.5, mag: 30, res: 90, reload: 2.5, spread: 1.6, recoil: 1.2, range: 70, spd: 0.9, base: ['#3b3f44', '#7a5a2a'] });
defW('m16', 'M16', 'rifle', 2900, { dmg: 30, rof: 10, mag: 30, res: 90, reload: 2.5, spread: 1.3, recoil: 1.1, range: 75, spd: 0.9, L: 1.1, base: ['#35393e', '#666d77'] });
defW('famas', 'FAMAS', 'rifle', 2250, { dmg: 27, rof: 12.5, mag: 25, res: 90, reload: 2.3, spread: 1.7, recoil: 0.9, range: 60, spd: 0.92, L: 0.9, base: ['#4b5a45', '#2b2d2a'] });
defW('fal', 'FN FAL', 'rifle', 3000, { dmg: 41, rof: 6.5, mag: 20, res: 80, reload: 2.7, spread: 1.4, recoil: 1.8, range: 80, spd: 0.88, L: 1.1, base: ['#3d3f3a', '#6e5a33'] });
defW('aug', 'AUG', 'rifle', 3300, { dmg: 28, rof: 11, mag: 30, res: 90, reload: 2.5, spread: 1.2, recoil: 0.9, range: 70, spd: 0.9, scope: 1, L: 0.9, base: ['#4a5560', '#2a2e33'] });
// снайперские
defW('awm', 'AWM', 'sniper', 4750, { dmg: 115, rof: 0.85, mag: 5, res: 20, reload: 3.6, spread: 5.5, recoil: 5, range: 200, auto: false, spd: 0.78, scope: 2, reward: 100, hs: 4, pen: 0.98, L: 1.2, base: ['#3b4a3a', '#1d231c'] });
defW('m40', 'M40', 'sniper', 3500, { dmg: 90, rof: 1.1, mag: 5, res: 25, reload: 3.2, spread: 5.0, recoil: 4, range: 200, auto: false, spd: 0.8, scope: 2, reward: 100, hs: 4, pen: 0.95, L: 1.1, base: ['#4d3a26', '#25282b'] });
defW('m110', 'M110', 'sniper', 4200, { dmg: 62, rof: 3.0, mag: 10, res: 40, reload: 3.0, spread: 3.5, recoil: 2.4, range: 150, auto: false, spd: 0.82, scope: 2, reward: 100, hs: 4, pen: 0.9, L: 1.05, base: ['#33373c', '#5b616a'] });
// дробовики
defW('sm1014', 'SM1014', 'shotgun', 2000, { dmg: 11, pellets: 8, rof: 2.6, mag: 7, res: 32, reload: 3.0, spread: 3.8, recoil: 2.5, range: 22, spd: 0.93, reward: 900, hs: 2, pen: 0.4, base: ['#3a3d42', '#8a6a3a'] });
defW('fp6', 'FP6', 'shotgun', 1800, { dmg: 12, pellets: 9, rof: 1.1, mag: 6, res: 30, reload: 3.4, spread: 3.2, recoil: 3.2, range: 22, auto: false, spd: 0.93, reward: 900, hs: 2, pen: 0.4, base: ['#4a3a2a', '#2c2f33'] });
// пулемёт
defW('m60', 'M60', 'lmg', 5200, { dmg: 31, rof: 10, mag: 100, res: 200, reload: 5.2, spread: 2.6, recoil: 1.1, range: 70, spd: 0.8, reward: 300, L: 1.15, base: ['#3a3d38', '#5f6359'] });
// ---- обновление 1.1 ----
defW('r8', 'R8 Револьвер', 'pistol', 600, { dmg: 86, rof: 1.7, mag: 6, res: 24, reload: 2.8, spread: 0.8, recoil: 4.6, range: 50, auto: false, hs: 3.0, pen: 0.85, L: 1.2, base: ['#5a4a3a', '#c9ccd2'] });
defW('mac10', 'MAC-10', 'smg', 1100, { dmg: 18, rof: 19, mag: 32, res: 128, reload: 2.0, spread: 3.0, recoil: 0.75, range: 26, spd: 0.99, reward: 600, L: 0.85, base: ['#2c2f33', '#8a8f98'] });
defW('bizon', 'PP-Bizon', 'smg', 1400, { dmg: 22, rof: 13, mag: 64, res: 128, reload: 2.6, spread: 2.3, recoil: 0.8, range: 32, spd: 0.97, reward: 600, L: 1.05, base: ['#3d3a34', '#9a7a3a'] });
defW('scar', 'SCAR-17', 'rifle', 3400, { dmg: 38, rof: 9, mag: 20, res: 80, reload: 2.6, spread: 1.4, recoil: 1.4, range: 80, spd: 0.89, L: 1.05, base: ['#8a7a5a', '#2b2d2a'] });
defW('svd', 'SVD', 'sniper', 3900, { dmg: 78, rof: 2.2, mag: 10, res: 40, reload: 3.2, spread: 3.8, recoil: 2.6, range: 170, auto: false, spd: 0.82, scope: 2, reward: 100, hs: 4, pen: 0.92, L: 1.15, base: ['#5a4630', '#26292c'] });
defW('dbl', 'Двустволка', 'shotgun', 1500, { dmg: 18, pellets: 12, rof: 1.6, mag: 2, res: 24, reload: 2.4, spread: 3.6, recoil: 3.6, range: 20, auto: false, spd: 0.95, reward: 900, hs: 2, pen: 0.35, base: ['#6a4a2a', '#b8bcc4'] });
// новогодние (только для режимов «Снежный бой»)
defW('snowgun', 'Снегомёт', 'rifle', 0, { dmg: 34, rof: 3.2, mag: 40, res: 400, reload: 1.2, spread: 0.9, recoil: 0.25, range: 45, spd: 1.0, hs: 1.6, pen: 1, hidden: true, snow: true, base: ['#e8f2ff', '#4aa0e8'] });
defW('snowball', 'Снежок', 'pistol', 0, { dmg: 40, rof: 1.5, mag: 20, res: 400, reload: 0.8, spread: 0.7, recoil: 0.2, range: 38, auto: false, hs: 1.5, pen: 1, hidden: true, snow: true, L: 0.8, base: ['#ffffff', '#cfe6ff'] });
// ножи
defW('knife', 'Нож', 'knife', 0, { dmg: 38, rof: 2.0, range: 2.4, auto: false, mag: 0, res: 0, spd: 1.12, hs: 1, base: ['#2a2d31', '#cfd5dc'] });
defW('karambit', 'Керамбит', 'knife', 0, { dmg: 40, rof: 2.2, range: 2.4, auto: false, mag: 0, res: 0, spd: 1.12, hs: 1, base: ['#2f3338', '#cfd5dc'] });
defW('bayonet', 'Штык-нож', 'knife', 0, { dmg: 42, rof: 1.9, range: 2.5, auto: false, mag: 0, res: 0, spd: 1.12, hs: 1, base: ['#4a3a24', '#cfd5dc'] });

const GREN = {
  he:      { id: 'he', name: 'Осколочная', price: 300, max: 1, color: '#5b6b3a', desc: 'Взрыв с уроном по площади' },
  flash:   { id: 'flash', name: 'Светошумовая', price: 200, max: 2, color: '#cfd3d8', desc: 'Слепит и глушит' },
  smoke:   { id: 'smoke', name: 'Дымовая', price: 300, max: 1, color: '#7c8a8e', desc: 'Блокирует обзор' },
  molotov: { id: 'molotov', name: 'Молотов', price: 400, max: 1, color: '#d9791f', desc: 'Огонь на 7 секунд' },
  decoy:   { id: 'decoy', name: 'Фейковая', price: 50, max: 1, color: '#2b2b30', desc: 'Имитирует перестрелку' }
};
const GKEYS = ['he', 'flash', 'smoke', 'molotov', 'decoy'];
const GREN_TOTAL_MAX = 4;
const newGren = () => ({ he: 0, flash: 0, smoke: 0, molotov: 0, decoy: 0 });
const gTotal = g => GKEYS.reduce((a, k) => a + (g[k] || 0), 0);
const KIT_PRICE = 400;
const ARMOR_PRICE = 650;
const SLOT_TYPES = { primary: ['smg', 'rifle', 'sniper', 'shotgun', 'lmg'], secondary: ['pistol'], knife: ['knife'] };

// ---- скины ----
const RARITY = {
  common:    { name: 'Обычный',     color: '#9aa3ad', sell: 60 },
  uncommon:  { name: 'Необычный',   color: '#4da3ff', sell: 150 },
  rare:      { name: 'Редкий',      color: '#a15bff', sell: 400 },
  epic:      { name: 'Эпический',   color: '#ff4fa3', sell: 1100 },
  legendary: { name: 'Легендарный', color: '#ffc83a', sell: 3200 }
};
const THEMES = [
  { n: 'Хаки', r: 'common', c: ['#6b7c5a', '#3d4a35'] },
  { n: 'Песок', r: 'common', c: ['#c2a76b', '#8a7442'] },
  { n: 'Ржавчина', r: 'common', c: ['#9a5b3a', '#5c3320'] },
  { n: 'Океан', r: 'uncommon', c: ['#2f6fd0', '#143a7a'] },
  { n: 'Лес', r: 'uncommon', c: ['#2e8b57', '#14482b'] },
  { n: 'Карбон', r: 'uncommon', c: ['#25262b', '#555a66'] },
  { n: 'Фиолет', r: 'rare', c: ['#8a4fe0', '#3d1d7a'] },
  { n: 'Лёд', r: 'rare', c: ['#8fe3ff', '#2a7fa3'] },
  { n: 'Хищник', r: 'rare', c: ['#d04a2a', '#2b2b2b'] },
  { n: 'Дракон', r: 'epic', c: ['#e0314b', '#ffb02e'] },
  { n: 'Неон', r: 'epic', c: ['#00e5ff', '#ff2bd6'], glow: 1 },
  { n: 'Токсин', r: 'epic', c: ['#8dff3a', '#1f3d10'], glow: 1 },
  { n: 'Золото', r: 'legendary', c: ['#ffd23a', '#b3801a'], glow: 0.35 },
  { n: 'Космос', r: 'legendary', c: ['#3a1c8a', '#ff7ae8'], glow: 1 },
  { n: 'Огненный лорд', r: 'legendary', c: ['#ff6a00', '#ffd000'], glow: 1 },
  { n: 'Радуга', r: 'legendary', c: ['#ff0000', '#00ffff'], glow: 0.8, rainbow: 1 },
  // ---- новогодние (1.1) ----
  { n: 'Ёлочка', r: 'uncommon', c: ['#1f8a3a', '#c4202e'], ny: 1 },
  { n: 'Леденец', r: 'uncommon', c: ['#f4f4f4', '#d6283a'], ny: 1 },
  { n: 'Пряник', r: 'rare', c: ['#b5652b', '#f3e4c8'], ny: 1 },
  { n: 'Дед Мороз', r: 'rare', c: ['#c8202a', '#f4f0e6'], ny: 1 },
  { n: 'Снегурочка', r: 'rare', c: ['#e8f6ff', '#6fb7ff'], ny: 1 },
  { n: 'Гирлянда', r: 'epic', c: ['#ff3b3b', '#3bff6a'], glow: 1, ny: 1, anim: 'garland' },
  { n: 'Снежная королева', r: 'epic', c: ['#c9f1ff', '#4f9bff'], glow: 1, ny: 1 },
  { n: 'Новогодний подарок', r: 'legendary', c: ['#ffd23a', '#d6283a'], glow: 0.5, ny: 1 },
  { n: 'Полярное сияние', r: 'legendary', c: ['#2dffb0', '#9a4dff'], glow: 1, ny: 1, anim: 'aurora' }
];
function getSkin(id) {
  // id вида "ak:3" или "ak:d"
  const [wid, t] = id.split(':');
  const w = WEAPONS[wid];
  if (!w) return null;
  if (t === 'd' || t === undefined) return { id, wid, name: w.name + ' | Стандарт', rarity: 'common', c1: w.base[0], c2: w.base[1], glow: 0, def: true };
  const th = THEMES[+t];
  return { id, wid, name: w.name + ' | ' + th.n, theme: th.n, rarity: th.r, c1: th.c[0], c2: th.c[1], glow: th.glow || 0, rainbow: th.rainbow, anim: th.anim, ny: th.ny };
}
function skinColors(skin, time) {
  if (skin.rainbow) {
    const h = (time * 0.4) % 1;
    const f = (n) => { const k = (n + h * 6) % 6; return Math.max(0, Math.min(1, Math.min(k, 4 - k))); };
    return [[f(5) * 0.9 + 0.1, f(3) * 0.9 + 0.1, f(1) * 0.9 + 0.1], [f(1) * 0.9 + 0.1, f(5) * 0.9 + 0.1, f(3) * 0.9 + 0.1]];
  }
  if (skin.anim === 'garland') {
    const pal = ['#ff3b3b', '#3bff6a', '#ffd23a', '#4aa8ff'], i = Math.floor(time * 2.2) % 4;
    return [hex(pal[i]), hex(pal[(i + 2) % 4])];
  }
  if (skin.anim === 'aurora') {
    const k = 0.5 + 0.5 * Math.sin(time * 1.3), a = hex(skin.c1), b = hex(skin.c2);
    return [[a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], [b[0] + (a[0] - b[0]) * k, b[1] + (a[1] - b[1]) * k, b[2] + (a[2] - b[2]) * k]];
  }
  return [hex(skin.c1), hex(skin.c2)];
}

// ---- кейсы ----
const CASES = [
  { id: 'start', name: 'Кейс «Старт»', price: 400, color: '#4da3ff', w: { common: 58, uncommon: 28, rare: 10, epic: 3.2, legendary: 0.8 } },
  { id: 'elite', name: 'Кейс «Элита»', price: 1200, color: '#a15bff', w: { common: 20, uncommon: 38, rare: 26, epic: 12, legendary: 4 } },
  { id: 'ny', name: '🎄 Новогодний подарок', price: 900, color: '#e0314b', ny: true, w: { common: 0, uncommon: 30, rare: 36, epic: 24, legendary: 10 } },
  { id: 'legend', name: 'Кейс «Легенда»', price: 3500, color: '#ffc83a', w: { common: 0, uncommon: 18, rare: 40, epic: 30, legendary: 12 } }
];
function rollCase(cs) {
  const tot = Object.values(cs.w).reduce((a, b) => a + b, 0);
  let r = Math.random() * tot, rar = 'common';
  for (const k in cs.w) { r -= cs.w[k]; if (r <= 0) { rar = k; break; } }
  const th = []; THEMES.forEach((t, i) => { if (t.r === rar && (!cs.ny || t.ny) && (cs.ny || !t.ny || cs.id === 'free')) th.push(i); });
  if (!th.length) THEMES.forEach((t, i) => { if (t.r === rar) th.push(i); });
  const ti = th[Math.floor(Math.random() * th.length)];
  const pool = WLIST.filter(x => !x.hidden);
  const w = pool[Math.floor(Math.random() * pool.length)];
  return w.id + ':' + ti;
}

// ---- модели оружия (вид от первого лица: вперёд = -Z) ----
const MODEL_CACHE = {};
function weaponModel(w) {
  if (MODEL_CACHE[w.id]) return MODEL_CACHE[w.id];
  const P = [], L = w.L;
  const add = (x, y, z, sx, sy, sz, s, rx, ry, rz) => P.push([x, y, z, sx, sy, sz, s, rx || 0, ry || 0, rz || 0]);
  let mz = [0, 0.02, -0.6];
  switch (w.type) {
    case 'pistol':
      add(0, 0.02, -0.06, 0.042, 0.055, 0.24 * L, 0);
      add(0, -0.018, 0.0, 0.04, 0.035, 0.17, 1);
      add(0, -0.09, 0.07, 0.04, 0.12, 0.055, 2, 0.2);
      add(0, 0.055, 0.04, 0.012, 0.014, 0.012, 2);
      add(0, 0.055, -0.15 * L, 0.01, 0.012, 0.012, 2);
      mz = [0, 0.025, -0.19 * L - 0.04]; break;
    case 'smg':
      add(0, 0, -0.02, 0.06, 0.085, 0.32, 0);
      add(0, 0.01, -0.27, 0.026, 0.026, 0.18, 2);
      add(0, -0.01, 0.2, 0.05, 0.07, 0.14, 1);
      add(0, -0.095, 0.07, 0.04, 0.1, 0.05, 2, 0.15);
      add(0, -0.15, -0.04, 0.042, 0.2, 0.05, 1);
      add(0, 0.055, -0.04, 0.02, 0.025, 0.16, 2);
      mz = [0, 0.012, -0.4]; break;
    case 'rifle':
      add(0, 0, 0, 0.065, 0.095, 0.42, 0);
      add(0, -0.005, -0.32 * L, 0.07, 0.07, 0.26 * L, 1);
      add(0, 0.012, -0.58 * L, 0.026, 0.026, 0.28 * L, 2);
      add(0, -0.015, 0.33, 0.058, 0.1, 0.24, 1);
      add(0, -0.1, 0.1, 0.045, 0.11, 0.05, 2, 0.2);
      add(0, -0.14, -0.07, 0.045, 0.19, 0.07, 1, 0.12);
      add(0, 0.068, -0.05, 0.02, 0.035, 0.2, 2);
      mz = [0, 0.014, -0.74 * L]; break;
    case 'sniper':
      add(0, 0, 0, 0.06, 0.09, 0.42, 0);
      add(0, 0.012, -0.5 * L, 0.03, 0.03, 0.62 * L, 2);
      add(0, -0.015, 0.34, 0.055, 0.11, 0.3, 1);
      add(0, 0.105, -0.04, 0.052, 0.052, 0.3, 2);
      add(0, 0.105, -0.2, 0.062, 0.062, 0.03, 1);
      add(0, 0.105, 0.11, 0.062, 0.062, 0.03, 1);
      add(0, 0.06, -0.04, 0.02, 0.04, 0.05, 2);
      add(0, -0.1, 0.1, 0.04, 0.1, 0.05, 2, 0.2);
      add(0, -0.1, -0.06, 0.04, 0.09, 0.06, 1);
      mz = [0, 0.012, -0.83 * L]; break;
    case 'shotgun':
      add(0, 0, 0.05, 0.06, 0.09, 0.32, 0);
      add(0, 0.028, -0.35, 0.04, 0.04, 0.58, 2);
      add(0, -0.022, -0.34, 0.036, 0.036, 0.5, 2);
      add(0, -0.03, -0.3, 0.065, 0.05, 0.16, 1);
      add(0, -0.015, 0.33, 0.05, 0.1, 0.26, 1);
      add(0, -0.095, 0.12, 0.042, 0.1, 0.05, 2, 0.2);
      mz = [0, 0.028, -0.66]; break;
    case 'lmg':
      add(0, 0, 0, 0.08, 0.11, 0.52, 0);
      add(0, 0.015, -0.48, 0.036, 0.036, 0.42, 2);
      add(0, -0.01, -0.3, 0.09, 0.08, 0.2, 1);
      add(0, -0.15, 0.0, 0.12, 0.14, 0.15, 1);
      add(0, -0.015, 0.36, 0.06, 0.11, 0.26, 1);
      add(0, -0.1, 0.13, 0.045, 0.11, 0.05, 2, 0.2);
      add(-0.04, -0.07, -0.62, 0.012, 0.14, 0.012, 2, 0, 0, 0.4);
      add(0.04, -0.07, -0.62, 0.012, 0.14, 0.012, 2, 0, 0, -0.4);
      mz = [0, 0.015, -0.72]; break;
    case 'knife':
      if (w.id === 'karambit') {
        add(0, -0.04, 0.06, 0.03, 0.03, 0.12, 0);
        add(0, 0.0, -0.1, 0.01, 0.06, 0.26, 1, 0.0);
        add(0, -0.035, -0.2, 0.01, 0.05, 0.1, 1, 0.9);
        add(0, -0.075, 0.1, 0.018, 0.04, 0.012, 2);
      } else if (w.id === 'bayonet') {
        add(0, -0.03, 0.05, 0.034, 0.034, 0.15, 0);
        add(0, 0.0, -0.17, 0.012, 0.055, 0.34, 1);
        add(0, 0.0, -0.01, 0.05, 0.07, 0.015, 2);
      } else {
        add(0, -0.03, 0.05, 0.032, 0.032, 0.14, 0);
        add(0, 0.0, -0.15, 0.012, 0.06, 0.3, 1);
        add(0, 0.0, -0.01, 0.045, 0.06, 0.014, 2);
      }
      mz = [0, 0, -0.3]; break;
  }
  const L2 = w.L || 1;
  if (w.type === 'rifle') { add(0, 0.062, 0.13, 0.012, 0.035, 0.03, 2); add(0, 0.058, -0.5 * L2, 0.012, 0.045, 0.012, 2); add(0, 0.052, -0.1, 0.03, 0.012, 0.3, 2); }
  if (w.type === 'smg') { add(0, 0.05, 0.1, 0.012, 0.03, 0.025, 2); add(0, 0.04, -0.34, 0.01, 0.04, 0.01, 2); }
  if (w.type === 'pistol') { add(0, 0.052, 0.09, 0.02, 0.012, 0.02, 2); add(0, -0.045, -0.04, 0.015, 0.012, 0.07, 2); }
  if (w.type === 'lmg') { add(0, 0.065, -0.1, 0.03, 0.012, 0.4, 2); add(0, 0.06, -0.62, 0.01, 0.05, 0.01, 2); }
  if (w.type !== 'knife') add(mz[0], mz[1], mz[2] + 0.03, w.type === 'shotgun' ? 0.05 : 0.034, w.type === 'shotgun' ? 0.05 : 0.034, 0.07, 2);
  MODEL_CACHE[w.id] = { parts: P, muzzle: mz };
  return MODEL_CACHE[w.id];
}
const COL_DARK = [0.14, 0.15, 0.18], COL_HAND = [0.86, 0.66, 0.52], COL_STEEL = [0.78, 0.82, 0.87];
// рисует оружие; parent — матрица «ладони» (вперёд = -Z)
const MAGIDX = { pistol: 2, smg: 4, rifle: 5, sniper: 8, lmg: 3, shotgun: -1, knife: -1 };
const SLIDEIDX = { pistol: 0, smg: 5, rifle: 6, sniper: 6, shotgun: 3, lmg: 6, knife: -1 };
function magAnim(ph) {
  if (ph < 0) return [0, 1];
  if (ph < 0.3) return [-ph / 0.3 * 0.05, 1];
  if (ph < 0.45) return [-0.05 - (ph - 0.3) / 0.15 * 0.35, 1 - (ph - 0.3) / 0.15];
  if (ph < 0.78) return [-0.4 + (ph - 0.45) / 0.33 * 0.4, Math.min(1, (ph - 0.45) / 0.08)];
  return [0, 1];
}
function drawWeapon(parent, w, skin, time, flash, anim) {
  const m = weaponModel(w);
  if (R.spec > 0) R.spec = 0.5;
  const cols = skinColors(skin, time || 0);
  const emis = skin.glow || 0;
  anim = anim || null;
  const mi = MAGIDX[w.type], si = SLIDEIDX[w.type];
  let mo = 0, ma = 1;
  if (anim && anim.mag !== undefined && anim.mag >= 0) { if (anim.magOff !== undefined) { mo = anim.magOff; ma = anim.magAlpha; } else { const r = magAnim(anim.mag); mo = r[0]; ma = r[1]; } }
  for (let i = 0; i < m.parts.length; i++) {
    const p = m.parts[i];
    let tint, e = 0;
    if (p[6] === 0) { tint = cols[0]; e = emis; }
    else if (p[6] === 1) { tint = (w.type === 'knife' && skin.def) ? COL_STEEL : cols[1]; e = emis; if (w.type === 'knife' && skin.def) e = 0; }
    else tint = COL_DARK;
    let x = p[0], y = p[1], z = p[2];
    if (anim) {
      if (i === mi && mi >= 0) { if (ma < 0.04) continue; y += mo; }
      if (i === si && si >= 0) { const k = anim.kick || 0; if (w.type === 'shotgun') z += Math.sin(Math.min(1, (1 - k)) * Math.PI) * (k > 0.05 ? 0.12 : 0); else if (w.type === 'sniper') { x -= Math.sin(k * Math.PI) * 0.02; z += Math.sin(k * Math.PI) * 0.1; y += Math.sin(k * Math.PI) * 0.02; } else z += k * 0.035; }
      if (anim.mag > 0.8 && anim.mag < 0.92 && i === si && si >= 0) z += 0.05;
    }
    const round = w.type !== 'knife' && Math.abs(p[3] - p[4]) < 1e-4 && (p[5] >= 2.5 * p[3] || p[5] <= 0.6 * p[3]) && p[7] === 0 && p[8] === 0 && p[9] === 0;
    if (round) R.cylAt(parent, x, y, z, p[3], p[5], p[4], tint, Math.PI / 2, 0, 0, 1, e);
    else R.cubeAt(parent, x, y, z, p[3], p[4], p[5], tint, p[7], p[8], p[9], (i === mi && mi >= 0) ? ma : 1, e);
  }
  if (flash) {
    const r = ((time || 0) * 997) % 1.5;
    R.cubeAt(parent, m.muzzle[0], m.muzzle[1], m.muzzle[2] - 0.06, 0.07, 0.07, 0.14, [1, 0.85, 0.35], 0, 0, r, 0.95, 1);
    R.cubeAt(parent, m.muzzle[0], m.muzzle[1], m.muzzle[2] - 0.04, 0.2, 0.014, 0.014, [1, 0.95, 0.6], 0, 0, r, 0.9, 1);
    R.cubeAt(parent, m.muzzle[0], m.muzzle[1], m.muzzle[2] - 0.04, 0.014, 0.2, 0.014, [1, 0.95, 0.6], 0, 0, r, 0.9, 1);
    R.sphereAt(parent, m.muzzle[0], m.muzzle[1], m.muzzle[2] - 0.08, 0.16, 0.16, 0.2, [1, 0.6, 0.15], 0.5, 1);
  }
}

// ---- сохранение ----
const SAVE = {
  key: 'strikezone_save_v1',
  d: null,
  def() {
    return {
      nick: 'Игрок', gold: 2000, inv: {}, equipped: {},
      loadout: { primary: 'm4', secondary: 'usp', knife: 'knife' },
      settings: { sens: 1, vol: 0.7, diff: 1, gfx: 0.8, fov: 75, fps: false, side: 'rand', hand: 0 },
      freeCase: 0, stats: { kills: 0, deaths: 0, wins: 0, matches: 0, hs: 0 }
    };
  },
  load() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(this.key)); } catch (e) {}
    const def = this.def();
    this.d = Object.assign(def, d || {});
    if (!this.d.v11) { this.d.v11 = 1; this.d.gold += 1500; this.d.gift11 = 1; }
    this.d.settings = Object.assign(def.settings, (d && d.settings) || {});
    this.d.loadout = Object.assign(def.loadout, (d && d.loadout) || {});
    this.d.stats = Object.assign(def.stats, (d && d.stats) || {});
    return this.d;
  },
  save() { try { localStorage.setItem(this.key, JSON.stringify(this.d)); } catch (e) {} },
  addGold(n) { this.d.gold = Math.max(0, Math.floor(this.d.gold + n)); this.save(); },
  skinFor(wid) { const id = this.d.equipped[wid]; return getSkin(id && this.d.inv[id] ? id : wid + ':d'); },
  own(id) { this.d.inv[id] = (this.d.inv[id] || 0) + 1; this.save(); }
};
SAVE.load();
