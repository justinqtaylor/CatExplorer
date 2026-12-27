import { clamp } from '../../core/util.js';
import { hz } from '../../core/music.js';
import { parseTune, stringCourse } from '../alps/music.js';

/**
 * Music for the market: a cimbalom (țambal), a pan flute (nai), low strings that hold a fifth, and small bells. The tunes are new.
 * They borrow the ways of old Romanian carols: few notes close together, a minor that brightens on its way up, short lines, and a refrain that comes back.
 * Notation as in alps/music.js. Everything stays within the notes of D major, so that the glass balls and the chimes of the game fit on top.
 */
const TUNES = {
  ninge: { beats: 6, quaver: 0.4, A: ['E2 E2 G2 | A3G F2 | G2 A2 B2 | A4 z2 | B2 B2 d2 | c3B A2 | G2 F2 G2 | E4 z2', 'Em D G D Bm A D Em'], B: ['B2 e2 e2 | d3c B2 | c2 d2 B2 | A4 z2 | G2 A2 B2 | A3G F2 | G2 F2 D2 | E4 z2', 'Em Bm A D G D Bm Em'] },
  poarta: { beats: 8, quaver: 0.36, A: ['B2 B2 c2 d2 | c2 B2 A4 | B2 d2 e2 d2 | c3B B2 z2 | F2 F2 G2 A2 | B2 A2 G4 | F2 A2 G2 E2 | F3E D2 z2', 'Bm F#m G Bm D G Em D'], B: ['d4 c2 B2 | A2 B2 c4 | d4 c2 A2 | B6 z2', 'G D F#m Bm'] },
  acasa: { beats: 6, quaver: 0.44, A: ['D2 F2 A2 | B4 A2 | F2 A2 G2 | F4 z2 | E2 G2 B2 | A4 F2 | G2 F2 E2 | D4 z2', 'D G D Bm Em D A D'], B: ['A2 d2 d2 | c4 B2 | A2 B2 G2 | A4 z2 | B2 d2 c2 | B4 A2 | G2 E2 F2 | D4 z2', 'D A G D G Em A D'] }
};
const PLAN = [['ninge', 'A', 'nai', 0.7], ['ninge', 'A', 'str', 0.9], ['ninge', 'B', 'nai', 1], 5, ['acasa', 'A', 'str', 0.6], ['acasa', 'B', 'nai', 0.9], ['acasa', 'A', 'str', 1], 7, ['poarta', 'A', 'str', 0.7], ['poarta', 'B', 'nai', 1], ['poarta', 'A', 'nai', 0.9], ['poarta', 'B', 'str', 1], 8];
const RUN = { 6: [[0, 0], [1, 2], [2, 1], [3, 3], [4, 2], [5, 1]], 8: [[0, 0], [1, 2], [2, 3], [3, 1], [4, 0], [5, 2], [6, 3], [7, 1]] };

export class MarketMusic {
  constructor(ctx, out, reverb, noise) {
    this.c = ctx; this.noise = noise; this.joy = 0; this.storm = 0; this.i = -1; this.bar = 0; this.next = ctx.currentTime + 1.4; this.quiet = false; /* while somebody at a stall is singing */ this.strings = new Map(); this.parsed = {}; const bus = (g, w) => { const a = this.#gain(g, out); a.connect(this.#gain(w, reverb)); return a; }; this.str = bus(0.62, 0.9); this.nai = bus(0.34, 1.3); this.low = this.#filter('lowpass', 520, 0.4, bus(0.5, 0.7)); this.bells = bus(0.30, 1.3); this.todo = []; for (let m = 45; m <= 84; m += 3) this.todo.push(m);
    this.wave = ctx.createPeriodicWave(new Float32Array(7), new Float32Array([0, 1, 0.04, 0.16, 0.02, 0.05, 0.01]));
  }
  #gain(v, to) { const g = this.c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
  #filter(type, f, q, to) { const b = this.c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; }
  #buffer(m) { const k = Math.round(m / 3) * 3; let s = this.strings.get(k); if (!s) { const r = this.c.sampleRate / (k < 66 ? 2 : 1), { y, f } = stringCourse(r, hz(k), clamp(4.2 - (k - 40) * 0.05, 2.2, 4.2), { contact: 0.12, at: 0.11, ring: [4.6, 2.2], damp: [0.28, 0.05], pair: 0.42, off: 0.9988 }), b = this.c.createBuffer(1, y.length, r); b.copyToChannel(y, 0); this.strings.set(k, (s = { b, f })); } return s; }
  /** One stroke on the cimbalom */
  hit(m, v, when) { const { b, f } = this.#buffer(m), s = this.c.createBufferSource(); s.buffer = b; s.playbackRate.value = hz(m) / f; s.connect(this.#gain(v, this.str)); s.start(Math.max(0, when)); }
  /** The pan flute: a breath first, then the note, which slides up into place and trembles when it is held */
  blow(m, v, when, len) {
    const c = this.c, f = hz(m), o = c.createOscillator(), g = this.#gain(0, this.nai), l = c.createOscillator(), d = this.#gain(0, o.detune), n = c.createBufferSource(), nf = c.createBiquadFilter(), ng = this.#gain(0, this.nai), end = when + len; o.setPeriodicWave(this.wave); o.frequency.setValueAtTime(f * 0.972, when); o.frequency.setTargetAtTime(f, when, 0.035); g.gain.setValueAtTime(0, when); g.gain.setTargetAtTime(v, when, 0.045); g.gain.setTargetAtTime(v * 0.72, when + 0.18, 0.25); g.gain.setTargetAtTime(0, end - 0.05, 0.07); o.connect(g); l.frequency.value = 4.8; l.connect(d); d.gain.setValueAtTime(0, when); if (len > 0.6) d.gain.setTargetAtTime(13, when + 0.35, 0.25);
    n.buffer = this.noise; n.loop = true; nf.type = 'bandpass'; nf.frequency.value = f * 2; nf.Q.value = 3; ng.gain.setValueAtTime(0, when); ng.gain.setTargetAtTime(v * 0.8, when, 0.012); ng.gain.setTargetAtTime(v * 0.14, when + 0.06, 0.05); ng.gain.setTargetAtTime(0, end - 0.05, 0.06); n.connect(nf); nf.connect(ng); for (const x of [o, l]) { x.start(when); x.stop(end + 0.6); } n.start(when, Math.random()); n.stop(end + 0.6);
  }
  /** Low strings: root and fifth, for one bar */
  hold(root, v, when, len) { const m = 38 + ((root + 12 - 2) % 12); for (const [k, g] of [[m, 1], [m + 7, 0.6], [m + 12, 0.35]]) for (const t of [-4, 4]) { const o = this.c.createOscillator(), e = this.#gain(0, this.low); o.type = 'sawtooth'; o.frequency.value = hz(k); o.detune.value = t; e.gain.setValueAtTime(0, when); e.gain.setTargetAtTime(0.05 * v * g, when, 0.3); e.gain.setTargetAtTime(0, when + len - 0.15, 0.28); o.connect(e); o.start(when); o.stop(when + len + 1.6); } }
  ding(m, v, when) { for (const [k, g, t] of [[1, 1, 0.7], [2.76, 0.28, 0.25], [5.4, 0.1, 0.08]]) { const o = this.c.createOscillator(), e = this.#gain(0, this.bells); o.frequency.value = hz(m) * k; e.gain.setValueAtTime(0, when); e.gain.linearRampToValueAtTime(v * g, when + 0.003); e.gain.setTargetAtTime(0, when + 0.003, t); o.connect(e); o.start(when); o.stop(when + t * 7); } }
  /** Books everything that begins before `until` */
  schedule(until) {
    if (this.todo.length) this.#buffer(this.todo.shift());
    while (this.next < until) {
      const P = PLAN[this.i]; if (P === undefined) { this.i = 0; this.bar = 0; continue; } if (typeof P === 'number') { this.next += P; this.i++; continue; }
      const [name, part, lead, level] = P, T = TUNES[name], S = (this.parsed[name + part] ||= parseTune(T[part])), q = T.quaver, n = this.bar, t0 = this.next, ch = S.chords[n], len = T.beats * q, from = n * T.beats, full = level * (0.75 + 0.35 * this.joy) * (this.quiet ? 0.3 : 1), human = () => (Math.random() - 0.5) * 0.014;
      for (const k of S.notes) if (k.at >= from && k.at < from + T.beats) { const w = t0 + (k.at - from) * q + human(), v = k.at === from ? 1 : 0.8; if (lead === 'nai') this.blow(k.m + 12, 0.42 * v * full, w, k.len * q * 0.96); else { this.hit(k.m + 12, 0.64 * v * full, w); if (k.len > 2) for (let j = 1; j < k.len * 2 - 1; j++) this.hit(k.m + 12, 0.2 * full * (1 - j / (k.len * 2.4)), w + j * q * 0.5 + human()); if (this.joy > 0.55) this.ding(k.m + 24, 0.05 * v, w); } }
      const tones = ch.tones.map((x) => 50 + ((x + 12 - 2) % 12)).sort((a, b) => a - b), bed = [...tones, tones[0] + 12]; for (const [at, j] of RUN[T.beats]) if (at === 0 || Math.random() < (lead === 'nai' ? 0.88 : 0.5) + this.joy * 0.1) this.hit(bed[j], (at === 0 ? 0.21 : 0.13) * full, t0 + at * q + human()); this.hold(ch.root, full, t0, len); if (this.joy > 0.3 || n % 4 === 0) this.ding(n % 2 ? 90 : 86, 0.022, t0);
      this.next += len * (n === S.chords.length - 1 ? 1.06 : 1); if (++this.bar >= S.chords.length) { this.bar = 0; this.i++; }
    }
  }
}
