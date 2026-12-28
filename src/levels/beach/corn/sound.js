import { clamp, smooth } from '../../../core/util.js';

// What is heard of it: a low thrum near the ring in the brush, a few long notes in the white, and the wind past her ears when it runs. All of it is made here, and nothing of it is there while it cannot be heard.

/** A sound that goes on. `make(c, out)` builds it and gives back what has to be started. It exists only while its level is above zero. */
class Bed {
  constructor(game, make, { slow = 0.5, to = 'master', pan = false, wet = 0 } = {}) { this.game = game; this.make = make; this.slow = slow; this.to = to; this.side = pan; this.wet = wet; this.level = 0; this.on = null; }
  /** level: how loud. pan: -1 left to 1 right. */
  set(level, pan = 0) {
    const A = this.game.audio, c = A.ctx; this.level = level; if (!c || !A.master) return; const t = c.currentTime; if (level > 0 && !this.on) { const g = c.createGain(), P = this.side && c.createStereoPanner ? c.createStereoPanner() : null; g.gain.value = 0; let end = g; if (P) { g.connect(P); end = P; } end.connect(A[this.to] || A.master); if (this.wet) { const w = c.createGain(); w.gain.value = this.wet; end.connect(w).connect(A.reverb); } this.on = { g, P, end, nodes: this.make(c, g, A) }; for (const n of this.on.nodes) n.start(); }
    const o = this.on; if (!o) return; if (level > 0) { o.off = 0; o.g.gain.setTargetAtTime(level, t, this.slow); o.P?.pan.setTargetAtTime(clamp(pan, -1, 1), t, 0.12); } else if (!o.off) { o.off = t + this.slow * 4; o.g.gain.setTargetAtTime(0, t, this.slow * 0.6); } else if (t > o.off) this.stop();
  }
  /** Gone at once. */
  stop() { const o = this.on; if (!o) return; this.on = null; for (const n of o.nodes) try { n.stop(); } catch { /* it had not begun */ } o.g.disconnect(); o.end.disconnect(); }
}
const osc = (c, type, f, g, to) => { const o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.value = f; a.gain.value = g; o.connect(a).connect(to); return o; };
/** Makes `p` go slowly up and down by `depth`. */
const beat = (c, f, depth, p) => { const o = c.createOscillator(), a = c.createGain(); o.frequency.value = f; a.gain.value = depth; o.connect(a).connect(p); return o; };

/** Where it can be heard at all, in metres. */
export const REACH = 38;
/** How loud the thrum is at d metres: nothing beyond REACH, half of it some ten metres further in, and then a little more with every step. */
export const thrumAt = (d) => (d >= REACH ? 0 : 0.034 * (0.5 * smooth(REACH, 25, d) + 0.5 * smooth(27, 1, d)));

export class Sounds {
  constructor(game) {
    this.game = game; this.used = 0;
    // Deep notes that beat against each other, with a few higher ones so that small speakers have something of it as well
    this.thrum = new Bed(game, (c, out) => { const f = c.createBiquadFilter(), am = c.createGain(); f.type = 'lowpass'; f.frequency.value = 460; f.Q.value = 0.4; am.gain.value = 0.68; f.connect(am).connect(out); return [osc(c, 'sine', 65.4, 1, f), osc(c, 'sine', 65.95, 0.7, f), osc(c, 'sine', 98.1, 0.55, f), osc(c, 'triangle', 130.8, 0.42, f), osc(c, 'sine', 196.6, 0.22, f), osc(c, 'sine', 262.2, 0.10, f), beat(c, 0.42, 0.30, am.gain), beat(c, 0.11, 0.10, am.gain)]; }, { slow: 0.45, to: 'air', pan: true });
    this.white = new Bed(game, (c, out) => [[146.8, 1], [220.0, 0.8], [293.7, 0.55], [370.0, 0.34], [440.6, 0.26], [587.3, 0.12]].flatMap(([f, g], i) => { const a = c.createGain(); a.gain.value = 0.55; a.connect(out); return [osc(c, 'sine', f, g, a), osc(c, 'sine', f * 1.0022, g * 0.6, a), beat(c, 0.047 + i * 0.019, 0.42, a.gain)]; }), { slow: 1.1, wet: 0.9 });
    this.rush = new Bed(game, (c, out, A) => { const s = c.createBufferSource(), f = (this.rushF = c.createBiquadFilter()), low = c.createBiquadFilter(); s.buffer = A.noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = 0.55; low.type = 'lowpass'; low.frequency.value = 2600; s.connect(f).connect(low).connect(out); const l = beat(c, 0.83, 60, f.frequency); return [s, l]; }, { slow: 0.18 });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.quiet(); });
  }
  /** d: how far the ring is. pan: on which side. She gets used to it: after a while close by it is only two thirds as loud. */
  near(d, pan, dt) { const k = thrumAt(d); this.used = clamp(this.used + (k > 0 ? dt / 50 : -dt / 40)); this.thrum.set(k * (1 - 0.35 * this.used), pan); }
  /** v: how fast, 0 to 1. */
  wind(v) { this.rush.set(v > 0.02 ? v * v * 0.17 : 0); if (this.rush.on && this.rushF) this.rushF.frequency.setTargetAtTime(420 + v * 900, this.game.audio.ctx.currentTime, 0.2); }
  quiet() { this.thrum.stop(); this.white.stop(); this.rush.stop(); }
}
