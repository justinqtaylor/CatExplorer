import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth, wrapAngle } from '../../../core/util.js';
import { shared } from '../../../world/materials.js';

// Whoever goes along with her comes on the boat, too (core/buddies.js). They sit on the front of the roof while it is under way, stand at the rail and look down as long as she is under water, and wait beside her when it lies at the dock again.
// Out there the ground moves, so nobody walks by himself: everything here is in the measures of the boat (town/diveboat.js: x to the left, z to the bow), and they are put where they belong in every picture.

const V = THREE.Vector3, UP = new V(0, 1, 0), HALF = Math.PI / 2, v = new V(), w = new V(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), rnd = (a, b) => a + (b - a) * Math.random();
/** For the first of them and for the second: x, z, and which way he looks. */
const SPOTS = { ride: [[0.98, -0.12, 0.12], [-0.98, -0.05, -0.12]], rail: [[1.24, -1.95, HALF], [1.24, -1.0, HALF]], near: [[1.2, -2.05, -HALF], [1.18, -1.15, -HALF - 0.5]] };
/** The helm and the bench stand in the middle. Whoever comes from the other side goes round the front of them. */
const ROUND = [0.7, -0.42];

export class Crew {
  constructor(trip) { this.trip = trip; this.game = trip.game; this.boat = trip.boat; this.top = this.boat.beside.y - 0.469; this.list = []; this.where = 'ride'; }
  get leg() { return this.trip.leg; }
  /** From here on they are in his care. `now`: they are there already, because it is dark. */
  start(where) { this.list.length = 0; this.dark = true; this.go(where, true); this.game.buddies.update = (dt) => this.update(dt); }
  /** All of them to another place. */
  go(where, now) { this.where = where; for (const m of this.list) this.#send(m, now); }
  #send(m, now) {
    const [x, z, a] = SPOTS[this.where][m.n]; m.turn = a; m.still = 0; m.way = [[x, z]]; if (m.x < 0 !== x < 0 && Math.min(m.z, z) < -0.5) m.way.unshift(ROUND); if (now) { m.x = x; m.z = z; m.yaw = a; m.v = 0; m.way.length = 0; m.still = 9; }
  }
  /** Nobody's place is taken: the first one free. */
  #join(b, k) { const n = [0, 1].find((i) => !this.list.some((m) => m.n === i)) ?? 1, m = { b, k, n, x: 0, z: 0, yaw: 0, v: 0, t: rnd(0, 2), look: new V(), eye: new V(), at: 0 }; b.job = b.play = null; b.bye = b.far = b.loose = false; b.gone = 0; this.list.push(m); this.#send(m, true); this.#put(m, 0); m.eye.copy(this.#ahead(m)); b.group.visible = true; if (!this.dark) this.#pop(b); }
  #pop(b) { this.game.particles.sparkle(v.copy(b.group.position).setY(b.group.position.y + 0.2), 8, undefined, 0.3); if (b.on) b.hello(0.6); }

  /** She leaps, and the lizard gets off in time. */
  leap() { const a = this.game.anole; if (a?.on && a.group.visible) { this.off = { t: 0, p: a.group.position.clone(), q: a.group.quaternion.clone() }; a.lend(); } }
  /** She is back. */
  back() { this.#ride(); this.glad = 3.5; this.hi = 0.8; }
  #ride() { const a = this.game.anole; if (this.off && a) { if (a.on) a.ride(); else { a.group.visible = false; a.mode = 'free'; } } this.off = null; } // sent home meanwhile: gone

  update(dt) {
    const G = this.game, P = shared.uPals.value; for (const o of P) o.w = 0; // no grass out here
    for (const k of G.buddies.all) { const b = G[k]; if (!b?.trail) continue; const i = this.list.findIndex((m) => m.b === b); if (b.on && i < 0 && this.list.length < 2) this.#join(b, k); else if (!b.on && i >= 0) { this.#pop(b); b.bye = b.group.visible = false; b.job = null; this.list.splice(i, 1); } } this.dark = false;
    this.glad = Math.max(0, (this.glad || 0) - dt); if (G.state === 'play' && G.input.hit('meow')) { this.hi = 0.55; G.anole?.on && G.anole.bow(); } const hi = this.hi > 0 && (this.hi -= dt) <= 0; for (const m of this.list) { this.#step(m, dt); this.#put(m, dt); if (hi && m === this.list[0]) m.b.hello(0.5); }
    const a = G.anole; if (!a) return; a.wait = 3; if (!a.on && a.group.visible) { this.#pop(a); this.off ||= {}; this.#ride(); return; } a.update(dt); if (!this.off || a.mode !== 'lent') return;
    // He sits on the bench where she has been sitting, and looks after her
    const o = this.off, u = clamp((o.t += dt) / 0.38), e = smooth(0, 1, u), g = a.group, B = this.boat; B.world(w.copy(B.beside).setX(B.beside.x + 0.02), w); q.copy(B.group.quaternion).multiply(q2.setFromAxisAngle(UP, HALF * 0.75)); g.position.lerpVectors(o.p, w, e); g.position.y += Math.sin(Math.PI * e) * 0.06; g.quaternion.slerpQuaternions(o.q, q, e); a.how.v = 0.8 * Math.sin(Math.PI * u); a.how.cling = 1 - e; a.body.pose(dt, a.how); g.visible = true;
  }
  /** Walks to its place, turns round there, and sits down after a moment. */
  #step(m, dt) {
    const to = m.way[0]; let want = 0; if (to) { const dx = to[0] - m.x, dz = to[1] - m.z, d = Math.hypot(dx, dz), last = m.way.length < 2; want = clamp(d * 2.6 + (last ? 0.25 : 1), 0.3, 1.7); if (d < (last ? 0.03 : 0.2)) m.way.shift(); else { const a = Math.atan2(dx, dz), k = clamp(1.2 - Math.abs(wrapAngle(a - m.yaw)) * 0.7, 0.15, 1), s = Math.min(m.v * k * dt, d); m.yaw = dampAngle(m.yaw, a, 9, dt); m.x += (dx / d) * s; m.z += (dz / d) * s; } } else { m.still += dt; m.yaw = dampAngle(m.yaw, m.turn, 4, dt); } m.v = damp(m.v, want, want > m.v ? 6 : 14, dt);
    // Where he looks: ahead, at her, at the man, at the water
    const G = this.game, p = G.player, leg = this.leg; if ((m.at -= dt) < 0) { m.at = rnd(1.8, 5); m.see = Math.random(); } const cat = p.pos, hers = leg === 'jump' || this.glad > 0 || this.where === 'near' || m.see < 0.3; if (hers && leg !== 'under') m.look.set(cat.x, cat.y + 0.35, cat.z); else if (this.where === 'rail') this.boat.world(v.set(4.6, -0.4, -2.6 + m.see * 2), m.look); else if (m.see > 0.86) m.look.copy(this.trip.head); else m.look.copy(this.#ahead(m)); m.eye.lerp(m.look, 1 - Math.exp(-6 * dt));
  }
  #ahead(m) { return this.boat.world(v.set(m.x * 1.5 + ((m.see || 0.5) - 0.5) * 5, 2.9, 9), v); }
  /** On the boat as it lies in the water right now. */
  #put(m, dt) {
    const b = m.b, g = b.group, B = this.boat, still = m.still, rail = this.where === 'rail', up = this.leg === 'jump' || this.leg === 'under' || this.glad > 0; B.world(v.set(m.x, this.top, m.z), v); q.copy(B.group.quaternion).multiply(q2.setFromAxisAngle(UP, m.yaw)); const set = () => { g.position.copy(v); g.quaternion.copy(q); }; b.pos.copy(v); b.yaw = B.yaw + m.yaw; b.fear = 0; b.low = undefined; b.off.set(0, 0, 0); set(); g.updateMatrixWorld();
    if (b.joy !== undefined && this.glad > 0) b.joy = Math.max(b.joy, 0.2); if (m.k === 'robot') { const s = m.v * dt; b.Y = undefined; b.was = { x: v.x - Math.sin(b.yaw) * s, z: v.z - Math.cos(b.yaw) * s, w: g.rotation.y }; }
    w.copy(v); g.visible = true; b.show(dt, { pose: m.v > 0.12 || still < 0.8 || (rail && up) ? 'stand' : 'sit', speed: m.v, look: m.eye, soles: null }); v.copy(w); set();
  }
  /** At the end. `ok`: she gets up at the dock, and they go on with her from where they are. Otherwise she has been taken away in the middle of it, and they turn up beside her. */
  end(ok) { const G = this.game; this.#ride(); delete G.buddies.update; for (const m of this.list) { const b = m.b; if (!b.on) continue; if (ok) b.follow(this.boat.world(v.set(m.x, this.top, m.z), v), this.boat.yaw + m.yaw); else { b.group.visible = false; b.join(0.9); } } this.list.length = 0; this.glad = this.hi = 0; }
}
