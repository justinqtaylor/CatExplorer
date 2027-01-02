import * as THREE from 'three';
import { smooth } from '../../core/util.js';
import { Guest } from '../corn/away.js';
import { Runner } from '../corn/run.js';
import { DEN, MOUTH, R, apart, onIce } from './ball.js';
import { TOWERS } from './basins.js';
import { HOME as HOPPERS } from './hoppers.js';
import { onSalt, stepRing } from './salt.js';

// The donkeycorn on the small world. While she rides, the ball rolls under the two of them as it does under her alone, so nothing is different for it but the ground. When she has got off, it stays at its place on the ball, and that is where it stands and which way it looks, see Frame in ball.js.
// Water carries it, and the salt too. It does not go into the mountain, and not up to the flat stone at the very top.

const V = THREE.Vector3, UP = new V(0, 1, 0), q = new V(), w = new V(), n = new V(), turn = new THREE.Quaternion();

class Round extends Runner {
  constructor(level) { super(level); this.easy = 14; this.full = 34; this.steep = 1; this.head = 1.9; }
  /** The lakes. A little way off they lie lower than here, as everything does. */
  water(x, z) { const L = this.level, f = L.frame, X = x - f.x, Z = z - f.z, s = X * X + Z * Z; if (s > R * R * 0.5) return -99; const y = Math.sqrt(R * R - s) - R; return L.heightAt(x, z) < y - 0.002 ? y : -99; }
  fix(o) { const f = this.level.frame; o.on = f.ball(o.x, o.y, o.z, new V()); o.way = f.ballWay(o.s, 0, o.c, new V()); }
  now(o) { const f = this.level.frame; f.here(o.on, q); o.x = q.x; o.y = q.y; o.z = q.z; f.hereWay(o.way, q); const l = Math.hypot(q.x, q.z) || 1; o.s = q.x / l; o.c = q.z / l; }
  slope(x, z) { const L = this.level, f = L.frame, X = (x - f.x) / R, Z = (z - f.z) / R; L.physics.normalAt(x, z, n); return Math.hypot(n.x / n.y - X, n.z / n.y - Z); }
  /** There is no edge. */
  within() { return true; }
  past() { return false; }
  bears() { return true; }
  flies() { return true; }
  /** The way into the mountain, and the stone at the top. */
  shuns(x, z) { const L = this.level, f = L.frame; f.ball(x, L.cat.pos.y, z, w); w.normalize(); let no = 0; for (const [d, r] of (this.keep ||= [[DEN.from(MOUTH.x + 1, 0, MOUTH.z, new V()).normalize(), 9], [L.story.peak, 5]])) no = Math.max(no, r - apart(d, w)); return no; }
  shut(a, x, z) { return this.shuns(x, z) > 0 || this.level.physics.resolve(q.set(x, this.floor(x, z), z), 0.5, 1.7, this.hurdle); }
  /** Not at full speed through the middle of those who live here. */
  limit() { const L = this.level; return 14 + 40 * smooth(20, 42, Math.min(...(this.homes ||= [HOPPERS, TOWERS.d]).map((d) => apart(d, L.top)), ...L.herd.list.map((b) => b.far), ...(L.wander?.near(this.level.corn.on, 60) || []).map((b) => apart(b.d, L.top)))); }
  /** The large calm ones that are near. */
  beasts() { const L = this.level, f = L.frame, o = []; for (const b of L.herd.list) if (b.far < 16) o.push([{ pos: f.here(L.herd.spot(b), new V()), yaw: b.f.yawFor(f, b.yaw) }, 0.5 * b.size, [0.6 * b.size, 0, -0.6 * b.size]]); for (const b of L.wander?.near(L.corn.on, 16) || []) o.push([{ pos: L.wander.at(b, new V()), yaw: b.f.yawFor(f, b.yaw) }, 0.5 * b.size, [0.8 * b.size, 0, -0.8 * b.size]]); return o; }
}

export default class Corn extends Guest {
  constructor(level) { super(level, new Round(level), { lum: 0.9 }); this.on = new V(); this.way = new V(); this.trail.round = 1 / (2 * R); this.glow.far = 55; this.wash.mesh.renderOrder = 4; /* the water here is drawn later than elsewhere */ }
  seen = 230; awake = 60;
  posts() { return []; }
  /** While she comes down in the shuttle the one who watches is what counts. */
  apart(a) { if (this.rider) return 0; const L = this.level; return L.landing.mode === 'still' ? apart(w.copy(this.on).normalize(), L.top) : a.pos.distanceTo(L.game.camera.position); }
  get dim() { const L = this.level; return L.landing.mode === 'still' ? 1 - smooth(230, 260, this.apart(this.a)) : 0; }
  /** With so many hills and so little horizon the band of color is not enough. */
  markers() { return this.meet || this.rider ? [] : [this.level.lead(w.copy(this.on).setLength(this.on.length() + 1.5).clone(), 'The donkeycorn', this)]; }

  stand(x, z) { super.stand(x, z); this.#keep(); }
  /** Writes down where it is on the ball. */
  #keep() { const f = this.level.frame, a = this.a; f.ball(a.pos.x, a.pos.y, a.pos.z, this.on); f.ballWay(Math.sin(a.yaw), 0, Math.cos(a.yaw), this.way); }
  update(dt) {
    const f = this.level.frame, a = this.a; if (!this.meet && !this.rider) { f.here(this.on, a.pos); f.hereWay(this.way, w); a.yaw = Math.atan2(w.x, w.z); }
    super.update(dt); if (this.meet) return; this.#keep(); if (this.rider) return;
    // From farther away one sees that the ground is round: it leans with it
    turn.setFromUnitVectors(UP, q.set(a.pos.x - f.x, a.pos.y + R, a.pos.z - f.z).normalize()); if (a.group.visible) a.group.quaternion.premultiply(turn); if (this.glow.mesh.visible) this.glow.mesh.quaternion.premultiply(turn); this.#block(a);
  }
  /** On the salt, and beside the large animals, there is something else to do as well. What she looks at decides. */
  target(p) { const t = super.target(p); if (t) { const x = this.a.pos.x - p.pos.x, z = this.a.pos.z - p.pos.z; if (x * Math.sin(p.yaw) + z * Math.cos(p.yaw) > 0.6 * Math.hypot(x, z)) t.weight = -1.8; } return t; }
  /** She does not walk through it. */
  #block(a) { const p = this.cat; if (p.host || a.up || Math.abs(p.pos.y - a.pos.y) > 0.75) return; const s = Math.sin(a.yaw), c = Math.cos(a.yaw); for (const k of [0.30, -0.02, -0.34]) { const dx = p.pos.x - a.pos.x - s * k, dz = p.pos.z - a.pos.z - c * k, d = Math.hypot(dx, dz); if (d < 0.36 && d > 1e-4) { const m = Math.min((0.36 - d) / d, 0.08 / d); p.pos.x += dx * m; p.pos.z += dz * m; } } }
  puff(at, k) { if (!onSalt(this.level.top) && !onIce(this.level.top)) super.puff(at, k); }
  /** On the salt every hoof draws its ring, and on both it rings. */
  step(a, x, z, g, back) { const L = this.level, A = this.game.audio, salt = onSalt(L.top); if (!salt && !onIce(L.top)) return super.step(a, x, z, g, back); if (salt && (a.v < 16 || back)) stepRing(L.frame.ball(x, 0, z, new V())); A.tone({ f: 392 * [1, 1.125, 1.25, 1.5][Math.floor(Math.random() * 4)], f1: 380, t: 0.16, g: 0.018 * g, wet: 0.7 }); A.hiss({ f0: 3200, t: 0.03, g: 0.03 * g, q: 2 }); }
  flies(a, dt, s, c) { if (onSalt(this.level.top) || onIce(this.level.top)) this.spray(a, dt, s, c); }
}
