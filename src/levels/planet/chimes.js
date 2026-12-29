import * as THREE from 'three';
import { Toy } from '../toy.js';
import { DEN, R } from './ball.js';
import { CHIMES, groundAt } from './cave.js';
import { toGroup } from './cavebake.js';
import { geometry, glows, prism } from './crystals.js';

// Five crystals in the blue chamber that ring when something touches them. After she has tried a few, the chamber plays some notes by itself, and she can tap the same ones. Three times, each a little longer; the light of the notes shows as well which ones they are.

const V = THREE.Vector3, v = new V(), w = new V(), Y = new V(0, 1, 0), ONE = new V(1, 1, 1), q = new THREE.Quaternion(), M = new THREE.Matrix4();
const ROUNDS = [3, 4, 5], POINTS = [2, 3, 6], WORDS = ['three', 'four', 'five'], FAR = 9;

export class Chimes extends Toy {
  constructor(cavern, gem) {
    super(cavern.level, 'caverns'); this.inside = true; this.c = cavern; this.tried = new Set(); this.quiet = 0; this.say = null; this.want = null; this.missed = 0; this.again = 0; this.later = []; this.middle = { x: -2.6, z: 29.4 }; this.all = CHIMES.map((c, i) => this.#stand(gem, i, ...c));
  }
  /** Which of the three tunes is next, -1 when she has played them all. */
  get round() { return ROUNDS.findIndex((_, i) => !this.game.noted('chimes' + i)); }
  /** A tall one, and a few small ones at its foot. */
  #stand(gem, i, x, z, r, len, lean, way, f) {
    const y = groundAt(x, z), o = { p: [], n: [], e: [] }; prism({ r, len: len + 0.16, tip: r * 2.1, seed: 70 + i, edge: 0.08 }, o);
    for (let k = 0; k < 4; k++) { const a = k * 1.7 + i, s = 0.24 + 0.1 * ((k * 7 + i * 3) % 4); w.set(Math.sin(a) * 0.55, 1, Math.cos(a) * 0.55).normalize(); prism({ r: r * (0.34 + 0.07 * (k % 3)), len: len * s + 0.1, tip: r * 0.9, seed: 90 + i * 5 + k, plain: true }, o, new THREE.Matrix4().compose(v.set(Math.sin(a) * r * 0.95, 0, Math.cos(a) * r * 0.95), q.setFromUnitVectors(Y, w), ONE)); }
    const g = geometry(o), at = toGroup(x, y - 0.16, z, new V()), up = at.clone(); up.y += R; up.normalize(); up.x += Math.sin(way) * lean; up.z += Math.cos(way) * lean; up.normalize(); g.applyMatrix4(M.compose(at, q.setFromUnitVectors(Y, up), ONE)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, gem.clone()), u = m.material.uniforms, e = this.c.lit(x, y + len * 0.5, z), tone = [0.62 + i * 0.03, 0.8 + i * 0.02, 1]; for (const k in glows) u[k] = glows[k]; u.uTone = { value: new THREE.Vector4(...tone, 0.5) }; u.uRoom = this.c.views.bells; u.uAxis = { value: up.clone() }; u.uRing = { value: 0 }; u.uGone = { value: -1 }; u.uLight = { value: new V(...e.light).multiplyScalar(0.5) }; u.uWay = { value: new THREE.Vector4(...e.way) }; m.matrixAutoUpdate = false; this.c.group.add(m); this.level.things.later('chime' + i, g, this.c.group, undefined, true);
    return { i, x, y, z, r, f, len, m, u, tone, k: 0, rest: 0, mid: toGroup(x, y + len * 0.6, z, new V()), ball: DEN.from(x, y + 0.4, z, new V()), top: DEN.from(x, y + len, z, new V()) };
  }
  /** The note of one of them, `g`: how loud. It is glass more than metal: few overtones, and it lasts. */
  ring(c, g = 1, dull = false) {
    const A = this.game.audio; c.k = Math.max(c.k, dull ? 0.35 : 0.35 + 0.65 * g);
    A.from(this.level.frame.here(c.ball, v), () => { if (dull) A.tone({ f: c.f * 0.997, t: 0.35, g: 0.07, wet: 1, a: 0.002, type: 'triangle' }); else for (const [k, a, t] of [[1, 0.085, 3.4], [1.003, 0.05, 3], [2.005, 0.03, 1.7], [2.76, 0.022, 0.9], [5.4, 0.009, 0.35]]) A.tone({ f: c.f * k, f1: c.f * k * 0.999, t, g: a * g, wet: 1, a: 0.003 }); });
    if (!dull) this.level.gliders?.hear(c, g);
  }
  /** Her paw needs a moment to get there. */
  #tap(c) {
    const p = this.cat; p.swat(); this.later.push([0.1, () => {
      if (this.want) return this.#answer(c); this.ring(c); if (!this.game.noted('chimed')) { this.game.note('chimed'); this.earn(1, 'It rings', p.pos); } if (this.say || this.round < 0) return; this.tried.add(c.i); this.quiet = 0;
    }]);
  }
  /** She plays what she has heard. If it was another one, she hears it once more. */
  #answer(c) {
    const W = this.want; W.t = this.again = 0; if (c.i !== W.list[W.n]) { this.ring(c, 1, true); this.missed++; this.want = null; this.#play(W.list, 1.5); return; } this.ring(c); if (++W.n < W.list.length) return;
    this.want = null; this.missed = 0; const n = this.round, last = n === ROUNDS.length - 1; this.game.note('chimes' + n); this.later.push([0.8, () => this.#light(last)], [0.9, () => this.earn(POINTS[n], last ? 'The whole chamber rings' : 'The same notes', this.cat.pos)]); if (last) this.tried.clear(); else this.later.push([4.2, () => this.#here() && this.#play(this.#tune(), 0)]);
  }
  /** Light runs from them over the walls, and whoever sleeps under the roof wakes up. */
  #light(all) { const { x, z } = this.middle; this.c.wave(x, 5.6, z, all ? 1 : 0.6); (all ? [0, 2, 4, 1, 3, 0, 4] : [0, 2, 4]).forEach((i, k) => this.later.push([k * (all ? 0.13 : 0.09), () => this.ring(this.all[i], all ? 0.7 : 0.5)])); this.level.gliders?.dance(all ? 26 : 9, this.middle); }
  #tune() { this.again = 0; const L = []; while (L.length < ROUNDS[this.round]) { const i = Math.floor(Math.random() * 5); if (i !== L.at(-1) && L.filter((k) => k === i).length < 2) L.push(i); } return L; }
  #play(list, wait) { this.say = { list, n: 0, t: -wait, step: this.missed > 1 ? 0.95 : 0.7 }; }
  #here() { const h = this.c.here; return this.c.in && h && Math.hypot(h.x - this.middle.x, h.z - this.middle.z) < FAR; }
  target() {
    if (!this.#here() || this.say) return null; const h = this.c.here; let c = null, bd = 1.5; for (const o of this.all) { const d = Math.hypot(o.x - h.x, o.z - h.z) - o.r; if (d < bd) { bd = d; c = o; } } return c && { pos: this.level.frame.here(c.ball, (this.spot ||= new V())), label: 'Tap the crystal', range: 2, act: () => this.#tap(c) };
  }
  /** Whoever walks into one makes it ring softly. */
  #brush(h, speed, g) { if (speed < 0.7) return; for (const c of this.all) { if (c.rest > 0 || Math.abs(h.y - c.y) > 1.4 || Math.hypot(c.x - h.x, c.z - h.z) > c.r + 0.36) continue; c.rest = 1.6; if (!this.say) this.ring(c, Math.min(0.6, 0.18 + speed * 0.05) * g); } }

  update(dt) {
    const on = this.c.in && this.c.rooms?.near; for (const c of this.all) { c.k = !on || c.k < 0.004 ? 0 : c.k * Math.exp(-dt * 1.15); c.rest -= dt; c.u.uRing.value = c.k; const l = c.k * c.k * 2.2; glows.uGa.value[c.i].set(c.mid.x, c.mid.y, c.mid.z, 1.5); glows.uGc.value[c.i].set(0.26 * l, 0.56 * l, l); }
    if (!on) { this.say = this.want = null; this.later.length = 0; return; } const due = []; this.later = this.later.filter((e) => (e[0] -= dt) > 0 || void due.push(e[1])); for (const f of due) f();
    if (!this.#here()) { if (this.say || this.want) { this.say = this.want = null; this.tried.clear(); } return; }
    this.#brush(this.c.here, this.cat.speed, 1); for (const b of this.game.buddies?.pack || []) { const was = (b.wasIn ||= new V()); DEN.to(this.level.frame.ball(b.pos.x, b.pos.y, b.pos.z, v), w); const s = dt > 0 ? was.distanceTo(w) / dt : 0; was.copy(w); if (s < 12) this.#brush(w, s, 0.45); }
    const S = this.say, W = this.want; if (S || W) this.game.audio.hark(0);
    if (S) { if ((S.t += dt) < S.step) return; S.t = 0; if (S.n < S.list.length) return this.ring(this.all[S.list[S.n++]], 0.85); this.say = null; this.want = { list: S.list, n: 0, t: 0 }; if (!this.told) { this.told = true; this.game.hud.hint(`The crystals have played ${WORDS[S.list.length - 3]} notes. Tap the same ones`, 6); } return; }
    if (W) { /* after a second mistake the right one glimmers a little */ if (this.missed > 1) { const c = this.all[W.list[W.n]]; c.k = Math.max(c.k, 0.18 + 0.1 * Math.sin(this.level.time * 5)); } if ((W.t += dt) > 9) { this.want = null; if (this.again++ < 1) this.#play(W.list, 0.4); else this.tried.clear(); } return; }
    if (this.tried.size > 2 && (this.quiet += dt) > 1.4 && this.round >= 0) { this.quiet = 0; this.tried.clear(); this.#play(this.#tune(), 0.2); }
  }
}
