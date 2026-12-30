import * as THREE from 'three';
import { clamp, damp, lerp, smooth, wrapAngle } from '../../core/util.js';
import { Toy } from '../toy.js';
import { R, apart, at } from './ball.js';
import { RoundPhysics } from './physics.js';
import { Small, leg, legOf, smallOnes } from './small.js';
import { wildFind } from './waders.js';

// The jumpers in the hills. Small, soft, with ears like leaves, and they go everywhere in leaps: short ones while they nibble, long ones when they're in a hurry, and straight up when they feel like it.
// They feel like it as soon as somebody else jumps. Whoever sits still gets a visit, and then one of them jumps right over her. One of them likes to come along for a while.

const V = THREE.Vector3, Q = THREE.Quaternion, Y = new V(0, 1, 0), v = new V(), w = new V(), u = new V(), n = new V(), q0 = new Q(), q1 = new Q(), q2 = new Q(), qi = new Q(), e0 = new THREE.Euler(), TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);
export const HOME = at(72, 4); const FALL = 17, NAMES = ['tail', 'tail2', 'tail3'];
/** From the heel to the ball of the foot, on which it stands when it pushes off */
const SOLE = [-0.0105, 0.0690];
/** Where the balls of the feet are during a leap: [how far through, height, ahead, how steep the foot is] */
const SWING = [[0, 0, -0.0425, 1.15], [0.12, 0.018, -0.072, 1.40], [0.40, 0.072, 0.004, 0.80], [0.74, 0.044, 0.062, 0.18], [1, 0, 0.055, 0]];
const swing = (s, i) => { let k = 0; while (k < SWING.length - 2 && s > SWING[k + 1][0]) k++; const a = SWING[k], b = SWING[k + 1]; return lerp(a[i], b[i], smooth(a[0], b[0], s)); };

class Hopper extends Small {
  constructor(shape, into, o) {
    super(shape, into, { ...o, grain: 1.5, layers: 4 }); this.young = !!o.young; this.flock = o.flock; this.ground = new RoundPhysics(this.f, o.flock.level.things); this.legs = [legOf(this, 'bl'), legOf(this, 'br')]; this.arms = [legOf(this, 'fl'), legOf(this, 'fr')]; this.want = { graze: 0, alert: 0, wash: 0, reach: 0, look: null, drum: 0 }; this.air = null; this.push = this.crouch = 0; this.H = 0.08; this.pitch = -0.55; this.chest = 0.25; this.an = this.ah = this.lookY = this.lookX = this.graze = this.wash = 0; this.tailA = [0, 0, 0]; this.sway = 0; this.ear = [0, 0]; this.turn = [0, 0]; this.flick = rnd(1, 5); this.up = new V(0, 1, 0); this.to = new V(0, 1, 0); this.run = this.next = null; if (this.young) this.B.head.scale.setScalar(1.18);
  }
  /** Stands it down on both feet where it is now. */
  stand() { const g = this.ground.ground(this.pos.x, this.pos.z, this.pos.y + 0.6); this.pos.y = g.y; this.ground.normalAt(this.pos.x, this.pos.z, this.to); this.up.copy(this.to); this.#hull(); this.#plant(0.0175); return this; }
  /** Small as they are, the simple body will do from a few steps away. On a weak computer the nearest ones still have a shadow, or one couldn't tell how high they jump. */
  detail(d, low) { const near = d < (low ? 2.6 : 6); this.near.visible = near; this.far.visible = !near; this.near.castShadow = this.far.castShadow = d < (low ? 9 : 40); if (this.hair) this.hair.visible = near && !low && d < 3.4; }
  #hull() { const H = this.hull; H.position.copy(this.pos); H.quaternion.setFromUnitVectors(Y, this.up).multiply(q0.setFromAxisAngle(Y, this.yaw)); }
  #plant(z) { for (const [i, L] of this.legs.entries()) { w.set(L.foot.x * 0.92, 0, z + (i ? 0.004 : -0.004)).multiplyScalar(this.size).applyQuaternion(this.hull.quaternion).add(this.pos); const y = this.ground.heightAt(w.x, w.z); if (Math.abs(y - w.y) < 0.05) w.y = y; this.f.ball(w.x, w.y, w.z, L.at); } }

  // ---- One moment ----
  update(dt) {
    this.t += dt; if (this.next && !this.air) { this.run = this.next; this.next = null; this.crouch = this.push = 0; Object.assign(this.want, { graze: 0, alert: 0, wash: 0, reach: 0, look: null, drum: 0 }); }
    if (!this.run || this.run.next(dt).done) { this.run = this.life(); this.run.next(dt); } this.f.roll(this.pos); this.f.ball(this.pos.x, 0, this.pos.z, this.d).normalize(); this.#pose(dt); this.lay();
  }
  #pose(dt) {
    const k = this.size, W = this.want, B = this.B, A = this.air, t = this.t, s = A ? A.s : 0, rise = A ? smooth(-2.2, 2.2, A.vy) : 0, still = !A && !this.push && !this.crouch; let H, pitch, chest, an, ah, ear, fast = 26;
    if (A) { H = lerp(0.185, 0.122, smooth(0, 0.35, s)); pitch = lerp(-0.62 - 0.3 * A.steep, -0.06, smooth(0, 0.6, s)) - 0.22 * smooth(0.72, 1, s); chest = 0.05; an = 0.12; ah = 0.02 + 0.16 * smooth(0.4, 0.9, s); ear = lerp(0.18, -0.72, rise); }
    else if (this.push) { H = 0.188; pitch = -0.66; chest = 0; an = 0; ah = -0.10; ear = -0.35; fast = 42; } else if (this.crouch) { H = 0.058; pitch = -0.20; chest = 0.16; an = 0.10; ah = -0.05; ear = -0.12; }
    else { fast = 8; const g = W.graze, a = W.alert, r = W.reach; H = 0.080 - 0.004 * g + 0.045 * a + 0.012 * r; pitch = -0.55 + 0.90 * g - 0.38 * a - 0.12 * W.wash + 0.42 * r; chest = 0.25 - 0.10 * g - 0.12 * a; an = -0.05 + 1.50 * g - 0.12 * a + 0.60 * W.wash + 0.55 * r; ah = 0.02 + 0.84 * g - 0.04 * a + 0.80 * W.wash; ear = 0.04 - 0.34 * g + 0.10 * a - 0.22 * W.wash + 0.12 * r; }
    this.H = damp(this.H, H, fast, dt); this.pitch = damp(this.pitch, pitch, A ? 20 : fast, dt); this.chest = damp(this.chest, chest, fast, dt); this.an = damp(this.an, an, A ? 14 : fast, dt); this.ah = damp(this.ah, ah, A ? 14 : fast, dt); this.graze = damp(this.graze, still ? W.graze : 0, still ? 7 : 24, dt); this.wash = damp(this.wash, still ? W.wash : 0, 9, dt);
    if (A && s < 0.45) this.to.set(0, 1, 0); this.up.lerp(this.to, 1 - Math.exp(-dt * 14)).normalize(); this.#hull(); qi.copy(this.hull.quaternion).invert();
    const breath = Math.sin(t * 5.2) * (still ? 1 : 0), P = this.pitch, C = this.chest; B.body.position.set(0, this.H + breath * 0.0008, this.rest.body.z); B.body.rotation.set(P, 0, 0); B.chest.rotation.set(C + breath * 0.012, 0, 0); q0.copy(B.body.quaternion); q2.copy(q0).multiply(B.chest.quaternion);
    // Hind legs: planted where they stand, or swinging under it
    for (const [i, L] of this.legs.entries()) { let b, tip; if (A) { b = w.set(L.foot.x * 0.92, swing(s, 1), swing(s, 2)); tip = swing(s, 3); } else { b = this.f.here(L.at, w).sub(this.pos).applyQuaternion(qi).divideScalar(k); tip = L.tip = this.push ? damp(L.tip, 1.15, 34, dt) : damp(L.tip, i && W.drum ? 0.42 * Math.max(0, Math.sin(W.drum * TAU)) : 0, i && W.drum ? 60 : 30, dt); } const c = Math.cos(tip), sn = Math.sin(tip); b.y -= SOLE[0] * c - SOLE[1] * sn; b.z -= SOLE[0] * sn + SOLE[1] * c; v.copy(L.hip).sub(this.rest.body).applyQuaternion(q0).add(B.body.position); q1.setFromEuler(e0.set(tip, i ? -0.10 : 0.10, 0, 'YXZ')); u.set(i ? -0.42 : 0.42, 0.2, 1); leg(L, q0, v, b, q1, u); if (A) L.tip = tip; }
    // Arms: held to the chest, on the ground while it nibbles, or over the nose
    const swingA = A ? lerp(0.35, -0.45, rise) : 0, chestAt = n.copy(this.rest.chest).sub(this.rest.body).applyQuaternion(q0).add(B.body.position); for (const [i, L] of this.arms.entries()) { const x = i ? -1 : 1, K = Math.max(this.graze, this.wash), rest = L.B; if (K > 0.02) { v.copy(L.hip).sub(this.rest.chest).applyQuaternion(q2).add(chestAt); if (this.graze >= this.wash) w.set(x * 0.021, 0.0125, v.z + 0.012); else { const m = Math.sin(t * 13 + (i ? 0.5 : 0)); w.set(x * (0.027 + 0.003 * m), -0.004 + 0.015 * m, 0.094 - 0.004 * m).applyQuaternion(q2).add(chestAt); } u.set(x * 0.5, -0.3, -1); q1.setFromEuler(e0.set(this.graze >= this.wash ? 0.25 : P + C - 1.1, 0, 0)); leg(L, q2, v, w, q1, u); } if (K < 0.98) { q1.setFromEuler(e0.set(swingA - 0.12, 0, x * 0.05)); rest[0].quaternion.slerp(q1, 1 - Math.max(0, K)); q1.setFromEuler(e0.set(-0.15 - swingA * 0.3, 0, 0)); rest[1].quaternion.slerp(q1, 1 - Math.max(0, K)); rest[2].quaternion.slerp(q1.identity(), 1 - Math.max(0, K)); } }
    // Head: it stays level whatever the body does, and turns to what it looks at
    let ly = still ? Math.sin(t * 0.43 + this.wink) * 0.35 * (1 - W.graze) : 0, lx = 0; if (W.look && !W.graze) { this.f.here(W.look, w).sub(this.pos).applyQuaternion(qi).divideScalar(k); const a = Math.atan2(w.x, w.z); if (Math.abs(a) < 2.4) { ly = clamp(a, -1.5, 1.5); lx = clamp(-Math.atan2(w.y - 0.22, Math.max(0.12, Math.hypot(w.x, w.z) - 0.05)), -0.85, 0.7); } } this.lookY = damp(this.lookY, ly, 9, dt); this.lookX = damp(this.lookX, lx, 9, dt); const nib = this.graze > 0.6 ? Math.sin(t * 24) * 0.035 * smooth(-0.2, 0.4, Math.sin(t * 1.9)) : still ? Math.sin(t * 19) * 0.008 : 0;
    B.neck.rotation.set(this.an - P - C + this.lookX * 0.35, this.lookY * 0.35, 0, 'YXZ'); B.head.rotation.set(this.ah - this.an + this.lookX * 0.65 + nib, this.lookY * 0.65, W.reach * Math.sin(t * 1.7) * 0.12, 'YXZ');
    // The tail lies on the ground behind it, and steers in the air
    const root = this.H - 0.01375 * Math.cos(P) + 0.0575 * Math.sin(P); let T; if (A) T = [lerp(0.55, -0.30, rise), lerp(0.75, -0.55, rise), lerp(0.60, -0.50, rise)]; else { const d1 = clamp((root - 0.010) * 0.75, -0.05, 0.062), d2 = clamp(root - d1 - 0.010, -0.05, 0.058); T = [0.33 - Math.asin(d1 / 0.0688), 0.17 - Math.asin(d2 / 0.066), 0.06]; } let up = P; this.sway = damp(this.sway, A ? clamp(-A.spin * 0.12, -0.6, 0.6) : Math.sin(t * 0.7) * 0.16, 5, dt); for (let i = 0; i < 3; i++) { this.tailA[i] = damp(this.tailA[i], T[i], [16, 11, 8][i], dt); B[NAMES[i]].rotation.set(this.tailA[i] - up, this.sway * [0.6, 0.9, 0.8][i], 0, 'YXZ'); up = this.tailA[i]; }
    // Each ear listens for itself
    if ((this.flick -= dt) < 0) { this.flick = rnd(0.6, 3.5); const i = Math.random() < 0.5 ? 0 : 1; this.turn[i] = Math.random() < 0.35 ? 0 : rnd(-0.55, 0.75); } for (const [i, name] of ['el', 'er'].entries()) { const x = i ? -1 : 1; this.ear[i] = damp(this.ear[i], ear, A ? 16 : 9, dt); const j = 'turn' + i; this[j] = damp(this[j] || 0, still ? this.turn[i] * (1 - W.graze * 0.5) : 0, 11, dt); B[name].rotation.set(this.ear[i], x * this[j], x * (0.05 - 0.10 * W.alert + 0.12 * W.graze), 'YXZ'); } this.blink(dt, W.wash * 0.9);
  }

  // ---- Leaping ----
  /** A place to land on, as near as possible to that direction and distance: solid, not too steep, not too high, and nobody there. */
  #spot(dir, far) {
    const p = this.pos, G = this.ground; for (const o of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3]) for (const m of o ? [1, 0.6] : [1, 0.75, 0.5]) { const a = dir + o, x = p.x + Math.sin(a) * far * m, z = p.z + Math.cos(a) * far * m, g = G.ground(x, z, p.y + 0.75); if (g.y < 0.15 || Math.abs(g.y - p.y) > 0.25 + far * m * 0.5) continue; G.normalAt(x, z, n); if (n.y < 0.76) continue; q.set(x, g.y, z); if (G.resolve(q, 0.13, 0.6, 0.14)) continue; if (this.flock.taken(this, this.f.ball(x, 0, z, u).normalize())) continue; return { x, y: g.y, z, dir: a, n: g.col ? new V(0, 1, 0) : n.clone() }; } return null;
  }
  /** One leap: that way, so far, so high. Bends down, pushes off, flies, lands. `face`: where it looks when it lands, `spin`: whole turns on the way. */
  *hop(dir, far, up, { face, spin = 0, quick = false, soft = false } = {}) {
    const p = this.pos, to = far > 0.02 ? this.#spot(dir, far) : { x: p.x, y: p.y, z: p.z, dir, n: this.to.clone() }; if (!to) return false; const x0 = p.x, z0 = p.z, sn = Math.sin(to.dir), cs = Math.cos(to.dir), run = Math.hypot(to.x - x0, to.z - z0), k = Math.min(1, run / 0.4), lead = 0.06 * k * this.size, y1 = (face ?? (far > 0.02 ? to.dir : this.yaw)), y0 = this.yaw, way = wrapAngle(y1 - y0) + spin * TAU;
    for (let t = yield, T = quick ? 0.02 : 0.12 + up * 0.06; t < T; t += yield) this.crouch = 1; this.crouch = 0; const T0 = quick ? 0.05 : 0.07; for (let t = 0; t < T0; t += yield) { this.push = 1; const e = t / T0; p.x = x0 + sn * lead * e; p.z = z0 + cs * lead * e; } this.push = 0;
    const top = Math.max(p.y, to.y) + up, rise = Math.sqrt(2 * FALL * (top - p.y)), T = rise / FALL + Math.sqrt((2 * (top - to.y)) / FALL), xa = p.x, za = p.z, ya = p.y, xb = to.x - sn * 0.035 * k * this.size, zb = to.z - cs * 0.035 * k * this.size; this.air = { s: 0, vy: rise, steep: smooth(1.2, 0.2, run) * smooth(0.2, 0.8, up), spin: way / T }; if (up > 0.35) this.flock.whish(this, up);
    for (let t = 0; t < T; t += yield) { const s = t / T; this.air.s = s; this.air.vy = rise - FALL * t; p.x = lerp(xa, xb, s); p.z = lerp(za, zb, s); p.y = ya + rise * t - FALL * t * t * 0.5; this.yaw = y0 + way * smooth(0, spin ? 0.92 : 0.65, s); if (s > 0.45) this.to.copy(to.n); }
    this.air = null; p.x = xb; p.z = zb; p.y = to.y; this.yaw = y0 + way; this.up.copy(to.n); this.#hull(); this.#plant(0.0175 + 0.0375 * k); if (!soft) this.flock.thump(this, up); for (let t = 0; t < (quick ? 0.01 : 0.10); t += yield) { this.crouch = quick || up > 0.3 ? 1 : 0; const e = Math.min(1, t / (quick ? 0.01 : 0.05)); p.x = lerp(xb, to.x, e); p.z = lerp(zb, to.z, e); } p.x = to.x; p.z = to.z; this.crouch = 0; return true;
  }
  /** Which way it is to a place on the ball, and how far. */
  #to(b) { this.f.here(v.copy(b).setLength(R), w); const x = w.x - this.pos.x, z = w.z - this.pos.z; return [Math.atan2(x, z), Math.hypot(x, z)]; }
  /** From leap to leap to a place that may move. `step`: how long they are. Gives up when there is no way. */
  *go(place, step, near, most = 20, rest = 0) {
    let lost = 0; const t0 = this.t; while (this.t - t0 < most) { const [a, d] = this.#to(place()); if (d < near) return true; const m = Math.min(typeof step === 'function' ? step(d) : step, Math.max(0.12, d - near * 0.8)); if (yield* this.hop(a + (m > 0.6 ? rnd(-0.16, 0.16) : 0), m, 0.05 + m * (m > 1.6 ? 0.085 : 0.17), { quick: rest === 0 && m > 0.5, soft: m < 0.4 })) lost = 0; else { if (++lost > 3) return false; yield* this.sit(0.4); } if (rest) yield* this.sit(rnd(0.3, 1) * rest); } return false;
  }

  // ---- What it does all day ----
  *sit(s, o = {}, till) { Object.assign(this.want, o); for (let t = 0; t < s && !till?.(); t += yield); for (const k in o) this.want[k] = k === 'look' ? null : 0; }
  *life() {
    for (;;) {
      if (this.flock.who === this) { yield* this.along(); continue; } const [a, d] = this.#to(HOME), r = Math.random(); if (d > 13) { yield* this.go(() => HOME, 1.2, 6, 60); continue; }
      if (r < 0.52) { for (let i = 0, m = 1 + Math.random() * 4; i < m; i++) { yield* this.sit(rnd(1.6, 4), { graze: 1 }); yield* this.hop((Math.random() < d / 13 ? a : this.yaw) + rnd(-0.9, 0.9), rnd(0.18, 0.42), rnd(0.05, 0.09), { soft: true }); } } else if (r < 0.68) yield* this.sit(rnd(2.2, 4.5), { wash: 1 }); else if (r < 0.86) yield* this.sit(rnd(1.5, 4.5), { alert: Math.random() < 0.6 ? 1 : 0 }); else yield* this.hop((Math.random() < d / 13 ? a : rnd(0, TAU)), rnd(0.5, 1.3), rnd(0.12, 0.30));
    }
  }
  /** Turns to her on the spot, with a small hop. */
  *face(b) { const [a] = this.#to(b); if (Math.abs(wrapAngle(a - this.yaw)) > 0.5) yield* this.hop(a, 0, 0.05, { face: a, soft: true }); }
  /** Sits up and listens. The first one to notice somebody tells the others. */
  *notice(drum) { yield* this.face(this.flock.top); this.want.look = this.flock.eye; if (drum) { this.want.alert = 1; for (let i = 0; i < 3; i++) { for (let t = 0; t < 0.16; t += yield) this.want.drum = t / 0.16; this.want.drum = 0; this.flock.drum(this); } } yield* this.sit(rnd(1.6, 3.2), { alert: 1, look: this.flock.eye }); }
  /** Off, in a few long leaps, out of the way first and not two of them in the same direction. Then it looks back. */
  *away(from, fast) { const [a] = this.#to(from), k = Math.random() < 0.5 ? 1 : -1, b = a + Math.PI + k * (fast ? 0.7 : 0.3); for (let i = 0; i < (fast ? 3 : 2); i++) if (!(yield* this.hop(b + (i % 2 ? -0.4 : 0.3) * k, fast ? rnd(3.4, 4.6) : rnd(0.8, 1.3), fast ? rnd(0.34, 0.44) : 0.22, { quick: true }))) break; yield* this.notice(false); }
  /** Somebody runs right at where it sits, and is almost there: over them, and they pass below. */
  *duck(b) { const [a, d] = this.#to(b); if (!(yield* this.hop(a, d + 1.3, 1.15, { quick: true }))) yield* this.hop(this.yaw, 0, 1.15, { quick: true }); if (this.flock.who !== this) yield* this.notice(false); }
  /** One leap out from under her feet. */
  *aside(b) { const [a] = this.#to(b); yield* this.hop(a + Math.PI + rnd(-0.8, 0.8), rnd(1.6, 2.4), 0.36, { quick: true }); }
  /** A large one is coming, or stands there: out of its way, to the side one is on already. */
  *dodge(b) { const [a] = this.#to(b); if (!(yield* this.hop(a, rnd(1.1, 1.7), rnd(0.22, 0.34), { quick: true }))) yield* this.hop(a + rnd(-2.4, 2.4), rnd(0.8, 1.4), 0.26, { quick: true }); this.want.look = this.flock.eye; yield* this.sit(rnd(0.4, 1)); this.want.look = null; }
  /** Up, because somebody else did. */
  *leap(wait, up, spin) { this.want.look = this.flock.eye; for (let t = 0; t < wait; t += yield); const [a, d] = this.#to(this.flock.top), on = this.flock.who === this && d > 2; /* whoever comes along jumps on, not up */ if (!on || !(yield* this.hop(a, Math.min(3.4, d), up * 0.6, { spin }))) yield* this.hop(this.yaw, 0, up, { face: a, spin }); this.want.look = null; this.flock.leapt(); if (!on) yield* this.sit(rnd(0.5, 1.2), { alert: 1, look: this.flock.eye }); }
  /** Comes closer bit by bit, nose to nose, and then over her, just like that. */
  *visit() {
    const F = this.flock; if (!(yield* this.go(() => F.beside(this), (d) => (d > 2.5 ? 0.75 : 0.32), 0.24, 25, 0.7)) || !F.calm) { this.asked = false; return; } yield* this.face(F.top); yield* this.sit(2.6, { reach: 1, look: F.nose }); if (!F.calm) return; yield* this.sit(0.7, { alert: 1, look: F.eye }); if (!F.calm) return; yield* this.over(0.85);
  }
  *over(up) { const F = this.flock, [a, d] = this.#to(F.top); F.chirp(this); yield* this.hop(a, d + rnd(0.85, 1.15), up); yield* this.face(F.top); yield* this.sit(1.6, { alert: 1, look: F.eye }); }
  /** Goes along with her for a while. */
  *along() { const F = this.flock, gone = () => apart(this.d, F.top) > 2.8; /* then it doesn't finish what it was doing */ for (; F.whoT > 0 && apart(this.d, HOME) < 85; ) { const [, d] = this.#to(F.top); if (d > 30) break; if (d > 1.9) yield* this.go(() => F.top, (m) => (m > 8 ? 6.6 : m > 6 ? 4.6 : m > 3.6 ? 3.2 : m > 2.4 ? 1.8 : 0.8), 1.4, 1.2); else if (Math.random() < 0.4) yield* this.sit(rnd(0.8, 2), { graze: 1 }, gone); else yield* this.sit(rnd(0.5, 1.4), { look: F.eye, alert: Math.random() < 0.3 ? 1 : 0 }, gone); } F.who = null; F.chirp(this); yield* this.notice(false); }
}
const q = new V();

export class Hoppers extends Toy {
  constructor(level) { super(level, 'wild'); this.list = []; this.top = new V(0, 1, 0); this.eye = new V(); this.nose = new V(); this.calm = this.jumps = this.since = this.count = this.quiet = 0; this.off = true; this.who = null; this.whoT = 0; this.ready = this.#fetch(); }
  async #fetch() {
    const shapes = await smallOnes(), into = (this.group = new THREE.Group()), fine = !!this.level.photo; this.level.globe.add(into); for (const [i, o] of [{ size: 1.56 }, { size: 1.42 }, { size: 1.50 }, { size: 1.38 }, { size: 0.92, young: true }, { size: 0.84, young: true }].entries()) { const a = new Hopper(shapes.hopper, into, { ...o, fine, seed: i * 2.3, flock: this }); a.i = i; this.list.push(a); this.#home(a); }
  }
  #home(a) { const m = (2 + (a.i * 1.7) % 6) / R, s = a.i * 2.4 + 0.4, d = new V(Math.sin(s) * m, 1, Math.cos(s) * m).normalize().applyQuaternion(q0.setFromUnitVectors(Y, HOME)); a.put(d, rnd(0, TAU)); const g = { x: a.pos.x, y: a.pos.y, z: a.pos.z }; a.ground.resolve(a.pos, 0.12, 0.5, 0.1); a.f.roll(a.pos); a.f.ball(a.pos.x, 0, a.pos.z, a.d).normalize(); if (!Number.isFinite(a.pos.x)) Object.assign(a.pos, g); a.stand(); a.run = a.next = null; a.air = null; }
  /** Where a visitor sits down: in front of her, but a little to the side it comes from, so that one sees it past her. */
  beside(a) { const p = this.cat, F = this.level.frame; F.here(v.copy(a.d).setLength(R), w); const s = wrapAngle(Math.atan2(w.x - p.pos.x, w.z - p.pos.z) - p.yaw), y = p.yaw + (s < 0 ? -0.75 : 0.75), m = 0.44 + 0.16 * a.size; return F.ball(p.pos.x + Math.sin(y) * m, 0, p.pos.z + Math.cos(y) * m, a.place ||= new V()).normalize(); }
  /** Is somebody sitting there already? */
  taken(a, d) { if (apart(d, this.top) < 0.30 + 0.12 * a.size) return true; for (const b of this.list) if (b !== a && apart(d, b.d) < 0.16 * (a.size + b.size)) return true; return !!this.under(d, 0.16 * a.size); }
  /** The bodies of all the large ones around here: a line with a width, and how far each will go in the next moment. */
  #large() {
    const L = this.level, o = (this.big ||= []); let n = 0; const add = (f, yaw, on, v, half, wide) => { if (apart(w.copy(on).normalize(), HOME) > 60) return; const b = (o[n] ||= { on: new V(), way: new V() }); n++; b.on.copy(on); b.half = half; b.wide = wide; b.go = v * 0.9; f.ballWay(Math.sin(yaw), 0, Math.cos(yaw), b.way); }; for (const a of L.herd.list) if (a.near) add(a.f, a.yaw, a.near, a.v, 0.58 * a.size, 0.30 * a.size); for (const a of L.wander?.list || []) if (a.herd.live) add(a.f, a.yaw, a.on, a.v, 0.75 * a.size, 0.34 * a.size); const C = L.corn; if (C && !C.meet) add(L.frame, C.a.yaw, C.on, C.a.v || 0, 0.50, 0.24); o.length = n;
  }
  /** Is a place under one of them, or will it be right away? Then this is a place to the side of it. */
  under(d, room) { for (const b of this.big || []) { const r = b.on.length(); u.copy(d).multiplyScalar(r).sub(b.on); const m = u.dot(b.way), k = clamp(m, -b.half, b.half + b.go); u.addScaledVector(b.way, -k); if (u.length() > b.wide + room) continue; this.out ||= new V(); this.side ||= new V(); this.side.crossVectors(b.on, b.way).normalize(); return this.out.copy(d).addScaledVector(this.side, (u.dot(this.side) < 0 ? -2 : 2) / R).normalize(); } return null; }

  // ---- Sounds ----
  #far(a) { return apart(a.d, this.top); }
  #from(a, make) { const m = this.#far(a); if (m > 24) return; this.level.frame.here(v.copy(a.d).setLength(R + a.pos.y + 0.1), u); this.game.audio.from(u.clone(), make); }
  thump(a, up) { this.#from(a, () => { const S = this.game.audio, g = 0.05 + 0.07 * Math.min(1, up); S.tone({ f: 150, f1: 70, t: 0.07, g, a: 0.002 }); S.hiss({ f0: 700, f1: 350, t: 0.08, g: g * 0.6, q: 0.8 }); }); }
  drum(a) { this.#from(a, () => { this.game.audio.tone({ f: 190, f1: 110, t: 0.06, g: 0.13, a: 0.002 }); this.game.audio.hiss({ f0: 1200, f1: 600, t: 0.03, g: 0.05 }); }); }
  chirp(a, high = 1) { this.#from(a, () => { const f = (a.young ? 1500 : 1120) * high; for (const [t, m] of [[0, 1], [0.09, 1.22]]) this.game.audio.tone({ f: f * m * 0.86, f1: f * m, t: 0.08, g: 0.045, a: 0.01, type: 'triangle', delay: t, wet: 0.2 }); }); }
  whish(a, up) { this.#from(a, () => this.game.audio.hiss({ f0: 500, f1: 1100, t: 0.16, g: 0.03 + 0.02 * up, q: 0.7 })); if (Math.random() < 0.4) this.chirp(a, 1 + up * 0.12); }

  // ---- With her ----
  /** She has jumped: whoever is near does the same, one after the other, and a little higher each time she goes on with it. */
  #answer(near) {
    this.jumps = this.since < 3.4 ? Math.min(6, this.jumps + 1) : 1; this.since = 0; const J = this.jumps; near.forEach((a, i) => { if (a.air && a.next) return; a.next = a.leap(0.10 + i * (J > 4 ? 0.02 : 0.11) + Math.random() * 0.05, (0.45 + 0.30 * J) * (a.young ? 0.75 : 1) * rnd(0.9, 1.1), J > 2 && Math.random() < 0.5 ? (Math.random() < 0.5 ? 1 : -1) : 0); });
  }
  leapt() { if (++this.count < 2) return; this.count = 0; if (!this.game.noted('wild_hop')) { wildFind(this, 'hop', 5, 'They jump when she jumps', 'They jump when she jumps, and a little higher each time'); this.game.fine?.(); } }
  /** Is she running in its direction? */
  #toward(a) { const p = this.cat; this.level.frame.here(v.copy(a.d).setLength(R), w); return Math.abs(wrapAngle(Math.atan2(w.x - p.pos.x, w.z - p.pos.z) - (p.host ? p.yaw : Math.atan2(p.vel.x, p.vel.z)))) < 0.75; }
  /** The ones who go with her do run right through the middle. */
  #friends() { const G = this.game, L = this.level; for (const b of [G.pup, G.kevin]) if (b?.group?.visible && b.pos) for (const a of this.list) if (!a.next && !a.air && !(a.up2 > 0) && this.#far(a) < 14) { this.level.frame.here(v.copy(a.d).setLength(R), w); if (Math.hypot(w.x - b.pos.x, w.z - b.pos.z) < 0.55 * a.size + 0.15) { a.up2 = 2.5; a.next = a.duck(L.frame.ball(b.pos.x, 0, b.pos.z, new V())); } } }
  update(dt) {
    const L = this.level, p = this.cat, home = apart(L.top, HOME), low = L.things.low; if (!this.list.length || dt <= 0) return; if (L.cavern.in || (home > 80 && !this.who)) { if (!this.off) { this.off = true; this.group.visible = false; } return; } this.off = false; this.group.visible = true;
    const F = L.frame, cam = L.game.camera.position; dt = Math.min(dt, 0.05); this.top.copy(L.top); F.ball(p.pos.x, p.pos.y + 0.36, p.pos.z, this.eye); F.ball(p.pos.x + Math.sin(p.yaw) * 0.30, p.pos.y + 0.36, p.pos.z + Math.cos(p.yaw) * 0.30, this.nose); this.since += dt; this.whoT -= dt; this.quiet -= dt; this.calm = !p.host && p.grounded && p.speed < 0.3 ? this.calm + dt : 0;
    const ride = p.host && (L.herd.rider || L.corn?.rider), near = this.list.filter((a) => this.#far(a) < 10).sort((a, b) => this.#far(a) - this.#far(b)), sprang = !p.host && !p.grounded && p.vel.y > 3 && this.was; this.was = p.grounded; if (sprang && near.length) { if (p.lunging && this.#far(near[0]) < 2.2) { const a = near.shift(); a.next = a.over(0.9); } this.#answer(near); }
    for (const a of near) { const d = this.#far(a), run = ride ? ride.v : p.speed; if (a.next || a.air) continue; if (d < 0.26 + 0.12 * a.size && run > 0.6 && !(a.off > 0)) { a.off = 0.3; a.next = a.aside(this.top); continue; } if (!ride && run > 3 && d < 0.5 + run * 0.14 && !(a.up2 > 0) && this.#toward(a)) { a.up2 = 0.8; a.next = a.duck(this.top); continue; } if (a === this.who) continue; if (run > 3 && d < 1.2 + run * 0.42 && !(a.fled > 0) && this.since > 1.5 && this.#toward(a)) { a.fled = 2.5; a.next = a.away(this.top, true); a.asked = false; } else if (d < 0.9 && run > 0.8 && !(a.fled > 0)) { a.fled = 1.5; a.next = a.away(this.top); } else if (!a.seen && d < 9) { a.seen = true; const first = this.quiet < 0; if (first) this.quiet = 20; a.next = a.notice(first); } }
    for (const a of this.list) { if (a.fled > 0) a.fled -= dt; if (a.up2 > 0) a.up2 -= dt; if (a.off > 0) a.off -= dt; if (this.#far(a) > 16) a.seen = a.asked = false; } if (this.calm > 3 && this.since > 4) { const n0 = this.list.filter((a) => a.asked).length; if (n0 < 3) { const a = near.find((b) => !b.asked && !b.air && !b.next && b !== this.who); if (a && (n0 === 0 || this.calm > 3 + n0 * 5)) { a.asked = true; a.next = a.visit(); } } } else if (this.calm === 0 && p.speed > 1) for (const a of near) if (a.asked && this.#far(a) > 3) a.asked = false;
    this.#friends(); this.#large(); if (this.big.length) for (const a of this.list) { if (a.air || a.next || a.off > 0 || !a.group.visible) continue; const to = this.under(a.d, 0.13 * a.size); if (to) { a.off = 0.45; a.next = a.dodge(to.clone()); } } /* one of those that jumped along with her comes along */ if (!this.who && this.jumps > 1 && this.since > 2 && this.since < 6 && home < 30) { const a = near.find((b) => !b.young && !b.air && !b.next); if (a) { this.who = a; this.whoT = 150; this.chirp(a); a.next = a.life(); this.jumps = 0; } }
    F.ball(cam.x, cam.y, cam.z, w); const eye = q.copy(w); for (const a of this.list) { const d = this.#far(a); if (d > 45 && a !== this.who && apart(a.d, HOME) > 20) this.#home(a); a.group.visible = d < (low ? 40 : 55); if (!a.group.visible) { if (a === this.who && d > 45) { this.who = null; this.#home(a); } continue; } if (d < 55) a.update(dt); a.detail(eye.distanceTo(v.copy(a.d).multiplyScalar(R + a.pos.y)), low); }
  }
}
