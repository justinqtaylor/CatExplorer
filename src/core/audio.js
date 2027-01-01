import { clamp, lerp } from './util.js';
import { Music } from './music.js';
import { Soundtrack } from './soundtrack.js';

/** A room with soft walls: a short gap, a few early echoes, then a tail whose treble dies away first. */
export function makeReverb(c, secs = 3.4) {
  const r = c.sampleRate, n = Math.floor(r * secs), ir = c.createBuffer(2, n, r), gap = Math.floor(r * 0.016);
  for (let ch = 0; ch < 2; ch++) {
    const b = ir.getChannelData(ch); let lp = 0, hp = 0; for (let i = gap; i < n; i++) { const t = (i - gap) / r, k = Math.exp(-t * 2.1); lp += (Math.random() * 2 - 1 - lp) * (0.08 + 0.62 * Math.exp(-t * 2.6)); hp += (lp - hp) * 0.012; b[i] = (lp - hp) * k * Math.min(1, t / 0.03) * 0.9; }
    [11, 17, 23, 31, 41, 53].forEach((ms, i) => { b[gap + Math.floor((r * (ms + ch * 3.1)) / 1000)] += (i % 2 ? -0.34 : 0.4) * 0.78 ** i; });
  }
  return ir;
}

/** Every sound is synthesised, so there are no audio files to load. Only the songs are recordings, see soundtrack.js. */
export class Audio {
  constructor() { this.volume = 0.7; this.music = true; /* how loud the music is beside everything else, 0..1 from the settings; 0.7 is how it was made */ this.part = 1; /* how much of the music there is while somebody listens for something, see hark() */ this.room = this.goal = this.ask = 1; this.rest = 0; /* how much is left of the tunes made here: none where a recorded song belongs */ this.tunes = 1; /* the pause screen is open */ this.away = false; this.songs = new Soundtrack(this); }
  /** `Score` is the class that plays the music, if the level brings its own. */
  start(Score = Music) {
    this.songs.unlock(); if (this.ctx) { this.wake(); return; } if (this.own) this.tunes = 0;
    const c = (this.ctx = new AudioContext({ latencyHint: 'balanced' }));
    this.master = c.createGain(); this.master.gain.value = this.volume; const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = 0.006; comp.release.value = 0.25; this.all = c.createGain(); this.master.connect(this.all).connect(comp).connect(c.destination);
    // The music has a way out of its own, for on the pause screen it goes on and nothing else does
    this.score_ = c.createGain(); this.score_.gain.value = this.volume * this.part; this.wall = c.createBiquadFilter(); this.wall.type = 'lowpass'; this.wall.frequency.value = 20000; this.score_.connect(this.wall).connect(comp);
    const len = c.sampleRate * 2; this.noise = c.createBuffer(1, len, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.reverb = c.createConvolver(); this.reverb.buffer = makeReverb(c); const rg = c.createGain(); rg.gain.value = 0.5; this.reverb.connect(rg).connect(this.master);
    // Everything outdoors runs through one filter, so walls can muffle it
    this.air = c.createBiquadFilter(); this.air.type = 'lowpass'; this.air.frequency.value = 18000; this.airG = c.createGain(); this.air.connect(this.airG).connect(this.master);
    this.musicBus = c.createGain(); this.musicBus.gain.value = this.music ? 0.76 * this.tunes : 0; this.musicBus.connect(this.score_); this.musicWet = c.createGain(); this.musicWet.gain.value = this.music ? 0.76 * this.tunes : 0; const hall = c.createConvolver(), hg = c.createGain(); hall.buffer = this.reverb.buffer; hg.gain.value = 0.5; this.musicWet.connect(hall).connect(hg).connect(this.score_); this.score = new Score(c, this.musicBus, this.musicWet, this.noise);
    // Wind, sea and stream beds
    this.wind = this.#bed('bandpass', 420, 0.6, 0.05, this.air); this.windF = this.wind.filter; this.sea = this.#bed('lowpass', 520, 0.4, 0, this.air); this.stream = this.#bed('bandpass', 1500, 0.7, 0, this.air);
    this.fire = this.#crackle();
    // Purr: low noise chopped by a slow tremor
    const p = this.#bed('lowpass', 190, 1, 0), am = c.createGain(), lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 25; lg.gain.value = 0.7; am.gain.value = 0.5; lfo.connect(lg).connect(am.gain); lfo.start(); p.disconnect(); p.connect(am).connect(this.master); this.purrG = p;
    this.nextBird = 2; this.tickT = 0; this.indoor = 0;
  }
  setVolume(v) { this.volume = v; if (this.ctx) { this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); this.score_.gain.setTargetAtTime(v * this.part * (this.away ? 0.55 : 1), this.ctx.currentTime, 0.05); } }
  /** The game stops, and all sounds with it, but not the music: that is heard as if through a wall. Only while she plays along with a band everything stands still, or she would be out of time afterwards. */
  sleep() { const c = this.ctx; if (!c) return; if (this.staged) { c.suspend(); return; } this.away = true; this.#ramp(this.all.gain, 0, 0.06); this.#ramp(this.wall.frequency, 850, 0.2); this.setVolume(this.volume); this.#mix(0.4); }
  wake() { const c = this.ctx; if (!c) return; c.resume(); if (!this.away) return; this.away = false; this.#ramp(this.all.gain, 1, 0.12); this.#ramp(this.wall.frequency, 20000, 0.25); this.setVolume(this.volume); this.#mix(0.4); }
  /** With every picture on the pause screen */
  idle() { if (this.away && this.music && this.ctx.state === 'running') this.score.schedule(this.tunes ? this.ctx.currentTime + 0.9 : 0); }
  setSongs(v) { this.part = v / 0.7; this.setVolume(this.volume); }
  setMusic(on) { this.music = on; if (this.ctx) this.#mix(0.4); }
  /** Music that belongs to the place, like a band she sits right in front of: a little louder, and heard even when the music is switched off. */
  stage(on) { this.staged = on; if (this.ctx) this.#mix(on ? 0.1 : 0.6); }
  /** There is something to listen for: the music fades to `k` of what it was, 0 for silence, and comes back slowly by itself, a few seconds after nobody asks for it any more. To be called again and again for as long as it lasts, with every picture or with every sound. The lowest one counts. */
  hark(k = 0) { this.ask = Math.min(this.ask, Math.max(0, k)); }
  /** What `make` plays comes from the side where `at` is, as the player sees it. `eye` is the camera, set by the game. */
  from(at, make) {
    const c = this.ctx, E = this.eye, M = this.master; if (!c?.createStereoPanner || !E) { make(); return; } const e = E.matrixWorld.elements, dx = at.x - e[12], dz = at.z - e[14], l = Math.hypot(dx, dz) || 1, P = c.createStereoPanner();
    P.pan.value = clamp(((dx * e[0] + dz * e[2]) / l) * 0.85 * Math.min(1, l / 4), -1, 1); P.connect(M); this.master = P; try { make(); } finally { this.master = M; } setTimeout(() => P.disconnect(), 9000);
  }
  #mix(t = 0.06) { const v = this.staged ? 1.15 : this.music ? 0.76 * (this.away ? 1 : this.room) * this.tunes : 0; for (const b of [this.musicBus, this.musicWet]) b.gain.setTargetAtTime(v, this.ctx.currentTime, t); }
  #hush(dt) {
    const k = this.ask; this.ask = 1; if (k < 0.995) { this.goal = k; this.rest = 3; } else if ((this.rest -= dt) < 0) this.goal = 1; if (this.room === this.goal) return;
    const d = this.goal - this.room; this.room = Math.abs(d) < 0.004 ? this.goal : this.room + d * (1 - Math.exp(-(d < 0 ? 1.7 : 0.55) * dt)); this.#mix();
  }
  #bed(type, f, q, g, to = this.master) { const c = this.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), gn = c.createGain(); s.buffer = this.noise; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; gn.gain.value = g; s.connect(fl).connect(gn).connect(to); s.start(Math.random()); gn.filter = fl; return gn; }
  /** A turf fire: a low breath with snaps and pops scattered over it. */
  #crackle() {
    const c = this.ctx, r = c.sampleRate, b = c.createBuffer(1, r * 7, r), d = b.getChannelData(0); let lp = 0; for (let i = 0; i < d.length; i++) { lp += (Math.random() * 2 - 1 - lp) * 0.02; d[i] = lp * 0.5; }
    for (let k = 0; k < 170; k++) { const at = Math.floor(Math.random() * (d.length - 2500)), n = 60 + Math.random() ** 3 * 1600, g = 0.06 + Math.random() ** 4 * 0.75; let v = 0; const w = 0.2 + Math.random() * 0.7; for (let i = 0; i < n; i++) { v += (Math.random() * 2 - 1 - v) * w; d[at + i] += v * g * Math.exp((-i / n) * 6); } }
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(this.master); s.start(); return g;
  }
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
  voice({ pitch, form1, form2, t, g = 0.3, vib = 0, type = 'sawtooth', delay = 0, bus }) {
    if (!this.ctx) return; const c = this.ctx, n = c.currentTime + delay, o = c.createOscillator(), out = c.createGain(); o.type = type;
    const curve = (p, v) => { p.setValueAtTime(v[0], n); v.slice(1).forEach((x, i) => p.linearRampToValueAtTime(x, n + (t * (i + 1)) / (v.length - 1))); };
    curve(o.frequency, pitch); if (vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = vib; lg.gain.value = pitch[0] * 0.06; l.connect(lg).connect(o.frequency); l.start(n); l.stop(n + t); }
    for (const [fm, k] of [[form1, 1], [form2, 0.5]]) { const b = c.createBiquadFilter(), bg = c.createGain(); b.type = 'bandpass'; b.Q.value = 5; bg.gain.value = k; curve(b.frequency, fm); o.connect(b).connect(bg).connect(out); }
    out.gain.setValueAtTime(0.0001, n); out.gain.linearRampToValueAtTime(g, n + t * 0.15); out.gain.setValueAtTime(g, n + t * 0.6); out.gain.exponentialRampToValueAtTime(0.0001, n + t); if (bus) out.connect(bus); else { out.connect(this.master); out.connect(this.reverb); } o.start(n); o.stop(n + t + 0.05);
  }
  meow(g = 1) { const k = 0.9 + Math.random() * 0.25, t = 0.45 + Math.random() * 0.3; this.voice({ pitch: [430 * k, 690 * k, 640 * k, 400 * k], form1: [500, 1150, 1000, 550], form2: [2300, 2100, 1700, 1300], t, g: 0.5 * g }); }
  trill() { this.voice({ pitch: [420, 620, 760], form1: [600, 900, 1000], form2: [2000, 2300, 2500], t: 0.28, g: 0.3, vib: 26 }); }
  baa(g = 1) { const k = 0.85 + Math.random() * 0.3; this.voice({ pitch: [310 * k, 330 * k, 270 * k], form1: [700, 850, 700], form2: [1700, 1600, 1500], t: 0.75, g: 0.28 * g, vib: 9 }); }
  /** A lamb: higher, shorter and wobblier than its mother. */
  bleat(g = 1) { const k = 0.92 + Math.random() * 0.25; this.voice({ pitch: [560 * k, 640 * k, 590 * k, 500 * k], form1: [850, 1150, 1050, 850], form2: [2300, 2200, 2100, 1900], t: 0.36 + Math.random() * 0.16, g: 0.17 * g, vib: 12 }); }
  moo(k = 1, g = 1) { this.voice({ pitch: [105 * k, 140 * k, 135 * k, 95 * k], form1: [260, 480, 450, 280].map((f) => f * (0.6 + k * 0.4)), form2: [700, 900, 850, 700].map((f) => f * (0.6 + k * 0.4)), t: 1.8 / (0.4 + k * 0.6), g: 0.3 * g }); }
  peep(g = 1) { const n = 1 + (Math.random() * 2.4 | 0), f = 3500 + Math.random() * 900; for (let i = 0; i < n; i++) this.tone({ f: f * 1.12, f1: f * 0.8, t: 0.075, g: 0.02 * g, a: 0.012, delay: i * 0.13, wet: 1 }); }
  cluck() { for (let i = 0; i < 3; i++) this.tone({ f: 620 + Math.random() * 150, f1: 330, t: 0.07, g: 0.05, type: 'square', delay: i * 0.13 }); }
  caw() { this.voice({ pitch: [420, 390, 330], form1: [1100, 1200, 900], form2: [2300, 2100, 1800], t: 0.32, g: 0.22 }); this.hiss({ f0: 1800, t: 0.25, g: 0.05 }); }
  /** An alpine chough: a high, rolling whistle, usually answered. */
  chough() { for (const d of [0, 0.32 + Math.random() * 0.3]) { const f = 2500 + Math.random() * 500; for (let i = 0; i < 7; i++) this.tone({ f: f * (1.15 - i * 0.05), f1: f * (1.05 - i * 0.05), t: 0.035, g: 0.012, delay: d + i * 0.026, wet: 1, bus: this.air }); } }
  squeak() { for (let i = 0; i < 3; i++) this.tone({ f: 2600 + Math.random() * 600, f1: 3900, t: 0.06, g: 0.07, delay: i * 0.08 }); }
  rustle(g = 0.25) { for (let i = 0; i < 6; i++) this.hiss({ f0: 2500 + Math.random() * 3500, t: 0.09 + Math.random() * 0.1, g: g * Math.random(), delay: i * 0.045, q: 0.8 }); }
  swipe() { this.hiss({ f0: 900, f1: 3200, t: 0.13, g: 0.12, q: 1.4 }); }
  jump() { this.hiss({ f0: 500, f1: 1200, t: 0.1, g: 0.06 }); }
  land(k = 1) { this.tone({ f: 120, f1: 55, t: 0.1, g: 0.16 * clamp(k) }); this.hiss({ f0: 700, f1: 250, t: 0.09, g: 0.09 * clamp(k) }); }
  step(surface) { if (surface === 'snow') { this.hiss({ f0: 1500 + Math.random() * 500, f1: 2600, t: 0.055, g: 0.03, q: 1.6 }); this.hiss({ f0: 3400 + Math.random() * 900, f1: 1900, t: 0.07, g: 0.02, q: 2.4, delay: 0.035 }); return; } if (surface === 'sand') { this.hiss({ f0: 1300 + Math.random() * 500, f1: 700, t: 0.085, g: 0.024, q: 0.8 }); return; } if (surface === 'ice') { this.hiss({ f0: 4200, f1: 2600, t: 0.03, g: 0.022, q: 3 }); return; } this.hiss(surface === 'grass' ? { f0: 3200 + Math.random() * 1500, t: 0.06, g: 0.016, q: 0.7 } : { f0: 900 + Math.random() * 500, f1: 400, t: 0.045, g: 0.028 }); }
  thud() { this.tone({ f: 170, f1: 90, t: 0.12, g: 0.25, type: 'triangle' }); this.hiss({ f0: 500, t: 0.08, g: 0.1 }); }
  creak() { this.voice({ pitch: [90, 130, 105], form1: [700, 950, 800], form2: [1900, 2200, 2000], t: 0.5, g: 0.06 }); }
  smash() { for (let i = 0; i < 9; i++) this.tone({ f: 1100 + Math.random() * 3200, f1: 900 + Math.random() * 1500, t: 0.12 + Math.random() * 0.2, g: 0.06, type: 'triangle', delay: Math.random() * 0.14, wet: 1 }); this.hiss({ f0: 3500, f1: 900, t: 0.25, g: 0.3, wet: 1 }); }
  splash() { this.hiss({ f0: 900, f1: 3500, t: 0.18, g: 0.35, q: 0.6 }); this.hiss({ f0: 2800, f1: 600, t: 0.6, g: 0.2, q: 0.6, delay: 0.1, wet: 1 }); }
  scratch() { this.hiss({ f0: 1600, f1: 2600, t: 0.11, g: 0.14, q: 2 }); }
  /** Pottery, by size: 0 a teacup, 1 a big jug. */
  crash(size = 0.3) { const b = lerp(2600, 1100, size); for (let i = 0; i < 8; i++) this.tone({ f: b * (0.7 + Math.random() * 1.3), f1: b * (0.6 + Math.random() * 0.8), t: 0.08 + Math.random() * 0.22, g: 0.05, type: 'triangle', delay: Math.random() * 0.16, wet: 1 }); this.hiss({ f0: b * 1.7, f1: b * 0.5, t: 0.16 + size * 0.1, g: 0.26, wet: 1 }); this.tone({ f: 190, f1: 90, t: 0.09, g: 0.14 * (0.5 + size) }); }
  clang() { const b = 640 + Math.random() * 180; [1, 2.76, 5.4, 8.93].forEach((k, i) => this.tone({ f: b * k, f1: b * k * 0.995, t: 0.5 / (1 + i * 0.6), g: 0.07 / (1 + i), wet: 1 })); this.hiss({ f0: 3000, t: 0.03, g: 0.12 }); }
  /** Little bell on a collar. */
  jingle(g = 1) { for (let i = 0; i < 3; i++) this.tone({ f: 3300 + (i % 2) * 420 + Math.random() * 60, t: 0.22, g: 0.028 * g, delay: i * 0.075, wet: 1 }); }
  bark(k = 1) { this.voice({ pitch: [260 * k, 430 * k, 210 * k], form1: [500, 950, 480], form2: [1300, 1700, 1100], t: 0.17, g: 0.42 }); this.hiss({ f0: 1100, f1: 600, t: 0.12, g: 0.12 }); }
  yelp() { this.voice({ pitch: [620, 1250, 900, 560], form1: [900, 1500, 1200, 800], form2: [2400, 2900, 2400, 1900], t: 0.3, g: 0.34 }); this.voice({ pitch: [560, 980, 620], form1: [800, 1300, 900], form2: [2200, 2600, 2000], t: 0.22, g: 0.26, delay: 0.36 }); }
  /** A bell for a cow. `size` runs from 0 (goat) to 1 (the biggest cow in the valley). */
  cowbell(size, g = 1) { const b = 1250 * 2 ** (-size * 1.9); [[1, 1, 0.9], [1.51, 0.7, 0.55], [2.67, 0.4, 0.35], [3.9, 0.3, 0.2], [5.6, 0.2, 0.12]].forEach(([k, a, t]) => this.tone({ f: b * k, f1: b * k * 0.996, t: t * (0.7 + size), g: 0.085 * a * g, type: k < 2 ? 'triangle' : 'sine', wet: 1, a: 0.002 })); this.hiss({ f0: b * 3, t: 0.03, g: 0.05 * g, q: 2 }); }
  /** Ice: one clear note when it is struck, a handful of bright ones when it breaks. */
  ice(k = 0.5, smash = false) { const b = 1500 + 1500 * k; if (!smash) { for (const [m, g] of [[1, 0.06], [2.43, 0.035], [4.1, 0.015]]) this.tone({ f: b * m, t: 0.55 / m ** 0.5, g, wet: 1, a: 0.002 }); return; } for (let i = 0; i < 13; i++) this.tone({ f: 2200 + Math.random() * 5200, t: 0.05 + Math.random() * 0.2, g: 0.03, type: 'sine', delay: Math.random() ** 2 * 0.3, wet: i % 2, a: 0.002 }); this.hiss({ f0: 6200, f1: 3500, t: 0.12, g: 0.09, q: 0.8 }); }
  /** Snow landing on something: all breath and no edge. */
  whump(g = 1) { this.hiss({ f0: 420, f1: 120, t: 0.34, g: 0.4 * g, q: 0.6, type: 'lowpass' }); this.hiss({ f0: 2600, f1: 900, t: 0.42, g: 0.07 * g, q: 0.5, delay: 0.03 }); }
  /** A drop of water in a big cold room. */
  drip(g = 1) { const f = 1150 + Math.random() * 900; this.tone({ f, f1: f * 1.7, t: 0.07, g: 0.028 * g, wet: 1, a: 0.002 }); }
  /** A small tongue, a saucer of milk. */
  lap() { this.tone({ f: 520 + Math.random() * 90, f1: 880, t: 0.05, g: 0.05 }); this.hiss({ f0: 1700, f1: 900, t: 0.04, g: 0.03, q: 3, delay: 0.03 }); }
  /** A penguin talking: two notes at once, slightly apart, one squawk per syllable. Returns its length in seconds. */
  squawk(text, base = 400, k = 1, speech = false) {
    let bus, t = 0; if (speech) { this.hushSpeech(); if (this.ctx) { bus = this.speech = this.ctx.createGain(); bus.connect(this.master); bus.connect(this.reverb); } } const words = text.toLowerCase().split(/\s+/), ask = /\?\s*$/.test(text); words.forEach((w, i) => { const syl = (w.match(/[aeiouyàâéèêëîïôûùœæ]+/g) || ['e']).slice(0, 4); syl.forEach((v, j) => { const up = ask && i > words.length - 3 ? 1.25 : 1, p = base * up * (1 + Math.sin(i * 2.3 + j * 1.7) * 0.14), d = 0.1 + Math.min(2, v.length) * 0.022, f = /[iyéè]/.test(v) ? 1500 : /[ou]/.test(v) ? 820 : 1150; for (const [m, g] of [[1, 0.075], [1.075, 0.055]]) this.voice({ pitch: [p * m * 0.9, p * m * 1.12, p * m * 0.92], form1: [f * 0.75, f, f * 0.8], form2: [2300, 2700, 2300], t: d * 1.2, g: g * k, delay: t, bus }); t += d; }); t += /[.,!?:]$/.test(w) ? 0.26 : 0.045; }); return t;
  }
  /** Breaks off whatever is being said. */
  hushSpeech() { const b = this.speech; if (!b) return; this.speech = null; b.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02); setTimeout(() => b.disconnect(), 200); }
  /** The call: a rattling fanfare that shakes the snow off a roof. `under` is how it sounds through three metres of snow. */
  trumpet(g = 1, under = false) { const b = 400 + Math.random() * 90, n = 7 + (Math.random() * 4 | 0); for (let i = 0; i < n; i++) { const k = Math.sin(((i + 0.8) / n) * Math.PI) ** 0.6, t = i * 0.105, p = b * (1 + k * 0.13); if (under) { this.tone({ f: p * 0.62, f1: p * 0.56, t: 0.1, g: 0.075 * g * k, type: 'triangle', delay: t, wet: 1, a: 0.02 }); this.tone({ f: p * 0.66, f1: p * 0.6, t: 0.1, g: 0.05 * g * k, type: 'triangle', delay: t, wet: 1, a: 0.02 }); } else for (const m of [1, 1.07]) this.voice({ pitch: [p * m, p * m * 1.06, p * m * 0.97], form1: [1000, 1350, 1050], form2: [2500, 2900, 2500], t: 0.1, g: 0.16 * g * k, delay: t }); } }
  /** The first line of the Marseillaise (1792), on fifteen penguins. */
  anthem() { const q = 0.4; let t = 0; for (const [s, d] of [[-5, 0.25], [-5, 0.75], [-5, 0.25], [0, 1], [0, 1], [2, 1], [2, 1], [7, 1.5], [4, 0.5], [0, 1.8]]) { const f = 440 * 2 ** (s / 12), l = Math.max(0.12, d * q * 0.92); for (const [m, g] of [[1, 0.1], [1.012, 0.08], [0.5, 0.07]]) this.voice({ pitch: [f * m * 0.94, f * m, f * m, f * m * 0.98], form1: [900, 1300, 1200, 1000], form2: [2300, 2700, 2600, 2300], t: l, g, delay: t }); t += d * q; } }
  /** A rubber stamp, coming down on ice. */
  stamp(last) { this.tone({ f: last ? 150 : 200, f1: 70, t: 0.13, g: last ? 0.34 : 0.22, type: 'triangle' }); this.hiss({ f0: 1300, f1: 500, t: 0.06, g: 0.14 }); }
  tick(k) { this.hiss({ f0: k ? 2600 : 2100, t: 0.018, g: 0.02, q: 5 }); }
  /** A kindly mumble: one soft hum per syllable, shaped by the vowels in the text. Returns its length in seconds. */
  murmur(text, base = 205, speech = false) {
    let bus; if (speech) { this.hushSpeech(); if (this.ctx) { bus = this.speech = this.ctx.createGain(); bus.connect(this.master); bus.connect(this.reverb); } }
    const V = { oo: [420, 1000], ee: [330, 2300], ou: [560, 1100], ea: [420, 2100], ay: [480, 2050], a: [680, 1550], e: [520, 1800], i: [400, 1950], o: [560, 950], u: [600, 1200], y: [330, 2250] }; let t = 0; const words = text.toLowerCase().split(/\s+/);
    words.forEach((w, i) => { (w.match(/oo|ee|ou|ea|ay|[aeiouy]/g) || ['u']).forEach((v, j) => { const [a, b] = V[v], fall = 1 - (i / words.length) * 0.16, p = base * fall * (1 + Math.sin(i * 1.9 + j * 1.3) * 0.09), d = 0.15 + (v.length > 1 ? 0.07 : 0); this.voice({ pitch: [p * 0.96, p * 1.05, p * 0.95], form1: [a * 0.8, a, a * 0.9], form2: [b * 0.9, b, b * 0.95], t: d * 1.25, g: 0.085, vib: 5.5, type: 'triangle', delay: t, bus }); t += d; }); t += /[.,!?]$/.test(w) ? 0.34 : 0.06; }); return t;
  }
  gain(k) { const s = [0, 2, 4, 7, 9]; [0, 1, 2].forEach((i) => this.tone({ f: 587 * 2 ** (s[(k + i * 2) % 5] / 12), t: 0.5, g: 0.07, delay: i * 0.07, wet: 1, type: 'triangle' })); }
  fanfare() { [0, 7, 12, 16, 19, 24].forEach((s, i) => { for (const [k, g] of [[1, 0.1], [2, 0.03]]) this.tone({ f: 293.7 * k * 2 ** (s / 12), t: i > 4 ? 1.6 : 0.7, g, delay: i * 0.11, wet: 1, type: 'triangle' }); }); }
  portal() { [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => this.tone({ f: 293.7 * 2 ** (s / 12), t: 2.6, g: 0.09, delay: i * 0.16, wet: 1, type: 'triangle' })); this.hiss({ f0: 200, f1: 2600, t: 3, g: 0.16, q: 2, wet: 1 }); this.tone({ f: 55, f1: 110, t: 3, g: 0.3 }); }
  bird() {
    const r = Math.random(), g = 0.018 + Math.random() * 0.02, b = 2400 + Math.random() * 1800, n = 2 + (Math.random() * 5 | 0);
    for (let i = 0; i < n; i++) this.tone({ f: b * (r < 0.5 ? 1 + i * 0.06 : 1.2 - (i % 2) * 0.25), f1: b * (r < 0.3 ? 1.35 : 0.85), t: 0.08 + Math.random() * 0.08, g, delay: i * (0.11 + r * 0.06), wet: this.indoor < 0.5, bus: this.air });
  }
  /** s: { sea, stream, height, purr, joy, indoor, clock, fire } each 0..1 */
  update(dt, s) {
    if (!this.ctx || this.ctx.state !== 'running') return; const c = this.ctx, t = c.currentTime;
    const w = s.wind || 0; this.#ramp(this.wind.gain, 0.03 + s.height * 0.06 + Math.sin(t * 0.3) * 0.012 + w * (0.3 + 0.12 * Math.sin(t * 0.9) + 0.08 * Math.sin(t * 2.3))); this.windF.frequency.setTargetAtTime(420 + w * 260 * (1 + Math.sin(t * 0.7) * 0.6), t, 0.4); this.#ramp(this.sea.gain, s.sea * (0.16 + 0.08 * Math.sin(t * 0.55))); this.#ramp(this.stream.gain, s.stream * 0.09); this.#ramp(this.purrG.gain, s.purr * 0.9, 0.25);
    const inn = (this.indoor = s.indoor || 0); this.air.frequency.setTargetAtTime(lerp(18000, 700, inn), t, 0.15); this.#ramp(this.airG.gain, lerp(1, 0.55, inn), 0.15); this.#ramp(this.fire.gain, (s.fire || 0) * 0.5);
    if (s.clock > 0.6 && (this.tickT -= dt) < 0) { this.tickT = 1; this.tick((this.tk = !this.tk)); }
    this.nextBird -= dt; if (this.nextBird < 0) { if (s.birds !== 0) this.bird(); this.nextBird = (1 + Math.random() * 5) / (s.birds || 1); }
    this.#hush(dt); this.score.joy = s.joy; this.score.storm = w; const own = this.own ? 0 : 1; if (this.tunes !== own) { if (!this.tunes) this.score.next = Math.max(this.score.next || 0, t + 0.8); this.tunes = clamp(this.tunes + (own ? dt : -dt) / 2.5); this.#mix(); } if (this.music) this.score.schedule(this.tunes ? t + 0.9 : 0);
  }
}
