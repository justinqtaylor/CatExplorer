import { clamp, lerp } from './util.js';

/**
 * Slow airs for harp, low whistle, strings and a soft drum. The tunes are original, written in the style of
 * Irish slow airs, in ABC-like notation: letters are notes (lower case is an octave higher), a number is the
 * length in quavers, ~ asks for an ornament, = makes a note natural, and F and C are sharp by default.
 * There is one chord per bar and six quavers in every bar.
 */
const TUNES = {
  halfDoor: {   // 3/4, D with a flattened seventh now and then
    quaver: 0.43,
    A: ['AB | d3e f2 | a2 f2 e2 | d3B A2 | B4 AB | d3e f2 | a2 ~b2 a2 | f2 e2 d2 | ~e4 AB | d3e f2 | a2 f2 e2 | d3B A2 | B4 de | ~f3e d2 | B2 A2 F2 | A3B ~d2 | d4', 'D D G G D Bm G A D D G G Bm D A D'],
    B: ['fg | ~a3f a2 | b2 a2 f2 | e3f d2 | B4 de | f2 e2 d2 | =c2 d2 e2 | d3B A2 | A4 fg | ~a3f a2 | b2 a2 f2 | e2 f2 a2 | ~b4 a2 | f3e d2 | B2 A2 F2 | A3B ~d2 | d4', 'D G Em G D C G A D G A Bm Bm D A D'],
  },
  turfSmoke: {  // 6/8, E dorian: a slow lilt
    quaver: 0.36,
    A: ['E2 | E2G A2B | d2B A2G | A2B G2E | D4 D2 | E2G A2B | d2e ~g2e | d2B A2F | E4 E2 | B2d e2f | ~g2f e2d | e2d B2A | ~B4 A2 | G2A B2d | e2d B2A | G2E F2D | E4', 'Em G Em D Em G D Em Em G Em Bm G A D Em'],
    B: ['ef | ~g2f e2d | B2d e2f | g2a f2d | ~e4 ef | g2a b2a | g2e d2B | A2B d2A | B4 ef | ~g2f e2d | B2d e2g | f2d A2F | G4 A2 | B2d e2d | B2A G2A | B2E F2D | E4', 'Em G D Em Em G D Bm Em G D G Em G D Em'],
  },
  napTime: {    // 3/4, G: nearly a lullaby
    quaver: 0.46,
    A: ['D2 | G3A B2 | d2 B2 G2 | A3B A2 | G2 E2 D2 | G3A B2 | d2 ~e2 d2 | B2 A2 G2 | A4 D2 | G3A B2 | d2 B2 G2 | =c3B A2 | G2 E2 D2 | E2 G2 A2 | ~B2 d2 B2 | A3G ~G2 | G4', 'G G D C G Em G D G G Am C C G D G'],
  },
};

/** The running order. `rest`: a breath between two tunes, for there is always some music. */
const PROGRAMME = [
  { t: 'halfDoor', p: 'A', lead: 'harp' }, { t: 'halfDoor', p: 'A', lead: 'whistle', pad: 1 }, { t: 'halfDoor', p: 'B', lead: 'whistle', pad: 1, drum: 1, low: 1 }, { t: 'halfDoor', p: 'A', lead: 'harp', pad: 0.7, low: 1 }, { rest: 0.8 },
  { t: 'napTime', p: 'A', lead: 'harp', pad: 0.6 }, { t: 'napTime', p: 'A', lead: 'whistle', pad: 1 }, { rest: 0.8 },
  { t: 'turfSmoke', p: 'A', lead: 'harp', drum: 0.6 }, { t: 'turfSmoke', p: 'A', lead: 'whistle', pad: 0.8, drum: 1 }, { t: 'turfSmoke', p: 'B', lead: 'whistle', pad: 1, drum: 1, low: 1 }, { t: 'turfSmoke', p: 'A', lead: 'harp', pad: 0.8 }, { rest: 0.8 },
];

const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, MAJOR = [0, 4, 7], MINOR = [0, 3, 7];
export const hz = (m) => 440 * 2 ** ((m - 69) / 12);

/** Notes as { m: MIDI number, at, len } in quavers from the first full bar; the pickup sits before zero. */
export function parseTune([abc, chords]) {
  const notes = []; let at = 0;
  abc.split('|').forEach((bar, i) => {
    const list = [...bar.matchAll(/(~?)(=?)([A-Ga-g])(\d*)/g)].map(([, o, nat, l, n]) => { const up = l.toUpperCase(); return { m: 60 + STEP[up] + (l === up ? 0 : 12) + (!nat && 'FC'.includes(up) ? 1 : 0), len: +n || 1, orn: !!o }; });
    if (i === 0) at = -list.reduce((s, k) => s + k.len, 0);
    for (const k of list) { notes.push({ ...k, at }); at += k.len; }
  });
  return { notes, chords: chords.split(' ').map((c) => { const minor = c.endsWith('m'), root = STEP[c[0]] + (c[1] === '#' ? 1 : 0); return { root, tones: (minor ? MINOR : MAJOR).map((x) => (root + x) % 12) }; }) };
}

/** One plucked string: a burst of noise circulating in a tuned, slowly dulling loop (Karplus-Strong). */
export function pluckedString(rate, f, secs, soft) {
  const n = Math.floor(rate * secs), y = new Float32Array(n), period = rate / f, damp = lerp(0.42, 0.16, clamp((f - 80) / 900)), d = period - damp, i0 = Math.floor(d), fr = d - i0;
  const t60 = lerp(6.5, 2.6, clamp((f - 70) / 900)), g = 10 ** ((-3 * period) / (rate * t60)), P = Math.round(period), ex = new Float32Array(P); let seed = Math.round(f * 97) | 1, lp = 0;
  const cut = lerp(0.10, 0.34, clamp((f - 70) / 700)) * (soft ? 0.7 : 1); for (let i = 0; i < P * 3; i++) { seed = (Math.imul(seed, 1103515245) + 12345) | 0; lp += (((seed >>> 8) & 65535) / 32768 - 1 - lp) * cut; ex[i % P] = lp; }
  let mean = 0; for (const v of ex) mean += v / P; const at = Math.round(P * 0.36);   // plucked about a third of the way along
  for (let i = 0; i < n; i++) {
    let v = i < P ? ex[i] - mean - (i >= at ? (ex[i - at] - mean) * 0.8 : 0) : 0; const a = i - i0;
    if (a >= 2) { const v0 = y[a] * (1 - fr) + y[a - 1] * fr, v1 = y[a - 1] * (1 - fr) + y[a - 2] * fr; v += g * (v0 * (1 - damp) + v1 * damp); }
    y[i] = v;
  }
  let peak = 1e-6; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(y[i])); const at0 = rate * 0.0025, end = rate * 0.4;
  for (let i = 0; i < n; i++) y[i] *= (Math.min(1, i / at0) * Math.min(1, (n - i) / end)) / peak; return y;
}

/** Plays through any audio context, so tests can render it to a buffer. */
export class Music {
  constructor(ctx, out, reverb, noise) {
    this.c = ctx; this.noise = noise; this.strings = new Map(); this.joy = 0; this.i = 0; this.bar = -1; this.next = ctx.currentTime + 1.2; this.cache = {};
    const bus = (gain, wet) => { const g = ctx.createGain(), w = ctx.createGain(); g.gain.value = gain; w.gain.value = wet; g.connect(out); g.connect(w).connect(reverb); return g; };
    // Harp: the soundbox adds a little warmth around two resonances
    this.harp = bus(0.85, 0.75); let node = this.harp; for (const [f, q, g] of [[210, 1.1, 4], [560, 1.2, 2.5], [3200, 0.7, -3]]) { const b = ctx.createBiquadFilter(); b.type = 'peaking'; b.frequency.value = f; b.Q.value = q; b.gain.value = g; b.connect(node); node = b; } this.harpIn = node;
    this.#whistle(bus(0.5, 1.5)); this.#pad(bus(0.42, 1.1)); this.drumOut = bus(0.55, 0.6);
  }

  #osc(type, to, cents = 0) { const o = this.c.createOscillator(); o.type = type; o.detune.value = cents; o.connect(to); o.start(); return o; }
  #gain(v, to) { const g = this.c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }

  /** Low whistle: nearly pure tone, a halo of breath, and finger vibrato that arrives late on long notes. */
  #whistle(out) {
    const c = this.c, W = (this.w = { env: this.#gain(0), f: [] }), soft = c.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 4200; W.env.connect(soft).connect(out);
    for (const [m, g, cents] of [[1, 0.62, 0], [1, 0.16, 4], [2, 0.2, 1], [3, 0.075, -2], [4, 0.02, 3]]) { const o = this.#osc('sine', this.#gain(g, W.env), cents); W.f.push([o.frequency, m]); }
    const n = c.createBufferSource(); n.buffer = this.noise; n.loop = true; n.start(); W.breath = this.#gain(0.05, W.env); for (const m of [1, 2]) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = 9; n.connect(b).connect(this.#gain(m === 1 ? 1 : 0.5, W.breath)); W.f.push([b.frequency, m]); }
    const lfo = this.#osc('sine', (W.vib = this.#gain(0))); lfo.frequency.value = 4.7; for (const [p, m] of W.f.slice(0, 5)) W.vib.connect(this.#gain(m, p)); lfo.connect(this.#gain(0.0, W.env.gain));
  }
  /** Three pairs of detuned strings that glide to the nearest note of each chord. */
  #pad(out) {
    const lp = this.c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 780; lp.Q.value = 0.4; lp.connect(out); this.padEnv = this.#gain(0, lp);
    this.pads = [50, 57, 62].map((m, i) => { const pan = this.c.createStereoPanner(); pan.pan.value = [0, -0.45, 0.45][i]; pan.connect(this.padEnv); const g = this.#gain([0.30, 0.2, 0.17][i], pan), o = [-7, 6].map((d) => { const k = this.#osc('sawtooth', g, d + i); k.frequency.value = hz(m); return k; }); return { m, o }; });
  }

  pluck(m, vel, when) {
    const key = m; if (!this.strings.has(key)) { const y = pluckedString(this.c.sampleRate, hz(m), clamp(5.5 - (m - 40) * 0.055, 2.4, 5.5), m > 76), b = this.c.createBuffer(1, y.length, this.c.sampleRate); b.copyToChannel(y, 0); this.strings.set(key, b); }
    const s = this.c.createBufferSource(), g = this.c.createGain(), p = this.c.createStereoPanner(), f = this.c.createBiquadFilter(); s.buffer = this.strings.get(key); p.pan.value = clamp((m - 62) / 44, -0.5, 0.5); f.type = 'lowpass'; f.frequency.value = 1400 + vel * 9000; g.gain.value = vel;
    s.connect(f).connect(g).connect(p).connect(this.harpIn); s.start(when);
  }

  blow(m, when, len, { orn, last, vel }) {
    const W = this.w, at = (t, k, tc = 0.007) => { for (const [p, mul] of W.f) p.setTargetAtTime(hz(k) * mul, t, tc); }, g = W.env.gain, up = m + ([2, 7].includes(m % 12) ? 2 : m % 12 === 9 || m % 12 === 4 ? 3 : 2);
    if (orn && len > 0.7) { at(when, up); at(when + 0.055, m); const q = when + len * 0.45; at(q, up); at(q + 0.05, m); at(q + 0.16, m - 2); at(q + 0.205, m); } else if (orn) { at(when, up); at(when + 0.055, m); } else at(when, m, 0.012);
    g.setTargetAtTime(vel * 0.62, when - 0.02, 0.012); g.setTargetAtTime(vel, when + 0.03, 0.05); if (len > 0.8) g.setTargetAtTime(vel * 0.8, when + len * 0.55, 0.3); g.setTargetAtTime(last ? 0 : vel * 0.55, when + len - 0.06, last ? 0.09 : 0.02);
    W.breath.gain.setTargetAtTime(0.16, when - 0.01, 0.01); W.breath.gain.setTargetAtTime(0.045, when + 0.05, 0.05); W.vib.gain.setTargetAtTime(0, when, 0.03); if (len > 0.6) W.vib.gain.setTargetAtTime(hz(m) * 0.0055, when + 0.32, 0.25);
  }

  chord(ch, when, level) {
    this.padEnv.gain.setTargetAtTime(level, when, 0.7); if (!level) return; const used = new Set();
    this.pads.forEach((p, i) => { let best = p.m, bd = 99; for (let m = [38, 53, 59][i]; m <= [50, 64, 71][i]; m++) { const pc = m % 12; if (i ? !ch.tones.includes(pc) || used.has(pc) : pc !== ch.root) continue; const d = Math.abs(m - p.m); if (d < bd) { bd = d; best = m; } } used.add(best % 12); p.m = best; p.o.forEach((o) => o.frequency.setTargetAtTime(hz(best), when, 0.05)); });
  }

  drum(when, vel, low = true) {
    const c = this.c, o = c.createOscillator(), g = c.createGain(), n = c.createBufferSource(), f = c.createBiquadFilter(), ng = c.createGain(); o.frequency.setValueAtTime(low ? 104 : 150, when); o.frequency.exponentialRampToValueAtTime(low ? 58 : 96, when + 0.16);
    g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(vel, when + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, when + (low ? 0.5 : 0.26)); n.buffer = this.noise; f.type = 'lowpass'; f.frequency.value = low ? 420 : 900; ng.gain.setValueAtTime(vel * 0.35, when); ng.gain.exponentialRampToValueAtTime(0.0008, when + 0.07);
    o.connect(g).connect(this.drumOut); n.connect(f).connect(ng).connect(this.drumOut); o.start(when); o.stop(when + 0.55); n.start(when, Math.random()); n.stop(when + 0.1);
  }

  /** Queue whole bars until `until`. Call often; each call does very little. */
  schedule(until) {
    while (this.next < until) {
      const S = PROGRAMME[this.i]; if (this.next < this.c.currentTime + 0.05) this.next = this.c.currentTime + 0.1;
      if (S.rest) { this.chord({ root: 2, tones: [2, 9] }, this.next, 0); this.next += S.rest * 2.6; this.#advance(); continue; }
      const T = TUNES[S.t], tune = (this.cache[S.t + S.p] ||= parseTune(T[S.p])), q = T.quaver; if (this.bar < 0) { this.next += -tune.notes[0].at * q; this.bar = 0; if (this.next > until + 2) return; }
      this.#playBar(S, tune, this.bar, this.next, q); const n = tune.chords.length, ease = this.bar % 4 === 3 ? 1.05 : 1; this.next += 6 * q * (this.bar === n - 1 ? 1.12 : ease); if (++this.bar >= n) { this.bar = 0; this.#advance(true); }
    }
  }
  #advance(joined) { this.i = (this.i + 1) % PROGRAMME.length; if (!joined || PROGRAMME[this.i].rest) this.bar = -1; }

  #playBar(S, tune, b, t0, q) {
    const n = tune.chords.length, ch = tune.chords[b], from = b === 0 ? -6 : b * 6, notes = tune.notes.filter((k) => k.at >= from && k.at < b * 6 + 6), R = () => (Math.random() - 0.5) * 0.014, solo = S.lead === 'harp', final = b === n - 1;
    // The pickup to the next section belongs to this bar
    const nx = final && PROGRAMME[(this.i + 1) % PROGRAMME.length], up = nx && !nx.rest ? parseTune(TUNES[nx.t][nx.p]).notes.filter((k) => k.at < 0) : [];
    const tuneNotes = [...(b === 0 && !this.joined ? notes : notes.filter((k) => k.at >= b * 6)), ...up.map((k) => ({ ...k, at: k.at + (b + 1) * 6 }))]; this.joined = up.length > 0 || (this.joined && !final);
    tuneNotes.forEach((k) => {
      const w = t0 + (k.at - b * 6) * q, len = k.len * q, beat = k.at % 6 === 0;
      if (solo) { const m = k.m - (k.m > 74 || !S.low ? 0 : 12) - (k.m > 80 ? 12 : 0), v = (beat ? 0.44 : 0.34) + R(); if (k.orn) this.pluck(m + (m % 12 === 9 || m % 12 === 4 ? 3 : 2), v * 0.45, w - 0.07); this.pluck(m, v, w + R()); if (beat && k.len > 2) this.pluck(m - 12, v * 0.5, w + 0.012); }
      else { const end = k.len >= 4 || (k.at + k.len) % 24 === 0; this.blow(k.m, w, len, { orn: k.orn, last: end, vel: beat ? 0.3 : 0.26 }); }
    });
    // Accompaniment: a bass string and a broken chord that leaves air around the tune
    const low = [], bass = 38 + ((ch.root - 2 + 12) % 12), rootLow = bass > 45 ? bass - 12 : bass; for (let m = rootLow + 7; m < 72; m++) if (ch.tones.includes(m % 12)) low.push(m);
    this.pluck(rootLow, 0.3, t0 + R()); if (rootLow < 40 || b % 4 === 0) this.pluck(rootLow + 12, 0.15, t0 + 0.02);
    const shapes = solo ? [[2, 1, 4, 2], [2, 0, 4, 2], [3, 1, 5, 2]] : [[1, 0, 2, 1, 3, 2, 4, 3, 5, 2], [1, 0, 2, 2, 3, 3, 4, 2, 5, 1], [2, 1, 3, 2, 4, 4, 5, 3]], sh = shapes[(b * 7 + this.i) % shapes.length];
    if (final) [0, 1, 2, 3].forEach((k) => this.pluck(low[k], 0.17, t0 + 0.05 + k * 0.075)); else for (let k = 0; k < sh.length; k += 2) this.pluck(low[Math.min(sh[k + 1], low.length - 1)], (solo ? 0.1 : 0.13) + R() * 2, t0 + sh[k] * q + R());
    const full = 0.75 + this.joy * 0.35; this.chord(ch, t0 - 0.12, (S.pad || 0) * 0.34 * full);
    if (S.drum && !final) { const v = 0.2 * S.drum * full; this.drum(t0, v); this.drum(t0 + 3 * q, v * 0.5, false); if (b % 2) this.drum(t0 + 5 * q, v * 0.32, false); }
  }
}
