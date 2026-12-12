'use strict';
// ===== Фабрика карт: buildMap(def) → объект карты (коллизии, навигация, меши по материалам) =====
function buildMap(def) {
  const CS = 2, W = def.W, H = def.H, TH = def.theme;
  const g = [];
  for (let r = 0; r < H; r++) g.push(new Array(W).fill('#'));
  function F(ch, c1, r1, c2, r2) { for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) if (r >= 0 && c >= 0 && r < H && c < W) g[r][c] = ch; }
  // легенда: . земля  # высокая стена  = крыша-терраса 4м  _ галерея 4м  A,B зоны  S/T спавны
  // c ящик 1м  C ящик 2м  k контейнер  v машина  a самолёт  x низкая стенка  b бочки  p пальма  f фонтан/бассейн  w вода
  // 1 2 3 4 лестница вверх на +x/−x/+z/−z
  def.build(F, g);
  for (let r = 0; r < H; r++) { g[r][0] = '#'; g[r][W-1] = '#'; }
  for (let c = 0; c < W; c++) { g[0][c] = '#'; g[H-1][c] = '#'; }
  if (def.after) def.after(g);

  const at = (c, r) => (c < 0 || r < 0 || c >= W || r >= H) ? '#' : g[r][c];
  const isStair = ch => ch === '1' || ch === '2' || ch === '3' || ch === '4';
  const DIR = { '1': [1,0], '2': [-1,0], '3': [0,1], '4': [0,-1] };
  const isGroundish = ch => '.ABSTcCpfkvaxbwh'.indexOf(ch) >= 0;
  const isTop4 = ch => ch === '=' || ch === '_';

  const boxes = [], vis = [];
  function addCol(x0,y0,z0,x1,y1,z1,k) { boxes.push({ x0,y0,z0,x1,y1,z1,k }); }
  function addVis(x0,y0,z0,x1,y1,z1,col,mat) { vis.push([x0,y0,z0,x1,y1,z1,col,mat||'conc']); }
  let seed = def.seed || 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const cl = v => Math.min(1, Math.max(0, v));
  const jit = (c, a) => { const d = (rnd() - 0.5) * a; return [cl(c[0]+d), cl(c[1]+d), cl(c[2]+d)]; };
  const mul = (c, k) => [cl(c[0]*k), cl(c[1]*k), cl(c[2]*k)];

  addCol(-20, -3, -20, W*CS+20, 0, H*CS+20, 'solid');
  const MAPW_X = W * CS, MAPW_Z = H * CS;
  const WINTER = typeof GM !== 'undefined' && !!GM.winter;
  if (WINTER) { // новогодние ёлки на свободных местах (не рядом со спавнами и точками)
    const keep = (r0, c0) => { for (let dr = -4; dr <= 4; dr++) for (let dc = -4; dc <= 4; dc++) { const q = (g[r0 + dr] || [])[c0 + dc]; if (q === 'S' || q === 'T' || q === 'A' || q === 'B') return false; } return true; };
    let sd = (def.seed || 1) * 7 + 3; const rr = () => (sd = (sd * 1103515245 + 12345) >>> 0) / 4294967296;
    for (let r = 2; r < H - 2; r++) for (let c = 2; c < W - 2; c++) if (g[r][c] === '.' && rr() < 0.013 && keep(r, c)) g[r][c] = 'p';
  }

  const used = [];
  for (let r = 0; r < H; r++) used.push(new Array(W).fill(false));
  function mergeRects(pred, cb) {
    used.forEach(row => row.fill(false));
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
  const nearGround = (c, r, dc, dr) => isGroundish(at(c + dc, r + dr)) || isStair(at(c + dc, r + dr));

  // высокие стены (здания): цоколь, фасад, карниз, окна
  mergeRects(ch => ch === '#', (c, r, c2, r2) => {
    const x0 = c*CS, x1 = (c2+1)*CS, z0 = r*CS, z1 = (r2+1)*CS;
    addCol(x0, 0, z0, x1, 8, z1, 'solid');
    const wa = jit(TH.wall, 0.08), wb = jit(TH.wall2, 0.08);
    addVis(x0, 0, z0, x1, 0.9, z1, jit(TH.base, 0.05), TH.baseMat);
    addVis(x0, 0.9, z0, x1, 3.7, z1, wa, TH.wallMat);
    addVis(x0-0.07, 3.7, z0-0.07, x1+0.07, 4.1, z1+0.07, TH.trim, TH.trimMat || 'conc');
    addVis(x0, 4.1, z0, x1, 7.7, z1, wb, TH.wallMat);
    addVis(x0-0.1, 7.7, z0-0.1, x1+0.1, 8.15, z1+0.1, TH.roof, 'conc');
    // окна и двери по фасадам, выходящим на землю
    for (let rr = r; rr <= r2; rr++) for (let cc = c; cc <= c2; cc++) {
      const sides = [[0,-1],[0,1],[-1,0],[1,0]];
      for (const [dc, dr] of sides) {
        if (!nearGround(cc, rr, dc, dr)) continue;
        if (((cc * 3 + rr * 5 + (dc + 2) * 7) & 3) === 0) continue;
        const cx = cc*CS + 1, cz = rr*CS + 1, e = 0.05;
        const px = cx + dc * (1 + e), pz = cz + dr * (1 + e);
        const wx = dc === 0 ? 0.55 : 0.04, wz = dr === 0 ? 0.55 : 0.04;
        const door = ((cc + rr) % 7 === 3);
        if (door) {
          addVis(px - wx - (dc===0?0.12:0), 0.9, pz - wz - (dr===0?0.12:0), px + wx + (dc===0?0.12:0), 3.05, pz + wz + (dr===0?0.12:0), TH.frame, 'metal');
          addVis(px - wx, 0.9, pz - wz, px + wx, 2.95, pz + wz, mul(TH.door, 0.9 + rnd() * 0.2), 'wood');
        } else {
          for (const [y0, y1] of [[1.5, 3.0], [4.9, 6.5]]) {
            addVis(px - wx - (dc===0?0.1:0), y0 - 0.1, pz - wz - (dr===0?0.1:0), px + wx + (dc===0?0.1:0), y1 + 0.1, pz + wz + (dr===0?0.1:0), TH.frame, 'conc');
            addVis(px - wx + (dc===0?0.0:0), y0, pz - wz, px + wx, y1, pz + wz, TH.glass, 'glass');
          }
        }
      }
    }
  });
  mergeRects(ch => ch === 'W', (c, r, c2, r2) => {
    const x0 = c*CS, x1 = (c2+1)*CS, z0 = r*CS, z1 = (r2+1)*CS;
    addCol(x0, 0, z0, x1, 5, z1, 'solid');
    addVis(x0, 0, z0, x1, 0.6, z1, jit(TH.base, 0.05), TH.baseMat);
    addVis(x0, 0.6, z0, x1, 4.8, z1, jit(TH.wall2, 0.08), TH.wallMat);
    addVis(x0-0.06, 4.8, z0-0.06, x1+0.06, 5.0, z1+0.06, TH.trim, TH.trimMat || 'conc');
  });
  // террасы 4м
  mergeRects(ch => ch === '=', (c, r, c2, r2) => {
    const x0 = c*CS, x1 = (c2+1)*CS, z0 = r*CS, z1 = (r2+1)*CS;
    addCol(x0, 0, z0, x1, 4, z1, 'solid');
    addVis(x0, 0, z0, x1, 0.9, z1, jit(TH.base, 0.05), TH.baseMat);
    addVis(x0, 0.9, z0, x1, 3.7, z1, jit(TH.wall, 0.06), TH.wallMat);
    addVis(x0, 3.7, z0, x1, 4.0, z1, TH.terrace, 'tile');
  });
  // галереи
  mergeRects(ch => ch === '_', (c, r, c2, r2) => {
    const x0 = c*CS, x1 = (c2+1)*CS, z0 = r*CS, z1 = (r2+1)*CS;
    addCol(x0, 3.6, z0, x1, 4.0, z1, 'walk');
    addVis(x0, 3.6, z0, x1, 4.0, z1, TH.gallery, 'tile');
    addVis(x0, 3.25, z0, x1, 3.6, z1, mul(TH.gallery, 0.6), 'metal');
    for (let cc = c; cc <= c2; cc += 3) for (let rr = r; rr <= r2; rr += 4) {
      const px = cc*CS + 1, pz = rr*CS + 1;
      addCol(px-0.2, 0, pz-0.2, px+0.2, 3.6, pz+0.2, 'solid');
      addVis(px-0.2, 0, pz-0.2, px+0.2, 3.6, pz+0.2, TH.pillar, 'metal');
    }
  });
  // лестницы
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const ch = g[r][c]; if (!isStair(ch)) continue;
    const d = DIR[ch]; let k = 0, cc = c - d[0], rr = r - d[1];
    while (at(cc, rr) === ch && k < 3) { k++; cc -= d[0]; rr -= d[1]; }
    for (let i = 0; i < 4; i++) {
      const top = k + (i + 1) * 0.25;
      const s0 = i * 0.5, s1 = (i + 1) * 0.5;
      let x0, x1, z0, z1;
      if (d[0] !== 0) {
        const a = d[0] > 0 ? c*CS + s0 : (c+1)*CS - s1, b = d[0] > 0 ? c*CS + s1 : (c+1)*CS - s0;
        x0 = a; x1 = b; z0 = r*CS; z1 = (r+1)*CS;
      } else {
        const a = d[1] > 0 ? r*CS + s0 : (r+1)*CS - s1, b = d[1] > 0 ? r*CS + s1 : (r+1)*CS - s0;
        z0 = a; z1 = b; x0 = c*CS; x1 = (c+1)*CS;
      }
      addCol(x0, 0, z0, x1, top, z1, 'solid');
      addVis(x0, 0, z0, x1, top, z1, mul(TH.stairs, 0.95 + ((i + k) % 2) * 0.1), 'conc');
    }
  }
  // перила
  const RT = 0.07;
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const ch = g[r][c]; if (!isTop4(ch)) continue;
    for (const [dc, dr] of [[0,-1],[0,1],[-1,0],[1,0]]) {
      const n = at(c + dc, r + dr);
      let rail = false;
      if (isGroundish(n)) rail = true;
      else if (isStair(n)) {
        const sd = DIR[n];
        let k = 0, cc = c + dc - sd[0], rr = r + dr - sd[1];
        while (at(cc, rr) === n && k < 3) { k++; cc -= sd[0]; rr -= sd[1]; }
        rail = !((c + dc + sd[0] === c && r + dr + sd[1] === r) && k === 3);
      }
      if (!rail) continue;
      let x0 = c*CS, x1 = (c+1)*CS, z0 = r*CS, z1 = (r+1)*CS;
      if (dc === -1) x1 = x0 + RT * 2; if (dc === 1) x0 = x1 - RT * 2;
      if (dr === -1) z1 = z0 + RT * 2; if (dr === 1) z0 = z1 - RT * 2;
      addCol(x0, 4, z0, x1, 5.1, z1, 'rail');
      addVis(x0, 4.0, z0, x1, 4.1, z1, TH.rail, 'metal');
      addVis(x0, 4.95, z0, x1, 5.1, z1, TH.rail, 'metal');
      // стойки и прутья
      const along = (dc !== 0);
      for (let i = 0; i < 4; i++) {
        const t = (i + 0.5) / 4;
        const px = along ? (x0 + x1) / 2 : x0 + t * (x1 - x0), pz = along ? z0 + t * (z1 - z0) : (z0 + z1) / 2;
        addVis(px - 0.035, 4.1, pz - 0.035, px + 0.035, 4.95, pz + 0.035, mul(TH.rail, 1.15), 'metal');
      }
    }
  }
  // реквизит
  const FNT = { A: ['01110','10001','10001','11111','10001','10001','10001'], B: ['11110','10001','10001','11110','10001','10001','11110'] };
  function letter(chr, cx, cz, sz) {
    const pat = FNT[chr];
    for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) if (pat[y][x] === '1') {
      const px = cx + (x - 2.5) * sz, pz = cz + (y - 3.5) * sz;
      addVis(px, 0.02, pz, px + sz, 0.055, pz + sz, [0.85,0.12,0.1], 'paint');
    }
  }
  const CONT = [[0.75,0.2,0.16],[0.16,0.36,0.62],[0.2,0.5,0.28],[0.85,0.5,0.14],[0.55,0.55,0.58],[0.5,0.3,0.15]];
  mergeRects(ch => ch === 'k', (c, r, c2, r2) => {
    const x0 = c*CS + 0.05, x1 = (c2+1)*CS - 0.05, z0 = r*CS + 0.05, z1 = (r2+1)*CS - 0.05;
    addCol(x0, 0, z0, x1, 2.6, z1, 'prop');
    const col = jit(CONT[Math.floor(rnd() * CONT.length)], 0.06);
    addVis(x0, 0.1, z0, x1, 2.6, z1, col, 'metal');
    addVis(x0, 0, z0, x1, 0.1, z1, [0.15,0.15,0.16], 'metal');
    const lenX = (x1 - x0) > (z1 - z0);
    for (let t = 0.5; t < Math.max(x1 - x0, z1 - z0); t += 0.6) {
      if (lenX) addVis(x0 + t, 0.15, z0 - 0.03, x0 + t + 0.14, 2.5, z1 + 0.03, mul(col, 0.8), 'metal');
      else addVis(x0 - 0.03, 0.15, z0 + t, x1 + 0.03, 2.5, z0 + t + 0.14, mul(col, 0.8), 'metal');
    }
  });
  mergeRects(ch => ch === 'v', (c, r, c2, r2) => {
    const x0 = c*CS + 0.1, x1 = (c2+1)*CS - 0.1, z0 = r*CS + 0.1, z1 = (r2+1)*CS - 0.1;
    addCol(x0, 0, z0, x1, 2.0, z1, 'prop');
    const mil = TH.vehicle || [0.35,0.42,0.3];
    const col = jit(mil, 0.08), lenX = (x1 - x0) >= (z1 - z0);
    addVis(x0, 0.35, z0, x1, 1.25, z1, col, 'metal');
    if (lenX) { addVis(x0 + 0.35, 1.25, z0 + 0.1, x1 - 0.9, 2.0, z1 - 0.1, mul(col, 0.9), 'metal'); addVis(x0 + 0.34, 1.35, z0 + 0.05, x0 + 0.37, 1.9, z1 - 0.05, TH.glass, 'glass'); }
    else { addVis(x0 + 0.1, 1.25, z0 + 0.35, x1 - 0.1, 2.0, z1 - 0.9, mul(col, 0.9), 'metal'); addVis(x0 + 0.05, 1.35, z0 + 0.34, x1 - 0.05, 1.9, z0 + 0.37, TH.glass, 'glass'); }
    for (const [fx, fz] of lenX ? [[x0 + 0.5, z0], [x1 - 0.5, z0], [x0 + 0.5, z1], [x1 - 0.5, z1]] : [[x0, z0 + 0.5], [x0, z1 - 0.5], [x1, z0 + 0.5], [x1, z1 - 0.5]])
      addVis(fx - 0.28, 0, fz - 0.28, fx + 0.28, 0.6, fz + 0.28, [0.08,0.08,0.09], 'asphalt');
  });
  mergeRects(ch => ch === 'a', (c, r, c2, r2) => {
    const x0 = c*CS, x1 = (c2+1)*CS, z0 = r*CS, z1 = (r2+1)*CS, lenX = (x1 - x0) >= (z1 - z0);
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    addCol(x0 + 0.3, 0, z0 + 0.3, x1 - 0.3, 3.2, z1 - 0.3, 'prop');
    addVis(x0 + 0.3, 0.8, z0 + 0.3, x1 - 0.3, 3.2, z1 - 0.3, [0.6,0.62,0.64], 'metal');
    if (lenX) { addVis(x0, 1.3, cz - 7, x1 - 4, 1.5, cz + 7, [0.55,0.57,0.6], 'metal'); addVis(x1 - 1.5, 3.2, cz - 0.1, x1 - 0.3, 5.3, cz + 0.1, [0.5,0.52,0.55], 'metal'); }
    else { addVis(cx - 7, 1.3, z0, cx + 7, 1.5, z1 - 4, [0.55,0.57,0.6], 'metal'); addVis(cx - 0.1, 3.2, z1 - 1.5, cx + 0.1, 5.3, z1 - 0.3, [0.5,0.52,0.55], 'metal'); }
  });
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const ch = g[r][c], cx = c*CS + 1, cz = r*CS + 1;
    if (ch === 'c' || ch === 'C') {
      const h = ch === 'c' ? 1.0 : 2.0, s = 0.72;
      addCol(cx-s, 0, cz-s, cx+s, h, cz+s, 'wood');
      let col = ch === 'c' ? jit(TH.crate, 0.06) : jit(mul(TH.crate, 0.8), 0.06);
      if (WINTER) { const gp = [[0.78, 0.12, 0.14], [0.12, 0.5, 0.22], [0.15, 0.3, 0.7], [0.75, 0.55, 0.1]]; col = gp[(r * 7 + c * 3) % 4]; }
      addVis(cx-s, 0, cz-s, cx+s, h, cz+s, col, 'wood');
      if (WINTER) { const rb = [1, 0.9, 0.55]; addVis(cx-0.1, 0, cz-s-0.02, cx+0.1, h+0.01, cz+s+0.02, rb, 'lamp'); addVis(cx-s-0.02, 0, cz-0.1, cx+s+0.02, h+0.01, cz+0.1, rb, 'lamp'); addVis(cx-0.2, h, cz-0.07, cx+0.2, h+0.14, cz+0.07, rb, 'lamp'); }
      const fr = mul(TH.crate, 0.45);
      addVis(cx-s-0.03, 0, cz-s-0.03, cx+s+0.03, 0.14, cz+s+0.03, fr, 'wood');
      addVis(cx-s-0.03, h-0.14, cz-s-0.03, cx+s+0.03, h, cz+s+0.03, fr, 'wood');
      addVis(cx-0.12, 0, cz-s-0.04, cx+0.12, h, cz+s+0.04, mul(TH.crate, 0.55), 'wood');
      addVis(cx-s-0.04, 0, cz-0.12, cx+s+0.04, h, cz+0.12, mul(TH.crate, 0.55), 'wood');
      if (ch === 'C') { addVis(cx-s, 0.97, cz-s-0.02, cx+s, 1.07, cz+s+0.02, fr, 'wood'); }
    } else if (ch === 'x') {
      addCol(c*CS, 0, r*CS + 0.5, (c+1)*CS, 1.2, (r+1)*CS - 0.5, 'prop');
      addVis(c*CS, 0, r*CS + 0.5, (c+1)*CS, 1.2, (r+1)*CS - 0.5, jit(TH.wall, 0.06), TH.wallMat);
      addVis(c*CS - 0.02, 1.1, r*CS + 0.4, (c+1)*CS + 0.02, 1.25, (r+1)*CS - 0.4, TH.trim, 'conc');
    } else if (ch === 'b') {
      addCol(cx-0.55, 0, cz-0.55, cx+0.55, 1.0, cz+0.55, 'prop');
      for (const [ox, oz, cc] of [[-0.3,-0.3,[0.7,0.2,0.15]],[0.3,-0.25,[0.2,0.35,0.6]],[0,0.32,[0.75,0.55,0.15]]])
        addVis(cx+ox-0.26, 0, cz+oz-0.26, cx+ox+0.26, 0.95, cz+oz+0.26, cc, 'metal');
    } else if (ch === 'm') { // снеговик
      addCol(cx-0.6, 0, cz-0.6, cx+0.6, 2.1, cz+0.6, 'prop');
      const W_ = [0.96, 0.97, 1];
      addVis(cx-0.62, 0, cz-0.62, cx+0.62, 0.85, cz+0.62, W_, 'snow');
      addVis(cx-0.45, 0.85, cz-0.45, cx+0.45, 1.5, cz+0.45, W_, 'snow');
      addVis(cx-0.32, 1.5, cz-0.32, cx+0.32, 2.05, cz+0.32, W_, 'snow');
      const mx = MAPW_X / 2 - cx, mz = MAPW_Z / 2 - cz;
      let fx = 0, fz = 0; if (Math.abs(mx) > Math.abs(mz)) fx = mx > 0 ? 1 : -1; else fz = mz > 0 ? 1 : -1;
      const sx = -fz, sz = fx;
      const bx = (f0, f1, s0, s1) => { const xa = cx + fx * f0 + sx * s0, xb = cx + fx * f1 + sx * s1, za = cz + fz * f0 + sz * s0, zb = cz + fz * f1 + sz * s1; return [Math.min(xa, xb), Math.min(za, zb), Math.max(xa, xb), Math.max(za, zb)]; };
      const put = (f0, f1, s0, s1, y0, y1, col, mat) => { const b = bx(f0, f1, s0, s1); addVis(b[0], y0, b[1], b[2], y1, b[3], col, mat); };
      put(0.3, 0.75, -0.06, 0.06, 1.72, 1.8, [1, 0.5, 0.1], 'lamp');       // морковка
      put(0.3, 0.34, -0.16, -0.08, 1.85, 1.93, [0.05, 0.05, 0.05], 'lamp'); put(0.3, 0.34, 0.08, 0.16, 1.85, 1.93, [0.05, 0.05, 0.05], 'lamp');
      for (const yy of [1.0, 1.2, 1.38]) put(0.44, 0.48, -0.05, 0.05, yy, yy + 0.08, [0.05, 0.05, 0.05], 'lamp');
      put(-0.36, 0.36, -0.36, 0.36, 1.46, 1.58, [0.8, 0.1, 0.12], 'wood');  // шарф
      put(-0.55, -0.05, -0.55, 0.55, 1.05, 1.12, [0.4, 0.26, 0.14], 'wood'); // руки-ветки
      put(-0.4, 0.4, -0.4, 0.4, 2.05, 2.1, [0.08, 0.08, 0.1], 'lamp');     // поля шляпы
      put(-0.25, 0.25, -0.25, 0.25, 2.1, 2.5, [0.08, 0.08, 0.1], 'lamp');   // цилиндр
      put(-0.26, 0.26, -0.26, 0.26, 2.12, 2.22, [0.8, 0.1, 0.12], 'lamp');
    } else if (ch === 'p') {
      addCol(cx-0.25, 0, cz-0.25, cx+0.25, 3, cz+0.25, 'prop');
      if (WINTER) {
        const gc = [0.1, 0.38, 0.18], gl = [0.08, 0.32, 0.16];
        addVis(cx-0.16, 0, cz-0.16, cx+0.16, 0.9, cz+0.16, [0.36, 0.24, 0.14], 'wood');
        const tiers = [[1.25, 0.7, 1.45], [0.98, 1.35, 1.95], [0.7, 1.9, 2.45], [0.42, 2.4, 2.95]];
        for (const [hw, y0, y1] of tiers) {
          addVis(cx-hw, y0, cz-hw, cx+hw, y0+0.28, cz+hw, jit(gc, 0.06), 'leaf');
          addVis(cx-hw*0.72, y0+0.28, cz-hw*0.72, cx+hw*0.72, y1-0.1, cz+hw*0.72, jit(gl, 0.06), 'leaf');
        }
        addVis(cx-0.12, 2.95, cz-0.12, cx+0.12, 3.5, cz+0.12, jit(gl, 0.04), 'leaf');
        addVis(cx-0.14, 3.5, cz-0.14, cx+0.14, 3.78, cz+0.14, [1, 0.85, 0.2], 'lamp');
        const lamps = [[1.05, 0.85, 0.2, [1, 0.15, 0.15]], [-0.85, 1.0, 0.7, [1, 0.85, 0.2]], [0.3, 1.45, -0.9, [0.25, 0.6, 1]], [-0.6, 1.5, -0.55, [1, 0.3, 0.9]], [0.55, 2.0, 0.5, [1, 0.2, 0.2]], [-0.45, 2.1, 0.3, [0.3, 1, 0.5]], [0.1, 2.55, 0.35, [1, 0.85, 0.2]], [-0.2, 2.6, -0.3, [0.3, 0.7, 1]]];
        for (const [lx, ly, lz, lcol] of lamps) addVis(cx+lx-0.07, ly, cz+lz-0.07, cx+lx+0.07, ly+0.14, cz+lz+0.07, lcol, 'lamp');
      } else {
      addVis(cx-0.18, 0, cz-0.18, cx+0.18, 1.5, cz+0.18, [0.42,0.3,0.18], 'wood');
      addVis(cx-0.13, 1.5, cz-0.13, cx+0.13, 3.0, cz+0.13, [0.38,0.27,0.16], 'wood');
      const lc = TH.leaf;
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
        addVis(cx + dx * 0.5 - 0.12, 2.85, cz + dz * 0.5 - 0.12, cx + dx * 1.3 + 0.12, 3.0, cz + dz * 1.3 + 0.12, jit(lc, 0.1), 'leaf');
        addVis(cx + dx * 1.2 - 0.1, 2.55, cz + dz * 1.2 - 0.1, cx + dx * 1.7 + 0.1, 2.72, cz + dz * 1.7 + 0.1, jit(lc, 0.1), 'leaf');
      }
      addVis(cx-0.35, 2.85, cz-0.35, cx+0.35, 3.15, cz+0.35, mul(lc, 0.8), 'leaf');
      addVis(cx-0.8, 0, cz-0.8, cx+0.8, 0.3, cz+0.8, TH.planter, 'conc');
      }
    }
  }
  // фонтаны / бассейны
  mergeRects(ch => ch === 'f' || ch === 'w', (c, r, c2, r2) => {
    const x0 = c*CS, x1 = (c2+1)*CS, z0 = r*CS, z1 = (r2+1)*CS;
    const pool = g[r][c] === 'w';
    const hh = pool ? 0.55 : 1.1;
    addCol(x0, 0, z0, x1, hh, z1, 'prop');
    addVis(x0, 0, z0, x1, hh, z1, TH.fount, 'conc');
    addVis(x0+0.3, hh - 0.08, z0+0.3, x1-0.3, hh + 0.01, z1-0.3, TH.water, 'water');
    if (!pool && (x1 - x0) >= 5) { const cx = (x0+x1)/2, cz = (z0+z1)/2; addVis(cx-0.5, hh, cz-0.5, cx+0.5, hh+1.0, cz+0.5, TH.fount, 'conc'); addVis(cx-1.2, hh+0.9, cz-1.2, cx+1.2, hh+1.15, cz+1.2, TH.fount, 'conc'); }
  });

  // сайты и спавны
  const zoneBox = ch => { let c0 = 99, c1 = -1, r0 = 99, r1 = -1; for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (g[r][c] === ch) { c0 = Math.min(c0, c); c1 = Math.max(c1, c); r0 = Math.min(r0, r); r1 = Math.max(r1, r); }
    return c1 < 0 ? null : { x0: c0*CS - 4, z0: r0*CS - 4, x1: (c1+1)*CS + 4, z1: (r1+1)*CS + 4, cx: (c0 + c1 + 1) * CS / 2, cz: (r0 + r1 + 1) * CS / 2, name: ch, px0: c0*CS, pz0: r0*CS, px1: (c1+1)*CS, pz1: (r1+1)*CS }; };
  const siteA = zoneBox('A'), siteB = zoneBox('B');
  if (siteA) letter('A', siteA.cx, siteA.cz, 1.5);
  if (siteB) letter('B', siteB.cx, siteB.cz, 1.5);

  // ---- мешы по материалам ----
  const groups = {};
  const gAdd = mat => groups[mat] || (groups[mat] = []);
  for (const v of vis) pushBox(gAdd(v[7]), v[0], v[1], v[2], v[3], v[4], v[5], v[6]);
  // пол
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const ch = g[r][c];
    if (ch === '#' || ch === 'W' || ch === '=' || isStair(ch)) continue;
    let base = TH.ground, mat = TH.groundMat;
    if (ch === 'A' || ch === 'B') { base = TH.site; mat = TH.siteMat; }
    else if (ch === 'S') { base = TH.spawnCT; mat = TH.siteMat; }
    else if (ch === 'T') { base = TH.spawnT; mat = TH.siteMat; }
    else if (ch === '_') { base = TH.gallery; mat = 'tile'; }
    else if (ch === 'h') { base = [0.45,0.46,0.48]; mat = 'asphalt'; }
    else if (TH.paths && TH.paths(c, r, g)) { base = TH.path; mat = TH.pathMat; }
    const d = ((c + r) & 1) ? 0.03 : -0.015;
    pushQuadTop(gAdd(mat), c*CS, r*CS, (c+1)*CS, (r+1)*CS, 0, jit([base[0]+d, base[1]+d, base[2]+d], 0.04));
  }
  if (def.decor) def.decor({ addVis, jit, mul, g, CS, W, H, rnd, at });
  // внешний мир: земля и горизонт
  const out = 140;
  pushBox(gAdd(TH.outerMat), -out, -3, -out, W*CS + out, -0.02, H*CS + out, TH.outer);
  const cxm = W * CS / 2, czm = H * CS / 2;
  for (let i = 0; i < 46; i++) {
    const a = i / 46 * Math.PI * 2 + rnd() * 0.1, d = 105 + rnd() * 30, hgt = TH.horizon[0] + rnd() * TH.horizon[1], wd = 14 + rnd() * 20;
    const hx = cxm + Math.cos(a) * d * 1.15, hz = czm + Math.sin(a) * d;
    pushBox(gAdd(TH.hillMat), hx - wd, -1, hz - wd, hx + wd, hgt, hz + wd, jit(TH.hill, 0.1));
  }
  vis.length = 0;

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
  const RAYI = { box: null, exit: 0 };
  function ray(ox, oy, oz, dx, dy, dz, maxT) {
    let tn = maxT; RAYI.box = null;
    for (let i = 0; i < flat.length; i++) {
      const b = flat[i];
      let t0 = 0, t1 = Infinity;
      let inv = 1 / dx, a = (b.x0 - ox) * inv, c = (b.x1 - ox) * inv;
      if (dx === 0) { if (ox < b.x0 || ox > b.x1) continue; } else { if (a > c) { const t = a; a = c; c = t; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue; }
      inv = 1 / dy; a = (b.y0 - oy) * inv; c = (b.y1 - oy) * inv;
      if (dy === 0) { if (oy < b.y0 || oy > b.y1) continue; } else { if (a > c) { const t = a; a = c; c = t; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue; }
      inv = 1 / dz; a = (b.z0 - oz) * inv; c = (b.z1 - oz) * inv;
      if (dz === 0) { if (oz < b.z0 || oz > b.z1) continue; } else { if (a > c) { const t = a; a = c; c = t; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue; }
      if (t0 < tn && t0 <= t1) { tn = t0; RAYI.box = b; RAYI.exit = t1; }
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
        if (res.indexOf(h) < 0 && !collides(x, h + 0.3, z, 0.36, 1.45)) res.push(h);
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
          const my = Math.max(a.y, b.y) + 0.3;
          if (collides((a.x + b.x) / 2, my, (a.z + b.z) / 2, 0.36, 1.45)) continue;
          if (dx !== 0 && dz !== 0) {
            if (collides(a.x + dx * NS, my, a.z, 0.36, 1.45) || collides(a.x, my, a.z + dz * NS, 0.36, 1.45)) continue;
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
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    if (g[r][c] === 'S') spawnCT.push([c*CS + 1, 0, r*CS + 1]);
    else if (g[r][c] === 'T') spawnT.push([c*CS + 1, 0, r*CS + 1]);
  }
  const cen = a => a.length ? [a.reduce((s, p) => s + p[0], 0) / a.length, a.reduce((s, p) => s + p[2], 0) / a.length] : [W, H];
  const cC = cen(spawnCT), cT = cen(spawnT);
  const gnodes = nodes.filter(n => n.y < 0.3);
  function holdsAround(cx, cz, rmin, rmax, n) {
    const cand = gnodes.filter(k => { const d = Math.hypot(k.x - cx, k.z - cz); return d >= rmin && d <= rmax; });
    const out = [];
    let sd = 7; const rr = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n && cand.length; i++) { const k = cand[Math.floor(rr() * cand.length)]; out.push([k.x, 0, k.z]); }
    return out;
  }
  const holds = {
    A: siteA ? holdsAround(siteA.cx, siteA.cz, 3, 11, 5) : [],
    B: siteB ? holdsAround(siteB.cx, siteB.cz, 3, 11, 5) : [],
    M: holdsAround((cC[0] + cT[0]) / 2, (cC[1] + cT[1]) / 2, 0, 16, 5)
  };
  return {
    id: def.id, name: def.name, mode: def.mode, theme: TH, CS, W, H, g, boxes, groups, collides, topAt, ray, RAYI, los, findPath, nodes, nearestNode,
    spawnCT, spawnT, siteA, siteB, holds,
    dump() { return g.map(r => r.join('')).join('\n'); }
  };
}
let MAP = null;
