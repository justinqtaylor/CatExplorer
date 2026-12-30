import { clamp, lerp, smooth } from '../../core/util.js';
import { hz } from '../../core/music.js';

/**
 * Music for the mountain: a far-off alphorn, a zither, a Hackbrett (hammered dulcimer), a small pump organ, an accordion
 * and a music box. All the tunes are original. Same notation as the farm's (letters are notes, lower case is an octave
 * higher, a number is the length in quavers, F and C are sharp unless marked =), plus z for a rest. One chord per bar.
 * Everything stays in D, G or B minor, so the little D major chimes of the game always fit on top.
 */
const TUNES = {
  laendler: {   // 3/4, D: a Laendler slowed down until it is nearly standing still
    beats: 6, quaver: 0.43,
    A: ['A2 FA d2 | f4 e2 | d2 B2 G2 | A4 z2 | c2 Ac e2 | g4 e2 | f2 d2 F2 | A4 z2 | A2 FA d2 | f4 a2 | g3f e2 | B4 z2 | c2 Bc e2 | G3F E2 | D4 z2 | z6', 'D D G D A A7 D D D D Em G A A7 D D'],
    B: ['g4 d2 | B3c d2 | f4 d2 | A4 z2 | e4 c2 | A3B c2 | d3e f2 | a4 z2 | b4 g2 | d3e g2 | f4 d2 | B4 z2 | e2 Be g2 | e2 c2 A2 | d4 z2 | z6', 'G G D D A A D D G G D Bm Em A7 D D'],
  },
  schneelicht: {   // 4/4, B minor: light on snow, for music box
    beats: 8, quaver: 0.42,
    A: ['f4 d2 B2 | d6 z2 | A2 d2 f2 a2 | e6 z2 | g4 e2 B2 | f4 d4 | B2 d2 g2 e2 | c4 z4 | f4 b4 | b2 ag d4 | e2 g2 b4 | a4 f2 z2 | g2 fe d4 | c2 e4 z2 | d3c B4 | z8', 'Bm G D A Em Bm G A Bm G Em F#m G A Bm Bm'],
  },
  jodel: {   // 4/4, G: after the slow Appenzell yodels, one voice leaping over held chords
    beats: 8, quaver: 0.5,
    A: ['D2 G2 B4 | d6 z2 | =c2 A2 F4 | G6 z2 | G2 B2 d4 | g4 e4 | d3c B4 | A6 z2 | G2 =c2 e4 | d2 B2 G4 | A2 =c2 F4 | G5 z3', 'G G D7 G G C G D C G D7 G'],
  },
};

/**
 * Alphorn calls as harmonic/seconds. A horn without holes can only play the natural harmonics of its length, so every
 * pitch is a whole multiple of HORN. Number 11, the "alphorn fa", falls halfway between C and C sharp.
 */
const HORN = hz(31), CALLS = {
  morgen: ['6/.6 8/.6 10/2.6', '11/.42 10/.42 9/.6 8/3', '8/.5 10/.5 12/2.8', '12/1 11/.4 10/.5 9/2.6', '6/.5 8/.5 9/.5 10/1.5 9/.4 8/3.4'],
  abend: ['8/.7 6/2.4', '8/.5 9/.5 10/.5 12/2.6', '10/.9 11/.4 12/.5 10/.5 8/2.8', '9/.8 10/.4 8/.5 6/3.4'],
  frei: ['8/.7 9/.35 10/.35 12/3.2'],   // the storm has passed
}, DUET = { 6: 5, 8: 6, 9: 6, 10: 8, 11: 9, 12: 10 };

/** The running order, about nine minutes. Two leads take turns, phrase by phrase. The second time round the leads and calls change places. */
const PROGRAMME = [
  { call: 'morgen' }, { t: 'laendler', p: 'A', lead: ['zither'], pad: 0.55 }, { t: 'laendler', p: 'A', lead: ['hack'], pad: 0.8 }, { t: 'laendler', p: 'B', lead: ['hack'], pad: 1, under: 1 }, { rest: 1.8 },
  { t: 'schneelicht', p: 'A', lead: ['box'], pad: 0.6 }, { t: 'schneelicht', p: 'A', lead: ['zither', 'box'], pad: 0.85 }, { rest: 1.8 },
  { call: 'abend' }, { t: 'jodel', p: 'A', lead: ['reed'], pad: 0.8 }, { t: 'jodel', p: 'A', lead: ['hack', 'reed'], pad: 0.9, under: 1, horn: 1 }, { rest: 1.8 },
  { t: 'laendler', p: 'B', lead: ['zither', 'hack'], pad: 0.7 }, { t: 'laendler', p: 'A', lead: ['box', 'hack'], pad: 1, under: 1 }, { rest: 1.8 },
];

/** Storm chords: low, open, B minor; the last holds a tritone. The fifth number is where the wind sings. */
const SQUALL = [[47, 54, 59, 62, 78], [43, 50, 57, 62, 74], [40, 47, 54, 59, 76], [40, 49, 55, 59, 71]];

const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, OCT = { zither: -12, hack: 0, box: 12, reed: 0 }, SWAP = { zither: 'box', hack: 'zither', box: 'hack', reed: 'reed' };
/** Where the zither puts its broken chord: [quaver, step up the chord]. Never bass-chord-chord. */
const SHAPES = { 6: [[[2, 0], [3, 1], [4, 2]], [[2, 1], [5, 2]], [[1, 0], [2, 1], [4, 3]], [[3, 1], [4, 2]]], 8: [[[2, 0], [3, 1], [5, 2]], [[2, 1], [4, 2], [6, 1]], [[1, 0], [2, 1], [4, 2], [6, 3]], [[3, 1], [6, 2]]] };

/** Notes as { m: MIDI number, at, len } in quavers from the start; chords as { root, tones }, both 0 to 11. */
export function parseTune([abc, chords]) {
  const notes = []; let at = 0;
  for (const [, nat, l, n] of abc.matchAll(/(=?)([A-Ga-gz])(\d*)/g)) { const up = l.toUpperCase(), len = +n || 1; if (l !== 'z') notes.push({ m: 60 + STEP[up] + (l === up ? 0 : 12) + (!nat && 'FC'.includes(up) ? 1 : 0), at, len }); at += len; }
  return { notes, chords: chords.split(' ').map((c) => { const [, l, sharp, minor, seven] = c.match(/(.)(#?)(m?)(7?)/), root = STEP[l] + (sharp ? 1 : 0); return { root, tones: [0, minor ? 3 : 4, 7, ...(seven ? [10] : [])].map((x) => (root + x) % 12) }; }) };
}
const parseCall = (s) => s.split(' ').map((k) => k.split('/').map(Number));

/** The two stringed instruments, with [low, high] values: how long the pulse is and where it lands (parts of the string), ring time, dulling, and the second string's share and detuning. */
const COURSE = { zither: { contact: 0.17, at: 0.23, ring: [6.5, 2.6], damp: [0.3, 0.06], pair: 0.25, off: 0.9995 }, hack: { contact: 0.15, at: 0.13, ring: [5, 2.4], damp: [0.3, 0.05], pair: 0.35, off: 0.9991 } };

/**
 * One course of a zither or a Hackbrett: a soft pulse (a thumb, or a leather hammer) circulating in a slowly dulling loop,
 * with a second string a hair out of tune beside it. The loop is a whole number of samples long, which keeps it clean and
 * quick; the pitch it really has comes back as `f`, to be corrected in play.
 */
export function stringCourse(rate, want, secs, { contact, at, ring, damp: dull, pair, off }) {
  const x = clamp((want - 80) / 900) ** 0.6, d = lerp(...dull, x), damp = (1 - Math.sqrt(1 - 4 * Math.min(0.24, d * (1 - d) * (rate / 44100) ** 2))) / 2, P = Math.round(rate / want - damp), f = rate / (P + damp), n = Math.floor(rate * secs), y = new Float32Array(n), out = new Float32Array(n);
  const w = P * contact, hit = Math.max(2, Math.round(P * at)), g = 10 ** (-3 / (f * lerp(...ring, x))), a = g * (1 - damp), b = g * damp, tap = (i) => (i > 0 && i < w ? Math.sin((Math.PI * i) / w) ** 2 : 0), start = Math.ceil(w + hit);
  for (let i = 0; i < start; i++) y[i] = tap(i) - tap(i - hit);
  for (let i = P + 1; i < n; i++) y[i] += a * y[i - P] + b * y[i - P - 1];
  let peak = 1e-6; for (let i = 0; i < n; i++) { const p = i * off, k = Math.floor(p), v = y[i] * (1 - pair) + (y[k] + (y[k + 1] - y[k]) * (p - k)) * pair; out[i] = v; if (v > peak) peak = v; else if (-v > peak) peak = -v; }
  const end = rate * 0.4; for (let i = 0; i < n; i++) out[i] *= Math.min(1, (n - i) / end) / peak; return { y: out, f };
}

/** Same interface as the farm's Music, plus `storm` (0 to 1). Every note is booked with its own ending, so nothing can hang. */
export class AlpineMusic {
  constructor(ctx, out, reverb, noise) {
    this.c = ctx; this.noise = noise; this.joy = 0; this.storm = 0; this.s = -1; this.i = 0; this.bar = 0; this.round = 0; this.glow = 0; this.squalls = -1; this.next = ctx.currentTime + 1.2;
    this.strings = new Map(); this.reeds = new Map(); this.parsed = {}; this.upper = [57, 62, 66]; this.clock = this.built = ctx.currentTime;
    // Everything passes one pair of filters, which the storm closes
    this.dry = this.#filter('lowpass', 11000, 0.5, out); this.wet = this.#filter('lowpass', 8000, 0.5, reverb);
    const bus = (gain, wet) => { const g = this.#gain(gain, this.dry); g.connect(this.#gain(wet, this.wet)); return g; }, lanes = (to, at) => at.map((p) => { const n = ctx.createStereoPanner(); n.pan.value = p; n.connect(to); return n; });
    this.zither = lanes(this.#filter('peaking', 240, 1, this.#filter('peaking', 1900, 0.8, bus(0.76, 0.75), 2.5), 2), [-0.3, 0.05, 0.35]);
    this.hack = lanes((this.sparkle = this.#filter('highshelf', 2200, 0.7, this.#filter('peaking', 420, 1, bus(0.95, 0.9), 3), -5)), [-0.2, 0.1, 0.35]); this.box = lanes(bus(0.5, 1.3), [-0.35, 0, 0.3]);
    this.bellows = this.#filter('lowpass', 800, 0.4, bus(0.5, 0.8)); this.reed = this.#filter('lowpass', 1500, 0.4, bus(0.5, 1)); this.wire = bus(0.5, 1.2);
    // The horn is mostly echo: a little direct sound to keep every note present, and one answer from the far side of the valley
    this.far = this.#filter('lowpass', 950, 0.4, bus(0.24, 0)); const near = this.#gain(0.6, this.wet), d = ctx.createDelay(2); d.delayTime.value = 1.3; this.far.connect(near); this.far.connect(d); d.connect(this.#filter('lowpass', 700, 0.4, this.#gain(0.28, this.wet)));
    const wave = (a) => ctx.createPeriodicWave(new Float32Array(a.length + 1), new Float32Array([0, ...a])); this.hornWave = wave([1, 0.6, 0.4, 0.22, 0.12, 0.07, 0.04, 0.02]); this.reedWave = wave([1, 0.5, 0.42, 0.24, 0.2, 0.12, 0.1, 0.06, 0.05, 0.03]);
    this.todo = []; for (let m = 36; m <= 84; m += 3) { if (m < 81) this.todo.push(['zither', m]); if (m > 57) this.todo.push(['hack', m]); }
  }

  #gain(v, to) { const g = this.c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
  #filter(type, f, q, to, db = 0) { const b = this.c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = db; b.connect(to); return b; }

  /** One buffer serves three neighbouring notes; the low ones, which have no high treble, are made at half the rate. Built one at a time ahead of need, or on the spot if a note cannot wait. */
  #buffer(kind, m) {
    const k = Math.round(m / 3) * 3, id = kind + k; let s = this.strings.get(id);
    if (!s) { const r = this.c.sampleRate / (k < 66 ? 2 : 1), { y, f } = stringCourse(r, hz(k), clamp(4.4 - (k - 40) * 0.05, 2.4, 4.4), COURSE[kind]), b = this.c.createBuffer(1, y.length, r); b.copyToChannel(y, 0); this.strings.set(id, (s = { b, f })); }
    return s;
  }
  string(kind, m, vel, when) { const { b, f } = this.#buffer(kind, m), s = this.c.createBufferSource(); s.buffer = b; s.playbackRate.value = hz(m) / f; s.connect(this.#gain(vel, this[kind][m < 57 ? 0 : m < 69 ? 1 : 2])); s.start(Math.max(0, when)); }

  /** A steel tooth of a music box: a pure note, and a tiny bright tick as it lets go of the pin. */
  tine(m, vel, when) {
    for (const [k, g, tc] of [[1, 1, 0.55], [2.003, 0.1, 0.25], [6.27, 0.07, 0.03]]) { const o = this.c.createOscillator(), e = this.#gain(0, this.box[m % 3]); o.frequency.value = hz(m) * k; e.gain.setValueAtTime(0, when); e.gain.linearRampToValueAtTime(vel * g, when + 0.004); e.gain.setTargetAtTime(0, when + 0.004, tc); o.connect(e); o.start(when); o.stop(when + tc * 9); }
  }

  #pair(m, cents, to, when) { return [-cents, cents].map((d) => { const o = this.c.createOscillator(); o.setPeriodicWave(this.reedWave); o.frequency.value = hz(m); o.detune.value = d; o.connect(to); o.start(when); return o; }); }
  /** Accordion: two reeds a little apart, leaning into long notes. */
  squeeze(m, vel, when, len, last) {
    const e = this.#gain(0, this.reed), g = e.gain, end = when + len; g.setValueAtTime(0, when); g.setTargetAtTime(vel * 0.8, when, 0.05); if (len > 0.9) { g.setTargetAtTime(vel, when + len * 0.25, 0.25); g.setTargetAtTime(vel * 0.7, when + len * 0.6, 0.3); } g.setTargetAtTime(0, end - 0.02, last ? 0.22 : 0.05);
    this.#pair(m, 3.5, e, when).forEach((o) => o.stop(end + (last ? 2 : 0.5)));
  }
  /** Pump organ. Notes shared with the last chord are held over; each is booked to fade at `end` unless the next chord keeps it. */
  organ(notes, when, end, level) {
    notes.forEach((m, i) => {
      let v = this.reeds.get(m); const l = level * (i ? 0.06 : 0.056);
      if (v && v.end > when && v.end > this.c.currentTime + 0.02) v.g.gain.cancelScheduledValues(v.end); else { v = { g: this.#gain(0, this.bellows) }; v.g.gain.setValueAtTime(0, when); v.o = this.#pair(m, 2.5, v.g, when); this.reeds.set(m, v); }
      v.end = end + 0.15; v.g.gain.setTargetAtTime(l, when, 0.42); v.g.gain.setTargetAtTime(0, v.end, 0.32); v.o.forEach((o) => o.stop(v.end + 4));
    });
  }

  /** A distant alphorn, slurring from one harmonic to the next. Returns the length of the call. */
  horn(call, when, vel, to = this.far) {
    // Two oscillators a hair apart: a single steady tone would vanish wherever the reverb happens to have a dip
    const e = this.#gain(0, to), g = e.gain, l = this.c.createOscillator(), sway = this.#gain(0), pair = [-3, 3].map((d) => { const o = this.c.createOscillator(); o.setPeriodicWave(this.hornWave); o.detune.value = d; o.connect(e); sway.connect(o.detune); return o; }), pitch = (n, at, tc) => pair.forEach((o) => (tc ? o.frequency.setTargetAtTime(HORN * n, at, tc) : o.frequency.setValueAtTime(HORN * n, at)));
    let t = when; l.frequency.value = 4.4; l.connect(sway); pitch(call[0][0] * 0.985, when); g.setValueAtTime(0, when);
    call.forEach(([n, d], i) => { const v = vel * (n > 10 ? 0.42 : 0.5); pitch(n, t, i ? 0.014 : 0.03); if (i) g.setTargetAtTime(v * 0.7, t - 0.04, 0.02); g.setTargetAtTime(v, i ? t + 0.02 : t, i ? 0.06 : 0.1); if (d > 1.3) { g.setTargetAtTime(v * 0.65, t + d * 0.5, d * 0.25); sway.gain.setTargetAtTime(4, t + 0.6, 0.4); sway.gain.setTargetAtTime(0, t + d - 0.1, 0.05); } t += d; });
    g.setTargetAtTime(0, t, 0.16); for (const x of [...pair, l]) { x.start(when); x.stop(t + 1.6); } return t - when;
  }
  /** Wind singing in a wire: noise squeezed to a single note. */
  sing(m, vel, when, len) {
    const s = this.c.createBufferSource(), e = this.#gain(0, this.wire); s.buffer = this.noise; s.loop = true; s.connect(this.#filter('bandpass', hz(m), 60, this.#filter('bandpass', hz(m), 30, e)));
    e.gain.setValueAtTime(0, when); e.gain.setTargetAtTime(vel, when, len * 0.22); e.gain.setTargetAtTime(0, when + len * 0.55, len * 0.18); s.start(when, Math.random()); s.stop(when + len * 2);
  }

  /** Follow joy and storm. The storm is taken slowly, so even a sudden change cannot make the level jump. */
  #mood(now) {
    const dt = clamp(now - this.clock, 0, 0.5) / 5; this.clock = now; this.s = this.s < 0 ? this.storm : this.s + clamp(this.storm - this.s, -dt, dt);
    const s = this.s, j = clamp(this.joy) * (1 - s), key = Math.round(s * 60) * 100 + Math.round(j * 40); if (key === this.key) return; this.key = key; const to = (p, v) => p.setTargetAtTime(v, now, 0.4);
    to(this.dry.frequency, 11000 * 0.14 ** s); to(this.wet.frequency, 8000 * 0.16 ** s); to(this.bellows.frequency, lerp(lerp(750, 1400, j), 480, s)); to(this.reed.frequency, lerp(1400, 2400, j)); to(this.sparkle.gain, lerp(-6, 0, j));
  }

  /** Queue whole bars until `until`. Call often; each call does very little. */
  schedule(until) {
    const now = this.c.currentTime; this.#mood(now); if (this.todo.length && now > this.built + 0.1) { this.built = now; this.#buffer(...this.todo.shift()); }
    while (this.next < until) {
      if (this.next < now + 0.05) this.next = now + 0.1;
      // The storm interrupts at a bar line and lets go again a little before it is over
      if (this.s > (this.squalls < 0 ? 0.6 : 0.5)) { this.#squall(++this.squalls); continue; }
      if (this.squalls >= 0) { this.#clearing(); continue; }
      const S = PROGRAMME[this.i], q = S.t && TUNES[S.t].quaver;
      if (S.rest) { this.next += S.rest; this.#advance(); }
      else if (S.call) { const [a, b] = ['morgen', 'abend'], list = CALLS[this.round % 2 ? (S.call === a ? b : a) : S.call]; this.#call(list[this.bar], this.bar); if (++this.bar >= list.length) this.#advance(); }
      // Phrases end in a breath, half-way points and endings in a longer one
      else { const T = TUNES[S.t], tune = (this.parsed[S.t + S.p] ||= parseTune(T[S.p])), n = tune.chords.length, b = this.bar, len = T.beats * q * (b === n - 1 ? 1.5 : b % 8 === 7 ? 1.42 : b % 4 === 3 ? 1.12 : 1) * (1 + this.s * 0.12); this.#playBar(S, T.beats, tune, b, this.next, q, len); this.next += len; if (++this.bar >= n) this.#advance(); }
    }
  }
  #advance() { this.bar = 0; if (++this.i >= PROGRAMME.length) { this.i = 0; this.round++; } }

  /** One horn call over an open fifth, then room for the echo. */
  #call(text, b) {
    const t = this.next, call = parseCall(text), k = 1 - this.s * 0.7, len = this.horn(call, t + 0.5, 0.38 * k), two = smooth(0.35, 0.7, this.joy) * k; if (two && b % 2) this.horn(call.map(([n, d]) => [DUET[n], d]), t + 0.53, 0.22 * two);
    const gap = 3.4 + (b % 2) * 1.2, end = t + 0.5 + len + gap; this.organ([43, 50, ...(b % 2 ? [55] : [])], t, end, 0.55 * k);
    // A few zither notes fall into the gap
    [43, 50, 57, 62].slice(0, b % 2 ? 4 : 2).forEach((m, i) => this.string('zither', m, 0.17 * k, t + 0.9 + len + i * 0.42)); this.next = end;
  }

  #squall(k) {
    const t = this.next, len = 5.4, ch = SQUALL[k % 4], v = 1 - smooth(0, 1, this.s) * 0.25; this.organ(ch.slice(0, 4), t, t + len, 0.62 * v);
    this.string('zither', ch[0], 0.2 * v, t + 0.05); if (k % 2) this.string('zither', ch[2], 0.11 * v, t + 2.5); else if (k) this.tine(ch[3] + 12, 0.035, t + 3.1);
    this.sing(ch[4], 2.6 * v, t + 0.4, len * 0.9); if (k % 4 === 1) this.horn([[6, 1.3], [7, 1], [6, 2]], t + 0.9, 0.1); this.next += len;   // a lost horn, on the flat seventh harmonic
  }
  /** The sun comes back: the horn calls over a warm chord, then the interrupted strain starts again with everybody in. */
  #clearing() {
    this.squalls = -1; this.glow = 1; while (!PROGRAMME[this.i].t) this.#advance(); this.bar = 0; const t = this.next, k = 1 - this.s * 0.6, len = this.horn(parseCall(CALLS.frei[0]), t + 0.6, 0.34 * k);
    this.organ([43, 50, 55, 62], t, t + len + 1.6, 0.85 * k); [43, 50, 55, 62, 67].forEach((m, i) => this.string('zither', m, 0.17 * k, t + i * 0.16)); this.next = t + len + 1.6;
  }

  /** Bass root and three upper notes, moving as little as possible from the last chord. */
  #voicing({ root, tones }) {
    const pcs = tones.length > 3 ? [tones[0], tones[1], tones[3]] : tones, spots = pcs.map((p) => [54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67].filter((m) => m % 12 === p)); let best = this.upper, bd = 1e9;
    for (const a of spots[0]) for (const b of spots[1]) for (const c of spots[2]) { const v = [a, b, c].sort((x, y) => x - y), d = v.reduce((s, m, i) => s + Math.abs(m - this.upper[i]), 0); if (d < bd) { bd = d; best = v; } }
    this.upper = best; return [38 + ((root + 10) % 12), ...best];
  }

  #playBar(S, n, tune, b, t0, q, bar) {
    const j = this.joy, s = this.s, ch = tune.chords[b], notes = tune.notes.filter((k) => k.at >= b * n && k.at < b * n + n), last = b === tune.chords.length - 1, breath = b % 4 === 3, L = S.lead, who = L[1] ? L[((b >> 2) + this.round) % 2] : this.round % 2 ? SWAP[L[0]] : L[0], R = (x = 0.012) => (Math.random() - 0.5) * x;
    const glow = this.glow; this.glow = Math.max(0, glow - 1 / 16); const quiet = 1 - s * 0.6, second = S.under || glow ? Math.max(glow, smooth(0.1, 0.45, j)) : smooth(0.45, 0.8, j) * 0.7, shine = smooth(0.4, 0.8, j) * (1 - s);
    for (const k of notes) {
      const beat = k.at % n === 0; if (s > 0.2 && !beat && (s > 0.4 || k.len < 2)) continue;   // the storm takes the small notes first
      const w = t0 + (k.at - b * n) * q + R(), len = k.len * q, m = k.m + OCT[who], v = (beat ? 1 : 0.8) * quiet, end = !notes.some((x) => x.at > k.at) && breath;
      if (who === 'reed') this.squeeze(m, 0.145 * v, w, len, end); else if (who === 'box') this.tine(m, 0.25 * v, w); else this.string(who, m, (who === 'hack' ? 0.33 : 0.32) * v, w);
      // A second voice below, always on a note of the chord, and later a glint of music box on the long notes
      if (second * (1 - s) > 0.05 && k.len > 1 && who !== 'zither') { let u = m - 3; while (!ch.tones.includes(u % 12)) u--; const x = v * second * (1 - s); if (who === 'reed') this.squeeze(u, 0.08 * x, w, len, end); else this.string('hack', who === 'box' ? u - 12 : u, 0.15 * x, w + 0.02); }
      if (shine && who !== 'box' && k.len > 2) this.tine(k.m + 12, 0.06 * shine * v, w + q);
    }
    // Zither: a low string, then a broken chord with air in it
    const [bass, ...up] = this.#voicing(ch), low = [bass + 12, ...up].sort((x, y) => x - y), shape = SHAPES[n][(b * 3 + this.i + this.round) % 4]; this.string('zither', bass, 0.19 * quiet, t0 + R());
    if (last) [...up, up[0] + 12].forEach((m, i) => this.string('zither', m, 0.12 * quiet, t0 + 0.1 + i * 0.11)); else shape.slice(0, breath || who === 'zither' || s > 0.3 ? 1 : 2 + Math.round(j * 2)).forEach(([at, k]) => this.string('zither', low[Math.min(k, 3)], (0.115 + R(0.02)) * quiet, t0 + at * q + R()));
    this.organ([bass, ...up], t0 - 0.05, t0 + (last || b % 8 === 7 ? bar * 0.72 : bar), S.pad * lerp(0.8, 1.05, j) * (1 + glow * 0.3) * (1 - s * 0.35));
    if (S.horn && breath && j > 0.25 && s < 0.2) this.horn(ch.root === 7 ? [[10, 0.8], [8, 1.8]] : [[9, 0.8], [6, 1.8]], t0 + 2 * q, 0.26 * smooth(0.25, 0.6, j));
  }
}
