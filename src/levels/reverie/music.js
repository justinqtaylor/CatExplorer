import { hz } from '../../core/music.js';

// What one hears in the white: one wide chord at a time, that comes like a breath and goes again, and now and then a single high note. No tune, for she is only thinking. Each thought has a chord of its own. They stay near D, as everything that sounds in the game does.
const CHORDS = [
  { hold: [38, 45, 54, 57, 64], high: [74, 78, 81, 88], v: 0.8 },
  { hold: [38, 45, 54, 57, 64], high: [74, 78, 81, 88], v: 1 },          // fulfillment: D, open and warm
  { hold: [35, 47, 54, 57, 62], high: [73, 78, 81, 85], v: 0.95 },       // from place to place: B minor
  { hold: [31, 43, 50, 59, 66, 69], high: [74, 79, 83, 86], v: 1.15 },   // the island: G, the widest of them
  { hold: [40, 47, 55, 62, 66], high: [76, 78, 83, 86], v: 0.95 },       // how do they work: E minor
  { hold: [57, 62, 64], high: [81, 86, 88], v: 0.7 },                    // something important: next to nothing under her
  { hold: [38, 45, 50, 56, 61], high: [80, 85, 88], v: 1.05 },           // different: the G sharp lifts the ground away
  { hold: [38, 45, 50, 57, 61, 68], high: [81, 85, 92], v: 1.3 },        // where to
];

export class ReverieMusic {
  constructor(ctx, out, reverb, noise) {
    this.c = ctx; this.noise = noise; this.joy = this.storm = 0; this.m = 0; this.next = ctx.currentTime + 0.4; this.held = []; const f = (this.low = ctx.createBiquadFilter()); f.type = 'lowpass'; f.frequency.value = 620; f.Q.value = 0.3; const wide = this.#gain(0.55, out), wet = this.#gain(1.0, reverb); f.connect(wide); f.connect(wet); this.bell = this.#gain(0.4, out); this.bell.connect(this.#gain(1.6, reverb));
  }
  #gain(v, to) { const g = this.c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
  /** The next thought: what is sounding goes, and its chord comes */
  mood(i) { this.m = i; const t = this.c.currentTime; for (const e of this.held) { e.gain.cancelScheduledValues(t); e.gain.setTargetAtTime(0, t + 0.3, 1.3); } this.held = []; this.next = t + 0.25; this.low.frequency.setTargetAtTime([620, 640, 560, 900, 600, 760, 820, 1500][i] || 640, t, 1.5); }
  /** It is over */
  end() { this.over = true; const t = this.c.currentTime; for (const e of this.held) { e.gain.cancelScheduledValues(t); e.gain.setTargetAtTime(0, t, 0.35); } }
  #hold(m, v, when, len, i) { const e = this.#gain(0, this.low); this.held.push(e); e.gain.setValueAtTime(0, when); e.gain.setTargetAtTime(0.055 * v, when + i * 0.22, 1.25); e.gain.setTargetAtTime(0, when + len, 1.8); for (const [d, type, k] of [[-5, 'triangle', 1], [6, 'triangle', 1], [0, 'sine', 1.3]]) { const o = this.c.createOscillator(), g = this.#gain(k, e); o.type = type; o.frequency.value = hz(m); o.detune.value = d; o.connect(g); o.start(when); o.stop(when + len + 11); } }
  /** One note, high up and far away */
  drop(m, v = 1, when = this.c.currentTime) { for (const [k, g, t] of [[1, 1, 1.5], [2.01, 0.22, 0.8], [3.98, 0.05, 0.3]]) { const o = this.c.createOscillator(), e = this.#gain(0, this.bell); o.frequency.value = hz(m) * k; e.gain.setValueAtTime(0, when); e.gain.linearRampToValueAtTime(0.06 * v * g, when + 0.03); e.gain.setTargetAtTime(0, when + 0.04, t); o.connect(e); o.start(when); o.stop(when + t * 6); } }
  /** An answer to something she has touched */
  touch() { const h = CHORDS[this.m].high; this.drop(h[(Math.random() * h.length) | 0], 0.7); }
  schedule(until) {
    if (this.over) return; while (this.next < until) { const C = CHORDS[this.m] || CHORDS[0], t = this.next, len = 7.5; if (t < this.c.currentTime - 1) { this.next = this.c.currentTime + 0.2; continue; } this.held = this.held.slice(-14); C.hold.forEach((m, i) => this.#hold(m, C.v * (i ? 1 : 1.25) * (0.85 + Math.random() * 0.25), t, len, i)); let at = t + 1.2 + Math.random() * 1.5; while (at < t + len) { this.drop(C.high[(Math.random() * C.high.length) | 0], 0.35 + Math.random() * 0.4, at); at += 1.8 + Math.random() * 2.8; } this.next += len + 0.8; }
  }
}

/** What pulls. It is not music, so it is there with the music switched off as well: two very low notes that beat against each other, and a wind that gets higher */
export class Pull {
  constructor(audio) { this.a = audio; }
  #start() {
    const A = this.a, c = A.ctx, G = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; }; this.out = G(1, A.master); this.low = G(0, this.out); for (const [f, v] of [[36.7, 0.8], [37.3, 0.6], [73.4, 0.5], [73.9, 0.35], [110.1, 0.22]]) { const o = c.createOscillator(); o.frequency.value = f; o.connect(G(v, this.low)); o.start(); }
    const s = c.createBufferSource(); s.buffer = A.noise; s.loop = true; this.band = c.createBiquadFilter(); this.band.type = 'bandpass'; this.band.frequency.value = 160; this.band.Q.value = 1.3; this.wind = G(0, this.out); this.wind.connect(A.reverb); s.connect(this.band).connect(this.wind); s.start(); const h = (this.hum = G(0, this.out)); h.connect(A.reverb); this.tones = [146.8, 220, 293.7].map((f, i) => { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.connect(G([0.5, 0.35, 0.22][i], h)); o.start(); return [o, f]; });
  }
  update(tense, open) {
    const c = this.a.ctx; if (!c || c.state !== 'running') return; if (!this.out) { if (tense < 0.02) return; this.#start(); } if (this.over) return; const t = c.currentTime, set = (p, v, k = 0.4) => p.setTargetAtTime(v, t, k); set(this.low.gain, 0.15 * tense * tense + 0.12 * open); set(this.wind.gain, 0.10 * tense * tense + 0.20 * open); set(this.band.frequency, 160 + 380 * tense + 1500 * open * open); set(this.hum.gain, 0.018 * tense + 0.05 * open); for (const [o, f] of this.tones) set(o.frequency, f * (1 + open * 0.5), 0.8);
  }
  end(secs = 0.4) { this.over = true; if (this.out) this.out.gain.setTargetAtTime(0, this.a.ctx.currentTime, secs); }
}
