import * as THREE from 'three';
import { clamp, damp, lerp, smooth, wrapAngle } from '../../core/util.js';
import { Toy } from '../toy.js';
import { world } from './air.js';
import { R, apart, at, heightTo } from './ball.js';
import { RoundPhysics } from './physics.js';
import { fetchShapes } from './shapes.js';
import { Neck, Small, leg } from './small.js';
import { wildFind } from './waders.js';

// The ones with three legs. In front they are built like antelopes. Behind there is only one leg, a strong one in the middle.
// When they walk, one foot after the other goes ahead, always in the same order, and two of the three are on the ground: left, right, back. The body leans to the side that carries it. When they run, the two in front come down almost together, and the one behind swings through between them and pushes off, as with a hare. In between there is no foot on the ground at all.
// If somebody runs, they run along. If somebody sits still, one of them comes to have a look.

const V = THREE.Vector3, Q = THREE.Quaternion, X = new V(1, 0, 0), v = new V(), w = new V(), u = new V(), n = new V(), hip = new V(), knee = new V(), sole = new V(), fet = new V(), eye = new V(), q0 = new Q(), q1 = new Q(), q2 = new Q(), q3 = new Q(), qh = new Q(), qi = new Q(), e0 = new THREE.Euler(), TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), frac = (x) => x - Math.floor(x);
export const HOME = at(256, -14); const WIDE = 15, SEEN = 110, PACE = 0.95, RUN = 6.2;
/** How much of a run it is, at so many of its own lengths per second. How far one round of all three goes, what part of it a foot is down, and when it is each foot's turn: left, right, back. */
const fast = (s) => smooth(1.5, 3, s), stride = (s) => 0.50 + 0.45 * s, duty = (s) => lerp(0.72, 0.34, smooth(0.9, 5, s)), turn = (i, s) => (i === 2 ? 0 : i ? lerp(0.333, 0.44, fast(s)) : lerp(0.667, 0.54, fast(s)));
const BAND = [{ size: 1 }, { size: 0.92 }, { size: 0.96 }, { size: 0.55, young: true }];

class Tripod extends Small {
  constructor(shape, into, o, flock) {
    super(shape, into, { ...o, wade: 0.15, grain: 0.8, layers: 4 }); Object.assign(this, { flock, young: !!o.young }); this.solid = new RoundPhysics(this.f, flock.level.things); const r = this.rest; this.neck = new Neck(['neck', 'neck2', 'head'].map((k) => [r[k].z, r[k].y]), [this.tip.z, this.tip.y]);
    this.legs = ['fl', 'fr', 'h'].map((name, i) => { const P = ['', '1', '2', '3'].map((k) => r[name + k]), B = ['', '1', '2', '3'].map((k) => this.B[name + k]), up = P[2].clone().sub(P[1]), low = P[3].clone().sub(P[2]), all = P[3].clone().sub(P[0]); return { i, front: i < 2, P, top: B[0], B: B.slice(1), par: i < 2 ? 'chest' : 'body', a: up.length(), b: low.length(), up: up.normalize(), low: low.normalize(), arm: P[1].clone().sub(P[0]), lean: Math.atan2(all.z, -all.y), back: new V([0.06, -0.06, 0][i], 0, i < 2 ? 1 : -1), at: new V(), from: new V(), here: new V(), down: false, was: 0, since: 0, yaw: 0, fromYaw: 0, tip: 0, tilt: 0, roll: 0, bent: 0, short: 0 }; });
    this.want = { look: null, dip: 0, meet: 0, chew: 0 }; this.ph = Math.random(); this.vTo = this.dip = this.h = this.pitch = this.lookY = this.lookX = this.carry = this.low = this.meetK = this.chew = this.tail = this.side = 0; this.goal = [0.95, 0.3]; this.ear = [0, 0]; this.flick = [rnd(1, 6), rnd(1, 6)]; this.run = null; this.plan = Math.random() * 0.2; this.swerve = 0; this.on = new V(); this.leap = null; if (this.young) { this.B.head.scale.setScalar(1.28); this.B.tail.scale.setScalar(0.8); }
  }

  // ---- Its feet ----
  #under(L, yaw, out) { const s = Math.sin(yaw), c = Math.cos(yaw), k = this.size, x = L.P[3].x * k, z = L.P[3].z * k; return out.set(this.pos.x + c * x + s * z, 0, this.pos.z - s * x + c * z); }
  #floor(x, z) { const g = this.ground.heightAt(x, z), y = this.solid.ground(x, z, g + 0.35).y; return Math.max(g, Math.min(y, g + 0.35)); }
  #plant(L, x, z) { const y = this.#floor(x, z), s = Math.sin(this.yaw), c = Math.cos(this.yaw), H = (a, b) => this.ground.heightAt(x + s * a + c * b, z + c * a - s * b); L.here.set(x, y, z); this.f.ball(x, y, z, L.at); L.down = true; L.yaw = this.yaw; L.tilt = clamp(Math.atan2(H(-0.12, 0) - H(0.15, 0), 0.27), -0.5, 0.5); L.roll = clamp(Math.atan2(H(0, 0.1) - H(0, -0.1), 0.2), -0.4, 0.4); }
  stand() { for (const L of this.legs) { this.#under(L, this.yaw, L.here); this.#plant(L, L.here.x, L.here.z); L.tip = 0; } this.h = this.#level(true); }
  /** How high the body is over its feet, and how it leans on a slope: between the two in front and the one behind. */
  #level(now) { const y = (i) => { const L = this.legs[i]; if (L.down) return L.here.y; this.#under(L, this.yaw, v); return this.#floor(v.x, v.z); }, k = this.size, f = (y(0) + y(1)) / 2, b = y(2), z = -this.legs[2].P[3].z, m = this.legs[0].P[3].z + z; this.leanTo = clamp(Math.atan2(b - f, m * k), -0.45, 0.45) * 0.8; if (now) this.pitch = this.leanTo; return lerp(b, f, z / m); }
  #step(dt) {
    const k = this.size, s0 = this.v / k, l = stride(s0) * k, D = duty(s0), s = Math.sin(this.yaw), c = Math.cos(this.yaw), half = (D * l) / 2, turning = Math.abs(this.bend) * 0.5 * k; let off = 0; for (const L of this.legs) { this.f.here(L.at, L.here); this.#under(L, this.yaw, v); L.far = Math.hypot(L.here.x - v.x, L.here.z - v.z); off = Math.max(off, L.far); }
    const go = Math.max(this.v, turning, off > 0.13 * k || this.legs.some((L) => !L.down) ? 0.6 * k : 0), pace = go / l, busy = Math.max(this.v, turning) > 0.1; this.ph = frac(this.ph + pace * dt); if (this.leap) return this.#tuck(dt);
    for (const L of this.legs) {
      const p = frac(this.ph + turn(L.i, s0)), round = p < L.was - 0.5; L.was = p;
      if (L.down) { L.bent = 0; if (go > 0.05 && ((p >= D && !round && (busy || L.far > 0.08 * k)) || L.far > half + 0.2 * k)) { L.down = false; L.since = p; L.from.copy(L.at); L.fromYaw = L.yaw; L.fromTip = L.tip; } else continue; }
      else if (round) { this.#under(L, this.yaw, v); const m = this.v > 0.15 ? half : 0; w.set(v.x + s * m, 0, v.z + c * m); if (Math.hypot(L.here.x - w.x, L.here.z - w.z) < 0.4 * k) w.copy(L.here); this.#plant(L, w.x, w.z); if (busy) this.flock.fall(this, L); continue; }
      const t = clamp((p - L.since) / Math.max(0.05, 1 - L.since)), left = (1 - p) / Math.max(pace, 0.05), way = Math.min(left * this.v, l), later = this.yaw + clamp(this.bend * Math.min(left, 0.8), -0.6, 0.6), m = (this.v > 0.15 ? half : 0) + way, e = t * t * (3 - 2 * t); this.#under(L, later, v); const x = v.x + Math.sin(later) * m, z = v.z + Math.cos(later) * m, y = this.#floor(x, z); this.f.here(L.from, w); L.here.set(lerp(w.x, x, e), lerp(w.y, y, e) + Math.sin(Math.PI * t ** 0.8) * (L.front ? 0.040 + 0.042 * s0 : 0.040 + 0.028 * s0) * k * Math.min(1, 0.4 + go), lerp(w.z, z, e)); const g = this.ground.heightAt(L.here.x, L.here.z); if (L.here.y < g) L.here.y = g; this.f.ball(L.here.x, L.here.y, L.here.z, L.at);
      L.yaw = L.fromYaw + wrapAngle(later - L.fromYaw) * e; L.bent = Math.sin(Math.PI * Math.min(1, t * 1.1)) * (1 + 0.5 * fast(s0)); L.tip = Math.max(0, lerp(Math.max(L.fromTip, 0.35), 0, smooth(0.35, 0.9, t))) + lerp(0.42, 0.7, fast(s0)) * Math.sin(Math.PI * Math.min(1, t * 1.4)) * Math.min(1, go); L.tilt = damp(L.tilt, 0, 6, dt); L.roll = damp(L.roll, 0, 6, dt);
    }
  }
  /** During a leap straight up all three hang below it. */
  #tuck(dt) { for (const L of this.legs) { this.#under(L, this.yaw, v); L.down = false; L.here.set(v.x, this.h + this.leap.y + 0.10 * this.size * smooth(0, 0.1, this.leap.y), v.z); this.f.ball(L.here.x, L.here.y, L.here.z, L.at); L.yaw = this.yaw; L.tip = damp(L.tip, 0.9, 12, dt); L.bent = damp(L.bent, 0.7, 10, dt); L.tilt = L.roll = 0; L.from.copy(L.at); L.since = 0; L.fromTip = L.tip; L.fromYaw = L.yaw; } }
  /** From the foot up: the heel lifts as far as it has to, the uppermost part of the leg follows, and the two in between reach for the foot. */
  #leg(L) {
    const k = this.size, B = this.B, H = this.hull.position, P = L.P, chest = L.front; q0.copy(B.body.quaternion); hip.copy(this.rest.body).add(v.copy(B.body.position).sub(this.rest.body)); if (chest) { hip.add(v.copy(this.rest.chest).sub(this.rest.body).applyQuaternion(q0)); q0.multiply(B.chest.quaternion); } hip.add(v.copy(P[0]).sub(this.rest[L.par]).applyQuaternion(q0));
    sole.copy(L.here).sub(H).applyQuaternion(qh).divideScalar(k); q1.copy(qh).multiply(q2.setFromEuler(e0.set(L.tilt, L.yaw, L.roll, 'YXZ'))); const high = P[3].y, toe = chest ? 0.075 : 0.105, most = (L.a + L.b) * 0.9985, reach = sole.z - P[3].z, glide = clamp(reach * (chest ? 0.2 : 0.06), -0.10, 0.10); hip.z += glide; hip.y -= Math.abs(glide) * 0.2; let tip = L.tip;
    for (let i = 0; i < 24; i++) { const c = Math.cos(tip), s = Math.sin(tip); fet.set(0, high * c + toe * s, toe + high * s - toe * c).applyQuaternion(q1).add(sole); v.copy(fet).sub(hip); const lean = Math.atan2(v.z, -v.y) - L.lean, a = -(lean * (chest ? 0.80 : 0.62) + L.bent * (chest ? 0.14 : 0.26)); q2.setFromAxisAngle(X, a); knee.copy(L.arm).applyQuaternion(q2).add(hip); const far = knee.distanceTo(fet); if (!i) L.short = far - most; if (far <= most || tip > 1.15) break; tip += 0.05; }
    if (L.down) L.tip = Math.max(0, tip); qi.copy(q0).invert(); L.top.quaternion.copy(qi).multiply(q2); L.top.position.copy(P[0]).sub(this.rest[L.par]).add(v.set(0, -Math.abs(glide) * 0.2, glide).applyQuaternion(qi)); q3.copy(q1).multiply(qi.setFromAxisAngle(X, tip)); leg(L, q2, knee, fet, q3, L.back); if (L.down) L.tip = damp(L.tip, 0, 10, this.dt);
  }

  // ---- The rest of it ----
  #pose(dt) {
    this.dt = dt; const k = this.size, W = this.want, B = this.B, t = this.t, H = this.hull, s0 = this.v / k, D = duty(s0), walk = smooth(0.12, 0.7, s0), g = fast(s0), slow = walk * (1 - g), a = (this.ph - D / 2) * TAU, mid = (i) => Math.cos((frac(this.ph + turn(i, s0)) - (D + 1) / 2) * TAU); let short = -1; for (const L of this.legs) if (L.down) short = Math.max(short, L.short); this.low = damp(this.low, clamp(this.low + short + 0.004, 0, 0.2), short > -0.004 ? 12 : 2, dt);
    // When one of the two in front is in the air, the weight goes over to the other. In a run it rocks: down in front when those two carry it, up in front when the one behind pushes
    this.side = damp(this.side, slow * (mid(1) - mid(0)) * 0.019, 12, dt); const y = this.#level(); this.h = Math.abs(this.h - y) > 1 ? y : damp(this.h, y, 6 + 6 * g, dt); this.pitch = damp(this.pitch, this.leanTo, 4, dt); this.dip = damp(this.dip, W.dip, 1.6, dt); const N0 = smooth(0, 1, this.dip), rock = -0.105 * g * Math.cos(a) - 0.018 * slow * Math.cos(a + 0.6), hop = -0.042 * g * Math.cos(a * 2) - 0.012 * g + 0.008 * slow * Math.cos(a * 3), up = this.leap ? this.leap.y : 0, s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    H.position.set(this.pos.x + c * this.side * k, this.h + up + (hop - this.low - 0.010 * walk - 0.055 * N0 + 0.003 * Math.sin(t * 1.6)) * k, this.pos.z - s * this.side * k); H.rotation.set(this.pitch + rock + 0.10 * N0 + (this.leap ? -0.14 : 0), this.yaw, -this.side * 1.1 - clamp(this.bend, -1.5, 1.5) * 0.10 * g, 'YXZ'); qh.copy(H.quaternion).invert();
    const flex = Math.sin(a) * 0.13 * g; B.body.rotation.set(flex * 0.5, this.side * 1.2, 0, 'YXZ'); B.body.position.copy(this.rest.body); B.chest.rotation.set(-flex, -this.side * 1.8 + clamp(this.bend, -1, 1) * 0.09, -this.side * 0.8, 'YXZ'); for (const L of this.legs) this.#leg(L);
    // The head stays level, whatever the body does below it. It nods a little with each foot
    let ly = clamp(this.bend * 0.5, -0.6, 0.6) + (1 - walk) * (Math.sin(t * 0.23 + this.flock.list.indexOf(this)) * 0.45 + Math.sin(t * 0.57) * 0.12), lx = 0; if (W.look) { this.f.here(W.look, w); w.sub(H.position).applyQuaternion(qh).divideScalar(k); const b = Math.atan2(w.x, w.z); if (Math.abs(b) < 2.5) { ly = clamp(b, -1.6, 1.6); lx = clamp(Math.atan2(1.45 - w.y, Math.max(0.4, Math.hypot(w.x, w.z) - 0.6)) - 0.12, -0.35, 0.8); } }
    this.lookY = damp(this.lookY, ly * (1 - 0.6 * N0), 3, dt); this.lookX = damp(this.lookX, lx, 3, dt); this.carry = damp(this.carry, W.look && !g ? 0 : 0.10 * walk + 0.42 * g, 2.5, dt); for (const i of [0, 1]) this.goal[i] = damp(this.goal[i], W.goal ? W.goal[i] : [0.95, 0.3][i], 4, dt); this.chew = damp(this.chew, W.chew, 3, dt); this.meetK = damp(this.meetK, W.meet, 2, dt);
    const N = N0 > 0.001 ? this.neck.reach(this.goal, lerp(2.5, 2.2, this.meetK)) : [0, 0, 0], P = this.lookX * (1 - N0), late = smooth(0.35, 1, this.dip), Yw = this.lookY, C = this.carry - (this.pitch + rock) * 0.7 + flex * 0.5, nod = slow * Math.sin(a * 3) * 0.02; [['neck', C + P * 0.2 + nod, 0.25], ['neck2', C * 0.1 + P * 0.25 - nod * 0.4, 0.33], ['head', -C * 0.95 + P * 0.55 - nod * 0.6, 0.42]].forEach(([name, x, m], i) => B[name].rotation.set(lerp(x, N[i], i === 2 ? late : N0), Yw * m, i === 2 ? -Yw * 0.06 + this.meetK * Math.sin(t * 0.9) * 0.10 : 0, 'YXZ')); if (this.chew > 0.02) B.head.rotation.y += Math.sin(t * 9) * 0.035 * this.chew;
    for (const [i, name] of ['el', 'er'].entries()) { const x = i ? -1 : 1; if ((this.flick[i] -= dt) < 0) this.flick[i] = rnd(1, 6); const f = this.flick[i] < 0.3 ? Math.sin((this.flick[i] / 0.3) * TAU) * 0.4 : 0; this.ear[i] = damp(this.ear[i], (W.look ? 0.35 : 0) - 0.55 * g, 4, dt); B[name].rotation.set(0, -x * (this.ear[i] + f), x * (Math.sin(t * 0.8 + i) * 0.05 + 0.15 * g), 'YXZ'); }
    this.tail = damp(this.tail, g * 0.75 + (this.leap ? 0.9 : 0), 4, dt); B.tail.rotation.set(-this.tail + rock, Math.sin(t * 1.3) * 0.12 * (1 - g) + slow * Math.sin(a) * 0.10, 0, 'YXZ'); B.tail2.rotation.set(-this.tail * 0.5 + 0.1 * g * Math.sin(a - 1), Math.sin(t * 1.3 - 0.8) * 0.2 * (1 - g), 0, 'YXZ'); this.blink(dt, this.meetK * 0.5);
  }

  // ---- Where it goes ----
  still(dt) { this.vTo = 0; this.bend = damp(this.bend, 0, 6, dt); }
  #free(yaw, far) {
    const P = this.pos, s = Math.sin(yaw), c = Math.cos(yaw), k = Math.max(0.7, this.size), G = this.ground.heightAt; let h = G(P.x, P.z); for (const m of far ? [1.1, 2.2, 3.6, 5.2] : [0.9, 1.7]) { const x = P.x + s * m * k, z = P.z + c * m * k, y = G(x, z); if (y < 0.35 || Math.abs(y - h) > 0.55 * (far ? 1.5 : 1)) return false; h = y; if (this.solid.resolve(n.set(x, y, z), 0.34 * k, 1.7 * k, 0.35)) return false; for (const o of this.flock.list) if (o !== this && o.on.distanceTo(this.on) < 9) { this.f.here(o.on, u); if (Math.hypot(x - u.x, z - u.z) < 0.55 && Math.hypot(P.x - u.x, P.z - u.z) > 0.6) return false; } } return true;
  }
  /** Toward a place in its own world, around whatever is in the way. */
  head(dt, x, z, speed) {
    const yaw = Math.atan2(x - this.pos.x, z - this.pos.z); if ((this.plan -= dt) < 0) { this.plan = 0.12 + Math.random() * 0.05; const s = this.swerve < 0 ? -1 : 1, find = (far) => { for (const o of [0, 0.3, -0.3, 0.6, -0.6, 1, -1, 1.5, -1.5, 2.1, -2.1, 2.7]) if (this.#free(yaw + o * s, far)) return o * s; return null; }; let best = find(speed > 2.5); this.tight = best === null && speed > 2.5; if (this.tight) best = find(false); this.barred = best === null; this.swerve = best ?? 0; } if (this.tight) speed = Math.min(speed, 2.5);
    const off = wrapAngle(yaw + this.swerve - this.yaw), most = speed > 2.5 ? 2.0 : 1.1; this.bend = damp(this.bend, clamp(off * 2.2, -most, most), 5, dt); this.vTo = this.barred ? 0 : speed * lerp(1, speed > 2.5 ? 0.5 : 0.1, smooth(0.5, 1.7, Math.abs(off))); return Math.hypot(x - this.pos.x, z - this.pos.z);
  }
  face(dt, x, z) { const a = wrapAngle(Math.atan2(x - this.pos.x, z - this.pos.z) - this.yaw); this.vTo = 0; this.bend = damp(this.bend, Math.abs(a) > 0.08 ? clamp(a * 2, -0.9, 0.9) : 0, 5, dt); return Math.abs(a); }
  #at(d, out) { return this.f.here(v.copy(d).multiplyScalar(R + heightTo(d.x, d.y, d.z)), out); }

  update(dt) {
    this.t += dt; const W = this.want; W.dip = W.meet = W.chew = 0; W.look = null; if (!this.run || this.run.next(dt).done) { this.run = this.life(); this.run.next(dt); }
    this.v = damp(this.v, this.vTo, this.vTo > this.v ? (this.vTo > 3 ? 3 : 1.9) : 2.6, dt); if (this.v < 0.02 && !this.vTo) this.v = 0; this.roll(dt); const P = this.pos; if (this.solid.resolve(n.copy(P), 0.24 * this.size, 1.6 * this.size, 0.35)) { P.x += clamp(n.x - P.x, -0.05, 0.05); P.z += clamp(n.z - P.z, -0.05, 0.05); } if (this.v > 1.5) { /* never right through her */ const [x, z] = this.flock.spotOf(this), a = P.x - x, b = P.z - z, m = Math.hypot(a, b); if (m < 0.85 && m > 1e-3) { const q = Math.min(0.85 - m, dt * 2.6) / m; P.x += a * q; P.z += b * q; } } this.pos.y = this.ground.heightAt(this.pos.x, this.pos.z); this.f.ball(this.pos.x, this.pos.y + 0.9 * this.size, this.pos.z, this.on); this.#step(dt); this.#pose(dt); this.lay();
  }
  *wait(s, each) { for (let t = 0, dt = 0; t < s; t += dt) { dt = yield; this.still(dt); if (each?.(dt, t) === false) return; } }
  /** To a place on the ball. */
  *go(d, speed, near = 0.6, most = 30) { let dt = yield; for (let t = 0; t < most; t += dt) { this.#at(d, w); const m = Math.hypot(w.x - this.pos.x, w.z - this.pos.z); if (m < near) return true; this.head(dt, w.x, w.z, Math.min(speed, 0.45 + m * 0.7)); dt = yield; } return false; }
  *life() {
    const F = this.flock; for (;;) {
      const r = Math.random(), far = apart(this.d, HOME); if (r < 0.42 || far > WIDE) { yield* this.go(F.place(this), this.young ? 1.3 : PACE * rnd(0.85, 1.15)); continue; }
      if (r < 0.72) yield* this.wait(rnd(5, 11), (dt, t) => { this.want.dip = this.want.chew = 1; this.want.goal = [0.93 + 0.05 * Math.sin(t * 0.8), 0.30 + 0.05 * Math.sin(t * 1.3)]; }); else if (this.young && r < 0.86) yield* this.jump(); else yield* this.wait(rnd(2, 6), () => { if (F.far(this) < 14) this.want.look = F.eye; });
    }
  }
  /** Straight up from all three feet at once, just because it feels like it. */
  *jump() { for (let i = 0, m = 1 + Math.floor(Math.random() * 3); i < m; i++) { this.v = 0; for (let t = 0, dt = 0; t < 0.62; t += dt) { dt = yield; this.still(dt); const s = Math.min(1, t / 0.6); this.leap = { y: 1.55 * s * (1 - s) }; } this.leap = null; for (const L of this.legs) { this.#under(L, this.yaw, v); this.#plant(L, v.x, v.z); L.was = 0; this.flock.fall(this, L); } yield* this.wait(0.12); } }
  /** Together with her: each has a place of its own beside her and a little ahead. */
  *along(side, ahead) {
    const F = this.flock, p = F.cat, G = F.level.frame; let dt = yield; for (let t = 0, idle = 0; t < 40 && idle < 1.2; t += dt) { idle = p.speed > 2.4 ? 0 : idle + dt; const m = ahead + p.speed * 0.9; G.ball(p.pos.x + Math.sin(p.yaw) * m + Math.cos(p.yaw) * side, 0, p.pos.z + Math.cos(p.yaw) * m - Math.sin(p.yaw) * side, u).normalize(); this.#at(u, w); const d = Math.hypot(w.x - this.pos.x, w.z - this.pos.z), s = Math.sin(this.yaw), c = Math.cos(this.yaw), behind = (w.x - this.pos.x) * s + (w.z - this.pos.z) * c - p.speed * 0.9; if (d > 45) return; this.head(dt, w.x, w.z, clamp(p.speed + behind * 0.9, 1.2, Math.max(RUN, p.speed + 4))); dt = yield; }
    yield* this.wait(rnd(1.5, 3), () => { this.want.look = F.eye; });
  }
  /** Comes to see who is sitting there, a few steps at a time. */
  *greet() {
    const F = this.flock, k = this.size, reach = 1.02 * k; yield* this.wait(0.7, () => { this.want.look = F.eye; }); let dt = yield; for (let t = 0, stop = 0; t < 26; t += dt) { if (!F.calm) return; this.want.look = F.eye; const [x, z] = F.spotOf(this), d = Math.hypot(x - this.pos.x, z - this.pos.z); this.f.here(F.nose, w); const way = Math.atan2(w.x - x, w.z - z), a = wrapAngle(Math.atan2(this.pos.x - x, this.pos.z - z) - way), side = Math.abs(a) > 0.9; if (!side && d < reach + 0.05) break; if ((stop -= dt) < -2.4) stop = d > 2 ? 0.9 : 0; if (stop > 0) this.still(dt); else if (side) { /* not from behind: around her first */ const b = way + a - Math.sign(a) * Math.min(0.7, Math.abs(a)), r = Math.max(1.6 * k, 1.1); this.head(dt, x + Math.sin(b) * r, z + Math.cos(b) * r, 0.85); } else this.head(dt, x, z, clamp((d - reach) * 0.8, 0.22, 0.85)); dt = yield; }
    for (let t = 0; t < 2 && F.calm; t += dt) { this.want.look = F.eye; if (this.face(dt, ...F.spotOf(this)) < 0.12) break; dt = yield; } let told = 0; for (let t = 0; t < 7 && F.calm; t += dt) { this.still(dt); this.f.here(F.nose, w).sub(this.hull.position).applyQuaternion(qh.copy(this.hull.quaternion).invert()).divideScalar(k); Object.assign(this.want, { dip: 1, meet: 1, look: F.eye, goal: [clamp(Math.hypot(w.x, w.z) - 0.05 / k, 0.6, 1.25), clamp(w.y + 0.01, 0.12, 1.1)] }); if (this.dip > 0.88 && !told && Math.hypot(w.x, w.z) > 0.5) { told = t + 0.01; F.met(this); } if (told && t > told + 3.4) break; dt = yield; } yield* this.wait(2, () => { this.want.look = F.eye; });
  }
  /** A few leaps out of the way, and then it looks back. */
  *off() { const F = this.flock, [x, z] = F.spotOf(this), a = Math.atan2(this.pos.x - x, this.pos.z - z) + rnd(-0.7, 0.7), d = this.f.ball(this.pos.x + Math.sin(a) * 9, 0, this.pos.z + Math.cos(a) * 9, new V()).normalize(); yield* this.go(d, 4.6, 1.5, 3); for (let t = 0, dt = yield; t < 1.4; t += dt) { this.want.look = F.eye; this.face(dt, ...F.spotOf(this)); dt = yield; } }
  detail(d, low) { const near = d < (low ? 5 : 20) * Math.max(0.6, this.size); this.near.visible = near; this.far.visible = !near; this.near.castShadow = this.far.castShadow = d < (low ? 12 : 50); if (this.hair) this.hair.visible = near && !low && d < 5.5; }
}

export class Tripods extends Toy {
  constructor(level) { super(level, 'wild'); this.list = []; this.eye = new V(); this.nose = new V(); this.top = new V(0, 1, 0); this.calm = 0; this.rest = 4; this.ran = 0; this.quiet = 0; this.live = false; this.ready = fetchShapes('planet_later.bin').then(async ({ shapes }) => { const G = (this.group = new THREE.Group()); this.group.visible = false; for (const o of BAND) this.list.push(new Tripod(shapes.tripod, G, { ...o, fine: !!level.photo, seed: 40 + this.list.length * 2.3 }, this)); level.globe.add(G); await level.prime(G); }); }
  far(a) { return apart(a.d, this.top); }
  spotOf(a) { a.f.here(v.copy(this.top).setLength(R), u); return [u.x, u.z]; }
  /** Somewhere to go, dry and with room around it, and not on somebody else. */
  place(a) { const c = a.young ? this.list[0].d : HOME, m = a.young ? 5 : WIDE * 0.85; X0.set(c.y, c.z, -c.x).cross(c).normalize(); Z0.crossVectors(c, X0); let d; for (let i = 0; i < 16; i++) { const b = rnd(0, TAU), r = Math.sqrt(Math.random()) * m; d = new V().copy(c).addScaledVector(X0, (Math.cos(b) * r) / R).addScaledVector(Z0, (Math.sin(b) * r) / R).normalize(); if (heightTo(d.x, d.y, d.z) < 0.6 || this.list.some((o) => o !== a && apart(o.d, d) < 1.8)) continue; this.level.frame.here(v.copy(d).multiplyScalar(R + heightTo(d.x, d.y, d.z)), w); if (!this.level.physics.resolve(w, 0.7, 1.6, 0.35)) break; } return d; }
  near(b, m) { return this.live ? this.list.filter((a) => a.on.distanceTo(b) < m) : []; }

  #from(a, m, make) { const d = this.far(a); if (d > m || this.level.cavern.in || this.level.story?.hush.on) return; this.game.audio.from(this.level.frame.here(a.on, u).clone(), () => make(clamp(1 - d / m) ** 1.3, this.game.audio)); }
  fall(a, L) { this.#from(a, 15, (g, A) => { g *= a.size * (0.5 + 0.12 * Math.min(6, a.v)); A.tone({ f: L.front ? 150 : 104, f1: L.front ? 78 : 56, t: 0.09, g: 0.075 * g, a: 0.003 }); A.hiss({ f0: 700, f1: 300, t: 0.06, g: 0.030 * g, q: 0.7 }); }); if (a.v > 3 && !L.front && this.far(a) < 14) this.game.particles.dust(this.level.frame.here(L.at, w), 2, this.level.dust); }
  /** Three soft notes, one after the other. */
  call(a) { const f = (a.young ? 430 : 250) * rnd(0.96, 1.05); this.#from(a, 45, (g, A) => { [1, 1.26, 1.12].forEach((k, i) => { for (const [m, q] of [[1, 0.055], [2, 0.022], [3, 0.008]]) A.tone({ f: f * k * m, f1: f * k * m * 1.05, t: 0.24, g: q * g, a: 0.05, delay: i * 0.21, wet: 0.5 }); }); }); }
  met(a) { const p = this.cat; p.happy = Math.max(p.happy, 0.8); this.call(a); this.rest = 50; wildFind(this, 'tripod', 5, 'Nose to nose'); }
  /** She doesn't walk through their legs. */
  #block(a) { const p = this.cat, F = this.level.frame; if (p.host || this.far(a) > 2.5) return; for (const L of a.legs) { F.here(L.at, w); const x = p.pos.x - w.x, z = p.pos.z - w.z, d = Math.hypot(x, z), r = 0.11 + 0.08 * a.size; if (d < r && d > 1e-4 && Math.abs(p.pos.y - w.y) < 0.8 * a.size) { const m = Math.min((r - d) / d, 0.06 / d); p.pos.x += x * m; p.pos.z += z * m; } } }

  update(dt) {
    const L = this.level, p = this.cat, F = L.frame, low = L.things.low; if (!this.list.length || dt <= 0) return; dt = Math.min(dt, 0.05); this.top.copy(L.top); eye.copy(world.uEye.value); const lead = this.list[0], d0 = this.live ? Math.min(...this.list.map((a) => this.far(a))) : apart(HOME, this.top), was = this.live; this.live = !L.cavern.in && eye.length() - R < 60 && d0 < (was ? SEEN + 15 : SEEN); this.group.visible = this.live; if (!this.live) return;
    if (!was) for (const a of this.list) { a.run = null; a.v = a.bend = 0; a.leap = null; const d = a.young ? this.place(a) : apart(a.d, HOME) < 0.01 || apart(a.d, HOME) > WIDE * 2 || !a.placed ? this.place(a) : a.d.clone(); a.placed = true; a.put(d, rnd(0, TAU)); a.stand(); }
    F.ball(p.pos.x, p.pos.y + 0.36, p.pos.z, this.eye); F.ball(p.pos.x + Math.sin(p.yaw) * 0.30, p.pos.y + 0.34, p.pos.z + Math.cos(p.yaw) * 0.30, this.nose); this.rest -= dt; this.quiet -= dt; this.calm = !p.host && p.grounded && p.speed < 0.3 ? this.calm + dt : 0; const run = p.host ? 0 : p.speed;
    // Somebody runs past: they run along, on both sides of her
    if (run > 3.6 && d0 < 9 && this.quiet < 0) { this.quiet = 14; this.ran = 0; this.game.audio && this.call(lead); [[-1.5, 0.8], [1.6, 0.5], [2.9, -0.8], [-2.6, -0.9]].forEach((o, i) => { if (this.far(this.list[i]) < 26) { this.list[i].run = this.list[i].along(...o); this.list[i].leap = null; } }); this.together = true; }
    if (this.together) { const with_ = this.list.filter((a) => a.v > 2.5 && this.far(a) < 6).length; if (with_ > 1 && run > 2.5) { if ((this.ran += dt) > 3.5) { this.together = false; this.quiet = 6; p.happy = Math.max(p.happy, 0.6); wildFind(this, 'tripod', 5, 'They run along'); this.game.fine?.(); } } else if (this.quiet < 0) this.together = false; }
    if (this.calm > 3 && this.rest < 0) { let best = null, bd = 13; for (const a of this.list) { const d = this.far(a) * (a.young ? 0.75 : 1); if (d > 1.4 && d < bd) { bd = d; best = a; } } if (best) { this.rest = 22; best.leap = null; best.run = best.greet(); } } if ((this.talk = (this.talk ?? rnd(5, 20)) - dt) < 0) { this.talk = rnd(18, 45); this.call(this.list[Math.floor(Math.random() * this.list.length)]); }
    const host = p.host ? 2.2 : 0; for (const a of this.list) { if (host && p.speed > 2.5 && this.far(a) < host + 3 && !(a.scared > L.time)) { a.scared = L.time + 4; a.leap = null; a.run = a.off(); } a.update(dt); this.#block(a); const d = eye.distanceTo(a.on); a.group.visible = d > 0.55 * a.size; if (a.group.visible) a.detail(d, low); }
  }
}
const X0 = new V(), Z0 = new V();
