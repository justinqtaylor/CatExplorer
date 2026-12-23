import { clamp, TAU } from './util.js';

/** Every sound is synthesised, so there are no audio files to load. */
export class Audio {
  constructor() { this.volume = 0.7; this.music = true; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const c = (this.ctx = new AudioContext());
    this.master = c.createGain(); this.master.gain.value = this.volume; const comp = c.createDynamicsCompressor(); this.master.connect(comp).connect(c.destination);
    const len = c.sampleRate * 2; this.noise = c.createBuffer(1, len, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // Reverb
    const ir = c.createBuffer(2, c.sampleRate * 2.6, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const b = ir.getChannelData(ch); for (let i = 0; i < b.length; i++) b[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / b.length, 3); }
    this.reverb = c.createConvolver(); this.reverb.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.35; this.reverb.connect(rg).connect(this.master);
    this.musicBus = c.createGain(); this.musicBus.gain.value = this.music ? 0.5 : 0; this.musicBus.connect(this.master); this.musicBus.connect(this.reverb);
    // Wind, sea and stream beds
    this.wind = this.#bed('bandpass', 420, 0.6, 0.05); this.sea = this.#bed('lowpass', 520, 0.4, 0); this.stream = this.#bed('bandpass', 1500, 0.7, 0);
    // Purr: low noise chopped by a slow tremor
    const p = this.#bed('lowpass', 190, 1, 0), am = c.createGain(), lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 25; lg.gain.value = 0.7; am.gain.value = 0.5; lfo.connect(lg).connect(am.gain); lfo.start(); p.disconnect(); p.connect(am).connect(this.master); this.purrG = p;
    this.nextNote = c.currentTime + 1; this.beat = 0; this.nextBird = 2;
  }
  setVolume(v) { this.volume = v; if (this.ctx) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }
  setMusic(on) { this.music = on; if (this.ctx) this.musicBus.gain.setTargetAtTime(on ? 0.5 : 0, this.ctx.currentTime, 0.4); }
  #bed(type, f, q, g) { const c = this.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), gn = c.createGain(); s.buffer = this.noise; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; gn.gain.value = g; s.connect(fl).connect(gn).connect(this.master); s.start(Math.random()); return gn; }
  #ramp(p, v, t = 0.3) { p.setTargetAtTime(v, this.ctx.currentTime, t); }

  /** A noise burst through a sweeping filter. */
  hiss({ f0 = 2000, f1 = f0, q = 1, t = 0.2, g = 0.2, type = 'bandpass', delay = 0, wet = 0 }) {
    if (!this.ctx) return; const c = this.ctx, n = c.currentTime + delay, s = c.createBufferSource(), fl = c.createBiquadFilter(), gn = c.createGain();
    s.buffer = this.noise; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f0, n); fl.frequency.exponentialRampToValueAtTime(f1, n + t); gn.gain.setValueAtTime(0.0001, n); gn.gain.linearRampToValueAtTime(g, n + Math.min(0.02, t * 0.2)); gn.gain.exponentialRampToValueAtTime(0.0001, n + t);
    s.connect(fl).connect(gn).connect(this.master); if (wet) gn.connect(this.reverb); s.start(n, Math.random()); s.stop(n + t + 0.05);
  }
  tone({ f = 440, f1 = f, t = 0.2, g = 0.15, type = 'sine', delay = 0, wet = 0, bus, a = 0.006 }) {
    if (!this.ctx) return; const c = this.ctx, n = c.currentTime + delay, o = c.createOscillator(), gn = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), n + t); gn.gain.setValueAtTime(0.0001, n); gn.gain.linearRampToValueAtTime(g, n + a); gn.gain.exponentialRampToValueAtTime(0.0001, n + t);
    o.connect(gn).connect(bus || this.master); if (wet) gn.connect(this.reverb); o.start(n); o.stop(n + t + 0.05);
  }
  /** Voice-like sound: buzzy source through two moving formants. */
  voice({ pitch, form1, form2, t, g = 0.3, vib = 0, type = 'sawtooth' }) {
    if (!this.ctx) return; const c = this.ctx, n = c.currentTime, o = c.createOscillator(), out = c.createGain(); o.type = type;
    const curve = (p, v) => { p.setValueAtTime(v[0], n); v.slice(1).forEach((x, i) => p.linearRampToValueAtTime(x, n + (t * (i + 1)) / (v.length - 1))); };
    curve(o.frequency, pitch); if (vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = vib; lg.gain.value = pitch[0] * 0.06; l.connect(lg).connect(o.frequency); l.start(n); l.stop(n + t); }
    for (const [fm, k] of [[form1, 1], [form2, 0.5]]) { const b = c.createBiquadFilter(), bg = c.createGain(); b.type = 'bandpass'; b.Q.value = 5; bg.gain.value = k; curve(b.frequency, fm); o.connect(b).connect(bg).connect(out); }
    out.gain.setValueAtTime(0.0001, n); out.gain.linearRampToValueAtTime(g, n + t * 0.15); out.gain.setValueAtTime(g, n + t * 0.6); out.gain.exponentialRampToValueAtTime(0.0001, n + t); out.connect(this.master); out.connect(this.reverb); o.start(n); o.stop(n + t + 0.05);
  }
  meow() { const k = 0.9 + Math.random() * 0.25, t = 0.45 + Math.random() * 0.3; this.voice({ pitch: [430 * k, 690 * k, 640 * k, 400 * k], form1: [500, 1150, 1000, 550], form2: [2300, 2100, 1700, 1300], t, g: 0.5 }); }
  trill() { this.voice({ pitch: [420, 620, 760], form1: [600, 900, 1000], form2: [2000, 2300, 2500], t: 0.28, g: 0.3, vib: 26 }); }
  baa() { const k = 0.85 + Math.random() * 0.3; this.voice({ pitch: [310 * k, 330 * k, 270 * k], form1: [700, 850, 700], form2: [1700, 1600, 1500], t: 0.75, g: 0.28, vib: 9 }); }
  moo() { this.voice({ pitch: [105, 140, 135, 95], form1: [260, 480, 450, 280], form2: [700, 900, 850, 700], t: 1.8, g: 0.3 }); }
  cluck() { for (let i = 0; i < 3; i++) this.tone({ f: 620 + Math.random() * 150, f1: 330, t: 0.07, g: 0.05, type: 'square', delay: i * 0.13 }); }
  caw() { this.voice({ pitch: [420, 390, 330], form1: [1100, 1200, 900], form2: [2300, 2100, 1800], t: 0.32, g: 0.22 }); this.hiss({ f0: 1800, t: 0.25, g: 0.05 }); }
  squeak() { for (let i = 0; i < 3; i++) this.tone({ f: 2600 + Math.random() * 600, f1: 3900, t: 0.06, g: 0.07, delay: i * 0.08 }); }
  rustle(g = 0.25) { for (let i = 0; i < 6; i++) this.hiss({ f0: 2500 + Math.random() * 3500, t: 0.09 + Math.random() * 0.1, g: g * Math.random(), delay: i * 0.045, q: 0.8 }); }
  swipe() { this.hiss({ f0: 900, f1: 3200, t: 0.13, g: 0.12, q: 1.4 }); }
  jump() { this.hiss({ f0: 500, f1: 1200, t: 0.1, g: 0.06 }); }
  land(k = 1) { this.tone({ f: 120, f1: 55, t: 0.1, g: 0.16 * clamp(k) }); this.hiss({ f0: 700, f1: 250, t: 0.09, g: 0.09 * clamp(k) }); }
  step(surface) { this.hiss(surface === 'grass' ? { f0: 3200 + Math.random() * 1500, t: 0.06, g: 0.016, q: 0.7 } : { f0: 900 + Math.random() * 500, f1: 400, t: 0.045, g: 0.028 }); }
  thud() { this.tone({ f: 170, f1: 90, t: 0.12, g: 0.25, type: 'triangle' }); this.hiss({ f0: 500, t: 0.08, g: 0.1 }); }
  creak() { this.voice({ pitch: [90, 130, 105], form1: [700, 950, 800], form2: [1900, 2200, 2000], t: 0.5, g: 0.06 }); }
  smash() { for (let i = 0; i < 9; i++) this.tone({ f: 1100 + Math.random() * 3200, f1: 900 + Math.random() * 1500, t: 0.12 + Math.random() * 0.2, g: 0.06, type: 'triangle', delay: Math.random() * 0.14, wet: 1 }); this.hiss({ f0: 3500, f1: 900, t: 0.25, g: 0.3, wet: 1 }); }
  splash() { this.hiss({ f0: 900, f1: 3500, t: 0.18, g: 0.35, q: 0.6 }); this.hiss({ f0: 2800, f1: 600, t: 0.6, g: 0.2, q: 0.6, delay: 0.1, wet: 1 }); }
  scratch() { this.hiss({ f0: 1600, f1: 2600, t: 0.11, g: 0.14, q: 2 }); }
  gain(k) { const s = [0, 2, 4, 7, 9]; [0, 1, 2].forEach((i) => this.tone({ f: 587 * 2 ** (s[(k + i * 2) % 5] / 12), t: 0.5, g: 0.07, delay: i * 0.07, wet: 1, type: 'triangle' })); }
  portal() { [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => this.tone({ f: 293.7 * 2 ** (s / 12), t: 2.6, g: 0.09, delay: i * 0.16, wet: 1, type: 'triangle' })); this.hiss({ f0: 200, f1: 2600, t: 3, g: 0.16, q: 2, wet: 1 }); this.tone({ f: 55, f1: 110, t: 3, g: 0.3 }); }
  bird() {
    const r = Math.random(), g = 0.018 + Math.random() * 0.02, b = 2400 + Math.random() * 1800, n = 2 + (Math.random() * 5 | 0);
    for (let i = 0; i < n; i++) this.tone({ f: b * (r < 0.5 ? 1 + i * 0.06 : 1.2 - (i % 2) * 0.25), f1: b * (r < 0.3 ? 1.35 : 0.85), t: 0.08 + Math.random() * 0.08, g, delay: i * (0.11 + r * 0.06), wet: 1 });
  }
  /** Plucked harp string. */
  pluck(f, g, when) {
    const c = this.ctx, gn = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 7, when); lp.frequency.exponentialRampToValueAtTime(f * 1.5, when + 0.9);
    gn.gain.setValueAtTime(0.0001, when); gn.gain.linearRampToValueAtTime(g, when + 0.004); gn.gain.exponentialRampToValueAtTime(0.0001, when + 2.2);
    for (const [m, k] of [[1, 1], [2.002, 0.35]]) { const o = c.createOscillator(), og = c.createGain(); o.type = 'triangle'; o.frequency.value = f * m; og.gain.value = k; o.connect(og).connect(lp); o.start(when); o.stop(when + 2.3); }
    lp.connect(gn).connect(this.musicBus);
  }
  /** s: { sea, stream, height, purr, joy } each 0..1 */
  update(dt, s) {
    if (!this.ctx || this.ctx.state !== 'running') return; const c = this.ctx, t = c.currentTime;
    this.#ramp(this.wind.gain, 0.03 + s.height * 0.06 + Math.sin(t * 0.3) * 0.012); this.#ramp(this.sea.gain, s.sea * (0.16 + 0.08 * Math.sin(t * 0.55))); this.#ramp(this.stream.gain, s.stream * 0.09); this.#ramp(this.purrG.gain, s.purr * 0.9, 0.25);
    this.nextBird -= dt; if (this.nextBird < 0) { this.bird(); this.nextBird = 1 + Math.random() * 5; }
    // Slow air in D mixolydian: a wandering melody over a broken-chord bass
    const D = 146.83, chords = [[0, 7, 12, 16], [0, 7, 12, 16], [-2, 5, 10, 14], [-5, 2, 7, 11], [0, 7, 12, 16], [5, 12, 17, 21], [-2, 5, 10, 14], [0, 7, 12, 19]], scale = [12, 14, 16, 19, 21, 24, 26, 28];
    const beat = 0.36;
    while (this.nextNote < t + 0.3) {
      const n = this.beat, ch = chords[Math.floor(n / 6) % 8], k = n % 6, w = Math.max(t, this.nextNote), sw = Math.random() * 0.012;
      if (k === 0) this.pluck((D / 2) * 2 ** (ch[0] / 12), 0.2, w); if (k === 2 || k === 4) this.pluck(D * 2 ** (ch[k / 2] / 12), 0.07, w + sw);
      this.mel = clamp((this.mel ?? 3) + (Math.random() < 0.5 ? -1 : 1) * (Math.random() < 0.25 ? 2 : 1), 0, 7) | 0;
      const phrase = Math.floor(n / 24) % 4 !== 3; if (phrase && (k === 0 || k === 3 || (Math.random() < 0.3 + s.joy * 0.25))) { const note = k === 0 ? ch[3] + (Math.random() < 0.4 ? 12 : 0) : scale[this.mel]; this.pluck(D * 2 ** (note / 12), 0.13 + (k === 0 ? 0.04 : 0), w + sw); }
      this.nextNote = w + beat; this.beat++;
    }
  }
}
