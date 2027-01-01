import { clamp, damp, smooth } from '../../core/util.js';
import { where } from './plan.js';

// What the ship sounds like. The drive is a low, quiet and even hum that never stops while the engines run: near in the hold, further off in the commons, and it dies away when they rest. What stays then is the air from the grilles.
// Everything is made from noise and plain tones, as in the other levels. The beds hang on the game's own sound, so they stop with it.

/** How loud the drive and the air are in each place */
const LEVEL = { engines: [0.120, 0.024], cabins: [0.056, 0.016], lab: [0.064, 0.021], hold: [0.088, 0.028], shaft: [0.076, 0.023], door: [0.068, 0.021], commons: [0.060, 0.017], bridge: [0.054, 0.015] };

export class Sound {
  constructor(level) { this.level = level; this.drive = 0; this.air = 0; this.run = 0; this.turn = 1; }
  get A() { return this.level.game.audio; }
  #start() {
    const A = this.A, c = A.ctx, gain = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; }, noise = (type, f, q, to) => { const s = c.createBufferSource(), b = c.createBiquadFilter(); s.buffer = A.noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(to); s.start(0, Math.random()); return b; };
    this.out = gain(1, A.master); this.hum = gain(0, this.out); this.vent = gain(0, this.out); this.lift = gain(0, this.out); this.water = gain(0, this.out); this.rain = gain(0, this.out); this.pitch = [];
    // One even hum: a low note and the ones above it, each of them only once. Two that are nearly in tune would beat, and then it throbs. The upper ones are there for small speakers, which give nothing of the lowest
    for (const [f, g] of [[49, 0.62], [98, 0.60], [147, 0.20], [196, 0.075]]) { const o = c.createOscillator(); o.frequency.value = f; o.connect(gain(g, this.hum)); o.start(); this.pitch.push([o, f]); }
    // Under it a breath of whatever flows down there, very soft: only the lowest of it, from a long piece whose end runs into its beginning
    { const r = c.sampleRate, n = r * 11, m = r * 2, b = c.createBuffer(1, n, r), d = b.getChannelData(0), x = new Float32Array(n + m); let a = 0, e = 0; for (let i = 0; i < n + m; i++) { a += (Math.random() * 2 - 1 - a) * 0.012; e += (a - e) * 0.012; x[i] = e; } for (let i = 0; i < n; i++) { const k = i < m ? i / m : 1; d[i] = (x[i] * Math.sqrt(k) + (k < 1 ? x[n + i] * Math.sqrt(1 - k) : 0)) * 9; } const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.connect(gain(0.5, this.hum)); s.start(); }
    noise('bandpass', 620, 0.5, this.vent); noise('highpass', 3800, 0.4, gain(0.16, this.vent));
    { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = 118; o.connect(gain(0.5, this.lift)); o.start(); this.motor = o; } noise('bandpass', 1150, 1.2, gain(0.5, this.lift)); noise('bandpass', 2600, 0.6, this.water); noise('bandpass', 900, 1.4, gain(0.5, this.water)); noise('bandpass', 1250, 0.35, this.rain); noise('highpass', 5200, 0.3, gain(0.30, this.rain));
  }
  update(dt) {
    const { level } = this, A = this.A, c = A.ctx; if (!c || c.state !== 'running') return; if (!this.hum) this.#start(); const D = level.drift, p = level.cat.pos, [h, v] = LEVEL[where(p.x, p.y + 0.3, p.z, 0.3)] || LEVEL.door, t = c.currentTime, set = (g, x, s = 0.3) => g.gain.setTargetAtTime(x, t, s);
    // It runs down over three seconds, a little lower at the end, and picks up again as softly
    this.turn = damp(this.turn, D.phase === 'drift' ? 0 : 1, D.phase === 'drift' ? 1.3 : 0.9, dt); this.drive = damp(this.drive, h, 1.6, dt); this.air = damp(this.air, v, 1.6, dt); set(this.hum, this.drive * this.turn); set(this.vent, this.air); for (const [o, f] of this.pitch) o.frequency.setTargetAtTime(f * (0.72 + 0.28 * this.turn), t, 0.3);
    if (A.score) A.score.light = D.phase === 'drift'; const L = level.lift, near = smooth(9, 1, Math.abs(L.y - p.y)) * smooth(9, 2, Math.hypot(p.x, p.z)); const film = where(p.x, p.y + 0.3, p.z, 0.3) === 'bridge' && level.film; /* the shutters have a motor of the same kind as the lift */ set(this.lift, 0.05 * L.hum * near + (film ? 0.022 * film.moves : 0), 0.1); this.motor.frequency.setTargetAtTime(84 + 46 * L.hum + (film ? 22 * film.moves : 0), t, 0.1); set(this.rain, film ? 0.030 * film.show : 0, 0.5);
    if (film?.show > 0.5 && (this.drop = (this.drop || 0) - dt) < 0) { this.drop = 0.06 + Math.random() * 0.22; const f = 900 + Math.random() * 1900; A.tone({ f, f1: f * 0.8, t: 0.03, g: 0.004 + Math.random() * 0.010, wet: 1, a: 0.002 }); } // single drops on the pane
    const W = level.water, d = W ? W.spout.distanceTo(p) : 99; set(this.water, W?.runs ? 0.06 * smooth(9, 0.6, d) : 0, 0.06);
  }
  /** Two soft notes from every speaker: down before the engines rest, and up again before they start */
  chime(up = false) { const A = this.A; [[587.3, 0], [440, 0.62]].forEach(([f, d], i) => { const g = up ? [440, 587.3][i] : f; for (const [m, k, t] of [[1, 0.075, 1.7], [2, 0.022, 1.1], [3.01, 0.008, 0.6]]) A.tone({ f: g * m, t, g: k, delay: d, wet: 1, a: 0.012 }); }); }
  /** Only the crackle, before somebody speaks to all of them */
  speaker() { const A = this.A; A.hiss({ f0: 1900, t: 0.12, g: 0.03, q: 1.2 }); A.hiss({ f0: 2600, f1: 1500, t: 0.3, g: 0.012, q: 0.8, delay: 0.1 }); }
  /** A button, and the crackle of an old speaker */
  intercom(ok) { const A = this.A; A.tone({ f: 190, f1: 120, t: 0.05, g: 0.1, type: 'triangle' }); A.hiss({ f0: 1700, t: 0.16, g: 0.05, q: 1.6, delay: 0.1 }); [0, 1, 2, 3, 4].slice(0, ok ? 5 : 4).forEach((i) => A.voice({ pitch: [150 + i * 7 % 23, 172 - i * 9 % 31, 140], form1: [620 + i * 90 % 210, 540], form2: [1500, 1250 + i * 130 % 320], t: 0.13, g: 0.05, delay: 0.3 + i * 0.16 })); A.hiss({ f0: 2100, t: 0.08, g: 0.035, q: 1.6, delay: 1.18 }); }
  /** The gate of the lift slides along its rail and catches */
  gate(shut) { const A = this.A; for (let i = 0; i < 6; i++) A.hiss({ f0: 2100 + Math.random() * 700, t: 0.035, g: 0.03, q: 3, delay: i * 0.07 }); A.tone({ f: shut ? 310 : 260, f1: 180, t: 0.09, g: 0.09, type: 'triangle', delay: 0.46, wet: 1 }); A.hiss({ f0: 2600, t: 0.03, g: 0.07, q: 2, delay: 0.46 }); }
  arrive() { const A = this.A; A.tone({ f: 660, t: 0.5, g: 0.045, wet: 1 }); A.tone({ f: 95, f1: 60, t: 0.16, g: 0.16, type: 'triangle' }); }
  /** A paw on a closed hatch: thick metal, and a lot of room behind it */
  hatch() { const A = this.A; A.scratch(); for (const [f, g, t] of [[92, 0.24, 0.5], [217, 0.09, 0.7], [381, 0.035, 0.6]]) A.tone({ f, f1: f * 0.97, t, g, delay: 0.16, wet: 1, a: 0.003 }); }
  /** Cardboard, from a scrape (0.2) to a thump (1) */
  card(k = 1) { const A = this.A; A.hiss({ f0: 760, f1: 380, t: 0.1 + 0.06 * k, g: 0.12 * k, q: 0.9 }); A.hiss({ f0: 2300, f1: 1500, t: 0.07, g: 0.045 * k, q: 1.4, delay: 0.03 }); if (k > 0.5) A.tone({ f: 128, f1: 78, t: 0.13, g: 0.2 * k, type: 'triangle' }); }
  /** Hook-and-loop, a small one */
  rip() { const A = this.A; for (let i = 0; i < 4; i++) A.hiss({ f0: 3000 + Math.random() * 1200, t: 0.03, g: 0.05, q: 1.2, delay: i * 0.018 }); }
  /** The tap is a button that comes up again by itself */
  tap() { const A = this.A; A.tone({ f: 900, f1: 620, t: 0.05, g: 0.06, type: 'triangle' }); A.hiss({ f0: 3200, t: 0.04, g: 0.05, q: 2 }); }
  /** A ball of water that comes loose, breaks, or meets something */
  blob(k = 0.5) { const A = this.A, f = 210 + 260 * (1 - k); A.tone({ f, f1: f * 1.75, t: 0.16, g: 0.13 * clamp(k + 0.2), wet: 1, a: 0.01 }); A.tone({ f: f * 1.5, f1: f * 2.7, t: 0.11, g: 0.06 * clamp(k + 0.2), delay: 0.07, a: 0.008 }); }
  pop() { for (let i = 0; i < 5; i++) { const f = 420 + Math.random() * 520; this.A.tone({ f, f1: f * 1.8, t: 0.09, g: 0.07, delay: i * 0.035 + Math.random() * 0.02, wet: 1, a: 0.004 }); } }
  /** Water on a floor of steel and cork */
  splat(k = 1) { this.A.hiss({ f0: 1300, f1: 480, t: 0.13, g: 0.12 * k, q: 0.7 }); this.A.hiss({ f0: 3600, f1: 1900, t: 0.09, g: 0.05 * k, q: 0.9, delay: 0.015 }); }
}
