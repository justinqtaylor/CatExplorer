import * as THREE from 'three';
import { clamp, dampAngle, smooth } from '../../core/util.js';
import { sigh, sniffs, whimper } from '../../entities/kevinMoves.js';
import { bows } from './bows.js';
import { clock } from './clock.js';

// What friends from later levels find on the mountain. How it works is in levels/visits.js.

const V = THREE.Vector3, tmp = new V(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), L = (t) => ({ t, gloss: {} });

// ---------------------------------------------------------------- Kevin and Urs

/** What he says to a dog. These are only for this, so his own story and his talks do not get any shorter. */
const WORDS = {
  hello: L('So, this time you bring a dog. Come here to me, there is room.'),
  noise: L('That was only the wood in the stove. I see that you do not like noise.'),
  snow: L('Up here it is quiet. When it snows, you hear nothing at all.'),
  thanks: L('He can stay at my feet as long as he likes. Thank you for bringing him.'),
  again: [L('There he is. The place at my feet is free.'), L('It was a quiet day, so come and lie down.'), L('Good that you bring him. I carve, and he sleeps.')],
};

/** Kevin has heard too many loud noises. He goes to the man by the stove, and when the wood cracks there is a hand on his head. Then he lies down at his feet. Later on he goes there straight away */
let told = false;
const urs = {
  id: 'v_urs', who: 'kevin', far: 7, leash: 9, rest: 150,
  ready(v, p, K) {
    // Only when Urs has nothing else in mind: no chapter, nothing he is in the middle of or about to say, no weather
    const U = v.level.urs, P = v.game.past, S = v.level.hut.seat; if (!U.home) told = false; else if (!U.done || U.play?.list.length > 3) told = true; /* a chapter of his story has a visit to itself */ if (told || !U.home || !U.here || U.part < 2 || !U.done || U.trust < 3 || U.play || U.queue.length || U.talk > -1.6 || U.giving || U.after > 0 || v.level.weather.phase !== 'clear' || p.speed > 4 || (v.level.portal.isOpen && P.has('promise') && !P.has('bye'))) return null;
    const seat = (x, z, y = 0) => new V(S.pos.x + Math.cos(S.yaw) * x + Math.sin(S.yaw) * z, S.pos.y + y, S.pos.z - Math.sin(S.yaw) * x + Math.cos(S.yaw) * z), at = new V(K.x, K.pos.y, K.z), side = seat(...BY), bed = seat(...BED); if (flat(at, side) > 5 || K.footing(side.x, side.z, side.y) === null || K.footing(bed.x, bed.z, bed.y) === null || flat(p.pos, side) < 0.55) return null; const way = K.open(at, side) ? [] : [seat(0.1, 1.9), seat(-0.5, 1.7), seat(0.9, 1.6)].filter((q) => K.open(at, q) && K.open(q, side)).slice(0, 1); if (way.length === 0 && !K.open(at, side)) return null;
    return { pos: S.pos.clone(), U, seat, side, bed, way };
  },
  *play(s, { U, seat, side, bed, way }, v) {
    const { kevin } = s, A = s.A, dog = kevin.f.dog, G = s.game, face = () => U.g.face(faceAt), faceAt = new V(), knee = seat(-0.16, 0.5, 0.62), boots = seat(-0.12, 0.62, 0.1), D = { eye: new V(), hand: null, mood: 'tell' }, crown = new V(); let pat = false;
    s.each = () => { dog.spot('head', 0, 0.09, 0.02, crown); D.eye.copy(crown); D.hand = pat ? crown : null; U.gap = Math.max(U.gap, 3); s.see(tmp.copy(kevin.pos).setY(kevin.pos.y + 0.4)); }; s.ends.push(() => { U.guest = null; });
    const at = (q) => () => { kevin.turn(q, 6); }, quiet = function* () { while (U.talk > 0) yield; }, lie = function* (secs, eyes = true) { yield* s.go(kevin, bed, 1.1, { near: 0.06, wag: 0.4 }); let done = false; yield* s.wait(secs, (t) => { kevin.turn(boots, 5); kevin.is({ pose: t < 1.4 ? 'down' : 'chin', lying: true, wag: t < 3 ? 0.35 : 0.06, look: t < 1.4 ? face() : null, eyes: eyes ? clamp(1 - (t - 3.5) / 3) : 1 }); if (t > 1.8 && !done) { done = true; sigh(A); } }); };
    // Across the room, not in a hurry
    s.each(); yield* s.face(kevin, face, 0.5, { wag: 0.3 }); for (const q of way) if (!(yield* s.go(kevin, q, 1.5, { look: face(), wag: 0.3, near: 0.2 }))) return; U.guest = D; if (!(yield* s.go(kevin, side, 1.3, { look: face(), wag: 0.4, near: 0.06 }))) return;
    if (!s.first) { U.speak(WORDS.again[G.said.count('v_urs2') % 3]); G.said.add('v_urs2'); D.mood = 'dog'; pat = true; yield* s.wait(2.6, () => { at(knee)(); kevin.is({ pose: 'sit', look: face(), wag: 0.7 }); }); s.good = true; pat = false; D.mood = 'tell'; yield* s.all(lie(16), quiet()); return; }
    // A nose on his knee
    U.speak(WORDS.hello); yield* s.wait(1.5, (t) => { at(knee)(); kevin.is({ nose: knee, wag: 0.4 }); if (t >= 0.4 && t - s.dt < 0.4) sniffs(A, 0.8, 4); }); yield* s.wait(0.6, () => { at(knee)(); kevin.is({ pose: 'sit', look: face(), wag: 0.6 }); }); while (U.talk > -0.7) { at(knee)(); kevin.is({ pose: 'sit', look: face(), wag: 0.5 }); yield; }
    // A knot in the wood
    const fire = v.level.hut.fire; A.tone({ f: 1500, f1: 160, t: 0.06, g: 0.2, type: 'square' }); A.hiss({ f0: 2600, f1: 500, t: 0.12, g: 0.3, q: 0.6 }); A.hiss({ f0: 3200, f1: 1800, t: 0.05, g: 0.12, q: 1, delay: 0.17 }); G.particles.sparkle(fire, 12, [2.6, 1.3, 0.4], 0.6); let cried = false;
    yield* s.wait(1.5, (t) => { at(knee)(); kevin.is({ pose: 'cower', wag: 0, shiver: smooth(1.7, 0.4, t) * 0.9, look: t < 0.5 ? fire : null }); if (t > 0.25 && !cried) { cried = true; whimper(A, 0.8); } if (t > 0.5) { D.mood = 'dog'; pat = true; } });
    U.speak(WORDS.noise); yield* s.wait(1.6, (t) => { at(knee)(); kevin.is({ pose: 'cower', wag: 0, shiver: 0.4 * smooth(1.4, 0, t), look: null }); });
    // The hand stays where it is
    while (U.talk > -0.6) { at(knee)(); kevin.is({ pose: 'sit', look: null, nose: knee, wag: 0.15, eyes: 0.7 }); yield; } U.speak(WORDS.snow); yield* s.wait(2.4, () => { at(knee)(); kevin.is({ pose: 'sit', nose: knee, wag: 0.3, eyes: 0.45 }); }); while (U.talk > -0.3) { at(knee)(); kevin.is({ pose: 'sit', nose: knee, wag: 0.3, eyes: 0.45 }); yield; }
    pat = false; D.mood = 'tell'; const down = lie(12); let paid = 0; yield* s.all(s.with(down, () => { paid += s.dt; if (paid > 3.2 && !s.good) { v.won(6, 'He likes it here', tmp.copy(kevin.pos)); G.particles.hearts(tmp.copy(kevin.pos).setY(kevin.pos.y + 0.4), 3); U.speak(WORDS.thanks); } if (paid > 9 && U.talk < -1) U.guest = null; }));
  },
};
/** Where he sits beside the chair, and where he lies: meters to the left of Urs and in front of him */
const BY = [-0.58, 0.78], BED = [-0.42, 1.12];

export const VISITS = [urs, clock, bows];
