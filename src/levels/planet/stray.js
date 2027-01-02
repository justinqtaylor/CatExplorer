import * as THREE from 'three';
import { clamp } from '../../core/util.js';
import { Toy } from '../toy.js';
import { Frame, R, apart, heightTo } from './ball.js';
import { SUN } from './hours.js';
import { RoundPhysics } from './physics.js';
import { Spot } from './spot.js';

// One of the clear animals with six legs (glints.js) has lost the others. It sits in the shade of a rock, they stand under a tree, and between the two there is nothing but sun, where none of them likes to walk.
// It does walk in the shadow of somebody else. So she goes ahead slowly and it keeps to her shadow, and if she is too fast it stops where it is and waits for her to come back. Nothing is lost by that.
// When it has reached them, all ten walk in a ring, and from then on it is one of the row.

const V = THREE.Vector3, v = new V(), w = new V(), u = new V(), n = new V(), TAU = Math.PI * 2, UPHILL = [1047, 1175, 1319, 1568, 1760, 2093, 2349, 2637, 3136, 3520];
export const STRAY = { id: 'stray', name: 'Lost in the sun', hint: 'Near the shuttle there\u2019s a small animal with six legs that you can see right through. It\u2019s sitting alone in the shade of a rock', cap: 16 };
/** How far it may fall behind her shadow before it stops, and how fast it can run. */
const BEHIND = 1.5, QUICK = 2.0, TREE = /sunleaf|parasol|tier|stilt|spire/;

export class Stray extends Toy {
  exit = null; stands = true;
  constructor(level) {
    super(level, 'stray'); const G = this.game; this.glints = level.glints; this.one = this.glints.stray; this.row = this.glints.rows[0]; this.f = new Frame(); this.ph = new RoundPhysics(this.f, level.things); this.with = false; this.fear = this.late = this.t = 0; this.told = 0; this.shade = new V(); if (!this.home) this.#places();
    level.log.add({ id: 'planet:stray', title: STRAY.name, from: 'The shade near the shuttle', act: 'stray', quiet: true, about: 'These small animals don\u2019t like to walk in the sun. This one has lost the others, and they\u2019re on the far side of a sunny meadow.', begun: () => G.noted('stray_on'), done: () => this.home, next: () => (this.with ? 'Walk slowly to the others, so that it can stay in your shadow. They\u2019re waiting under a tree' : 'Let your shadow fall on it, and then walk slowly to the others'), marks: () => this.markers().map(({ pos, label }) => ({ x: pos.x, y: pos.y, z: pos.z, near: 1.5, label })) });
  }
  get home() { return this.game.noted('stray_home'); }
  /** The others wait for it under their tree. */
  get waits() { return !this.home; }
  #free(d, r) { const h = heightTo(d.x, d.y, d.z); if (h < 0.35) return false; this.f.put(d); return !this.ph.resolve(v.set(0, this.ph.heightAt(0, 0), 0), r, 0.4, 0.06); }
  /** Does the sun reach this place, as far as rocks and trunks go? */
  #sunny(d) { u.copy(d).multiplyScalar(R + heightTo(d.x, d.y, d.z) + 0.06); const L = this.level.things.near(u), s = SUN; if (L) for (const t of L) { const x = t.p.x - u.x, y = t.p.y - u.y, z = t.p.z - u.z, k = Math.max(0, x * s.x + y * s.y + z * s.z), a = x - s.x * k, b = y - s.y * k, c = z - s.z * k; if (a * a + b * b + c * c > t.r * t.r) continue; t.in(u, w); const m = t.m, far = 40 / t.s; if (t.w.ray(w.x, w.y, w.z, m[0] * s.x + m[1] * s.y + m[2] * s.z, m[3] * s.x + m[4] * s.y + m[5] * s.z, m[6] * s.x + m[7] * s.y + m[8] * s.z, far) < far) return false; } return true; }
  /** A tree under which the others wait, and a rock with enough sun between the two. */
  #places() {
    const c = this.row.home, e = Math.max(0.15, SUN.dot(c)), flat = Math.tan(Math.asin(e)), away = n.copy(SUN).addScaledVector(c, -SUN.dot(c)).normalize().negate().clone(), L = this.level.things.list.filter((t) => apart(t.dir, c) < 34), behind = (t, m) => new V().copy(t.dir).addScaledVector(away, m / R).normalize(); let best = null, k = -1e9;
    const trees = L.filter((t) => TREE.test(t.kind.name) && apart(t.dir, c) < 16).map((t) => behind(t, Math.min(7, (t.r * 0.62) / flat))).filter((d) => this.#free(d, 0.45)), rocks = L.filter((t) => t.w && !TREE.test(t.kind.name) && !/reeds|pad|cushion|rush|shuttle/.test(t.kind.name) && t.r > 0.45 && t.r < 5).flatMap((t) => [0.45, 0.65, 0.85, 1.05].map((q) => behind(t, t.r * q))).filter((d) => this.#free(d, 0.1) && !this.#sunny(d));
    for (const a of trees) for (const b of rocks) { const m = apart(a, b); if (m < 9 || m > 27) continue; let sun = 0, open = 0; for (let i = 1; i < 10; i++) { const d = new V().lerpVectors(b, a, i / 10).normalize(); if (this.#sunny(d)) sun++; if (this.#free(d, 0.25)) open++; } const s = sun + open * 1.5 - Math.abs(m - 15) * 0.25; if (s > k) { k = s; best = [b, a, m, sun, open]; } }
    if (!best) { const a = trees[0] || c.clone(); best = [rocks[0] || new Spot(c, 1).ahead(13, 0, new V()), a]; } this.best = best; [this.nest, this.den] = best; this.one.put(this.nest, SUN);
  }
  markers() { if (this.home) return []; const C = this.level.compass, den = { pos: C.place(this.den, 0.8, 'den', new V()), label: 'The others' }, it = { pos: C.place(this.one.d, 0.35, 'stray', new V()), label: this.game.noted('stray_on') ? 'It\u2019s waiting here' : STRAY.name }; return this.with ? [den] : [it]; }
  /** Called by glints.js for every picture while she is near. */
  step(dt) {
    const L = this.level, p = this.cat, G = this.game, F = L.frame, a = this.one; if (this.home) return; if (a.scare > 0) a.scare = 0; const e = L.top.dot(SUN), tan = e > 0.08 ? Math.min(2.2, 1 / Math.tan(Math.asin(Math.min(0.999, e)))) : 0; F.hereWay(SUN, n); const l = Math.hypot(n.x, n.z) || 1, S = F.ball(p.pos.x - (n.x / l) * tan * 0.17, p.pos.y, p.pos.z - (n.z / l) * tan * 0.17, this.shade).normalize(), m = apart(a.d, S), slow = !p.host && p.grounded && p.speed < 2.4; this.fear -= dt; this.late -= dt;
    if (!this.with) {
      a.go(dt, a.d, 0); if (m < 1.3 && !slow && this.fear < 0.5) { this.fear = 1.1; this.glints.ting(a); if (!this.shy && !p.host && G.state === 'play') { this.shy = true; G.hud.hint('You scared it. Go up to it slowly (hold C)', 5); } }
      if (m < 0.8 && slow && this.fear <= 0 && G.state === 'play') { this.with = true; this.glints.ting(a, 1.6); if (!G.noted('stray_on')) { G.note('stray_on'); this.earn(4, 'It likes your shadow', p.pos); L.log.began('planet:stray'); } L.log.follow('planet:stray'); if (this.told < 1) { this.told = 1; G.hud.hint('It only walks in the shade. Hold C to walk slowly, and it stays in your shadow. The others are waiting under a tree', 8); } }
    } else {
      a.go(dt, S, m < 0.045 ? 0 : clamp(m * 3.2, 0.15, QUICK), 11); if (m > BEHIND) { this.with = false; this.fear = 0.3; this.glints.ting(a, 1.2); if (this.told < 4) { this.told++; G.hud.hint('It\u2019s stopped, because it was out of your shadow. Go back to it', 5); } }
      if (apart(a.d, this.den) < 1.9) this.#there();
    }
  }
  #there() { const G = this.game, L = this.level; this.with = false; G.note('stray_home'); this.row.list.push(this.one); this.dance = 9.5; this.come = 9; this.beat = 0; this.i = 0; this.cat.happy = 1.5; this.earn(12, 'All ten of them', this.cat.pos); G.audio.gain(5); L.log.ended('planet:stray'); }
  /** All ten in a ring under the tree, and a note for each. */
  ring(dt) {
    const A = this.row.list, all = A.every((a) => !a.seat || apart(a.d, a.seat) < 0.25); this.come -= dt; if (this.come > 0 && !all) this.beat = 0.4; else { this.come = 0; this.dance -= dt; } this.t += dt; const a0 = this.t * 0.42; A.forEach((a, i) => { a.scare = 0; a.seat = new Spot(this.den, a0 + (i / A.length) * TAU).ahead(0.58, 0, a.seat || new V()); }); if ((this.beat -= dt) < 0 && this.i < 20) { this.beat = 0.36; const k = this.i++, a = A[k % A.length], f = UPHILL[k < 10 ? k : 19 - k], g = this.game.audio; g.from(this.level.frame.here(v.copy(a.d).multiplyScalar(R + a.h), new V()), () => { g.tone({ f, t: 0.5, g: 0.030, wet: 0.8, a: 0.004 }); g.tone({ f: f * 2.01, t: 0.25, g: 0.009, wet: 0.8, a: 0.004 }); }); } if (this.dance <= 0) { for (const a of A) { a.seat = null; a.sits = false; } const r = this.row; r.trail = []; const h = A[0]; for (let i = 0; i < 90; i++) r.trail.push(new Spot(h.d).d.clone()); }
  }
}
