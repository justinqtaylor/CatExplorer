import { hz } from '../../core/music.js';
import { parseTune } from '../alps/music.js';

/**
 * Music for the ship: something like an old electric piano in the next room, a low chord that breathes under it, and only a breath between two tunes, for there is always some music. The tunes are new. They are slow and in three, and stay within D major, as everything that sounds in the game does.
 * While the engines rest the low chord goes, and what is left plays an octave higher and leaves out every other note.
 */
const TUNES = {
  far: { beats: 6, quaver: 0.52, A: ['F2 A4 | E2 F4 | D2 F2 E2 | D6 | E2 G4 | F2 A4 | G2 F2 E2 | E4 z2', 'D A Bm G Em D G A'], B: ['B2 d4 | A2 B4 | F2 A2 G2 | E4 z2 | G2 B4 | A2 F4 | E2 D2 E2 | D6', 'G D Bm A Em D A D'] },
  night: { beats: 6, quaver: 0.58, A: ['A4 F2 | G4 E2 | F2 D2 E2 | F6 | B4 A2 | G4 F2 | E2 F2 G2 | A4 z2', 'D Em Bm D G Em A D'], B: ['d4 c2 | B4 A2 | G2 B2 A2 | F6 | E4 G2 | F4 D2 | E2 F2 E2 | D4 z2', 'Bm G Em Bm Em D A D'] },
};
const PLAN = [1, ['far', 'A'], ['far', 'B'], 2, ['night', 'A'], 1.5, ['night', 'B'], 2, ['far', 'B'], ['far', 'A'], 2];

export class ShipMusic {
  constructor(ctx, out, reverb, noise) {
    this.c = ctx; this.noise = noise; this.joy = this.storm = 0; this.i = 0; this.bar = 0; this.next = ctx.currentTime + 1; /* set by the level: the engines rest */ this.light = false; /* nobody is in the mood for a tune: only the low chords are left */ this.grave = false; this.parsed = {}; const bus = (g, w) => { const a = this.#gain(g, out); a.connect(this.#gain(w, reverb)); return a; }; this.keys = bus(0.5, 1.1); const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380; f.connect(bus(0.42, 0.6)); this.low = f;
  }
  #gain(v, to) { const g = this.c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
  /** One key: a round tone, and a small bright one that is gone at once */
  key(m, v, when) { for (const [k, g, t] of [[1, 1, 1.25], [2, 0.16, 0.7], [7, 0.05 * v, 0.05]]) { const o = this.c.createOscillator(), e = this.#gain(0, this.keys); o.frequency.value = hz(m) * k; e.gain.setValueAtTime(0, when); e.gain.linearRampToValueAtTime(0.16 * v * g, when + 0.006); e.gain.setTargetAtTime(0, when + 0.012, t); o.connect(e); o.start(when); o.stop(when + t * 6); } }
  hold(tones, v, when, len) { for (const m of tones) for (const d of [-5, 5]) { const o = this.c.createOscillator(), e = this.#gain(0, this.low); o.type = 'triangle'; o.frequency.value = hz(m); o.detune.value = d; e.gain.setValueAtTime(0, when); e.gain.setTargetAtTime(0.05 * v, when, 0.9); e.gain.setTargetAtTime(0, when + len - 0.4, 0.8); o.connect(e); o.start(when); o.stop(when + len + 4); } }
  /** Books everything that begins before `until` */
  schedule(until) {
    if (this.still) { this.next = Math.max(this.next, until + 0.5); return; } // nobody plays now
    while (this.next < until) {
      const P = PLAN[this.i]; if (P === undefined) { this.i = 0; continue; } if (typeof P === 'number') { this.next += P; this.i++; continue; }
      const G = this.grave, T = TUNES[P[0]], S = (this.parsed[P.join('')] ||= parseTune(T[P[1]])), n = this.bar, t0 = this.next, ch = S.chords[n], len = T.beats * T.quaver, from = n * T.beats, L = this.light && !G, soft = () => 0.75 + Math.random() * 0.3; let j = 0;
      if (G) { this.hold([38 + ((ch.root + 10) % 12), 50 + ((ch.tones[2] + 10) % 12)], 0.8, t0, len); this.next += len; if (++this.bar >= S.chords.length) { this.bar = 0; this.i++; } continue; }
      for (const k of S.notes) if (k.at >= from && k.at < from + T.beats && (!L || j++ % 2 === 0)) this.key(k.m + (L ? 12 : 0), soft() * (L ? 0.6 : 1), t0 + (k.at - from) * T.quaver + Math.random() * 0.02);
      const tones = ch.tones.map((x) => 50 + ((x + 10) % 12)).sort((a, b) => a - b); if (!L) this.hold([38 + ((ch.root + 10) % 12), ...tones.slice(0, 2)], 1, t0, len); tones.forEach((m, i) => { if (Math.random() < (L ? 0.35 : 0.7)) this.key(m + (L ? 12 : 0), 0.34 * soft(), t0 + (i + 1) * T.quaver * 1.5); });
      this.next += len; if (++this.bar >= S.chords.length) { this.bar = 0; this.i++; }
    }
  }
}
