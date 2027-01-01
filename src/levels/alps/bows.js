import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth, wrapAngle } from '../../core/util.js';
import { sniffs, woof } from '../../entities/kevinMoves.js';

// Kevin and the penguins. They bow to say good day, and a dog bows when he wants to play. Neither of them knows that, and both are delighted. How it works is in levels/visits.js.

const V = THREE.Vector3, PI = Math.PI, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), to = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const LINE = { who: 'gaston', t: 'Quelle politesse, what good manners! Nobody has ever bowed so low to us.', gloss: { 'Quelle politesse': 'how polite' } };
/** Has this moment of a scene just come? */
const now = (s, t, at) => t >= at && t - s.dt < at;

/** The penguins as long as they have to do with him. They come to see who that is, as they do for a ceremony, and look at him. Whoever has been told to stop stands still, turns to him, and bows when it is time to. What colony.js says holds again as soon as they are let go. */
class Hosts {
  constructor(s) { this.s = s; this.on = new Map(); this.eye = new V(); s.ends.push(() => { for (const a of [...this.on.keys()]) this.free(a); }); }
  /** This one has noticed him. still: it stays where it is */
  add(a, late = 0, still = false) {
    if (this.on.has(a) || a.state === 'slide') return; const o = { x: a.x, y: a.y, z: a.z, yaw: a.yaw, v: a.v, late, still, bow: 0, flap: 0 }, G = a.g, K = this.s.kevin, plain = G.constructor.prototype.update; this.on.set(a, o);
    G.update = (dt, h) => {
      if (a.state === 'slide') { this.free(a); G.update(dt, h); return; } o.late -= dt; o.bow -= dt; o.flap -= dt; const flap = clamp(o.flap * 1.5), stop = o.late <= 0 && (o.still || flat(a, K.pos) < 1.05);
      if (!stop) { this.#aside(a, dt); Object.assign(o, { x: a.x, y: a.y, z: a.z, yaw: a.yaw, v: a.v }); plain.call(G, dt, { ...h, flap, look: o.late > 0 ? h.look : this.eye }); return; }
      o.still = true; o.v = damp(o.v, 0, 9, dt); o.x += Math.sin(o.yaw) * o.v * dt; o.z += Math.cos(o.yaw) * o.v * dt; o.yaw = dampAngle(o.yaw, to(o, K.pos), 3.5, dt); Object.assign(a, { x: o.x, y: o.y, z: o.z, yaw: o.yaw, v: o.v }); plain.call(G, dt, { ...h, speed: o.v, pose: o.bow > 0 ? 'bow' : 'stand', look: this.eye, flap });
    };
  }
  /** On the way it does not walk through between the camera and her */
  #aside(a, dt) { const { game, p } = this.s, c = game.camera.position, l = flat(c, p.pos) || 1, x = (p.pos.x - c.x) / l, z = (p.pos.z - c.z) / l, on = (a.x - c.x) * x + (a.z - c.z) * z, off = (a.x - c.x) * z - (a.z - c.z) * x, k = smooth(-1.6, -0.6, on) * smooth(l + 0.9, l + 0.2, on) * smooth(1.3, 0.7, Math.abs(off)) * (off < 0 ? -1 : 1) * 1.1 * dt; a.x += z * k; a.z -= x * k; }
  halt(a, late = 0) { const o = this.on.get(a); if (!o) this.add(a, late, true); else if (!o.still) { o.late = late; o.still = true; } }
  free(a) { if (this.on.delete(a)) delete a.g.update; }
  bow(a, secs) { const o = this.on.get(a); if (o) o.bow = secs; }
  flap(a, secs) { const o = this.on.get(a); if (o) o.flap = secs; }
}
const here = (v) => { const C = v.level.colony; return C && C.stage === 5 && C.near && !C.play && !C.line && !(C.party > 0) && !(C.hush > 0) && C.talk <= 0 ? C : null; };
/** A place for him across from this penguin, where she and the camera see both of them from the side */
const across = (v, K, a, p, far) => {
  const c = v.game.camera.position, w0 = to(a, c), C = v.level.colony; let best = null, bd = 1e9; for (const k of [1.35, -1.35, 1.0, -1.0, 1.75, -1.75, 0.65, -0.65, 2.2, -2.2]) { const w = w0 + k, q = new V(a.x + Math.sin(w) * far, a.y, a.z + Math.cos(w) * far), y = K.footing(q.x, q.z, a.y); if (y === null || flat(q, p.pos) < 0.7 || C.all.some((b) => b !== a && flat(q, b) < b.r + 0.6)) continue; q.y = y; const d = flat(q, K.pos) + Math.abs(Math.abs(k) - 1.35) * 1.2 + (Math.abs(wrapAngle(to(c, q) - to(c, p.pos))) < 0.2 && flat(c, q) > flat(c, p.pos) ? 1.5 : 0); if (d < bd && K.open(K.pos, q)) { bd = d; best = q; } } return best;
};

export const bows = {
  id: 'v_bows', who: 'kevin', far: 9, leash: 10, apart: 1.3, rest: 100,
  ready(v, p, K) {
    const C = here(v); if (!C || p.speed > 2.5 || !p.grounded || C.fish.visible && flat(p.pos, C.fishAt) < 1.3) return null; const first = !v.game.noted('v_bows'); let a = C.who.gaston;
    // Later on whoever is the closest one
    if (!first) { let bd = 3.2; a = null; for (const b of C.adults) { const d = flat(b, p.pos); if (d < bd && b.state !== 'slide' && b.v < 0.1) { bd = d; a = b; } } if (!a) return null; } if (a.v > 0.1 || flat(a, p.pos) > 3.6 || flat(a, K.pos) > 5.5 || Math.abs(a.y - K.pos.y) > 0.5) return null;
    const at = across(v, K, a, p, 1.45); return at && { pos: new V(a.x, a.y, a.z), a, at };
  },
  *play(s, { a, at }, v) {
    const { kevin, p, A } = s, G = s.game, C = v.level.colony, H = new Hosts(s), eye = s.eyeOf(kevin), face = new V(), beak = () => face.set(a.x, a.y + a.g.height * 0.8, a.z), say = (b, t, g = 0.5) => A.squawk(t, b.base, g), up = () => C.all.filter((b) => b.state !== 'slide'); let mine = false, come = false;
    s.each = () => { H.eye.copy(eye()); C.gap = Math.max(C.gap, 3); if (come) { C.party = Math.max(C.party, 0.05); for (const b of up()) H.add(b, 0.4 + (b.i % 4) * 0.2); } if ((C.line && !mine) || C.play || !C.near) s.quit = true; s.see(beak()); };
    const he = (o = {}) => { kevin.turn(a, 5); kevin.is({ look: beak().clone(), ...o }); }, bowing = (o = {}) => he({ pose: 'bow', wag: 1, jaw: 0.25, ...o });
    H.add(a, 0.3, true); say(a, 'oh', 0.4); if (s.first) { H.add(C.who.odile, 0.8, true); come = true; } if (!(yield* s.go(kevin, at, 1.5, { look: beak().clone(), wag: 0.2, near: 0.1, secs: 6 }))) return;
    yield* s.wait(1, (t) => { he({ nose: t > 0.3 && t < 0.9 ? beak().clone().setY(a.y + 0.5) : null, wag: 0.2 }); if (now(s, t, 0.3)) sniffs(A, 0.8, 3); });
    // Good day
    H.bow(a, 1.5); say(a, 'bonjour'); yield* s.wait(1.5, (t) => he({ cock: t > 0.5 ? 0.42 : 0, wag: 0.3 }));
    // Oh! He wants to play!
    yield* s.wait(0.5, () => he({ wag: 0.8 })); woof(A, 0.4); kevin.f.dog.bark(); yield* s.wait(1.3, () => bowing());
    if (!s.first) { H.bow(a, 1.2); say(a, 'ah oui', 0.4); yield* s.wait(1.1, () => bowing()); s.good = true; yield* s.hop(kevin, 0.12, 0.32, beak().clone()); yield* s.wait(0.8, () => he({ wag: 1, pant: 0.5 })); return; }
    // So low! The one behind the desk has seen it, too. This calls for an answer
    say(C.who.odile, 'oh la', 0.4); H.flap(C.who.odile, 0.6); for (const b of C.chicks) b.follow = 40; yield* s.wait(0.8, () => he({ wag: 0.9 })); H.bow(a, 1.9); say(a, 'monsieur'); yield* s.wait(0.7, () => he({ wag: 1 })); yield* s.hop(kevin, 0.12, 0.32, beak().clone()); yield* s.wait(1.3, () => bowing());
    // The others have come to have a look at him
    { const L = C.adults.filter((b) => b !== a && b.state !== 'slide').sort((x, y) => flat(x, a) - flat(y, a)); for (const b of L.slice(0, 2)) { const q = new V(); say(b, 'alors', 0.35); yield* s.wait(1.5, () => he({ look: q.set(b.x, b.y + 0.8, b.z), wag: 0.6 })); } }
    // And then all of them at the same time, the small ones as well
    const all = up(); all.forEach((b, i) => H.halt(b, (i % 5) * 0.12)); yield* s.wait(1, () => he({ wag: 0.8, cock: -0.3 })); for (const b of [a, C.who.colette, C.who.marcel]) say(b, 'bonjour', 0.4); all.forEach((b) => H.bow(b, 2.4)); yield* s.wait(0.25, () => he({ wag: 1 })); yield* s.wait(2.1, () => bowing({ jaw: 0 }));
    v.won(5, 'Everybody bowed', beak().clone().setY(a.y + a.g.height + 0.25)); all.forEach((b, i) => H.flap(b, 1.1 + (i % 3) * 0.3)); A.trumpet(0.35); yield* s.hop(kevin, 0.14, 0.34, beak().clone()); yield* s.wait(1.3, () => he({ wag: 1, pant: 0.7 }));
    if (!C.line && !C.play) { mine = true; C.speak(LINE); } yield* s.wait(3, () => he({ pose: 'sit', wag: 0.6, look: s.herEye }));
  },
};
