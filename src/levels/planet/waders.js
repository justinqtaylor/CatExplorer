import * as THREE from 'three';
import { clamp, damp, lerp, smooth, wrapAngle } from '../../core/util.js';
import { Toy } from '../toy.js';
import { R, apart, at, heightTo } from './ball.js';
import { BOG, bogAt } from './forms.js';
import { lit } from './air.js';
import { Neck, Small, leg, legOf, smallOnes } from './small.js';

// The tall ones in the bog. They walk slowly through the water on stilts of legs and feel for something in the mud. Whoever sits still near them gets looked at by the young ones, and then one of the others brings something it has found.
// Nobody is afraid of anybody. When she comes running they step aside, and that is all.

const V = THREE.Vector3, Q = THREE.Quaternion, Y = new V(0, 1, 0), BACK = new V(0, 0, -1), v = new V(), w = new V(), u = new V(), q0 = new Q(), q1 = new Q(), q2 = new Q(), e0 = new THREE.Euler(), TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), frac = (x) => x - Math.floor(x);
export const WILD = { id: 'wild', name: 'Who lives here', hint: 'Not everyone here is shy. Sit still for a while when you see somebody', cap: 20 };
/** The first time she gets to know somebody. From then on there is a line for them in the list. */
export function wildFind(toy, id, points, label, hint) { const G = toy.game, L = toy.level; if (G.noted('wild_' + id)) return; G.note('wild_' + id); if (!toy.activity) { G.note('wild'); L.activities.push({ ...WILD, got: 0 }); L.log.all = null; } toy.earn(points, label); if (hint) G.hud.hint(hint, 6); }
const HOME = new V(...BOG.d);
/** How deep in the mud a foot goes at most, how high the hips are, and how long one step of both feet is at a speed. */
const WADE = 0.5, stride = (s) => 0.62 + 0.52 * s;

class Wader extends Small {
  constructor(shape, into, o) {
    super(shape, into, { ...o, wade: o.young ? 0.26 : WADE }); this.young = !!o.young; this.o = o; const J = ['neck', 'neck2', 'neck3', 'head'].map((k) => [this.rest[k].z, this.rest[k].y]); this.neck = new Neck(J, [this.tip.z, this.tip.y]); this.legs = [legOf(this, 'bl'), legOf(this, 'br')]; this.ph = Math.random(); this.low = this.pitch = this.dip = 0; this.goal = [0.55, 0.2]; this.want = { dip: 0, low: 0, goal: [0.55, 0.2], sweep: 0, look: null, tilt: 0 }; this.lookY = this.lookX = this.tilt = this.sweep = 0; this.pace = 0; this.ear = [0, 0]; this.flick = rnd(1, 6); this.tail = 0; this.h = 0; if (this.young) { this.B.head.scale.setScalar(1.16); for (const n of ['neck2', 'neck3']) this.B[n].position.multiplyScalar(0.90); } this.run = null; this.wade = 0;
  }
  // ---- Going ----
  /** Toward a place on the ball. */
  head(dt, to, speed) {
    this.f.here(v.copy(to).setLength(R), w); let x = w.x - this.pos.x, z = w.z - this.pos.z; const far = Math.hypot(x, z) || 1; x /= far; z /= far; this.flock.apartFrom(this, u); x += u.x; z += u.z; const turn = wrapAngle(Math.atan2(x, z) - this.yaw); this.bend = damp(this.bend, clamp(turn * 1.8, -1.25, 1.25), 4, dt); this.vTo = speed * smooth(2.4, 0.5, Math.abs(turn)) * Math.min(1, 0.35 + far * 0.7); return far;
  }
  still() { this.vTo = 0; this.bend = 0; }
  /** Turns on the spot until it looks there. */
  face(dt, to) { this.f.here(v.copy(to).setLength(R), w); const a = wrapAngle(Math.atan2(w.x - this.pos.x, w.z - this.pos.z) - this.yaw); this.vTo = 0; this.bend = damp(this.bend, clamp(a * 1.6, -1.1, 1.1) * smooth(0.08, 0.3, Math.abs(a)), 5, dt); return Math.abs(a); }
  // ---- One moment ----
  update(dt) {
    this.t += dt; this.vTo = 0; if (this.run && this.run.next(dt).done) this.run = null; if (!this.run) { this.still(); this.run = this.life(); } this.v = damp(this.v, this.vTo, this.vTo > this.v ? 2.2 : 3.2, dt); if (Math.abs(this.v) < 0.01) this.v = 0; this.roll(dt); this.#step(dt); this.#pose(dt); this.lay();
  }
  #place(L, i, out) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), k = this.size, x = L.foot.x * k * 0.82, z = L.foot.z * k; return out.set(this.pos.x + c * x + s * z, 0, this.pos.z - s * x + c * z); }
  /** A foot stays where it is until it is the other one's turn to stand. Then it is lifted out of the water, folded, and put down ahead. */
  #step(dt) {
    const k = this.size, go = Math.max(Math.abs(this.v), Math.abs(this.bend) * 0.16 * k), l = stride(Math.abs(this.v) / k) * k, s = Math.sin(this.yaw), c = Math.cos(this.yaw), DUTY = lerp(0.68, 0.56, smooth(0.5, 2.5, go)); let off = 0; for (const [i, L] of this.legs.entries()) { this.f.here(L.at, L.here); this.#place(L, i, v); off = Math.max(off, Math.hypot(L.here.x - v.x, L.here.z - v.z)); }
    const pace = go > 0.05 ? Math.max(go / l, 0.28) : off > 0.12 * k || this.legs.some((L) => !L.down) ? 0.55 : 0; this.pace = pace; this.ph = frac(this.ph + pace * dt);
    for (const [i, L] of this.legs.entries()) {
      const p = frac(this.ph + i * 0.5); this.#place(L, i, v); if (L.at.lengthSq() < 1) this.#down(L, v);
      if (p < DUTY) { if (!L.down) this.#down(L, L.here); L.lift = 0; L.tip = damp(L.tip, 0, 14, dt); continue; }
      if (L.down) { if (go < 0.05 && Math.hypot(L.here.x - v.x, L.here.z - v.z) < 0.07 * k) continue; L.down = false; L.from.copy(L.at); L.fromYaw = L.yaw; if (this.wade > 0.03) this.flock.drip(this, L.here); }
      const t = (p - DUTY) / (1 - DUTY), e = smooth(0.12, 1, t), ahead = (this.v / Math.max(pace, 0.1)) * (DUTY * 0.5 + (1 - DUTY) * (1 - t)), yaw = this.yaw + clamp(this.bend * 0.35, -0.4, 0.4); this.f.here(L.from, w); const x = lerp(w.x, v.x + s * ahead, e), z = lerp(w.z, v.z + c * ahead, e), g = this.ground.heightAt(x, z), hi = Math.sin(Math.PI * Math.min(1, t * 1.04)) ** 0.8; L.here.set(x, Math.max(g, lerp(w.y, g, e)) + hi * (0.17 + Math.max(0, -g) * 0.75) * k * Math.min(1, 0.45 + go), z); L.yaw = L.fromYaw + wrapAngle(yaw - L.fromYaw) * e; L.tip = smooth(0, 0.22, t) * smooth(1, 0.72, t) * 1.15; L.lift = hi; this.f.ball(L.here.x, L.here.y, L.here.z, L.at);
    }
  }
  #down(L, p) { const y = this.ground.heightAt(p.x, p.z); L.here.set(p.x, y, p.z); this.f.ball(p.x, y, p.z, L.at); L.down = true; L.yaw = this.yaw; if (heightTo(L.at.x, L.at.y, L.at.z) < 0) this.flock.drip(this, L.here); }
  #pose(dt) {
    const k = this.size, W = this.want, B = this.B, t = this.t, [A, C] = this.legs, floor = Math.min(A.here.y - A.lift * 0.17 * k, C.here.y - C.lift * 0.17 * k), under = this.ground.heightAt(this.pos.x, this.pos.z); this.h = damp(this.h, lerp(under, floor, 0.55), 5, dt); this.wade = -under; this.low = damp(this.low, W.low, 2.4, dt); this.dip = damp(this.dip, W.dip, W.dip > this.dip ? 2.6 : 2.2, dt); for (const i of [0, 1]) this.goal[i] = damp(this.goal[i], W.goal[i], 3.5, dt); this.sweep = damp(this.sweep, W.sweep, 2, dt);
    const walk = smooth(0.1, 0.8, Math.abs(this.v)), sway = Math.sin(this.ph * TAU + 0.6) * walk, crouch = (0.030 + 0.020 * walk + this.low * 0.20) * k, H = this.hull; H.position.set(this.pos.x, this.h - crouch + (0.010 * Math.cos(this.ph * TAU * 2) * walk + 0.004 * Math.sin(t * 1.5)) * k, this.pos.z); H.rotation.set(0, this.yaw, 0); const D = smooth(0, 1, this.dip), bow = D * lerp(0.36, 0.56, this.low); this.pitch = damp(this.pitch, bow + smooth(1, 3, this.v) * 0.12, 5, dt);
    B.body.rotation.set(this.pitch + Math.sin(t * 1.5) * 0.008, sway * 0.03, -sway * 0.035, 'YXZ'); B.body.position.copy(this.rest.body); B.body.position.x += sway * -0.016; q0.copy(B.body.quaternion);
    // Legs
    for (const [i, L] of this.legs.entries()) { v.copy(L.hip).sub(this.rest.body).applyQuaternion(q0).add(B.body.position); w.copy(L.here).sub(H.position); w.applyAxisAngle(Y, -this.yaw).divideScalar(k); w.y += L.foot.y * Math.cos(L.tip); w.z -= Math.sin(L.tip) * 0.02; q1.setFromEuler(e0.set(L.tip, L.yaw - this.yaw, 0, 'YXZ')); u.set(i ? -0.10 : 0.10, 0, -1); leg(L, q0, v, w, q1, u); }
    // Neck and head: looking around, following somebody with the eyes, or down to the mud
    let ly = Math.sin(t * 0.31) * 0.45 + Math.sin(t * 0.83 + 1) * 0.12, lx = Math.sin(t * 0.47) * 0.06; if (W.look) { this.f.here(W.look, w); w.sub(H.position).applyAxisAngle(Y, -this.yaw).divideScalar(k); const a = Math.atan2(w.x, w.z); if (Math.abs(a) < 2.6) { ly = clamp(a, -1.9, 1.9); lx = clamp(Math.atan2(1.5 - w.y, Math.max(0.25, Math.hypot(w.x, w.z) - 0.35)) - 0.18, -0.4, 1.0); } } if (this.v > 0.35 && !W.look) ly *= 0.25;
    this.lookY = damp(this.lookY, ly * (1 - D), 3.4, dt); this.lookX = damp(this.lookX, lx * (1 - D), 3.4, dt); this.tilt = damp(this.tilt, W.tilt, 4, dt); const g = this.goal, cs = Math.cos(this.pitch), sn = Math.sin(this.pitch), by = g[1] - B.body.position.y, bz = g[0] - this.rest.body.z, n = this.neck.reach([bz * cs - by * sn + this.rest.body.z, by * cs + bz * sn + this.rest.body.y], lerp(2.62, 2.35, clamp(g[1] * 1.2)) - this.pitch * 0.4), P = this.lookX, YY = this.lookY, s = frac(this.ph * 2 + 0.15), bob = (s < 0.35 ? smooth(0, 0.35, s) : 1 - (s - 0.35) / 0.65) - 0.5, thrust = bob * 0.30 * walk * (1 - D), sw = Math.sin(t * 2.1) * 0.34 * this.sweep;
    const up = [-this.pitch * 0.85 + thrust + P * 0.10, P * 0.20 - thrust * 0.4, P * 0.18 - thrust * 0.4, P * 0.52 - thrust * 0.2]; ['neck', 'neck2', 'neck3', 'head'].forEach((name, i) => { B[name].rotation.set(lerp(up[i], n[i], D), YY * [0.10, 0.24, 0.30, 0.36][i] + sw * [0.55, 0.2, 0.1, 0.1][i] * D, i === 3 ? this.tilt : 0, 'YXZ'); });
    // Ears and plumes lag behind
    if ((this.flick -= dt) < 0) this.flick = rnd(1.5, 7); const fl = this.flick < 0.3 ? Math.sin((this.flick / 0.3) * TAU) * 0.35 : 0; for (const [i, name] of ['el', 'er'].entries()) { const s = i ? -1 : 1; this.ear[i] = damp(this.ear[i], (W.look ? 0.25 : 0) - smooth(0.8, 2.5, this.v) * 0.35 - D * 0.2, 4, dt); B[name].rotation.set(0, s * (this.ear[i] + (i ? 0 : fl)), s * Math.sin(t * 0.9 + i) * 0.05, 'YXZ'); } this.tail = damp(this.tail, -this.bend * 0.22 + sway * 0.10, 3, dt); B.tail.rotation.set(-this.pitch * 0.4 + Math.sin(t * 1.1) * 0.03 + smooth(1, 3, this.v) * 0.25, this.tail, 0); this.blink(dt);
  }
  /** The tip of its bill, on the ball. */
  bill(out) { this.group.updateMatrixWorld(true); out.copy(this.tip).sub(this.rest.head); this.B.head.localToWorld(out); return this.level.frame.ball(out.x, out.y, out.z, out); }

  // ---- What it does all day ----
  *wait(s) { for (let t = 0; t < s; t += yield) this.still(); }
  /** Goes to a place that may move, and gives up after a while. */
  *to(place, speed, near, most = 25) { for (let t = 0, dt = 0.02; t < most; t += dt) { if (this.head(dt, place(), speed) < near) { this.still(); return true; } dt = yield; } this.still(); return false; }
  /** Puts its bill down at `far` meters ahead and `y` meters over the hull, for `s` seconds. */
  *down(s, far, y, sweep = 0, low = 0) { Object.assign(this.want, { dip: 1, low, sweep, goal: [far, y] }); let t = 0; for (; t < s; t += yield) { this.still(); if (sweep && Math.random() < 0.02) this.flock.drip(this, this.f.here(this.bill(v), w), 0.4); } this.want.dip = this.want.sweep = this.want.low = 0; }
  *life() {
    for (;;) {
      const F = this.flock, to = F.spot(this); this.want.look = null; yield* this.to(() => to, this.young ? 0.62 : 0.5, 0.35, 22); const deep = heightTo(this.d.x, this.d.y, this.d.z); if (deep < -0.12) { const y = (-this.h) / this.size - 0.07; for (let i = 0; i < 3; i++) { yield* this.down(rnd(2.5, 5), rnd(0.55, 0.75), y, 1); yield* this.wait(rnd(0.6, 1.6)); if (Math.random() < 0.4) break; } } else yield* this.wait(rnd(2, 5)); }
  }
  /** A few long steps out of somebody's way, and a look back. */
  *aside(from) { this.want.dip = this.want.low = this.want.sweep = 0; this.f.here(from, w); const a = Math.atan2(this.pos.x - w.x, this.pos.z - w.z) + rnd(-0.5, 0.5), m = 5, to = this.f.ball(this.pos.x + Math.sin(a) * m, 0, this.pos.z + Math.cos(a) * m, new V()).normalize(); yield* this.to(() => to, 2.3, 0.6, 3.5); for (let t = 0; t < 2.5; t += yield) { this.want.look = this.flock.eye; this.face(0.016, this.flock.top); } this.want.look = null; }
  /** A young one comes to see who sits there, nose to nose. */
  *visit() { const F = this.flock; if (!(yield* this.to(() => F.top, 0.8, 0.98, 14)) || !F.calm) return; for (let t = 0; t < 1; t += yield) { this.want.look = F.eye; this.face(0.016, F.top); } for (let t = 0; t < 3.4 && F.calm > 0.2; t += yield) { this.want.look = F.eye; this.#at(F.nose, 0.05); this.want.dip = 1; this.want.tilt = Math.sin(t * 1.4) * 0.22; } this.want.dip = this.want.tilt = 0; yield* this.wait(0.8); this.want.look = null; }
  /** Reaches for a place on the ball. */
  #at(b, off = 0) { this.f.here(b, w).sub(this.hull.position).applyAxisAngle(Y, -this.yaw).divideScalar(this.size); this.want.goal[0] = clamp(Math.hypot(w.x, w.z) - off, 0.42, 0.95); this.want.goal[1] = w.y; this.want.low = smooth(0.35, 0.0, w.y); }
  /** Finds something in the water and lays it down in front of her. */
  *bring(first) {
    const F = this.flock, T = F.thing, pool = F.pool(this); if (first) { this.want.look = null; if (!pool) { F.over(); return; } yield* this.to(() => pool, 0.7, 0.4, 16); const y = (-this.h) / this.size - 0.10; yield* this.down(2.6, 0.62, y, 1); T.take(this); yield* this.wait(1.1); } else yield* this.pick(1.25);
    for (let t = 0; t < 8 && F.room(); t += yield) this.still();
    if (!(yield* this.to(() => F.top, 1.05, 1.12 * this.size, 26)) || F.far(this) > 3) { yield* this.keep(); return; }
    for (let t = 0; t < 0.9; t += yield) { this.want.look = F.eye; this.face(0.016, F.top); } this.f.here(F.top, w); const s = Math.sin(this.yaw), c = Math.cos(this.yaw), m = Math.max(0.5, Math.hypot(w.x - this.pos.x, w.z - this.pos.z) - 0.52), spot = this.f.ball(this.pos.x + s * m, 0, this.pos.z + c * m, new V()).normalize(); spot.multiplyScalar(R + heightTo(spot.x, spot.y, spot.z) + 0.03);
    for (let t = 0; t < 1.6; t += yield) { this.#at(spot); this.want.dip = 1; this.still(); } T.lay(spot); F.gave(this, first); for (let t = 0; t < 0.5; t += yield) this.still(); this.want.dip = this.want.low = 0; for (let t = 0; t < 1.3; t += yield) { this.bend = 0; this.vTo = -0.55; } for (let t = 0; t < 22 && T.by === null && !T.hit && F.far(this) < 9; t += yield) { this.want.look = t % 7 < 4.5 ? F.eye : T.at; this.want.tilt = Math.sin(t * 0.9) > 0.55 ? 0.30 : 0; this.face(0.016, F.top); } this.want.tilt = 0; this.want.look = null; if (!T.hit && T.by === null) { yield* this.pick(0.7); yield* this.keep(); }
  }
  *pick(speed) { const T = this.flock.thing; yield* this.to(() => T.d, speed, 0.72 * this.size, 20); for (let t = 0; t < 1.5; t += yield) { this.#at(T.at); this.want.dip = 1; this.still(); if (t > 1.0 && T.by !== this) T.take(this); } if (T.by !== this) T.take(this); this.want.dip = this.want.low = 0; yield* this.wait(0.7); }
  /** Keeps it, and lets it fall back into the water. */
  *keep() { const p = this.flock.pool(this); if (p) yield* this.to(() => p, 0.6, 0.4, 20); yield* this.down(1.6, 0.6, (-this.h) / this.size - 0.08); this.flock.over(true); }
}

/** What they find: a lump of resin, as old as the bog, worn smooth. */
class Resin {
  constructor(group) {
    const g = new THREE.IcosahedronGeometry(0.046, 3), P = g.attributes.position; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const k = 1 + 0.10 * Math.sin(v.x * 60 + 1) * Math.cos(v.z * 48) + 0.06 * Math.sin(v.y * 80); P.setXYZ(i, v.x * k * 1.18, v.y * k * 0.82, v.z * k); } g.computeVertexNormals(); this.m = new THREE.Mesh(g, lit(new THREE.MeshStandardMaterial({ roughness: 0.16 }), 'resin', { head: 'vec3 through;', color: '{ vec4 n = texture2D(uNoise, vP.xz*7.) + texture2D(uNoise, vP.yx*9.); float k = n.r*.5; diffuseColor.rgb = mix(vec3(.52,.17,.020), vec3(.80,.40,.060), k); through = vec3(1.55,.58,.075)*(.5 + k); }', thin: 'through', after: '{ vec3 vv = normalize(vViewPosition), r = reflect(-vv, normal), up = normalize(vUpV); gl_FragColor.rgb += dayAt(lE)*vec3(1.2,1.05,.9)*smoothstep(.95, .985, dot(r, normalize(up + vv*.7))) + vec3(.10,.035,.004)*(.25 + dayAt(lE)); }\n' })); this.m.castShadow = this.m.receiveShadow = true; this.m.visible = false; group.add(this.m); this.at = new V(); this.d = new V(0, 1, 0); this.vel = new V(); this.spin = new V(); this.by = null; this.out = false; this.rest = true; this.hit = false;
  }
  take(who) { this.by = who; this.out = true; this.hit = false; this.rest = true; this.wet = false; this.m.visible = true; }
  lay(p) { this.by = null; this.at.copy(p); this.d.copy(p).normalize(); this.vel.set(0, 0, 0); this.rest = true; }
  hide() { this.by = null; this.out = this.hit = false; this.m.visible = false; }
  update(dt, F) {
    if (!this.out) return; if (this.by) { this.by.bill(this.at); this.d.copy(this.at).normalize(); this.m.position.copy(this.at); return; } this.m.visible = !this.wet || this.at.length() > R - 0.10; if (!this.rest) { const n = Math.ceil(dt / 0.01), h = dt / n; for (let i = 0; i < n && !this.rest; i++) { this.d.copy(this.at).normalize(); this.vel.addScaledVector(this.d, (this.wet ? -2 : -12) * h); this.at.addScaledVector(this.vel, h); this.d.copy(this.at).normalize(); const y = heightTo(this.d.x, this.d.y, this.d.z), l = this.at.length() - R; if (!this.wet && l < 0 && y < -0.04) { this.wet = true; this.vel.multiplyScalar(0.12); F.plop(this.at); }
          if (l < y + 0.035) { this.at.setLength(R + y + 0.035); const e = this.vel.dot(this.d); if (e < 0) this.vel.addScaledVector(this.d, -e * 1.32); this.vel.multiplyScalar(this.wet ? 0.5 : 0.93); if (this.vel.length() < 0.35) this.rest = true; } } this.spin.copy(this.vel).cross(this.d); const s = this.spin.length(); if (s > 0.01) this.m.quaternion.premultiply(q0.setFromAxisAngle(this.spin.divideScalar(-s), s * dt * 14)); } this.m.position.copy(this.at);
  }
}

export class Waders extends Toy {
  constructor(level) {
    super(level, 'wild'); this.group = new THREE.Group(); this.group.visible = false; level.globe.add(this.group); this.list = []; this.thing = new Resin(this.group); this.calm = 0; this.top = new V(0, 1, 0); this.eye = new V(); this.nose = new V(); this.rest = 8; this.quiet = 0; this.drips = 0; this.trees = level.things.list.filter((t) => t.kind.name.startsWith('stilt') && apart(t.dir, HOME) < 75).map((t) => t.dir); this.ready = this.#fetch();
  }
  async #fetch() {
    const S = (await smallOnes()).wader, fine = !!this.level.photo; for (const [i, o] of [{ size: 1.10, d: [606, -72] }, { size: 1.02, d: [611, -79] }, { size: 1.14, d: [619, -94] }, { size: 0.56, young: true, of: 0, d: [604, -74] }, { size: 0.50, young: true, of: 0, d: [608, -71] }].entries()) { const a = new Wader(S, this.group, { ...o, fine, seed: i * 3.7 }); a.flock = this; a.level = this.level; a.run = null; a.i = i; const d = at(...o.d); a.put(this.water(d, 5) || d, rnd(0, TAU)); this.list.push(a); } for (const a of this.list) if (a.young) a.mother = this.list[a.o.of];
  }
  // ---- Where they go ----
  /** Water that is deep enough to look for something in, near a place. */
  water(d, far, min = 0) { q2.setFromUnitVectors(Y, d); for (let i = 0; i < 60; i++) { const a = rnd(0, TAU), m = lerp(min, far, Math.sqrt(Math.random())), p = new V(Math.sin(a) * m / R, 1, Math.cos(a) * m / R).normalize().applyQuaternion(q2), h = heightTo(p.x, p.y, p.z); if (h < -0.25 && h > -0.95 && bogAt(p.x, p.y, p.z) > 0.6 && !this.trees.some((t) => apart(t, p) < 2.6)) return p; } return null; }
  spot(a) { if (a.young) { if (a.mother !== this.who) return this.water(a.mother.d, 4) || a.mother.d.clone(); for (let i = 0; i < 6; i++) { const p = this.water(a.d, 6); if (p && apart(p, this.top) > 3) return p; } return this.water(HOME, 20) || HOME.clone(); } if (apart(a.d, HOME) > 40) return this.water(HOME, 20) || HOME.clone(); return this.water(a.d, 17, 5) || HOME.clone(); }
  pool(a) { return this.water(a.d, 5) || this.water(a.d, 12); }
  /** Which way to lean so as not to walk into a tree, into each other or over her. In the world of `a`. */
  apartFrom(a, out) { out.set(0, 0, 0); const add = (d, m, k) => { const l = apart(d, a.d); if (l > m || l < 0.01) return; a.f.here(v.copy(d).setLength(R), w); const x = a.pos.x - w.x, z = a.pos.z - w.z, s = Math.hypot(x, z) || 1, g = k * (1 - l / m); out.x += (x / s) * g + (z / s) * g * 0.6; out.z += (z / s) * g - (x / s) * g * 0.6; }; for (const t of this.trees) add(t, 2.8, 2.6); for (const b of this.list) if (b !== a) add(b.d, 1.5 * Math.max(a.size, b.size), 1.4); return out; }
  far(a) { return apart(a.d, this.top); }
  /** The young ones make way for whoever comes with something. */
  room() { for (const b of this.list) if (b.young && !b.busy && this.far(b) < 3.2) b.run = b.life(); return this.list.some((b) => b.busy); }
  // ---- Sounds and water ----
  drip(a, p, k = 1) { if (this.drips > 0 || this.far(a) > 22) return; this.drips = 0.22; a.f.ball(p.x, p.y, p.z, u); this.level.frame.here(u.setLength(R), u); this.level.ground.ripple(u.x, u.z, 0.26 * k * a.size); const g = 0.03 * k / (1 + this.far(a) * 0.12); this.game.audio.from(u, () => this.game.audio.hiss({ f0: 900 + Math.random() * 500, f1: 600, t: 0.10, g, q: 1.1 })); }
  plop(at) { this.level.frame.here(at, u); this.level.ground.ripple(u.x, u.z, 0.7); this.game.particles.splash({ x: u.x, y: 0.05, z: u.z }, 6); this.game.audio.from(u, () => { this.game.audio.hiss({ f0: 800, f1: 1600, t: 0.14, g: 0.10, q: 0.8 }); this.game.audio.tone({ f: 260, f1: 520, t: 0.10, g: 0.06 }); }); }
  /** Low and a little like a wooden flute, twice. */
  call(a, high = 1) { this.level.frame.here(a.bill(u), u); const f = (a.young ? 520 : 262) * high; this.game.audio.from(u, () => { for (const [t, m] of [[0, 1], [0.16, 1.19]]) { this.game.audio.tone({ f: f * m * 0.94, f1: f * m, t: 0.16, g: 0.05, a: 0.03, type: 'triangle', delay: t, wet: 0.5 }); this.game.audio.tone({ f: f * m * 2, f1: f * m * 2.03, t: 0.12, g: 0.014, a: 0.03, delay: t, wet: 0.5 }); } }); }

  // ---- With her ----
  gave(a, first) { this.call(a); if (first) { this.lent = false; if (!this.game.noted('wild_resin')) this.game.hud.hint('It\u2019s put something down in front of you', 5); } else { wildFind(this, 'resin', 5, 'It brings it back', 'It\u2019ll bring it back as often as you like'); this.game.fine?.(); } }
  /** The game is over for now: it goes back into the mud, or stays with whoever has it. */
  over(sunk) { if (sunk && this.thing.by) this.plop(this.thing.at); this.thing.hide(); this.who = null; this.rest = 25; }
  target(p) { const T = this.thing; if (!T.out || T.by || !T.rest || T.wet || p.host || !p.grounded || apart(T.d, this.level.top) > 1.3) return null; const pos = this.level.frame.here(T.at, new V()); return { pos, label: 'Bat it', range: 1.2, act: () => this.bat(p) }; }
  bat(p) { const T = this.thing, F = this.level.frame, a = Math.atan2(F.here(T.at, v).x - p.pos.x, v.z - p.pos.z) + rnd(-0.12, 0.12); p.yaw = a; p.swat(); F.ballWay(Math.sin(a) * 4.6, 3.6, Math.cos(a) * 4.6, T.vel); T.rest = false; T.hit = true; this.game.audio.tone({ f: 640, f1: 480, t: 0.07, g: 0.09, type: 'triangle' }); const who = this.who; if (who) { who.run = this.#after(who); } }
  *#after(a) { for (let t = 0; t < 0.9 || (!this.thing.rest && t < 5); t += yield) { a.want.look = this.thing.at; a.face(0.016, this.thing.d); } a.want.look = null; a.want.dip = a.want.tilt = 0; if (this.far(a) > 22) { this.over(); return; } yield* a.bring(false); }
  update(dt) {
    const L = this.level, far = apart(L.top, HOME), on = far < 130 && !L.cavern.in && this.list.length > 0; this.group.visible = on; if (!on || far > 95 || dt <= 0) return; const p = this.cat, F = L.frame, cam = L.game.camera.position, low = L.things.low; this.top.copy(L.top); F.ball(p.pos.x, p.pos.y + 0.36, p.pos.z, this.eye); F.ball(p.pos.x + Math.sin(p.yaw) * 0.30, p.pos.y + 0.36, p.pos.z + Math.cos(p.yaw) * 0.30, this.nose); this.drips -= dt; this.rest -= dt; this.quiet -= dt;
    this.calm = !p.host && p.grounded && p.speed < 0.3 ? this.calm + dt : 0; let next = null, nd = 17; for (const a of this.list) { const d = this.far(a); if (d < 3.4 && p.speed > 3.6 && a !== this.who && a.fled !== true) { a.fled = true; a.busy = false; a.run = a.aside(this.eye); if (this.quiet < 0) { this.quiet = 5; this.call(a, 1.12); } } else if (d > 6) a.fled = false; if (!a.young && d < nd && !a.fled) { nd = d; next = a; } if (a !== this.who && !a.busy) a.want.look = d < 9 && a.want.dip === 0 && (d < 4 || Math.sin(a.t * 0.5 + a.i * 2) > -0.2) ? this.eye : null; }
    if (this.calm > 5 && next && !this.who && this.rest < 0) { this.who = next; next.run = next.bring(true); this.call(next); } if (this.calm > 2.5) for (const a of this.list) if (a.young && !a.met && !this.thing.out && this.far(a) < 11 && !this.list.some((b) => b.busy)) { a.met = a.busy = true; a.run = this.#meets(a); } if (this.calm === 0 && p.speed > 1.5) for (const a of this.list) if (this.far(a) > 6) a.met = false;
    F.ball(cam.x, cam.y, cam.z, u); for (const a of this.list) { a.update(Math.min(dt, 0.05)); a.detail(u.distanceTo(v.copy(a.d).multiplyScalar(R + 1)), low); } this.thing.update(dt, this);
  }
  *#meets(a) { yield* a.visit(); a.busy = false; }
}
