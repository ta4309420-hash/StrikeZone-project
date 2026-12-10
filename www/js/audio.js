'use strict';
// ===== Звук (синтез через WebAudio, файлов нет) =====
const SND = {
  ctx: null, master: null, noise: null, vol: 0.7,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = this.vol; this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 1.5, buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noise = buf;
    } catch (e) { this.ctx = null; }
  },
  setVol(v) { this.vol = v; if (this.master) this.master.gain.value = v; },
  _noise(dur, f0, f1, gain, type) {
    const c = this.ctx; if (!c) return;
    const s = c.createBufferSource(); s.buffer = this.noise; s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = c.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.setValueAtTime(f0, c.currentTime); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), c.currentTime + dur);
    const g = c.createGain(); g.gain.setValueAtTime(gain, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(); s.stop(c.currentTime + dur + 0.05);
  },
  _tone(freq, dur, gain, type, slide) {
    const c = this.ctx; if (!c) return;
    const o = c.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, c.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), c.currentTime + dur);
    const g = c.createGain(); g.gain.setValueAtTime(gain, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g); g.connect(this.master); o.start(); o.stop(c.currentTime + dur + 0.02);
  },
  shot(type, vol) {
    if (!this.ctx || vol < 0.02) return;
    const v = Math.min(1, vol);
    switch (type) {
      case 'pistol': this._noise(0.14, 5000, 600, 0.55 * v); this._tone(180, 0.08, 0.25 * v, 'square', 60); break;
      case 'smg': this._noise(0.1, 6000, 900, 0.5 * v); this._tone(220, 0.05, 0.18 * v, 'square', 90); break;
      case 'rifle': this._noise(0.18, 4500, 300, 0.7 * v); this._tone(120, 0.1, 0.35 * v, 'square', 45); break;
      case 'lmg': this._noise(0.2, 4000, 250, 0.75 * v); this._tone(100, 0.12, 0.4 * v, 'square', 40); break;
      case 'sniper': this._noise(0.5, 3500, 120, 0.9 * v); this._tone(80, 0.3, 0.5 * v, 'sawtooth', 30); break;
      case 'shotgun': this._noise(0.32, 3000, 150, 0.9 * v); this._tone(90, 0.18, 0.4 * v, 'square', 35); break;
      case 'knife': this._noise(0.09, 3000, 1500, 0.25 * v, 'bandpass'); break;
    }
  },
  explode(v) { if (!this.ctx) return; this._noise(1.1, 900, 60, Math.min(1, v) * 1.1); this._tone(60, 0.7, Math.min(1, v) * 0.7, 'sine', 25); },
  flashBang(v) { if (!this.ctx) return; this._noise(0.3, 8000, 2000, Math.min(1, v) * 0.7, 'highpass'); this._tone(3200, 0.9, 0.12 * v, 'sine', 2500); },
  hit() { this._tone(900, 0.05, 0.22, 'square', 600); },
  headshot() { this._tone(1500, 0.08, 0.3, 'square', 900); this._tone(2200, 0.06, 0.18, 'sine', 1500); },
  hurt() { this._tone(160, 0.14, 0.3, 'sawtooth', 70); },
  click() { this._tone(700, 0.03, 0.12, 'square', 500); },
  reload() { this._tone(400, 0.04, 0.18, 'square', 250); setTimeout(() => this._tone(300, 0.05, 0.18, 'square', 200), 450); setTimeout(() => this._tone(520, 0.05, 0.2, 'square', 300), 1100); },
  beep(f) { this._tone(f || 1200, 0.07, 0.2, 'square'); },
  pin() { this._tone(500, 0.05, 0.2, 'triangle', 800); },
  step(v) { this._noise(0.05, 500, 200, 0.1 * v, 'lowpass'); },
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this._tone(f, 0.18, 0.2, 'triangle'), i * 120)); },
  lose() { [392, 330, 262].forEach((f, i) => setTimeout(() => this._tone(f, 0.22, 0.2, 'triangle'), i * 150)); },
  open() { for (let i = 0; i < 6; i++) setTimeout(() => this._tone(600 + i * 150, 0.1, 0.15, 'triangle'), i * 70); },
  tick() { this._tone(1000, 0.02, 0.08, 'square'); }
};
