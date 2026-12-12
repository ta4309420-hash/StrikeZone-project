'use strict';
// ===== Звук: синтез WebAudio, 3D-позиционирование, реверберация, звуки всех действий =====
const SND = {
  ctx: null, master: null, comp: null, noise: null, vol: 0.7, rev: null, revSend: null, wet: 0.2, lastStep: 0,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      const c = this.ctx = new AC();
      this.comp = c.createDynamicsCompressor(); this.comp.threshold.value = -14; this.comp.ratio.value = 6; this.comp.attack.value = 0.003; this.comp.release.value = 0.2;
      this.master = c.createGain(); this.master.gain.value = this.vol;
      this.master.connect(this.comp); this.comp.connect(c.destination);
      const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noise = buf;
      // реверберация: затухающий шум
      const rl = Math.floor(c.sampleRate * 1.3), ib = c.createBuffer(2, rl, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const dd = ib.getChannelData(ch); for (let i = 0; i < rl; i++) dd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / rl, 2.6) * (i < 600 ? i / 600 : 1); }
      this.rev = c.createConvolver(); this.rev.buffer = ib;
      this.revSend = c.createGain(); this.revSend.gain.value = this.wet;
      this.revSend.connect(this.rev); this.rev.connect(this.master);
    } catch (e) { this.ctx = null; }
  },
  setVol(v) { this.vol = v; if (this.master) this.master.gain.value = v; },
  // слушатель
  listen(x, y, z, yaw, pitch) {
    const c = this.ctx; if (!c) return;
    const L = c.listener, f = [Math.sin(yaw) * Math.cos(pitch || 0), Math.sin(pitch || 0), Math.cos(yaw) * Math.cos(pitch || 0)];
    if (L.positionX) {
      const t = c.currentTime;
      L.positionX.setValueAtTime(x, t); L.positionY.setValueAtTime(y, t); L.positionZ.setValueAtTime(z, t);
      L.forwardX.setValueAtTime(f[0], t); L.forwardY.setValueAtTime(f[1], t); L.forwardZ.setValueAtTime(f[2], t);
      L.upX.setValueAtTime(0, t); L.upY.setValueAtTime(1, t); L.upZ.setValueAtTime(0, t);
    } else if (L.setPosition) { L.setPosition(x, y, z); L.setOrientation(f[0], f[1], f[2], 0, 1, 0); }
  },
  // выход звука: 2D (pos=null) или 3D
  _busy() { const t = performance.now(); const q = this._q || (this._q = []); while (q.length && t - q[0] > 250) q.shift(); if (q.length > 22) return true; q.push(t); return false; },
  wake() { const c = this.ctx; if (c && c.state !== 'running') { try { c.resume(); } catch (e) {} } },
  _out(pos, vol, wet) {
    this.wake();
    const c = this.ctx, g = c.createGain(); g.gain.value = vol === undefined ? 1 : vol;
    if (pos) {
      const p = c.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 5; p.maxDistance = 200; p.rolloffFactor = 1.25;
      if (p.positionX) { p.positionX.value = pos[0]; p.positionY.value = pos[1]; p.positionZ.value = pos[2]; } else p.setPosition(pos[0], pos[1], pos[2]);
      g.connect(p); p.connect(this.master);
      if (wet !== 0) { const s = c.createGain(); s.gain.value = wet === undefined ? 0.5 : wet; p.connect(s); s.connect(this.revSend); }
    } else { g.connect(this.master); if (wet) { const s = c.createGain(); s.gain.value = wet; g.connect(s); s.connect(this.revSend); } }
    return g;
  },
  _n(dst, dur, f0, f1, gain, type, q, delay) {
    const c = this.ctx, t0 = c.currentTime + (delay || 0);
    const s = c.createBufferSource(); s.buffer = this.noise; s.playbackRate.value = 0.85 + Math.random() * 0.3;
    const f = c.createBiquadFilter(); f.type = type || 'lowpass'; f.Q.value = q || 0.7;
    f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(gain, t0 + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    s.connect(f); f.connect(g); g.connect(dst); s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.05);
  },
  _t(dst, freq, dur, gain, type, slide, delay) {
    const c = this.ctx, t0 = c.currentTime + (delay || 0);
    const o = c.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t0 + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(gain, t0 + 0.003); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    o.connect(g); g.connect(dst); o.start(t0); o.stop(t0 + dur + 0.02);
  },
  // ---- выстрелы ----
  shot(type, vol, pos, pitch) {
    if (!this.ctx) return;
    vol = vol === undefined ? 1 : vol; if (vol < 0.02) return;
    if (pos && this._busy()) return;
    const k = pitch || 1, o = this._out(pos, Math.min(1.2, vol), type === 'sniper' || type === 'rifle' || type === 'lmg' || type === 'shotgun' ? 0.7 : 0.4);
    switch (type) {
      case 'pistol': this._n(o, 0.035, 9000 * k, 2500, 0.9, 'highpass'); this._n(o, 0.16, 4500 * k, 500, 0.6); this._t(o, 190 * k, 0.1, 0.35, 'triangle', 55); break;
      case 'smg': this._n(o, 0.03, 9500 * k, 3000, 0.8, 'highpass'); this._n(o, 0.12, 5500 * k, 700, 0.55); this._t(o, 240 * k, 0.07, 0.3, 'triangle', 80); break;
      case 'rifle': this._n(o, 0.04, 8000 * k, 2000, 0.9, 'highpass'); this._n(o, 0.26, 4200 * k, 260, 0.8); this._t(o, 130 * k, 0.14, 0.5, 'triangle', 42); this._n(o, 0.6, 1400, 120, 0.3, 'lowpass', 0.5, 0.03); break;
      case 'lmg': this._n(o, 0.04, 7000 * k, 2000, 0.9, 'highpass'); this._n(o, 0.3, 3600 * k, 220, 0.85); this._t(o, 105 * k, 0.16, 0.55, 'triangle', 38); this._n(o, 0.6, 1200, 100, 0.3, 'lowpass', 0.5, 0.03); break;
      case 'sniper': this._n(o, 0.05, 9000, 1800, 1.0, 'highpass'); this._n(o, 0.7, 3200, 90, 1.0); this._t(o, 85 * k, 0.4, 0.7, 'sawtooth', 28); this._n(o, 1.4, 900, 60, 0.45, 'lowpass', 0.5, 0.06); break;
      case 'shotgun': this._n(o, 0.04, 7000, 1500, 0.9, 'highpass'); this._n(o, 0.4, 2600 * k, 130, 1.0); this._t(o, 95 * k, 0.22, 0.55, 'sawtooth', 32); this._n(o, 0.9, 1000, 80, 0.35, 'lowpass', 0.5, 0.04); break;
      case 'knife': this._n(o, 0.14, 1800, 5000, 0.35, 'bandpass', 3); break;
      case 'snow': this._n(o, 0.09, 1400 * k, 300, 0.55, 'lowpass'); this._t(o, 260 * k, 0.07, 0.25, 'sine', 90); break;
    }
  },
  casing(pos) { if (!this.ctx) return; const o = this._out(pos, 0.5, 0.2); this._t(o, 4200 + Math.random() * 800, 0.07, 0.12, 'triangle', 3000, 0.25); this._t(o, 3300, 0.05, 0.08, 'triangle', 2400, 0.34); },
  dry(pos) { if (!this.ctx) return; const o = this._out(pos, 0.6, 0.1); this._n(o, 0.03, 3000, 1500, 0.25, 'bandpass', 2); this._t(o, 1100, 0.025, 0.1, 'square', 600); },
  // ---- перезарядка по стадиям ----
  reloadStages(w, pos) {
    if (!this.ctx) return; const T = w.reload;
    const big = w.type === 'lmg' || w.type === 'sniper';
    if (w.type !== 'shotgun') setTimeout(() => this.play('magout', pos, 0.8), T * 220);
    if (w.type === 'shotgun') { for (let i = 0; i < 4; i++) setTimeout(() => this.play('shell', pos, 0.7), T * (0.2 + i * 0.17) * 1000); }
    if (w.type !== 'shotgun') setTimeout(() => this.play('magin', pos, 0.9), T * 640);
    setTimeout(() => this.play(w.type === 'shotgun' ? 'pump' : big ? 'bolt' : 'slide', pos, 0.9), T * 880);
  },
  // универсальный воспроизведитель событий
  play(name, pos, vol) {
    if (!this.ctx) return;
    if (name !== 'plant' && name !== 'bomb' && name !== 'defuse' && name !== 'boom' && name !== 'beep' && this._busy()) return;
    vol = vol === undefined ? 1 : vol; const R = Math.random;
    switch (name) {
      case 'magout': { const o = this._out(pos, vol, 0.2); this._n(o, 0.05, 2500, 900, 0.3, 'bandpass', 2); this._t(o, 520, 0.05, 0.14, 'square', 260); this._n(o, 0.08, 800, 300, 0.2, 'lowpass', 1, 0.08); break; }
      case 'magin': { const o = this._out(pos, vol, 0.2); this._n(o, 0.04, 3000, 1000, 0.3, 'bandpass', 2); this._t(o, 380, 0.06, 0.2, 'square', 220); this._t(o, 700, 0.04, 0.12, 'square', 400, 0.06); break; }
      case 'slide': { const o = this._out(pos, vol, 0.2); this._n(o, 0.07, 1500, 4500, 0.25, 'bandpass', 3); this._t(o, 900, 0.03, 0.16, 'square', 500, 0.07); this._t(o, 300, 0.04, 0.2, 'square', 180, 0.12); break; }
      case 'bolt': { const o = this._out(pos, vol, 0.25); this._t(o, 600, 0.04, 0.18, 'square', 300); this._t(o, 450, 0.05, 0.2, 'square', 220, 0.12); this._n(o, 0.1, 2000, 800, 0.2, 'bandpass', 2, 0.05); break; }
      case 'shell': { const o = this._out(pos, vol, 0.2); this._n(o, 0.04, 2000, 700, 0.25, 'bandpass', 2); this._t(o, 480, 0.05, 0.15, 'square', 300); break; }
      case 'pump': { const o = this._out(pos, vol, 0.4); this._n(o, 0.08, 1200, 400, 0.4, 'bandpass', 2); this._t(o, 260, 0.06, 0.25, 'square', 150, 0.08); break; }
      case 'draw': { const o = this._out(pos, vol, 0.2); this._n(o, 0.1, 1200, 3500, 0.2, 'bandpass', 2); this._t(o, 700, 0.03, 0.12, 'square', 400, 0.09); break; }
      case 'jump': { const o = this._out(pos, vol, 0.2); this._n(o, 0.12, 900, 400, 0.22, 'bandpass', 1); this._t(o, 180, 0.12, 0.12, 'triangle', 130); break; }
      case 'land': { const o = this._out(pos, vol, 0.3); this._n(o, 0.16, 700, 120, 0.6 * vol, 'lowpass', 0.8); this._t(o, 90, 0.16, 0.35 * vol, 'sine', 45); break; }
      case 'crouch': { const o = this._out(pos, vol, 0.1); this._n(o, 0.1, 1500, 600, 0.18, 'bandpass', 1); break; }
      case 'knifehit': { const o = this._out(pos, vol, 0.2); this._n(o, 0.08, 1400, 300, 0.5, 'lowpass'); this._t(o, 140, 0.08, 0.3, 'triangle', 70); break; }
      case 'flesh': { const o = this._out(pos, vol, 0.1); this._n(o, 0.09, 900, 200, 0.5, 'lowpass'); this._t(o, 120, 0.08, 0.3, 'sine', 60); break; }
      case 'thud': { const o = this._out(pos, vol, 0.2); this._n(o, 0.2, 500, 80, 0.7, 'lowpass'); this._t(o, 70, 0.2, 0.4, 'sine', 40); break; }
      case 'die': { const o = this._out(pos, vol, 0.3); this._t(o, 190, 0.35, 0.3, 'sawtooth', 70); this._n(o, 0.25, 700, 150, 0.4, 'lowpass', 1, 0.28); this._t(o, 80, 0.25, 0.4, 'sine', 40, 0.3); break; }
      case 'ric': { const o = this._out(pos, vol, 0.5); this._t(o, 2600 + R() * 1200, 0.2, 0.18, 'sine', 900); this._n(o, 0.08, 7000, 2500, 0.3, 'highpass'); break; }
      case 'hitStone': { const o = this._out(pos, vol, 0.4); this._n(o, 0.07, 6000, 1500, 0.4, 'bandpass', 1); this._t(o, 700 + R() * 300, 0.04, 0.1, 'square', 300); break; }
      case 'hitMetal': { const o = this._out(pos, vol, 0.5); this._t(o, 1700 + R() * 600, 0.14, 0.18, 'triangle', 1100); this._n(o, 0.05, 6000, 2000, 0.3, 'highpass'); break; }
      case 'hitDirt': { const o = this._out(pos, vol, 0.2); this._n(o, 0.1, 1500, 300, 0.35, 'lowpass'); break; }
      case 'whiz': { const o = this._out(pos, vol, 0); this._n(o, 0.18, 1500, 5000, 0.5, 'bandpass', 4); break; }
      case 'pin': { const o = this._out(pos, vol, 0.1); this._t(o, 1600, 0.05, 0.15, 'triangle', 900); this._t(o, 800, 0.08, 0.15, 'triangle', 500, 0.07); this._n(o, 0.06, 4000, 1500, 0.2, 'bandpass', 3); break; }
      case 'throw': { const o = this._out(pos, vol, 0.2); this._n(o, 0.25, 800, 2600, 0.25, 'bandpass', 1.5); break; }
      case 'bounce': { const o = this._out(pos, vol, 0.4); this._t(o, 1300 + R() * 300, 0.08, 0.16, 'triangle', 900); this._n(o, 0.06, 4000, 1000, 0.25, 'bandpass', 2); break; }
      case 'glass': { const o = this._out(pos, vol, 0.5); this._n(o, 0.35, 9000, 2500, 0.7, 'highpass'); for (let i = 0; i < 6; i++) this._t(o, 2500 + R() * 3000, 0.1, 0.08, 'triangle', 1500, i * 0.03); break; }
      case 'whoomp': { const o = this._out(pos, vol, 0.6); this._n(o, 0.7, 1800, 120, 0.8, 'lowpass'); this._t(o, 80, 0.5, 0.5, 'sine', 35); break; }
      case 'crackle': { const o = this._out(pos, vol, 0.3); for (let i = 0; i < 3; i++) this._n(o, 0.02 + R() * 0.03, 5000 + R() * 4000, 1500, 0.35, 'bandpass', 2, R() * 0.25); break; }
      case 'smoke': { const o = this._out(pos, vol, 0.5); this._n(o, 3.0, 5500, 2200, 0.45, 'highpass'); this._t(o, 300, 0.1, 0.15, 'square', 120); break; }
      case 'plant': { const o = this._out(pos, vol, 0.3); this._t(o, 1900, 0.06, 0.16, 'square'); this._t(o, 1500, 0.06, 0.16, 'square', 0, 0.09); break; }
      case 'defuse': { const o = this._out(pos, vol, 0.3); this._n(o, 0.06, 3500, 1200, 0.3, 'bandpass', 3); this._t(o, 1200, 0.04, 0.15, 'square'); break; }
      case 'bomb': { const o = this._out(pos, vol, 0.5); this._t(o, 1500, 0.09, 0.4, 'square'); break; }
      case 'horn': { const o = this._out(null, vol, 0.2); this._t(o, 220, 0.5, 0.2, 'sawtooth'); this._t(o, 277, 0.5, 0.15, 'sawtooth'); break; }
      case 'beep': { const o = this._out(null, vol, 0); this._t(o, 1100, 0.07, 0.2, 'square'); break; }
    }
  },
  step(v, pos, surf) {
    if (!this.ctx || v < 0.03) return;
    const o = this._out(pos, v, 0.3), R = Math.random;
    switch (surf) {
      case 'sand': this._n(o, 0.1, 1800, 500, 0.35, 'lowpass', 0.7); this._n(o, 0.05, 3000, 1200, 0.12, 'bandpass'); break;
      case 'metal': this._t(o, 480 + R() * 120, 0.1, 0.12, 'triangle', 320); this._n(o, 0.06, 3500, 900, 0.3, 'bandpass', 2); break;
      case 'tile': this._n(o, 0.05, 4500, 1200, 0.38, 'bandpass', 1.3); this._t(o, 150, 0.05, 0.2, 'sine', 80); break;
      default: this._n(o, 0.06, 2800, 600, 0.36, 'lowpass', 0.9); this._t(o, 120 + R() * 30, 0.06, 0.18, 'sine', 70);
    }
  },
  explode(v, pos) { if (!this.ctx) return; const o = this._out(pos || null, Math.min(1.3, v), 0.9); this._n(o, 1.6, 1400, 50, 1.2); this._t(o, 62, 0.9, 0.9, 'sine', 22); this._n(o, 0.06, 8000, 2000, 0.8, 'highpass'); this._n(o, 2.2, 600, 40, 0.5, 'lowpass', 0.5, 0.1); },
  flashBang(v, pos) { if (!this.ctx) return; const o = this._out(pos || null, Math.min(1.2, v), 0.8); this._n(o, 0.4, 9000, 2500, 0.9, 'highpass'); this._t(o, 3200, 1.2, 0.12 * v, 'sine', 2600, 0.05); this._n(o, 0.5, 2000, 300, 0.5, 'lowpass'); },
  ringing(sec) { if (!this.ctx) return; const o = this._out(null, 0.3, 0); this._t(o, 4100, sec, 0.2, 'sine', 3300); },
  hit() { if (!this.ctx) return; const o = this._out(null, 1, 0); this._t(o, 1000, 0.05, 0.2, 'square', 650); },
  headshot() { if (!this.ctx) return; const o = this._out(null, 1, 0.1); this._t(o, 1700, 0.09, 0.3, 'square', 1000); this._t(o, 2400, 0.07, 0.2, 'sine', 1700); this._n(o, 0.05, 6000, 2000, 0.25, 'highpass'); },
  hurt() { if (!this.ctx) return; const o = this._out(null, 1, 0.1); this._t(o, 170, 0.18, 0.35, 'sawtooth', 70); this._n(o, 0.12, 900, 200, 0.4, 'lowpass'); },
  click() { if (!this.ctx) return; const o = this._out(null, 1, 0); this._t(o, 750, 0.03, 0.12, 'square', 500); },
  reload() { },
  beep(f) { if (!this.ctx) return; const o = this._out(null, 1, 0); this._t(o, f || 1200, 0.07, 0.2, 'square'); },
  pin() { this.play('pin', null, 0.8); },
  win() { if (!this.ctx) return; const o = this._out(null, 1, 0.3); [523, 659, 784, 1047].forEach((f, i) => this._t(o, f, 0.2, 0.2, 'triangle', 0, i * 0.12)); },
  lose() { if (!this.ctx) return; const o = this._out(null, 1, 0.3); [392, 330, 262].forEach((f, i) => this._t(o, f, 0.24, 0.2, 'triangle', 0, i * 0.15)); },
  open() { if (!this.ctx) return; const o = this._out(null, 1, 0.3); for (let i = 0; i < 6; i++) this._t(o, 600 + i * 150, 0.1, 0.15, 'triangle', 0, i * 0.07); },
  tick() { if (!this.ctx) return; const o = this._out(null, 1, 0); this._t(o, 1000, 0.02, 0.08, 'square'); }
};

// ---- музыка лобби ----
const MUSIC = {
  a: null, want: false,
  _get() { if (!this.a) { this.a = new Audio('audio/lobby.mp3'); this.a.loop = true; this.a.preload = 'auto'; } return this.a; },
  vol(v) { const a = this._get(); a.volume = Math.max(0, Math.min(1, v === undefined ? (SAVE.d.settings.music === undefined ? 0.6 : SAVE.d.settings.music) : v)); },
  play() { this.want = true; try { const a = this._get(); this.vol(); const r = a.play(); if (r && r.catch) r.catch(() => {}); } catch (e) {} },
  stop() { this.want = false; try { if (this.a) this.a.pause(); } catch (e) {} }
};
// первый жест пользователя запускает музыку (автоплей в браузерах/WebView запрещён)
['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, () => {
  if (MUSIC.want && MUSIC.a && MUSIC.a.paused) MUSIC.play();
}, { passive: true }));
document.addEventListener('visibilitychange', () => { if (!MUSIC.a) return; if (document.hidden) MUSIC.a.pause(); else if (MUSIC.want) MUSIC.play(); });
