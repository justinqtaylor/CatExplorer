import { clamp, lerp, smooth } from '../../core/util.js';
import { hz, pluckedString } from '../../core/music.js';

/**
 * Music for the end of a warm day: a nylon-string guitar, a ukulele, a lap steel guitar that slides from note to note, warm strings and a shaker
 * that breathes like the waves. The tunes are original. Letters are notes, lower case is an octave higher, a number is the length in quavers,
 * z is a rest, = makes a note natural, and F and C are sharp by default. One chord per bar, eight quavers in a bar.
 */
const TUNES = {
  lowTide: { quaver: 0.41, swing: 0.10,
    A: ['f3 e d4 | B3 d G4 | A3 B d2 f2 | e6 z2 | f3 a f2 d2 | B3 d e2 d2 | c3 d e4 | d6 z2', 'D G D A Bm G A D'],
    B: ['g3 f d4 | f3 e A4 | B2 d2 g2 b2 | a6 z2 | g3 f e2 g2 | f3 e d4 | B2 d2 e2 f2 | e6 z2', 'G D G D Em Bm G A'] },
  driftwood: { quaver: 0.47, swing: 0,
    A: ['d2 B2 G4 | A3 B d4 | e2 g2 B4 | =c6 z2 | d2 g2 b4 | a2 g2 e4 | d3 e A4 | G6 z2', 'G D Em C G C D G'],
    B: ['e3 d =c4 | B3 A G4 | A2 B2 =c2 e2 | d6 z2 | e3 g e2 =c2 | d3 B G4 | A2 B2 A2 F2 | G6 z2', 'C G Am D C G D G'] },
  sixOClock: { quaver: 0.44, swing: 0.06,
    A: ['z2 A2 d2 f2 | e4 c4 | z2 B2 d2 g2 | f6 z2 | z2 f2 g2 a2 | b4 g4 | f2 e2 d2 c2 | d6 z2', 'D A G D D G A D'] },
};
/** The running order. Long rests in between, because the sea is worth hearing too. */
const PROGRAMME = [
  { t: 'lowTide', p: 'A', lead: 'guitar', pad: 0.4 }, { t: 'lowTide', p: 'A', lead: 'steel', pad: 0.8, shake: 0.7 }, { t: 'lowTide', p: 'B', lead: 'steel', pad: 1, shake: 1 }, { t: 'lowTide', p: 'A', lead: 'uke', pad: 0.8, shake: 0.7 }, { rest: 14 },
  { t: 'driftwood', p: 'A', lead: 'guitar', pad: 0.5 }, { t: 'driftwood', p: 'B', lead: 'steel', pad: 0.9 }, { t: 'driftwood', p: 'A', lead: 'steel', pad: 1, shake: 0.5 }, { rest: 16 },
  { t: 'sixOClock', p: 'A', lead: 'uke', pad: 0.6, shake: 0.8 }, { t: 'sixOClock', p: 'A', lead: 'steel', pad: 0.9, shake: 1 }, { t: 'lowTide', p: 'B', lead: 'guitar', pad: 0.8, shake: 0.7 }, { rest: 18 },
];
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** Where the picking hand puts the notes of the chord: [quaver, step up the chord]. */
const PICKS = [[[1, 1], [2, 2], [3, 1], [5, 1], [6, 3], [7, 2]], [[2, 1], [3, 2], [5, 3], [6, 2]], [[1, 1], [2, 3], [4, 2], [5, 1], [7, 2]], [[2, 2], [3, 1], [6, 2]]];

function parse([abc, chords]) {
  const notes = []; let at = 0; for (const [, nat, l, n] of abc.matchAll(/(=?)([A-Ga-gz])(\d*)/g)) { const up = l.toUpperCase(), len = +n || 1; if (l !== 'z') notes.push({ m: 60 + STEP[up] + (l === up ? 0 : 12) + (!nat && 'FC'.includes(up) ? 1 : 0), at, len }); at += len; }
  return { notes, chords: chords.split(' ').map((c) => { const root = STEP[c[0]]; return { root, tones: [0, c[1] === 'm' ? 3 : 4, 7].map((x) => (root + x) % 12) }; }) };
}

/** Same interface as the farm's Music. Plays through any audio context, so tests can render it to a buffer. */
export class BeachMusic {
  constructor(ctx, out, reverb, noise) {
    this.c = ctx; this.noise = noise; this.joy = 0; this.storm = 0; this.i = 0; this.bar = 0; this.next = ctx.currentTime + 1.4; this.strings = new Map(); this.tunes = {}; this.built = ctx.currentTime;
    const bus = (gain, wet) => { const g = this.#gain(gain, out); g.connect(this.#gain(wet, reverb)); return g; }, peak = (f, db, to, q = 0.9, type = 'peaking') => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.gain.value = db; b.Q.value = q; b.connect(to); return b; };
    this.guitar = peak(190, 4, peak(2600, -5, bus(0.80, 0.55))); this.uke = peak(620, 4, peak(300, -4, bus(0.62, 0.6))); this.shaker = peak(5200, 0, bus(0.5, 0.25), 0.8, 'bandpass');
    // Lap steel: one voice that never quite lets go of the last note
    const S = (this.steel = { env: this.#gain(0), f: [], m: 74 }), soft = ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 2100; soft.Q.value = 0.6; S.env.connect(soft).connect(bus(0.36, 1.25)); for (const [type, k, g, cents] of [['triangle', 1, 0.6, 0], ['sawtooth', 1, 0.12, 5], ['sine', 2, 0.16, 0], ['sine', 3, 0.05, 2]]) { const o = ctx.createOscillator(); o.type = type; o.detune.value = cents; o.frequency.value = hz(74) * k; o.connect(this.#gain(g, S.env)); o.start(); S.f.push([o.frequency, k]); } const l = ctx.createOscillator(); l.frequency.value = 5.1; S.vib = this.#gain(0); l.connect(S.vib); for (const [p, k] of S.f) S.vib.connect(this.#gain(k, p)); l.start();
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 620; lp.Q.value = 0.4; lp.connect(bus(0.40, 1.0)); this.padG = this.#gain(0, lp); this.pads = [50, 57, 62, 66].map((m, i) => { const pan = ctx.createStereoPanner(); pan.pan.value = [0, -0.4, 0.4, 0.1][i]; pan.connect(this.padG); const g = this.#gain([0.26, 0.17, 0.15, 0.12][i], pan); return { m, o: [-6, 5].map((d) => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.detune.value = d; o.frequency.value = hz(m); o.connect(g); o.start(); return o; }) }; });
    this.todo = []; for (let m = 38; m <= 86; m++) if ([0, 2, 4, 6, 7, 9, 11, 1].includes(m % 12)) this.todo.push(m);
  }
  #gain(v, to) { const g = this.c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
  #string(m) { let b = this.strings.get(m); if (!b) { const y = pluckedString(this.c.sampleRate, hz(m), clamp(4.6 - (m - 40) * 0.05, 2, 4.6), true); b = this.c.createBuffer(1, y.length, this.c.sampleRate); b.copyToChannel(y, 0); this.strings.set(m, b); } return b; }
  pluck(m, vel, when, uke) {
    const s = this.c.createBufferSource(), g = this.#gain(vel), p = this.c.createStereoPanner(), f = this.c.createBiquadFilter(); s.buffer = this.#string(m); p.pan.value = uke ? 0.25 : clamp((m - 60) / 50, -0.35, 0.3); f.type = 'lowpass'; f.frequency.value = (uke ? 2400 : 1100) + vel * 6500; if (uke) { g.gain.setValueAtTime(vel, when); g.gain.setTargetAtTime(0, when + 0.18, 0.42); } s.connect(f).connect(g).connect(p).connect(uke ? this.uke : this.guitar); s.start(Math.max(0, when)); if (uke) s.stop(when + 2.4);
  }
  /** The bar slides up or down to the next note, and shakes a little once it is there. */
  slide(m, when, len, vel, last) { const S = this.steel, far = Math.abs(m - S.m), e = S.env.gain; for (const [p, k] of S.f) p.setTargetAtTime(hz(m) * k, when - 0.03, 0.022 + Math.min(5, far) * 0.008); S.m = m; S.vib.gain.setTargetAtTime(0, when - 0.02, 0.04); if (len > 0.7) S.vib.gain.setTargetAtTime(hz(m) * 0.0062, when + 0.35, 0.3); e.setTargetAtTime(vel * 0.55, when - 0.03, 0.02); e.setTargetAtTime(vel, when + 0.02, 0.06); e.setTargetAtTime(vel * 0.62, when + 0.25, 0.5); if (last) e.setTargetAtTime(0, when + len * 0.8, 0.32); }
  shake(when, vel, len) { const s = this.c.createBufferSource(), g = this.#gain(0, this.shaker); s.buffer = this.noise; s.connect(g); g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(vel, when + len * 0.55); g.gain.exponentialRampToValueAtTime(0.0005, when + len); s.start(when, Math.random()); s.stop(when + len + 0.02); }
  chord(ch, when, level) { this.padG.gain.setTargetAtTime(level, when, 0.8); if (!level) return; const used = new Set(); this.pads.forEach((p, i) => { let best = p.m, bd = 99; for (let m = [38, 52, 57, 62][i]; m <= [50, 62, 68, 73][i]; m++) { const pc = m % 12; if (i ? !ch.tones.includes(pc) || (used.has(pc) && i < 3) : pc !== ch.root) continue; const d = Math.abs(m - p.m); if (d < bd) { bd = d; best = m; } } used.add(best % 12); p.m = best; p.o.forEach((o) => o.frequency.setTargetAtTime(hz(best), when, 0.07)); }); }

  /** Queue whole bars until `until`. Call often; each call does very little. */
  schedule(until) {
    const now = this.c.currentTime; if (this.todo.length && now > this.built + 0.12) { this.built = now; this.#string(this.todo.shift()); }
    while (this.next < until) {
      if (this.next < now + 0.05) this.next = now + 0.1; const S = PROGRAMME[this.i]; if (S.rest) { this.chord({ root: 2, tones: [2, 9] }, this.next, 0); this.next += S.rest; this.#advance(); continue; }
      const T = TUNES[S.t], tune = (this.tunes[S.t + S.p] ||= parse(T[S.p])), n = tune.chords.length, b = this.bar, len = 8 * T.quaver * (b === n - 1 ? 1.16 : b % 4 === 3 ? 1.05 : 1); this.#play(S, T, tune, b, this.next); this.next += len; if (++this.bar >= n) this.#advance();
    }
  }
  #advance() { this.bar = 0; this.i = (this.i + 1) % PROGRAMME.length; }
  #play(S, T, tune, b, t0) {
    const q = T.quaver, ch = tune.chords[b], joy = clamp(this.joy), notes = tune.notes.filter((k) => k.at >= b * 8 && k.at < b * 8 + 8), last = b === tune.chords.length - 1, R = (x = 0.012) => (Math.random() - 0.5) * x, on = (a) => t0 + (a + (a % 2 ? T.swing : 0)) * q;
    notes.forEach((k, i) => { const w = on(k.at - b * 8), len = k.len * q, beat = k.at % 4 === 0; if (S.lead === 'steel') this.slide(k.m, w, len, beat ? 0.40 : 0.34, i === notes.length - 1 && (k.at + k.len) % 8 !== 0); else if (S.lead === 'uke') { this.pluck(k.m, (beat ? 0.40 : 0.32) + R(0.04), w + R(), true); if (beat && k.len > 2) this.pluck(k.m + this.#below(ch, k.m), 0.18, w + 0.02, true); } else { this.pluck(k.m, (beat ? 0.42 : 0.33) + R(0.04), w + R()); if (beat && k.len > 2 && joy > 0.3) this.pluck(k.m + this.#below(ch, k.m), 0.14, w + 0.015); } });
    if (S.lead !== 'steel') this.steel.env.gain.setTargetAtTime(0, t0, 0.2); const bass = 38 + ((ch.root + 10) % 12), root = bass > 47 ? bass - 12 : bass, up = []; for (let m = root + 9; up.length < 5; m++) if (ch.tones.includes(m % 12)) up.push(m);
    this.pluck(root, 0.32, t0 + R()); if (!last) this.pluck(ch.root === 2 || ch.root === 4 ? root + 7 : root + 12, 0.17, on(4) + R()); if (last) up.slice(0, 4).forEach((m, i) => this.pluck(m, 0.16, t0 + 0.06 + i * 0.09)); else for (const [a, k] of PICKS[(b + this.i) % (S.lead === 'guitar' ? 2 : 4)]) this.pluck(up[Math.min(k, 4)], 0.115 + R(0.03), on(a) + R());
    this.chord(ch, t0 - 0.1, (S.pad || 0) * 0.30 * (0.8 + joy * 0.35)); if (S.shake && !last) for (let i = 0; i < 4; i++) this.shake(on(i * 2 + 1) - 0.06, 0.05 * S.shake * (i % 2 ? 1 : 0.6) * lerp(0.6, 1, smooth(0, 0.5, joy)), 0.16);
  }
  /** How many steps down to the next note of the chord, for a second voice. */
  #below(ch, m) { let d = -3; while (!ch.tones.includes((m + d + 24) % 12)) d--; return d; }
}
