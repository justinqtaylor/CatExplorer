import { clamp, lerp } from '../../core/util.js';
import { hz, pluckedString } from '../../core/music.js';

/**
 * Music in the manner of the island's own, which is called ripsaw: a small concertina, a box guitar, a goatskin drum played with the hands, and a
 * carpenter's saw that is scraped with a screwdriver. Slow and warm, for an afternoon in the shade. The tunes are original. Letters are notes, lower
 * case is an octave higher, a number is the length in quavers, z is a rest, = makes a note natural, and F and C are sharp by default. One chord per
 * bar, eight quavers in a bar, and most bars go three, three, two.
 */
const TUNES = {
  kerb: { quaver: 0.335, swing: 0.05,
    A: ['f3 e3 d2 | A3 d3 f2 | g3 f3 d2 | e6 z2 | f3 e3 d2 | B3 d3 g2 | f2 e2 c2 e2 | d6 z2', 'D D G A D G A D'],
    B: ['a3 g3 f2 | e3 f3 g2 | f3 d3 A2 | d6 z2 | b3 a3 g2 | f3 e3 d2 | e2 f2 e2 c2 | d6 z2', 'A A D D G D A D'] },
  ponds: { quaver: 0.40, swing: 0.03,
    A: ['d2 g3 a b2 | a3 g3 e2 | g3 e3 d2 | B6 z2 | =c2 e3 g a2 | g3 e3 d2 | B3 A3 d2 | G6 z2', 'G C G Em C G D G'],
    B: ['b3 b3 a2 | g3 a3 b2 | a3 g3 e2 | d6 z2 | =c3 e3 g2 | b3 a3 g2 | a2 b2 a2 f2 | g6 z2', 'G Em C G C G D G'] },
  lateShade: { quaver: 0.365, swing: 0.06,
    A: ['d2 f3 f3 | e3 d3 B2 | d2 f3 a3 | b6 z2 | a2 f3 f3 | e3 d3 e2 | f2 e3 c3 | d6 z2', 'D G D G D G A D'],
    B: ['b3 a3 f2 | a3 f3 d2 | e3 f3 g2 | f6 z2 | b3 a3 g2 | a3 f3 d2 | e3 d3 c2 | d6 z2', 'Bm D A D G D A D'] },
};
/** The running order, with a breath between two tunes: there is always some music. */
const PROGRAMME = [
  { t: 'kerb', p: 'A', lead: 'guitar' }, { t: 'kerb', p: 'A', lead: 'reed', saw: 0.6, drum: 0.6 }, { t: 'kerb', p: 'B', lead: 'reed', two: 1, saw: 1, drum: 1 }, { t: 'kerb', p: 'A', lead: 'reed', two: 1, saw: 0.8, drum: 0.8 }, { rest: 1.8 },
  { t: 'ponds', p: 'A', lead: 'reed' }, { t: 'ponds', p: 'B', lead: 'reed', two: 1, drum: 0.6 }, { t: 'ponds', p: 'A', lead: 'guitar', saw: 0.5, drum: 0.6 }, { rest: 1.8 },
  { t: 'lateShade', p: 'A', lead: 'guitar', drum: 0.6 }, { t: 'lateShade', p: 'A', lead: 'reed', saw: 0.7, drum: 0.8 }, { t: 'lateShade', p: 'B', lead: 'reed', two: 1, saw: 1, drum: 0.9 }, { t: 'lateShade', p: 'A', lead: 'reed', two: 1, saw: 0.5, drum: 0.6 }, { rest: 1.8 },
];
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** How long a quaver of each tune is, in seconds. */
export const QUAVER = Object.fromEntries(Object.entries(TUNES).map(([k, t]) => [k, t.quaver]));
/** What the scraping hand does in a bar: [quaver, which stroke, how strong]. */
const SAW = [[[0, 0, 0.8], [1, 1, 0.45], [1.5, 1, 0.6], [2, 0, 1], [3, 1, 0.5], [4, 0, 0.8], [5, 1, 0.45], [5.5, 1, 0.6], [6, 0, 1], [7, 1, 0.5]], [[0, 0, 0.8], [1.5, 1, 0.6], [2, 2, 1], [4, 0, 0.8], [5, 1, 0.45], [5.5, 1, 0.6], [6, 2, 1]]];
/** And the drum: 0 is the flat hand in the middle, 1 the fingers at the edge. */
const DRUM = [[[0, 0, 1], [3, 1, 0.55], [4, 0, 0.7], [6, 1, 0.75], [7, 1, 0.4]], [[0, 0, 1], [3, 0, 0.55], [4, 1, 0.5], [6, 1, 0.8]]];

function parse([abc, chords]) {
  const notes = []; let at = 0; for (const [, nat, l, n] of abc.matchAll(/(=?)([A-Ga-gz])(\d*)/g)) { const up = l.toUpperCase(), len = +n || 1; if (l !== 'z') notes.push({ m: 60 + STEP[up] + (l === up ? 0 : 12) + (!nat && 'FC'.includes(up) ? 1 : 0), at, len }); at += len; }
  return { notes, chords: chords.split(' ').map((c) => { const root = STEP[c[0]]; return { root, tones: [0, c[1] === 'm' ? 3 : 4, 7].map((x) => (root + x) % 12) }; }) };
}

/** Same interface as the farm's Music. Plays through any audio context, so tests can render it to a buffer. */
export class BeachMusic {
  constructor(ctx, out, reverb, noise) {
    this.c = ctx; this.noise = noise; this.joy = 0; this.storm = 0; this.i = 0; this.bar = 0; this.busy = 0; this.bars = []; this.next = ctx.currentTime + 1.4; this.strings = new Map(); this.tunes = {}; this.scrapes = []; this.built = ctx.currentTime;
    const bus = (gain, wet) => { const g = this.#gain(gain, out); g.connect(this.#gain(wet, reverb)); return g; }, eq = (f, db, to, q = 0.9, type = 'peaking') => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.gain.value = db; b.Q.value = q; b.connect(to); return b; };
    // A guitar made from a box: less at the bottom, a bump in the middle
    this.guitar = eq(110, -4, eq(430, 4, eq(2600, -4, bus(0.74, 0.35))), 0.7, 'lowshelf'); this.saw = eq(1500, 0, eq(6800, -5, bus(0.42, 0.22), 0.7, 'highshelf'), 0.6, 'highpass'); this.drum = eq(900, 0, bus(0.52, 0.30), 0.5, 'lowpass'); this.edge = eq(1300, 0, bus(0.27, 0.35), 0.7, 'bandpass');
    // The concertina: two reeds to a note, a hair apart, behind a small wooden box
    const box = eq(240, 0, eq(1150, 3, eq(2500, 0, bus(0.18, 0.55), 0.5, 'lowpass')), 0.6, 'highpass'), n = 14, im = new Float32Array(n); for (let k = 1; k < n; k++) im[k] = (k % 2 ? 1 : 0.62) / k ** 1.05; const wave = ctx.createPeriodicWave(new Float32Array(n), im);
    this.reeds = [0, 1].map((v) => { const p = ctx.createStereoPanner(); p.pan.value = v ? 0.22 : -0.12; p.connect(box); const env = this.#gain(0, p), f = [-4, 5].map((d) => { const o = ctx.createOscillator(); o.setPeriodicWave(wave); o.detune.value = d; o.frequency.value = 440; o.connect(env); o.start(); return o.frequency; }); return { env: env.gain, f }; });
    this.todo = []; for (let m = 38; m <= 84; m++) if ([0, 1, 2, 4, 6, 7, 9, 11].includes(m % 12)) this.todo.push(m);
  }
  #gain(v, to) { const g = this.c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
  #string(m) { let b = this.strings.get(m); if (!b) { const y = pluckedString(this.c.sampleRate, hz(m), clamp(3.4 - (m - 40) * 0.045, 1.4, 3.4), true); b = this.c.createBuffer(1, y.length, this.c.sampleRate); b.copyToChannel(y, 0); this.strings.set(m, b); } return b; }
  pluck(m, vel, when, off) { const s = this.c.createBufferSource(), g = this.#gain(vel), p = this.c.createStereoPanner(), f = this.c.createBiquadFilter(); s.buffer = this.#string(m); p.pan.value = clamp((m - 60) / 60, -0.3, 0.3); f.type = 'lowpass'; f.frequency.value = 1000 + vel * 6200; if (off) { g.gain.setValueAtTime(vel, when); g.gain.setTargetAtTime(0, when + off, 0.045); } s.connect(f).connect(g).connect(p).connect(this.guitar); s.start(Math.max(0, when)); if (off) s.stop(when + off + 0.4); }
  /** One note on the concertina. The bellows swell a little on the long ones. */
  reed(v, m, when, len, vel) { const { env: e, f } = this.reeds[v]; for (const p of f) p.setValueAtTime(hz(m), when); e.setTargetAtTime(vel * 0.8, when, 0.016); e.setTargetAtTime(len > 0.8 ? vel * 1.12 : vel * 0.92, when + 0.09, 0.22); e.setTargetAtTime(0, when + len * 0.90, 0.030); }
  /** Teeth of the saw going by under the screwdriver, each of them a small ring of steel. Stroke 0 is long, 1 short, 2 with the blade bent, which lifts the tone. */
  #scrape(kind) {
    if (this.scrapes[kind]) return this.scrapes[kind]; const R = this.c.sampleRate, T = [0.21, 0.085, 0.30][kind], n = Math.floor((T + 0.12) * R), b = this.c.createBuffer(1, n, R), y = b.getChannelData(0), tones = [[2350, 0.010, 0.8], [3710, 0.008, 1], [5230, 0.006, 0.8], [7900, 0.004, 0.55]].map(([f, d, g]) => ({ f, r: Math.exp(-1 / (d * R)), g, a: 0, b: 0 })); let tooth = 0, peak = 0, seed = 7 + kind;
    for (let i = 0; i < n; i++) { const t = i / R, u = t / T, speed = lerp(kind === 1 ? 190 : 120, kind === 1 ? 240 : 175, u), env = u < 1 ? Math.min(1, u * 9, (1 - u) * 14) * (1 - u * 0.55) : 0; tooth += speed / R; let x = 0; if (tooth >= 1) { tooth -= 1; seed = (seed * 16807) % 2147483647; x = env * (0.7 + 0.6 * (seed / 2147483647)); } seed = (seed * 16807) % 2147483647; x += env * 0.055 * (seed / 1073741823 - 1); let s = 0; const bend = kind === 2 ? 1 + 0.16 * Math.sin(Math.min(1, u) * Math.PI) : 1; for (const q of tones) { const v = x + 2 * q.r * Math.cos((6.2832 * q.f * bend) / R) * q.a - q.r * q.r * q.b; q.b = q.a; q.a = v; s += v * q.g; } y[i] = s; peak = Math.max(peak, Math.abs(s)); }
    for (let i = 0; i < n; i++) y[i] /= peak || 1; return (this.scrapes[kind] = b);
  }
  rasp(kind, when, vel) { const s = this.c.createBufferSource(); s.buffer = this.#scrape(kind); s.playbackRate.value = 0.95 + Math.random() * 0.1; s.connect(this.#gain(vel, this.saw)); s.start(Math.max(0, when)); }
  thump(kind, when, vel) {
    const o = this.c.createOscillator(), g = this.#gain(0, this.drum), [f0, f1, d] = kind ? [250, 188, 0.055] : [158, 86, 0.13]; o.frequency.setValueAtTime(f0, when); o.frequency.exponentialRampToValueAtTime(f1, when + 0.07); g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(vel * (kind ? 0.5 : 1), when + 0.004); g.gain.setTargetAtTime(0, when + 0.008, d); o.connect(g); o.start(when); o.stop(when + 0.8);
    const s = this.c.createBufferSource(), h = this.#gain(0, this.edge); s.buffer = this.noise; s.connect(h); h.gain.setValueAtTime(vel * (kind ? 0.55 : 0.20), when); h.gain.setTargetAtTime(0, when + 0.003, 0.018); s.start(when, Math.random()); s.stop(when + 0.15);
  }

  /** Queue whole bars until `until`. Call often; each call does very little. */
  schedule(until) {
    const now = this.c.currentTime; if (this.todo.length && now > this.built + 0.12) { this.built = now; this.#string(this.todo.shift()); }
    while (this.next < until) {
      if (this.next < now + 0.05) this.next = now + 0.1; const S = PROGRAMME[this.i]; if (S.rest) { this.next += S.rest; this.#advance(); continue; }
      const T = TUNES[S.t], tune = (this.tunes[S.t + S.p] ||= parse(T[S.p])), n = tune.chords.length, b = this.bar, len = 8 * T.quaver * (b === n - 1 ? 1.1 : 1); this.#play(S, T, tune, b, this.next); this.bars.push({ S, b, q: T.quaver, t0: this.next }); if (this.bars.length > 3) this.bars.shift(); this.busy = this.next += len; if (++this.bar >= n) this.#advance();
    }
  }
  /** Somebody else plays now: the programme stops after the bar that is on its way, and goes on with another tune, not before `until`. Returns when it is quiet. */
  hold(until) { const begun = () => this.bar || !PROGRAMME[(this.i + PROGRAMME.length - 1) % PROGRAMME.length].rest; while (begun()) this.#advance(); this.next = Math.max(this.next, until); return this.busy; }
  /** One bar for a band that is there to be seen: the b-th of a part of a tune, at the time `when`. S: as in the programme, plus box: how loud the guitar is, and end: the last bar of all. */
  one(S, b, when) { const T = TUNES[S.t]; this.#play(S, T, (this.tunes[S.t + S.p] ||= parse(T[S.p])), b, when); this.busy = Math.max(this.busy, when + 8 * T.quaver); }
  #advance() { this.bar = 0; this.i = (this.i + 1) % PROGRAMME.length; }
  #play(S, T, tune, b, t0) {
    const q = T.quaver, ch = tune.chords[b], joy = clamp(this.joy), notes = tune.notes.filter((k) => k.at >= b * 8 && k.at < b * 8 + 8), last = b === tune.chords.length - 1 && (S.end ?? !!PROGRAMME[(this.i + 1) % PROGRAMME.length].rest), box = S.box ?? 1, R = (x = 0.012) => (Math.random() - 0.5) * x, on = (a) => t0 + (a + (a % 2 ? T.swing : 0)) * q;
    for (const k of notes) { const w = on(k.at - b * 8), len = k.len * q, beat = k.at % 8 === 0; if (S.lead === 'reed') { this.reed(0, k.m, w, len, beat ? 0.36 : 0.30); if (S.two && k.len > 1) this.reed(1, k.m + this.#below(ch, k.m), w + 0.008, len, 0.17); } else { this.pluck(k.m, (beat ? 0.46 : 0.38) + R(0.04), w + R()); if (k.len > 2) this.pluck(k.m + this.#below(ch, k.m), 0.15, w + 0.012); } }
    // The guitar: the root, then small dry chords after the beat
    const bass = 38 + ((ch.root + 10) % 12), root = bass > 47 ? bass - 12 : bass, up = []; for (let m = 55; up.length < 3; m++) if (ch.tones.includes(m % 12)) up.push(m); this.pluck(root, 0.34 * box, t0 + R(), last ? 0 : q * 2.4); if (last) { up.forEach((m, i) => this.pluck(m, 0.17 * box, t0 + 0.05 + i * 0.07)); } else { this.pluck(root + 7 > 50 ? root - 5 : root + 7, 0.24 * box, on(4) + R(), q * 1.8); for (const [a, v] of (b % 2 ? [[2, 0.12], [3, 0.08], [6, 0.12]] : [[2, 0.12], [5, 0.08], [6, 0.12], [7, 0.06]])) up.forEach((m, i) => this.pluck(m, v * box * lerp(0.85, 1.1, joy) + R(0.02) * box, on(a) + i * 0.011 + R(0.006), q * 0.75)); }
    if (S.saw) for (const [a, k, v] of last ? [[0, 2, 0.8]] : SAW[b % 2]) this.rasp(k, on(a) + R(0.01), v * S.saw * 0.30 * lerp(0.8, 1, joy)); if (S.drum) for (const [a, k, v] of last ? [[0, 0, 0.8]] : DRUM[b % 4 === 3 ? 1 : 0]) this.thump(k, on(a) + R(0.008), v * S.drum * 0.34);
  }
  /** How many steps down to the next note of the chord, for a second voice. */
  #below(ch, m) { let d = -3; while (!ch.tones.includes((m + d + 24) % 12)) d--; return d; }
}
