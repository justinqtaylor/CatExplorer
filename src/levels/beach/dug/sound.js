// What one hears of the old stone. Low, and more felt than heard: long notes that beat against each other. The signs have the five notes that belong to them.

const SCALE = [440, 523.3, 587.3, 659.3, 784];
/** One sign. k: which stone, g: how loud */
export function note(A, k, g = 1, delay = 0) { const f = SCALE[(k * 2) % 5] * (k % 3 === 2 ? 0.5 : 1) * 0.5; for (const [m, v, t] of [[1, 0.13, 2.6], [2.005, 0.06, 1.9], [2.76, 0.035, 1.1], [5.41, 0.012, 0.5]]) A.tone({ f: f * m, f1: f * m * 0.998, t, g: v * g, delay, wet: 1, a: 0.012 }); A.tone({ f: f / 2, t: 1.4, g: 0.05 * g, delay, a: 0.05 }); }
/** Claws, or a paw, on something that is not sand. */
export function knock(A, g = 1) { A.tone({ f: 236, f1: 205, t: 0.11, g: 0.2 * g, type: 'triangle', a: 0.001 }); A.tone({ f: 1310, f1: 1250, t: 0.05, g: 0.05 * g, a: 0.001 }); A.tone({ f: 97, f1: 90, t: 0.5, g: 0.13 * g, wet: 1 }); A.hiss({ f0: 2600, f1: 1800, t: 0.035, g: 0.09 * g, q: 1.2 }); }
/** The sand goes: a rumble below, and a long rush over it that gets thinner. */
export function rush(A, secs) {
  const n = Math.ceil(secs / 0.45); for (let i = 0; i < n; i++) { const u = i / n, k = Math.sin(Math.min(1, u * 3.2) * Math.PI / 2) * (1 - u) ** 0.7; A.hiss({ f0: 150 - 40 * u, f1: 70, t: 1.3, g: 0.5 * k, q: 0.5, type: 'lowpass', delay: i * 0.45 }); A.hiss({ f0: 2300 + Math.random() * 900 - 700 * u, f1: 1500, t: 1.15, g: 0.13 * k, q: 0.45, delay: i * 0.45 + 0.1 }); A.hiss({ f0: 5200, f1: 3800, t: 0.9, g: 0.035 * k, q: 0.6, delay: i * 0.45 + 0.2 }); }
  A.tone({ f: 62, f1: 36, t: secs * 0.6, g: 0.32, a: 0.25 }); A.tone({ f: 47, f1: 33, t: secs * 0.8, g: 0.22, a: 0.5 });
}
/** Sand that falls all at once */
export function patter(A) { for (let i = 0; i < 7; i++) A.hiss({ f0: 4200 - i * 330, f1: 2300, t: 0.35 + i * 0.05, g: 0.07 * (1 - i / 8), q: 0.6, delay: i * 0.07 }); }

/** The hum of the whole ring. `level` 0 to 1, with every picture. */
export class Hum {
  constructor(A) { this.A = A; this.k = 0; }
  #make() {
    const c = this.A.ctx; if (!c || c.state !== 'running') return false; const out = c.createGain(), f = c.createBiquadFilter(), send = c.createGain(); out.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 120; f.Q.value = 0.8; f.connect(out); out.connect(this.A.master); out.connect(send); send.gain.value = 0.5; send.connect(this.A.reverb);
    this.osc = [[55, 0.30, 'sine'], [55.6, 0.22, 'triangle'], [82.6, 0.16, 'sine'], [110.3, 0.12, 'sawtooth'], [165.4, 0.07, 'triangle'], [220.9, 0.05, 'sawtooth'], [330.2, 0.022, 'sine'], [441.5, 0.014, 'sine']].map(([h, g, type]) => { const o = c.createOscillator(), v = c.createGain(); o.type = type; o.frequency.value = h; v.gain.value = g; o.connect(v).connect(f); o.start(); return o; });
    // It breathes, a little faster than one would like
    const l = c.createOscillator(), d = c.createGain(); l.frequency.value = 4.3; d.gain.value = 0.09; this.depth = d; l.connect(d).connect(out.gain); l.start(); this.osc.push(l); this.out = out; this.f = f; this.send = send; return true;
  }
  set(k) {
    this.k = k; if (k <= 0.001) { if (this.out) this.stop(); return; } if (!this.out && !this.#make()) return; const n = this.A.ctx.currentTime; this.out.gain.setTargetAtTime(k * 0.62, n, 0.05); this.depth.gain.setTargetAtTime(0.10 * k, n, 0.08); this.f.frequency.setTargetAtTime(90 + 900 * k * k, n, 0.08); this.osc.forEach((o, i) => { if (i < 8) o.detune.setTargetAtTime((k - 1) * 90, n, 0.12); });
  }
  stop() { const { osc, out, send, f, A } = this; if (!out) return; const n = A.ctx.currentTime; out.gain.cancelScheduledValues(n); this.depth.gain.setTargetAtTime(0, n, 0.03); out.gain.setTargetAtTime(0, n, 0.09); for (const o of osc) o.stop(n + 0.9); setTimeout(() => { for (const x of [out, send, f]) x.disconnect(); }, 1200); this.out = null; }
}
