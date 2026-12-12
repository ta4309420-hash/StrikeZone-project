'use strict';
// ===== Процедурные текстуры (canvas) =====
const TEX = {
  list: {}, scale: { conc: 0.22, concrete: 0.3, plaster: 0.28, adobe: 0.3, sandstone: 0.35, brick: 0.5, sand: 0.18, metal: 0.9, asphalt: 0.3,
    tile: 0.5, wood: 0.9, paving: 0.38, grass: 0.5, snow: 0.2, rock: 0.12, leaf: 1.4, water: 0.5, glass: 0.3, paint: 0.3 },
  built: false,
  rngSeed: 1,
  rnd() { this.rngSeed = (this.rngSeed * 1664525 + 1013904223) >>> 0; return this.rngSeed / 4294967296; },
  gen(kind, S) {
    const cv = document.createElement('canvas'); cv.width = cv.height = S;
    const c = cv.getContext('2d');
    const img = c.createImageData(S, S), d = img.data;
    const R = () => this.rnd();
    const base = { conc: 168, concrete: 160, plaster: 176, adobe: 170, sandstone: 172, brick: 150, sand: 175, metal: 160, asphalt: 120, tile: 170, wood: 150, paving: 165, grass: 150, snow: 215, rock: 140, leaf: 150, water: 170, glass: 175, paint: 200 }[kind] || 165;
    const grain = { conc: 14, concrete: 12, plaster: 7, adobe: 12, sandstone: 10, brick: 16, sand: 12, metal: 5, asphalt: 26, tile: 5, wood: 9, paving: 8, grass: 30, snow: 6, rock: 34, leaf: 28, water: 4, glass: 3, paint: 0 }[kind] || 8;
    // низкочастотная карта шума (value noise)
    const G = 16, grid = []; for (let i = 0; i < G * G; i++) grid.push(R());
    const vn = (x, y, sc) => { const fx = x / S * G * sc, fy = y / S * G * sc; const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
      const h = (a, b) => grid[((b % G + G) % G) * G + ((a % G + G) % G)];
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      return (h(x0, y0) * (1 - sx) + h(x0 + 1, y0) * sx) * (1 - sy) + (h(x0, y0 + 1) * (1 - sx) + h(x0 + 1, y0 + 1) * sx) * sy; };
    const bw = kind === 'brick' ? 32 : kind === 'tile' ? 64 : kind === 'paving' ? 32 : kind === 'sandstone' ? 64 : 0;
    const bh = kind === 'brick' ? 16 : kind === 'tile' ? 64 : kind === 'paving' ? 32 : kind === 'sandstone' ? 32 : 0;
    const tileShade = {};
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      let v = base + (vn(x, y, 1) - 0.5) * grain * 2.2 + (vn(x, y, 4) - 0.5) * grain * 1.2 + (R() - 0.5) * grain;
      if (bw) {
        const row = Math.floor(y / bh), off = (kind === 'brick' || kind === 'sandstone') && (row & 1) ? bw / 2 : 0;
        const bx = (x + off) % bw, by = y % bh, key = row * 97 + Math.floor((x + off) / bw);
        if (tileShade[key] === undefined) tileShade[key] = (R() - 0.5) * (kind === 'tile' ? 10 : 22);
        v += tileShade[key];
        const gap = kind === 'brick' ? 2 : kind === 'tile' ? 1.5 : 1.5;
        if (bx < gap || by < gap) v -= kind === 'brick' ? 62 : 34;
        else if (bx < gap + 1 || by < gap + 1) v += 6;
      } else if (kind === 'metal') {
        v += Math.sin(x / S * Math.PI * 2 * 16) * 14; if (x % 32 < 2) v -= 20;
      } else if (kind === 'wood') {
        v += Math.sin(y * 0.9 + vn(x, y, 2) * 6) * 8; if (y % 21 < 2) v -= 40; if (((x * 0.37) | 0) % 41 === 0 && y % 21 > 2) v -= 5;
      } else if (kind === 'asphalt' && R() < 0.02) v += 45;
      else if (kind === 'rock') { v += (vn(x, y, 3) - 0.5) * 60; }
      else if (kind === 'water') { v += Math.sin(x * 0.4 + y * 0.2) * 7 + Math.sin(y * 0.55 - x * 0.1) * 6; }
      else if (kind === 'plaster' || kind === 'adobe') { if (vn(x, y, 6) > 0.72) v -= 9; }
      else if (kind === 'sand') { v += Math.sin((x + vn(x, y, 3) * 20) * 0.5) * 6; }
      v = Math.max(0, Math.min(255, v));
      const i = (y * S + x) * 4; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    return cv;
  },
  build(size) {
    if (this.built === size) return;
    for (const k in this.list) R.gl.deleteTexture(this.list[k]);
    this.list = {}; this.rngSeed = 7;
    for (const k of Object.keys(this.scale)) this.list[k] = R.makeTex(size, size, this.gen(k, size), true);
    // макро-текстура: крупные пятна
    this.rngSeed = 99; const S = 64, cv = document.createElement('canvas'); cv.width = cv.height = S;
    const c = cv.getContext('2d'), im = c.createImageData(S, S);
    const g = []; for (let i = 0; i < 64; i++) g.push(this.rnd());
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const fx = x / 8, fy = y / 8, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
      const h = (a, b) => g[(b % 8) * 8 + (a % 8)];
      const v = (h(x0, y0) * (1 - tx) + h(x0 + 1, y0) * tx) * (1 - ty) + (h(x0, y0 + 1) * (1 - tx) + h(x0 + 1, y0 + 1) * tx) * ty;
      const i = (y * S + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = v * 255; im.data[i + 3] = 255;
    }
    c.putImageData(im, 0, 0);
    if (R.macro) R.gl.deleteTexture(R.macro);
    R.macro = R.makeTex(S, S, cv, true);
    this.built = size;
  }
};
