'use strict';
// ===== Карта (по схеме пользователя): 2 этажа, точки A/B, спавны, ящики, лестницы =====
const MAP = (function () {
  const CS = 2, W = 40, H = 39;
  const g = [];
  for (let r = 0; r < H; r++) g.push(new Array(W).fill('#'));
  function F(ch, c1, r1, c2, r2) { for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) g[r][c] = ch; }
  // легенда: . земля  # высокая стена  = крыша-терраса (4м, можно ходить)  _ тонкая галерея на 4м
  // A,B зоны бомбы  S спавн спецназа  T спавн террористов  c ящик  C двойной ящик  p пальма  f фонтан
  // 1 2 3 4 лестница вверх на восток/запад/юг/север
  F('.', 9, 6, 28, 17);
  F('.', 8, 14, 32, 29);
  F('.', 5, 3, 12, 5);
  F('.', 16, 2, 18, 6);
  F('.', 18, 2, 23, 5);
  F('A', 7, 6, 13, 11);
  F('B', 30, 8, 35, 12);
  F('#', 27, 6, 29, 10);
  F('.', 24, 11, 29, 12);
  F('.', 33, 13, 35, 18);
  F('#', 29, 13, 32, 17);
  F('#', 19, 7, 22, 10);
  F('S', 1, 19, 6, 24);
  F('.', 7, 20, 7, 23);
  F('.', 5, 25, 6, 25);
  F('.', 4, 26, 11, 32);
  F('.', 12, 30, 30, 32);
  F('.', 14, 33, 19, 36);
  F('.', 26, 33, 30, 36);
  F('.', 14, 36, 30, 36);
  F('#', 20, 33, 25, 35);
  F('T', 32, 31, 37, 37);
  F('.', 31, 33, 31, 35);
  F('.', 32, 29, 35, 30);
  F('#', 33, 24, 38, 28);
  F('=', 36, 15, 38, 23);
  F('1', 32, 19, 35, 20);
  F('3', 8, 12, 9, 15);
  F('_', 8, 16, 10, 28);
  F('3', 27, 26, 28, 29);
  F('_', 26, 30, 30, 32);
  F('f', 19, 19, 21, 22);
  // ящики
  const crates = [
    ['C',7,6],['c',7,7],['c',12,6],['c',13,11],['c',10,9],
    ['C',35,8],['c',35,9],['c',31,8],['c',30,12],['c',33,10],
    ['c',24,15],['c',25,15],['c',25,16],['c',25,19],['c',26,19],['C',26,22],['c',25,22],
    ['c',18,24],['c',10,21],['c',11,21],['c',13,14],['c',14,14],['c',20,13],['C',22,26],['c',23,26],
    ['c',33,32],['c',34,32],['C',37,31],['c',2,20],['c',2,21],['C',6,24],['c',15,34],['c',29,34],
    ['p',17,15],['p',26,21],['p',15,26],['p',12,16]
  ];
  for (const [ch, c, r] of crates) g[r][c] = ch;
  for (let r = 0; r < H; r++) { g[r][0] = '#'; g[r][W-1] = '#'; }
  for (let c = 0; c < W; c++) { g[0][c] = '#'; g[H-1][c] = '#'; }

  const at = (c, r) => (c < 0 || r < 0 || c >= W || r >= H) ? '#' : g[r][c];
  const isStair = ch => ch === '1' || ch === '2' || ch === '3' || ch === '4';
  const DIR = { '1': [1,0], '2': [-1,0], '3': [0,1], '4': [0,-1] }; // направление подъёма (dc,dr)
  const isGroundish = ch => ch === '.' || ch === 'A' || ch === 'B' || ch === 'S' || ch === 'T' ||
                            ch === 'c' || ch === 'C' || ch === 'p' || ch === 'f';
  const isTop4 = ch => ch === '=' || ch === '_';

  // ---- коллайдеры и визуал ----
  const boxes = [];   // {x0,y0,z0,x1,y1,z1,k}  k: solid | walk | prop | rail
  const vis = [];     // визуальные боксы с цветом
  function addCol(x0,y0,z0,x1,y1,z1,k) { boxes.push({ x0,y0,z0,x1,y1,z1,k }); }
  function addVis(x0,y0,z0,x1,y1,z1,col) { vis.push([x0,y0,z0,x1,y1,z1,col]); }
  let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const jit = (c, a) => { const d = (rnd() - 0.5) * a; return [Math.min(1,Math.max(0,c[0]+d)), Math.min(1,Math.max(0,c[1]+d)), Math.min(1,Math.max(0,c[2]+d))]; };

  // ground collider
  addCol(-20, -3, -20, W*CS+20, 0, H*CS+20, 'solid');

  // жадное слияние прямоугольников для типов
  const used = [];
  for (let r = 0; r < H; r++) used.push(new Array(W).fill(false));
  function mergeRects(pred, cb) {
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      if (used[r][c] || !pred(g[r][c])) continue;
      let c2 = c; while (c2 + 1 < W && !used[r][c2+1] && pred(g[r][c2+1])) c2++;
      let r2 = r, ok = true;
      while (ok && r2 + 1 < H) {
        for (let k = c; k <= c2; k++) if (used[r2+1][k] || !pred(g[r2+1][k])) { ok = false; break; }
        if (ok) r2++;
      }
      for (let rr = r; rr <= r2; rr++) for (let cc = c; cc <= c2; cc++) used[rr][cc] = true;
      cb(c, r, c2, r2);
    }
  }
  // высокие стены
  mergeRects(ch => ch === '#', (c, r, c2, r2) => {
    const x0 = c*CS, x1 = (c2+1)*CS, z0 = r*CS, z1 = (r2+1)*CS;
    addCol(x0, 0, z0, x1, 8, z1, 'solid');
    const base = jit([0.55,0.5,0.44], 0.05), wall = jit([0.80,0.74,0.62], 0.07), wall2 = jit([0.74,0.68,0.57], 0.07);
    addVis(x0, 0, z0, x1, 0.9, z1, base);
    addVis(x0, 0.9, z0, x1, 3.7, z1, wall);
    addVis(x0-0.06, 3.7, z0-0.06, x1+0.06, 4.1, z1+0.06, [0.90,0.86,0.77]);
    addVis(x0, 4.1, z0, x1, 7.8, z1, wall2);
    addVis(x0-0.08, 7.8, z0-0.08, x1+0.08, 8.1, z1+0.08, [0.36,0.33,0.30]);
  });
  // террасы 4м
  used.forEach(row => row.fill(false));
  mergeRects(ch => ch === '=', (c, r, c2, r2) => {
    const x0 = c*CS, x1 = (c2+1)*CS, z0 = r*CS, z1 = (r2+1)*CS;
    addCol(x0, 0, z0, x1, 4, z1, 'solid');
    addVis(x0, 0, z0, x1, 0.9, z1, [0.52,0.47,0.42]);
    addVis(x0, 0.9, z0, x1, 3.7, z1, jit([0.78,0.70,0.58], 0.05));
    addVis(x0, 3.7, z0, x1, 4.0, z1, [0.86,0.83,0.76]);
  });
  // галереи
  used.forEach(row => row.fill(false));
  mergeRects(ch => ch === '_', (c, r, c2, r2) => {
    const x0 = c*CS, x1 = (c2+1)*CS, z0 = r*CS, z1 = (r2+1)*CS;
    addCol(x0, 3.6, z0, x1, 4.0, z1, 'walk');
    addVis(x0, 3.6, z0, x1, 4.0, z1, [0.52,0.56,0.62]);
    addVis(x0, 3.25, z0, x1, 3.6, z1, [0.33,0.36,0.40]);
    // опоры
    for (let cc = c; cc <= c2; cc += 3) for (let rr = r; rr <= r2; rr += 4) {
      const px = cc*CS + 1, pz = rr*CS + 1;
      addCol(px-0.2, 0, pz-0.2, px+0.2, 3.6, pz+0.2, 'solid');
      addVis(px-0.2, 0, pz-0.2, px+0.2, 3.6, pz+0.2, [0.45,0.47,0.5]);
    }
  });
  // лестницы: по 4 ступени на клетку, 4 клетки на этаж
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const ch = g[r][c]; if (!isStair(ch)) continue;
    const d = DIR[ch]; let k = 0, cc = c - d[0], rr = r - d[1];
    while (at(cc, rr) === ch && k < 3) { k++; cc -= d[0]; rr -= d[1]; }
    for (let i = 0; i < 4; i++) {
      const top = k + (i + 1) * 0.25;
      const s0 = i * 0.5, s1 = (i + 1) * 0.5; // вдоль направления подъёма
      let x0, x1, z0, z1;
      if (d[0] !== 0) {
        const a = d[0] > 0 ? c*CS + s0 : (c+1)*CS - s1, b = d[0] > 0 ? c*CS + s1 : (c+1)*CS - s0;
        x0 = a; x1 = b; z0 = r*CS; z1 = (r+1)*CS;
      } else {
        const a = d[1] > 0 ? r*CS + s0 : (r+1)*CS - s1, b = d[1] > 0 ? r*CS + s1 : (r+1)*CS - s0;
        z0 = a; z1 = b; x0 = c*CS; x1 = (c+1)*CS;
      }
      addCol(x0, 0, z0, x1, top, z1, 'solid');
      const sh = 0.62 + ((i + k) % 2) * 0.05;
      addVis(x0, 0, z0, x1, top, z1, [sh, sh - 0.02, sh - 0.06]);
    }
  }
  // перила на краях платформ
  const RT = 0.12;
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const ch = g[r][c]; if (!isTop4(ch)) continue;
    const nb = [[0,-1],[0,1],[-1,0],[1,0]];
    for (const [dc, dr] of nb) {
      const n = at(c + dc, r + dr);
      let rail = false;
      if (isGroundish(n)) rail = true;
      else if (isStair(n)) {
        const sd = DIR[n];
        // верх лестницы, ведущий на эту клетку — перил нет
        let k = 0, cc = c + dc - sd[0], rr = r + dr - sd[1];
        while (at(cc, rr) === n && k < 3) { k++; cc -= sd[0]; rr -= sd[1]; }
        const leadsHere = (c + dc + sd[0] === c && r + dr + sd[1] === r) && k === 3;
        rail = !leadsHere;
      }
      if (!rail) continue;
      let x0 = c*CS, x1 = (c+1)*CS, z0 = r*CS, z1 = (r+1)*CS;
      if (dc === -1) x1 = x0 + RT * 2; if (dc === 1) x0 = x1 - RT * 2;
      if (dr === -1) z1 = z0 + RT * 2; if (dr === 1) z0 = z1 - RT * 2;
      addCol(x0, 4, z0, x1, 5.1, z1, 'rail');
      addVis(x0, 4.0, z0, x1, 4.15, z1, [0.25,0.27,0.3]);
      addVis(x0, 4.9, z0, x1, 5.1, z1, [0.2,0.22,0.25]);
      addVis(x0 + (dc === 0 ? 0 : 0), 4.15, z0, x1, 4.9, z1, [0.45,0.48,0.52]);
    }
  }
  // ящики, пальмы, фонтан
  const props = [];
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const ch = g[r][c], cx = c*CS + 1, cz = r*CS + 1;
    if (ch === 'c' || ch === 'C') {
      const h = ch === 'c' ? 1.0 : 2.0, s = 0.72;
      addCol(cx-s, 0, cz-s, cx+s, h, cz+s, 'prop');
      const col = ch === 'c' ? jit([0.66,0.46,0.24], 0.06) : jit([0.52,0.36,0.2], 0.06);
      addVis(cx-s, 0, cz-s, cx+s, h, cz+s, col);
      addVis(cx-s-0.03, 0, cz-s-0.03, cx+s+0.03, 0.14, cz+s+0.03, [0.3,0.2,0.1]);
      addVis(cx-s-0.03, h-0.14, cz-s-0.03, cx+s+0.03, h, cz+s+0.03, [0.3,0.2,0.1]);
      addVis(cx-0.12, 0, cz-s-0.04, cx+0.12, h, cz+s+0.04, [0.34,0.23,0.12]);
      addVis(cx-s-0.04, 0, cz-0.12, cx+s+0.04, h, cz+0.12, [0.34,0.23,0.12]);
    } else if (ch === 'p') {
      addCol(cx-0.25, 0, cz-0.25, cx+0.25, 3, cz+0.25, 'prop');
      addVis(cx-0.2, 0, cz-0.2, cx+0.2, 2.8, cz+0.2, [0.45,0.32,0.18]);
      addVis(cx-0.9, 2.8, cz-0.18, cx+0.9, 2.95, cz+0.18, [0.2,0.55,0.2]);
      addVis(cx-0.18, 2.8, cz-0.9, cx+0.18, 2.95, cz+0.9, [0.22,0.6,0.22]);
      addVis(cx-0.55, 2.95, cz-0.55, cx+0.55, 3.1, cz+0.55, [0.18,0.5,0.18]);
      addVis(cx-0.7, 0, cz-0.7, cx+0.7, 0.35, cz+0.7, [0.5,0.48,0.44]);
    }
  }
  // фонтан (c19..21, r19..22)
  {
    const x0 = 19*CS, x1 = 22*CS, z0 = 19*CS, z1 = 23*CS;
    addCol(x0, 0, z0, x1, 1.1, z1, 'prop');
    addVis(x0, 0, z0, x1, 1.1, z1, [0.66,0.63,0.58]);
    addVis(x0+0.4, 1.0, z0+0.4, x1-0.4, 1.12, z1-0.4, [0.25,0.55,0.8]);
    addVis(x0+2.2, 1.0, z0+3, x1-2.2, 2.0, z1-3, [0.7,0.68,0.64]);
  }
  // буквы A и B на земле
  const FONT = {
    A: ['01110','10001','10001','11111','10001','10001','10001'],
    B: ['11110','10001','10001','11110','10001','10001','11110']
  };
  function letter(chr, cx, cz, sz) {
    const pat = FONT[chr];
    for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) if (pat[y][x] === '1') {
      const px = cx + (x - 2.5) * sz, pz = cz + (y - 3.5) * sz;
      addVis(px, 0.02, pz, px + sz, 0.05, pz + sz, [0.78,0.12,0.12]);
    }
  }
  letter('A', 21, 18, 1.6);
  letter('B', 66, 20, 1.6);

  // ---- меш ----
  const arr = [];
  for (const v of vis) pushBox(arr, v[0], v[1], v[2], v[3], v[4], v[5], v[6]);
  // пол
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const ch = g[r][c];
    if (ch === '#' || ch === '=' || isStair(ch)) continue;
    let base = [0.76,0.74,0.69];
    if (ch === 'A' || ch === 'B') base = [0.84,0.7,0.66];
    else if (ch === 'S') base = [0.62,0.72,0.84];
    else if (ch === 'T') base = [0.86,0.74,0.52];
    else if (ch === '_') base = [0.55,0.54,0.5];
    for (let sy = 0; sy < 2; sy++) for (let sx = 0; sx < 2; sx++) {
      const d = ((c*2+sx + r*2+sy) & 1) ? 0.045 : -0.02;
      const col = jit([base[0]+d, base[1]+d, base[2]+d], 0.02);
      pushQuadTop(arr, c*CS + sx, r*CS + sy, c*CS + sx + 1, r*CS + sy + 1, 0, col);
    }
  }

  // ---- пространственная сетка ----
  const BIN = 4, GW = Math.ceil((W*CS + 40) / BIN), GH = Math.ceil((H*CS + 40) / BIN);
  const bins = new Array(GW * GH);
  for (let i = 0; i < bins.length; i++) bins[i] = [];
  boxes.forEach((b, i) => {
    const gx0 = Math.max(0, Math.floor((b.x0 + 20) / BIN)), gx1 = Math.min(GW - 1, Math.floor((b.x1 + 20) / BIN));
    const gz0 = Math.max(0, Math.floor((b.z0 + 20) / BIN)), gz1 = Math.min(GH - 1, Math.floor((b.z1 + 20) / BIN));
    for (let z = gz0; z <= gz1; z++) for (let x = gx0; x <= gx1; x++) bins[z * GW + x].push(b);
  });

  const E = 0.002;
  function collides(x, y, z, r, h) {
    const gx0 = Math.floor((x - r + 20) / BIN), gx1 = Math.floor((x + r + 20) / BIN);
    const gz0 = Math.floor((z - r + 20) / BIN), gz1 = Math.floor((z + r + 20) / BIN);
    for (let gz = gz0; gz <= gz1; gz++) for (let gx = gx0; gx <= gx1; gx++) {
      if (gx < 0 || gz < 0 || gx >= GW || gz >= GH) continue;
      const list = bins[gz * GW + gx];
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        if (x + r > b.x0 + E && x - r < b.x1 - E && z + r > b.z0 + E && z - r < b.z1 - E &&
            y + h > b.y0 + E && y < b.y1 - E) return b;
      }
    }
    return null;
  }
  // наивысшая верхняя грань среди пересекающих в xz и не выше maxTop
  function topAt(x, y, z, r, maxTop) {
    let best = -1e9;
    const gx0 = Math.floor((x - r + 20) / BIN), gx1 = Math.floor((x + r + 20) / BIN);
    const gz0 = Math.floor((z - r + 20) / BIN), gz1 = Math.floor((z + r + 20) / BIN);
    for (let gz = gz0; gz <= gz1; gz++) for (let gx = gx0; gx <= gx1; gx++) {
      if (gx < 0 || gz < 0 || gx >= GW || gz >= GH) continue;
      const list = bins[gz * GW + gx];
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        if (x + r > b.x0 + E && x - r < b.x1 - E && z + r > b.z0 + E && z - r < b.z1 - E && b.y1 <= maxTop && b.y1 > best) best = b.y1;
      }
    }
    return best;
  }
  // луч по миру; возвращает t или Infinity
  const flat = boxes.filter(b => b.k !== 'rail' || true);
  function ray(ox, oy, oz, dx, dy, dz, maxT) {
    let tn = maxT;
    for (let i = 0; i < flat.length; i++) {
      const b = flat[i];
      let t0 = 0, t1 = tn;
      let inv = 1 / dx, a = (b.x0 - ox) * inv, c = (b.x1 - ox) * inv;
      if (dx === 0) { if (ox < b.x0 || ox > b.x1) continue; } else { if (a > c) { const t = a; a = c; c = t; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue; }
      inv = 1 / dy; a = (b.y0 - oy) * inv; c = (b.y1 - oy) * inv;
      if (dy === 0) { if (oy < b.y0 || oy > b.y1) continue; } else { if (a > c) { const t = a; a = c; c = t; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue; }
      inv = 1 / dz; a = (b.z0 - oz) * inv; c = (b.z1 - oz) * inv;
      if (dz === 0) { if (oz < b.z0 || oz > b.z1) continue; } else { if (a > c) { const t = a; a = c; c = t; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue; }
      if (t0 < tn) tn = t0;
    }
    return tn;
  }
  function los(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz);
    if (d < 0.01) return true;
    return ray(ax, ay, az, dx / d, dy / d, dz / d, d - 0.05) >= d - 0.05;
  }

  // ---- навигация (сетка 1м, по стандартным поверхностям) ----
  const NS = 1, NW = W * CS, NH = H * CS;
  const nodes = [];     // {x,y,z,adj:[[idx,cost]]}
  const cellNodes = new Array(NW * NH);
  function standHeights(x, z) {
    const res = [];
    const gx = Math.floor((x + 20) / BIN), gz = Math.floor((z + 20) / BIN);
    const list = bins[gz * GW + gx] || [];
    for (const b of list) {
      if (b.k === 'rail' || b.k === 'prop') continue;
      if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.y1 <= 4.01) {
        const h = b.y1;
        if (res.indexOf(h) < 0 && !collides(x, h + 0.01, z, 0.36, 1.75)) res.push(h);
      }
    }
    return res;
  }
  for (let iz = 0; iz < NH; iz++) for (let ix = 0; ix < NW; ix++) {
    const x = (ix + 0.5) * NS + 0.1, z = (iz + 0.5) * NS + 0.1;
    const hs = standHeights(x, z), idxs = [];
    for (const h of hs) { nodes.push({ x, y: h, z, adj: [] }); idxs.push(nodes.length - 1); }
    cellNodes[iz * NW + ix] = idxs;
  }
  const NB = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  for (let iz = 0; iz < NH; iz++) for (let ix = 0; ix < NW; ix++) {
    for (const ni of cellNodes[iz * NW + ix]) {
      const a = nodes[ni];
      for (const [dx, dz] of NB) {
        const jx = ix + dx, jz = iz + dz;
        if (jx < 0 || jz < 0 || jx >= NW || jz >= NH) continue;
        for (const nj of cellNodes[jz * NW + jx]) {
          const b = nodes[nj];
          if (Math.abs(b.y - a.y) > 0.52) continue;
          const my = Math.max(a.y, b.y) + 0.02;
          if (collides((a.x + b.x) / 2, my, (a.z + b.z) / 2, 0.36, 1.75)) continue;
          if (dx !== 0 && dz !== 0) {
            if (collides(a.x + dx * NS, my, a.z, 0.36, 1.75) || collides(a.x, my, a.z + dz * NS, 0.36, 1.75)) continue;
          }
          a.adj.push([nj, Math.hypot(dx, dz) * NS + Math.abs(b.y - a.y)]);
        }
      }
    }
  }
  function nearestNode(x, y, z) {
    const ix = Math.floor(x / NS), iz = Math.floor(z / NS);
    let best = -1, bd = 1e9;
    for (let rad = 0; rad <= 4 && best < 0; rad++) {
      for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++) {
        const jx = ix + dx, jz = iz + dz;
        if (jx < 0 || jz < 0 || jx >= NW || jz >= NH) continue;
        for (const ni of cellNodes[jz * NW + jx]) {
          const n = nodes[ni];
          const d = Math.hypot(n.x - x, n.z - z) + Math.abs(n.y - y) * 3;
          if (d < bd) { bd = d; best = ni; }
        }
      }
    }
    return best;
  }
  // A*
  function findPath(sx, sy, sz, tx, ty, tz) {
    const s = nearestNode(sx, sy, sz), t = nearestNode(tx, ty, tz);
    if (s < 0 || t < 0) return null;
    if (s === t) return [[nodes[t].x, nodes[t].y, nodes[t].z]];
    const gs = new Map(), came = new Map(), closed = new Set();
    const heap = []; // [f, idx]
    const push = (f, i) => { heap.push([f, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { let l = 2*k+1, r = l+1, m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
    const T = nodes[t];
    gs.set(s, 0); push(Math.hypot(nodes[s].x - T.x, nodes[s].z - T.z), s);
    let iter = 0;
    while (heap.length && iter++ < 20000) {
      const [, cur] = pop();
      if (cur === t) {
        const path = []; let k = t;
        while (k !== s) { const n = nodes[k]; path.push([n.x, n.y, n.z]); k = came.get(k); }
        path.reverse(); return path;
      }
      if (closed.has(cur)) continue; closed.add(cur);
      const gc = gs.get(cur);
      for (const [nj, cost] of nodes[cur].adj) {
        const ng = gc + cost;
        if (gs.has(nj) && gs.get(nj) <= ng) continue;
        gs.set(nj, ng); came.set(nj, cur);
        const n = nodes[nj];
        push(ng + Math.hypot(n.x - T.x, n.z - T.z) + Math.abs(n.y - T.y), nj);
      }
    }
    return null;
  }

  const spawnCT = [], spawnT = [];
  for (let r = 19; r <= 24; r++) for (let c = 1; c <= 6; c++) if (g[r][c] === 'S') spawnCT.push([c*CS + 1, 0, r*CS + 1]);
  for (let r = 31; r <= 37; r++) for (let c = 32; c <= 37; c++) if (g[r][c] === 'T') spawnT.push([c*CS + 1, 0, r*CS + 1]);

  return {
    CS, W, H, g, boxes, mesh: arr, collides, topAt, ray, los, findPath, nodes, nearestNode, spawnCT, spawnT,
    siteA: { x0: 14, z0: 12, x1: 28, z1: 24, cx: 21, cz: 18, name: 'A' },
    siteB: { x0: 60, z0: 16, x1: 72, z1: 26, cx: 66, cz: 21, name: 'B' },
    dump() { return g.map(r => r.join('')).join('\n'); }
  };
})();
