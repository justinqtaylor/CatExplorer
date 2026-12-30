import * as THREE from 'three';
import { clamp, damp, lerp, smooth, wrapAngle } from '../../core/util.js';
import { Toy } from '../toy.js';
import { world } from './air.js';
import { R, apart, heightTo } from './ball.js';
import { SUN } from './hours.js';
import { RoundPhysics } from './physics.js';
import { Neck, Small, leg, smallOnes } from './small.js';
import { wildFind } from './waders.js';
import { Way } from './ways.js';

// The tall ones that walk around the world, in two small herds, each on a ring of its own (ways.js). They graze, rest and go on, and are never in the same place for long. From far away one sees their leaves come over the edge of the ground before anything else of them: open in the sun, closed at night.
// A herd goes on whether anybody sees it or not, but then it is only a number. The animals themselves are there when somebody is near enough. Nobody rides them. They make way, and if she sits still one of them bends down to her.

const V = THREE.Vector3, Q = THREE.Quaternion, X = new V(1, 0, 0), Z = new V(0, 0, 1), v = new V(), w = new V(), u = new V(), n = new V(), hip = new V(), knee = new V(), sole = new V(), fet = new V(), at0 = new V(), eye = new V(), q0 = new Q(), q1 = new Q(), q2 = new Q(), q3 = new Q(), qh = new Q(), qi = new Q(), e0 = new THREE.Euler(), TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), frac = (x) => x - Math.floor(x);
/** How fast they walk, and how fast they get out of the way. From how far away one can see them, so that they have to be there. */
const PACE = 1.15, HURRY = 3.4, SEEN = 150;
/** When it is each foot's turn: left front, right front, left back, right back. The two on one side almost together, as in all long-legged animals. How far one step of all four goes, and what part of it a foot is down. */
const TURN = [0.19, 0.69, 0, 0.5], stride = (s) => 1.32 + 0.48 * s, duty = (s) => lerp(0.68, 0.56, smooth(1.2, 3.4, s));
/** Where the leaves are fastened: bones, and the line each row turns around. */
const ROWS = [['0', new V(0, 0.95, 0.31), 0.8], ['', new V(0, 0.894, 0.447), 0.9], ['3', new V(0, 0.77, 0.64), 1], ['1', new V(0, 0.12, 0.99).normalize(), 1], ['2', new V(0, 0.22, 0.97).normalize(), 1]];
/** [size, how far behind the first one, how far to the side], and for a young one whose it is */
const HERDS = [{ way: 0, dir: 1, all: [{ size: 1.04, slot: [0, 0.4] }, { size: 0.95, slot: [-4.6, -1.9] }, { size: 0.99, slot: [-8.4, 1.3] }, { size: 0.47, of: 1, young: true }] }, { way: 1, dir: -1, all: [{ size: 1.0, slot: [0, -0.6] }, { size: 1.06, slot: [-5.0, 1.6] }, { size: 0.42, of: 0, young: true }] }];

class Wanderer extends Small {
  constructor(shape, into, o, flock, herd) {
    super(shape, into, { ...o, wade: 0.3, grain: 0.55, layers: 4, bars: true }); Object.assign(this, { flock, herd, young: !!o.young, slot: o.slot || [0, 0], side: 1 }); this.solid = new RoundPhysics(this.f, flock.level.things); const r = this.rest, J = ['neck', 'neck2', 'neck3', 'head'].map((k) => [r[k].z, r[k].y]); this.neck = new Neck(J, [this.tip.z, this.tip.y]);
    this.legs = ['fl', 'fr', 'bl', 'br'].map((name, i) => { const P = ['', '1', '2', '3'].map((k) => r[name + k]), B = ['', '1', '2', '3'].map((k) => this.B[name + k]), up = P[2].clone().sub(P[1]), low = P[3].clone().sub(P[2]), all = P[3].clone().sub(P[0]); return { i, front: i < 2, s: i % 2 ? -1 : 1, P, top: B[0], B: B.slice(1), par: i < 2 ? 'chest' : 'body', a: up.length(), b: low.length(), up: up.normalize(), low: low.normalize(), arm: P[1].clone().sub(P[0]), lean: Math.atan2(all.z, -all.y), back: new V((i % 2 ? -1 : 1) * (i < 2 ? 0.06 : 0.22), 0, i < 2 ? 1 : -1), at: new V(), from: new V(), here: new V(), down: false, was: 0, since: 0, yaw: 0, fromYaw: 0, tip: 0, tilt: 0, roll: 0, bent: 0, short: 0 }; });
    this.want = {}; this.calm(); this.ph = Math.random(); this.vTo = this.dip = this.h = this.pitch = this.lookY = this.lookX = this.carry = this.low = this.nod = this.meetK = this.wave = this.tail = 0; this.goal = [2.2, 0.1]; this.open = 0.5; this.ear = [0, 0]; this.flick = [rnd(1, 6), rnd(1, 6)]; this.run = null; this.turnTo = null; this.dodge = null; this.plan = Math.random() * 0.2; this.swerve = 0; this.on = new V(); this.circles = []; this.went = 0; this.chew = 0; if (this.young) { this.B.head.scale.setScalar(1.3); for (const [k] of ROWS) for (const s of ['els', 'ers']) this.B[s + k].scale.setScalar(0.66); }
  }
  calm() { Object.assign(this.want, { dip: 0, look: null, meet: 0, rest: 0, chew: 0 }); }

  // ---- Its feet ----
  #under(L, yaw, out) { const s = Math.sin(yaw), c = Math.cos(yaw), k = this.size, x = L.P[3].x * k, z = L.P[3].z * k; return out.set(this.pos.x + c * x + s * z, 0, this.pos.z - s * x + c * z); }
  /** The ground or a low stone, whatever a foot would stand on. */
  #floor(x, z) { const g = this.ground.heightAt(x, z), y = this.solid.ground(x, z, g + 0.5).y; return Math.max(g, Math.min(y, g + 0.5)); }
  #plant(L, x, z) { const y = this.#floor(x, z), s = Math.sin(this.yaw), c = Math.cos(this.yaw), H = (a, b) => this.ground.heightAt(x + s * a + c * b, z + c * a - s * b); L.here.set(x, y, z); this.f.ball(x, y, z, L.at); L.down = true; L.yaw = this.yaw; L.tilt = clamp(Math.atan2(H(-0.2, 0) - H(0.3, 0), 0.5), -0.5, 0.5); L.roll = clamp(Math.atan2(H(0, 0.15) - H(0, -0.15), 0.3), -0.4, 0.4); }
  stand() { for (const L of this.legs) { this.#under(L, this.yaw, L.here); this.#plant(L, L.here.x, L.here.z); L.tip = 0; } this.h = this.#level(true); }
  /** How high the body is over its feet, and how it leans on a slope: between the front ones and the back ones. */
  #level(now) { const y = (i) => { const L = this.legs[i]; if (L.down) return L.here.y; this.#under(L, this.yaw, v); return this.#floor(v.x, v.z); }, k = this.size, f = (y(0) + y(1)) / 2, b = (y(2) + y(3)) / 2, z = -this.legs[2].P[3].z, m = this.legs[0].P[3].z + z; this.leanTo = clamp(Math.atan2(b - f, m * k), -0.42, 0.42) * 0.8; if (now) this.pitch = this.leanTo; return lerp(b, f, z / m); }
  #step(dt) {
    const k = this.size, s0 = this.v / k, l = stride(s0) * k, D = duty(s0), s = Math.sin(this.yaw), c = Math.cos(this.yaw), half = (D * l) / 2, turning = Math.abs(this.bend) * 1.0 * k; let off = 0; for (const L of this.legs) { this.f.here(L.at, L.here); this.#under(L, this.yaw, v); L.far = Math.hypot(L.here.x - v.x, L.here.z - v.z); off = Math.max(off, L.far); }
    const go = Math.max(this.v, turning, off > 0.24 * k || this.legs.some((L) => !L.down) ? 0.75 * k : 0), pace = go / l, busy = Math.max(this.v, turning) > 0.12; this.ph = frac(this.ph + pace * dt);
    for (const L of this.legs) {
      const p = frac(this.ph + TURN[L.i]), round = p < L.was - 0.5; L.was = p;
      if (L.down) { L.bent = 0; if (go > 0.05 && ((p >= D && !round && (busy || L.far > 0.14 * k)) || L.far > half + 0.28 * k)) { L.down = false; L.since = p; L.from.copy(L.at); L.fromYaw = L.yaw; L.fromTip = L.tip; } else continue; }
      else if (round) { this.#under(L, this.yaw, v); const m = this.v > 0.2 ? half : 0; w.set(v.x + s * m, 0, v.z + c * m); if (Math.hypot(L.here.x - w.x, L.here.z - w.z) < 0.5 * k) w.copy(L.here); this.#plant(L, w.x, w.z); if (busy) this.flock.fall(this, L); continue; }
      const t = clamp((p - L.since) / Math.max(0.05, 1 - L.since)), left = (1 - p) / Math.max(pace, 0.05), way = Math.min(left * this.v, l), later = this.yaw + clamp(this.bend * Math.min(left, 0.8), -0.6, 0.6), m = (this.v > 0.2 ? half : 0) + way, e = t * t * (3 - 2 * t); this.#under(L, later, v); const x = v.x + Math.sin(later) * m, z = v.z + Math.cos(later) * m, y = this.#floor(x, z); this.f.here(L.from, w); L.here.set(lerp(w.x, x, e), lerp(w.y, y, e) + Math.sin(Math.PI * t ** 0.8) * (0.15 + 0.05 * s0) * k * Math.min(1, 0.4 + go), lerp(w.z, z, e)); const g = this.ground.heightAt(L.here.x, L.here.z); if (L.here.y < g) L.here.y = g; this.f.ball(L.here.x, L.here.y, L.here.z, L.at);
      L.yaw = L.fromYaw + wrapAngle(later - L.fromYaw) * e; L.bent = Math.sin(Math.PI * Math.min(1, t * 1.1)); L.tip = Math.max(0, lerp(Math.max(L.fromTip, 0.3), 0, smooth(0.35, 0.9, t))) + 0.45 * Math.sin(Math.PI * Math.min(1, t * 1.4)) * Math.min(1, go); L.tilt = damp(L.tilt, 0, 6, dt); L.roll = damp(L.roll, 0, 6, dt);
    }
  }
  /** From the foot up: the heel lifts as far as it has to, the uppermost part of the leg follows, and the two in between reach for the foot. */
  #leg(L) {
    const k = this.size, B = this.B, H = this.hull.position, P = L.P, chest = L.front; q0.copy(B.body.quaternion); hip.copy(this.rest.body).add(v.copy(B.body.position).sub(this.rest.body)); if (chest) { hip.add(v.copy(this.rest.chest).sub(this.rest.body).applyQuaternion(q0)); q0.multiply(B.chest.quaternion); } hip.add(v.copy(P[0]).sub(this.rest[L.par]).applyQuaternion(q0));
    sole.copy(L.here).sub(H).applyQuaternion(qh).divideScalar(k); q1.copy(qh).multiply(q2.setFromEuler(e0.set(L.tilt, L.yaw, L.roll, 'YXZ'))); const high = P[3].y, toe = 0.22, most = (L.a + L.b) * 0.9985, reach = sole.z - P[3].z, glide = clamp(reach * (chest ? 0.22 : 0.06), -0.14, 0.14); hip.z += glide; hip.y -= Math.abs(glide) * 0.2; let tip = L.tip;
    for (let i = 0; i < 24; i++) { const c = Math.cos(tip), s = Math.sin(tip); fet.set(0, high * c + toe * s, toe + high * s - toe * c).applyQuaternion(q1).add(sole); v.copy(fet).sub(hip); const lean = Math.atan2(v.z, -v.y) - L.lean, a = -(lean * (chest ? 0.85 : 0.55) + L.bent * (chest ? 0.16 : 0.24)); q2.setFromAxisAngle(X, a); knee.copy(L.arm).applyQuaternion(q2).add(hip); const far = knee.distanceTo(fet); if (!i) L.short = far - most; if (far <= most || tip > 0.95) { L.miss = Math.max(0, far - most); break; } tip += 0.045; }
    if (L.down) L.tip = Math.max(0, tip - 0.0); qi.copy(q0).invert(); L.top.quaternion.copy(qi).multiply(q2); L.top.position.copy(P[0]).sub(this.rest[L.par]).add(v.set(0, -Math.abs(glide) * 0.2, glide).applyQuaternion(qi)); q3.copy(q1).multiply(qi.setFromAxisAngle(X, tip)); leg(L, q2, knee, fet, q3, L.back); if (L.down) L.tip = damp(L.tip, 0, 9, this.dt);
  }

  // ---- The rest of it ----
  #pose(dt) {
    this.dt = dt; const k = this.size, W = this.want, B = this.B, t = this.t, H = this.hull, s0 = this.v / k, walk = smooth(0.15, 1, s0), beat = Math.sin(this.ph * TAU), twice = Math.sin(this.ph * TAU * 2 + 0.9); let short = -1; for (const L of this.legs) if (L.down) short = Math.max(short, L.short); this.low = damp(this.low, clamp(this.low + short + 0.004, 0, 0.30), short > -0.004 ? 11 : 1.6, dt);
    const g = this.#level(); this.h = Math.abs(this.h - g) > 1.2 ? g : damp(this.h, g, 4.5, dt); this.pitch = damp(this.pitch, this.leanTo, 3.5, dt); this.dip = damp(this.dip, W.dip, W.dip > this.dip ? 1.25 : 1.05, dt); const D = smooth(0, 1, this.dip), bow = 0.05 * D; H.position.set(this.pos.x, this.h - (this.low + 0.012 * walk + 0.03 * D) * k + (0.012 * twice * walk + 0.004 * Math.sin(t * 1.1)) * k, this.pos.z); H.rotation.set(this.pitch + bow, this.yaw, beat * 0.014 * walk, 'YXZ'); qh.copy(H.quaternion).invert();
    B.body.rotation.set(0, beat * 0.022 * walk, -beat * 0.018 * walk, 'YXZ'); B.body.position.copy(this.rest.body); B.chest.rotation.set(0, -beat * 0.034 * walk + clamp(this.bend, -0.6, 0.6) * 0.10, beat * 0.022 * walk, 'YXZ'); for (const L of this.legs) this.#leg(L);
    // Neck: carried forward when it walks, held up when it looks, down to the ground, or down to her
    let ly = clamp(this.bend * 0.7, -0.6, 0.6) + (1 - walk) * (Math.sin(t * 0.17) * 0.40 + Math.sin(t * 0.41 + 1) * 0.12), lx = 0; if (W.look) { this.f.here(W.look, w); w.sub(H.position).applyQuaternion(qh).divideScalar(k); const a = Math.atan2(w.x, w.z); if (Math.abs(a) < 2.5) { ly = clamp(a, -1.6, 1.6); lx = clamp(Math.atan2(3.9 - w.y, Math.max(0.6, Math.hypot(w.x, w.z) - 1)) - 0.30, -0.35, 0.78); } }
    this.lookY = damp(this.lookY, ly * (1 - 0.55 * D), 1.8, dt); this.lookX = damp(this.lookX, lx, 1.8, dt); this.carry = damp(this.carry, W.look ? 0.05 : 0.20 * walk + W.rest * 0.30, 1.3, dt); for (const i of [0, 1]) this.goal[i] = damp(this.goal[i], W.goal ? W.goal[i] : [2.05, 0.1][i], 3, dt); this.chew = damp(this.chew, W.chew, 2, dt); this.meetK = damp(this.meetK, W.meet, 1.6, dt);
    const N = D > 0.001 ? this.neck.reach(this.goal, lerp(2.72, 2.52, this.meetK)) : [0, 0, 0, 0], P = this.lookX * (1 - D), late = smooth(0.38, 1, this.dip) /* the neck leads, the head follows */, YY = this.lookY, C = this.carry - this.pitch * 0.55, nod = walk * Math.sin(this.ph * TAU * 2 + 2.2) * 0.026, up = [C * 1.05 + P * 0.16 + nod, C * 0.35 + P * 0.18 - nod * 0.3, -C * 0.45 + P * 0.22 - nod * 0.3, -C * 0.75 + P * 0.52 - nod * 0.5]; ['neck', 'neck2', 'neck3', 'head'].forEach((name, i) => B[name].rotation.set(lerp(up[i], N[i], i === 3 ? late : D), YY * [0.16, 0.24, 0.28, 0.32][i], i === 3 ? Math.sin(t * 0.6) * 0.03 - YY * 0.05 : 0, 'YXZ'));
    B.lip.rotation.set(-0.10 + this.chew * (0.16 + 0.20 * Math.sin(t * 6.1)) + this.meetK * D * (0.10 + 0.14 * Math.sin(t * 7.3)), this.chew * 0.16 * Math.sin(t * 3.05), 0);
    // The leaves open toward the light and close where there is none. When it is content a wave runs through them, from the neck to the tail
    this.open = damp(this.open, this.flock.light(this.d) * (1 - 0.30 * walk) + W.rest * 0.12 * this.flock.light(this.d), 0.5, dt); this.wave = Math.max(0, this.wave - dt * 0.55); ROWS.forEach(([name, axis, much], i) => { const x = 1 - this.wave - i * 0.12, p = this.wave > 0 && x > 0 && x < 0.5 ? Math.sin((x / 0.5) * Math.PI) : 0, a = lerp(-0.42, 0.40, clamp(this.open + p * (this.open > 0.5 ? -0.8 : 0.9))) * much + Math.sin(t * 0.9 + i * 1.1) * 0.025 + walk * beat * 0.030; for (const s of [1, -1]) B[(s > 0 ? 'els' : 'ers') + name].quaternion.setFromAxisAngle(axis, -s * a - 0.03 * walk * beat); });
    for (const [i, name] of ['el', 'er'].entries()) { const s = i ? -1 : 1; if ((this.flick[i] -= dt) < 0) this.flick[i] = rnd(1.5, 8); const f = this.flick[i] < 0.35 ? Math.sin((this.flick[i] / 0.35) * TAU) * 0.35 : 0; this.ear[i] = damp(this.ear[i], (W.look ? 0.35 : 0) - W.rest * 0.25, 2.5, dt); B[name].rotation.set(0, -s * (this.ear[i] + f), s * (Math.sin(t * 0.7 + i) * 0.05 - W.rest * 0.2), 'YXZ'); }
    this.tail = damp(this.tail, -this.bend * 0.4 + Math.sin(t * 0.8) * 0.16 + (Math.sin(t * 0.23) > 0.7 ? Math.sin(t * 4.2) * 0.5 : 0), 3, dt); B.tail.rotation.set(walk * 0.10, 0, this.tail * 0.5); B.tail2.rotation.set(0.04, 0, this.tail * 0.9); this.blink(dt, W.rest * 0.8 + this.meetK * D * 0.4);
  }
  /** Where its lip is, on the ball. */
  mouth(out) { this.group.updateMatrixWorld(true); out.copy(this.tip).sub(this.rest.lip); this.B.lip.localToWorld(out); return this.flock.level.frame.ball(out.x, out.y, out.z, out); }

  // ---- Going ----
  /** Is there room to go that way? Neither water nor a wall, a tree or somebody else. */
  #free(yaw) {
    const P = this.pos, s = Math.sin(yaw), c = Math.cos(yaw), k = this.size, G = this.ground.heightAt; let h = G(P.x, P.z); for (const m of [1.5, 2.7, 4.0]) { const x = P.x + s * m * Math.max(k, 0.6), z = P.z + c * m * Math.max(k, 0.6), y = G(x, z); if (y < 0.3 || Math.abs(y - h) > 0.95) return false; h = y; if (this.solid.resolve(n.set(x, y, z), 0.62 * k + 0.1, 2.7 * k, 0.5)) return false; for (const o of this.circles) if (Math.hypot(x - o.x, z - o.z) < o.r && Math.hypot(P.x - o.x, P.z - o.z) > o.r * 0.9) return false; } return true;
  }
  /** Toward a place in its own world, around whatever is in the way: the smallest turn that leads past, and it keeps to the side it has begun with. */
  head(dt, x, z, speed) {
    const yaw = Math.atan2(x - this.pos.x, z - this.pos.z); if ((this.plan -= dt) < 0) { this.plan = 0.18 + Math.random() * 0.08; const s = this.swerve < 0 ? -1 : 1; let best = 0; if (!this.#free(yaw)) { best = null; for (const o of [0.3, -0.3, 0.6, -0.6, 0.95, -0.95, 1.35, -1.35, 1.8, -1.8, 2.4, -2.4]) if (this.#free(yaw + o * s)) { best = o * s; break; } } this.shut = best === null; this.swerve = best ?? 0; }
    const turn = wrapAngle(yaw + this.swerve - this.yaw), quick = speed > 2 ? 1.5 : 1; this.bend = damp(this.bend, clamp(turn * 1.1, -0.62, 0.62) * quick / Math.sqrt(this.size), 2.6, dt); this.vTo = this.shut ? 0 : speed * lerp(1, 0.12, smooth(0.5, 1.7, Math.abs(turn)));
  }
  /** Turns on the spot. Says how far it still has to turn. */
  face(dt, x, z) { const a = wrapAngle(Math.atan2(x - this.pos.x, z - this.pos.z) - this.yaw); this.vTo = 0; this.bend = damp(this.bend, clamp(a * 1.2, -0.6, 0.6) * smooth(0.05, 0.25, Math.abs(a)) / Math.sqrt(this.size), 3, dt); return Math.abs(a); }
  still(dt) { this.vTo = 0; this.bend = damp(this.bend, 0, 4, dt); }
  here_(d, out) { return this.f.here(v.copy(d).multiplyScalar(R + heightTo(d.x, d.y, d.z)), out); }

  /** One moment of it. What the herd does right now decides, unless somebody is in the way or it has something of its own to do. */
  update(dt) {
    this.t += dt; this.calm(); this.vTo = 0; const F = this.flock, h = this.herd; if (this.dodge && (this.dodge.t -= dt) < 0) this.dodge = null;
    if (this.dodge) { this.run = null; this.here_(this.dodge.to, w); this.want.look = this.dodge.t < 1.2 ? F.eye : null; this.head(dt, w.x, w.z, HURRY * Math.sqrt(this.size) * smooth(0, 0.5, this.dodge.t)); if (this.dodge.t < 0.4) this.still(dt); } else if (this.run) { if (this.run.next(dt).done) this.run = null; } else this.#life(dt, h);
    const up = this.vTo > this.v; this.v = damp(this.v, this.vTo, up ? (this.dodge ? 3.2 : 1.5) : 2.2, dt); if (this.v < 0.02 && !this.vTo) this.v = 0; const x = this.pos.x, z = this.pos.z; this.yaw += this.bend * dt; this.pos.x += Math.sin(this.yaw) * this.v * dt; this.pos.z += Math.cos(this.yaw) * this.v * dt; this.#fit(); this.went = Math.hypot(this.pos.x - x, this.pos.z - z) / dt; this.f.roll(this.pos); this.f.ball(this.pos.x, 0, this.pos.z, this.d).normalize(); this.pos.y = this.ground.heightAt(this.pos.x, this.pos.z); this.f.ball(this.pos.x, this.pos.y + 1.4 * this.size, this.pos.z, this.on); this.#step(dt); this.#pose(dt); this.lay();
  }
  /** Neither its chest nor its hindquarters go into a tree or into one of the others. */
  #fit() { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), P = this.pos, k = this.size; for (const m of [0.55, -0.65]) { n.set(P.x + s * m * k, P.y, P.z + c * m * k); const x = n.x, z = n.z; if (this.solid.resolve(n, 0.46 * k, 2.6 * k, 0.5)) { P.x += clamp(n.x - x, -0.05, 0.05); P.z += clamp(n.z - z, -0.05, 0.05); } } for (const o of this.circles) { if (o.soft) continue; const x = P.x - o.x, z = P.z - o.z, d = Math.hypot(x, z), r = o.r * 0.82; if (d < r && d > 0.01) { const m = Math.min(0.02, r - d); P.x += (x / d) * m; P.z += (z / d) * m; } } }
  #life(dt, h) {
    const F = this.flock, near = F.far(this); if (this.young) return this.#small(dt, h, near); this.want.look = near < 7 * Math.sqrt(this.size) && Math.sin(this.t * 0.31 + this.i * 2) > -0.35 ? F.eye : null;
    if (h.mode === 'walk') { // To a point a little ahead of its place in the row, so that it goes straight on and doesn't circle around it
      h.slot(this, 4.5, u); this.here_(u, w); const x = w.x, z = w.z; h.slot(this, 0, u); this.here_(u, w); const s = Math.sin(this.yaw), c = Math.cos(this.yaw), behind = (w.x - this.pos.x) * s + (w.z - this.pos.z) * c; this.head(dt, x, z, clamp(PACE + behind * 0.22, 0.45, 2.3)); this.spot = null; return; }
    if (!this.spot || (this.stay -= dt) < 0) { this.spot = h.place(this); this.stay = rnd(16, 34); this.there = false; } this.here_(this.spot, w); const far = Math.hypot(w.x - this.pos.x, w.z - this.pos.z); if (!this.there) { this.late = (this.late || 0) + dt; if (far < 1.1 || this.late > 20) { this.there = true; this.late = 0; this.bite = rnd(0.5, 2); this.down = false; } else return this.head(dt, w.x, w.z, clamp(far * 0.5, 0.5, 0.95)); }
    this.still(dt); if (h.mode === 'rest') { this.want.rest = 1; if (near < 5) this.want.rest = 0.3; return; } if ((this.bite -= dt) < 0) { this.down = !this.down; this.bite = this.down ? rnd(8, 15) : rnd(2.5, 5); } if (this.down && !(near < (F.cat.host ? 4.5 : 1.6))) this.#graze(); /* nobody rides against its neck */
  }
  /** Its lip down to the grass, wherever the ground is there. */
  #graze(ahead = 2.38 + 0.08 * Math.sin(this.t * 0.21)) { const k = this.size, s = Math.sin(this.yaw), c = Math.cos(this.yaw), x = this.pos.x + s * ahead * k, z = this.pos.z + c * ahead * k, [X0, Z0] = this.flock.spotOf(this); if (Math.hypot(X0 - x, Z0 - z) < 0.75 && !this.flock.cat.host) return; /* not on her head */ w.set(x, this.ground.heightAt(x, z) + 0.02 * k, z).sub(this.hull.position).applyQuaternion(qh.copy(this.hull.quaternion).invert()).divideScalar(k); Object.assign(this.want, { dip: 1, chew: 1, look: null, goal: [Math.hypot(w.x, w.z), w.y] }); }
  /** The young one goes beside its mother. When they are on their way and she walks along with them, it would rather go beside her for a while. */
  #small(dt, h, near) {
    const F = this.flock, m = this.mother, p = F.cat, G = F.level.frame; this.want.look = near < 9 && Math.sin(this.t * 0.37) > -0.5 ? F.eye : null; const along = h.mode === 'walk' && !p.host && near < (this.pal > 0 ? 16 : 9) && p.speed > 0.5 && p.speed < 6.5 && !this.tired; if (along) this.pal = 4; else this.pal = (this.pal || 0) - dt; if (this.pal > 0) { if ((this.palT = (this.palT || 0) + dt) > 90 || F.far(m) > 26) { this.tired = 40; this.pal = this.palT = 0; } } else if (this.tired) this.tired = Math.max(0, this.tired - dt); else this.palT = 0;
    if (this.pal > 0) { const y = p.yaw, a = F.at(this, u), s = (a.x - p.pos.x) * Math.cos(y) - (a.z - p.pos.z) * Math.sin(y) > 0 ? 1 : -1; G.ball(p.pos.x + Math.cos(y) * s * 1.05 + Math.sin(y) * 0.35, 0, p.pos.z - Math.sin(y) * s * 1.05 + Math.cos(y) * 0.35, u).normalize(); this.here_(u, w); const far = Math.hypot(w.x - this.pos.x, w.z - this.pos.z); if (far > 0.5 && p.speed > 0.3) return this.head(dt, w.x, w.z, clamp(p.speed * 0.9 + far * 0.6, 0.6, 4.6)); this.want.look = F.eye; return this.face(dt, ...F.spotOf(this)); }
    this.here_(m.d, w); const y = m.f.yawFor(this.f, m.yaw), s = this.side, x = w.x + Math.cos(y) * 1.45 * s - Math.sin(y) * 0.3, z = w.z - Math.sin(y) * 1.45 * s - Math.cos(y) * 0.3, far = Math.hypot(x - this.pos.x, z - this.pos.z); if (far > (m.v > 0.3 || this.off ? 0.45 : 1.7)) { this.off = far > 0.6; return this.head(dt, x + Math.sin(y) * m.v, z + Math.cos(y) * m.v, clamp(m.v + far * 0.5, 0.4, 3.4)); } this.off = false; this.still(dt);
    if (h.mode === 'rest') { this.want.rest = near < 5 ? 0.3 : 1; return; } if (h.mode === 'graze') { if ((this.bite = (this.bite || 0) - dt) < 0) { this.down = !this.down; this.bite = this.down ? rnd(4, 8) : rnd(2, 5); } if (this.down && near > 1.4) this.#graze(); }
  }
  /** She sits there and waits. It comes around to where she looks, stops where its neck can reach her, and bends down. */
  *greet() {
    const F = this.flock, k = this.size, reach = (2.50 + (this.young ? 0.12 : 0)) * k; let t = 0, dt = 0.016; this.want.look = F.eye; for (; t < 1; t += dt) { this.want.look = F.eye; this.still(dt); dt = yield; }
    const place = F.before(this, reach); let there = false; for (t = 0; t < 26; t += dt) { if (!F.calm) return; this.want.look = F.eye; const [x, z] = F.spotOf(this), off = Math.hypot(x - this.pos.x, z - this.pos.z) - reach; this.here_(place, w); const far = Math.hypot(w.x - this.pos.x, w.z - this.pos.z); if (there || far < 0.30 || (t > 14 && Math.abs(off) < 0.25)) { there = true; if (this.face(dt, x, z) < 0.10 && this.v < 0.1) break; } else this.head(dt, w.x, w.z, clamp(far * 0.7, 0.25, 1.1)); dt = yield; }
    { const [x, z] = F.spotOf(this); if (Math.abs(Math.hypot(x - this.pos.x, z - this.pos.z) - reach) > 0.6 * k) return; }
    let near = 0; for (t = 0; t < 9 && F.calm; t += dt) { this.f.here(F.nose, w).sub(this.hull.position).applyQuaternion(qh.copy(this.hull.quaternion).invert()).divideScalar(k); const a = Math.atan2(w.x, w.z), far = Math.hypot(w.x, w.z); Object.assign(this.want, { dip: 1, meet: 1, look: F.eye, goal: [clamp(far - 0.13 / k, 1.5, 2.75), Math.max(0.12, w.y + 0.02)] }); this.vTo = 0; this.bend = damp(this.bend, Math.abs(a) > 0.12 ? clamp(a, -0.3, 0.3) : 0, 3, dt); if (this.dip > 0.82 && near === 0) near = t; if (near && t > near + 0.9 && !this.told) { this.told = true; F.met(this); } if (near && t > near + 4.2) break; dt = yield; }
    this.told = false; for (t = 0; t < 2.6; t += dt) { this.want.look = F.eye; this.still(dt); dt = yield; }
  }
  detail(d, low, costly) { const near = d < (low ? 6 : costly ? 8 : 27) * Math.max(0.6, this.size); this.near.visible = near; this.far.visible = !near; this.near.castShadow = this.far.castShadow = !low && d < 60; if (this.hair) this.hair.visible = near && !low && !costly && d < 6.5; }
}

/** Several of them, on their way. `s` is how far along its ring the herd is. */
class Herd {
  constructor(flock, o) { this.flock = flock; this.way = new Way(o.way); this.dir = o.dir; this.o = o; this.list = []; this.s = 0; this.mode = 'walk'; this.t = rnd(20, 50); this.v = PACE; this.live = false; this.d = new V(); this.call = rnd(8, 25); }
  /** Where this one belongs while they walk, `ahead` meters farther on. */
  slot(a, ahead, out) { return this.way.beside(this.s + this.dir * (a.slot[0] + ahead), this.dir * a.slot[1], out); }
  /** Somewhere to graze or to rest, not too close to the others and with room around it. */
  place(a) { let out = new V(); for (let i = 0; i < 14; i++) { this.way.beside(this.s + rnd(-8, 8), rnd(-6, 6), out); if (heightTo(out.x, out.y, out.z) < 0.6 || this.list.some((b) => b !== a && !b.young && apart(b.spot && !b.there ? b.spot : b.d, out) < 4.2) || apart(out, this.flock.top) < 2.5) continue; this.flock.level.frame.here(v.copy(out).setLength(R + heightTo(out.x, out.y, out.z)), w); if (!this.flock.level.physics.resolve(w, 1.7, 3, 0.45)) return out; } return this.slot(a, 0, out); }
  /** What comes next. As long as somebody walks along with them, they don't stop so soon. */
  next() { this.mode = this.mode === 'walk' ? (Math.random() < 0.68 ? 'graze' : 'rest') : this.mode === 'graze' && Math.random() < 0.3 ? 'rest' : 'walk'; this.t = this.mode === 'walk' ? rnd(45, 85) : this.mode === 'graze' ? rnd(40, 75) : rnd(35, 60); this.gone = 0; for (const a of this.list) { a.spot = null; a.there = false; } if (this.mode === 'walk' && this.live) this.flock.low(this.list[0]); }
  update(dt) {
    const F = this.flock, p = F.cat; this.gone = (this.gone || 0) + dt; const with_ = this.live && this.mode === 'walk' && this.gone < 170 && (p.speed > 0.5 || this.list.some((a) => a.pal > 0)) && this.list.some((a) => F.far(a) < 12); if (!with_ && !(this.live && this.list.some((a) => a.run))) this.t -= dt; if (this.t < 0) this.next();
    /* nobody is left behind */ let late = 0; if (this.live) for (const a of this.list) if (!a.young) { this.slot(a, 0, u); late = Math.max(late, apart(u, a.d)); } this.v = damp(this.v, this.mode === 'walk' ? PACE * smooth(11, 6, late) : 0, 1, dt); this.s += this.dir * this.v * dt; this.way.on(this.s, this.d);
  }
  /** They are where they would be by now. Nobody is near enough to see it. */
  arrive() { for (const a of this.list) { const d = a.young ? null : this.mode === 'walk' ? this.slot(a, 0, new V()) : this.place(a); a.run = a.dodge = null; a.v = a.bend = 0; if (d) a.f.put(d); else { const m = a.mother; a.f.put(m.d); a.pos.set(1.45 * a.side, 0, -0.3); a.f.roll(a.pos); } a.pos.x = a.f.x; a.pos.z = a.f.z; a.pos.y = a.ground.heightAt(a.pos.x, a.pos.z); a.f.ball(a.pos.x, 0, a.pos.z, a.d).normalize(); this.way.on(this.s + this.dir * (a.slot[0] + 6), u); a.here_(u, w); a.yaw = Math.atan2(w.x - a.pos.x, w.z - a.pos.z); a.spot = d; a.there = this.mode !== 'walk'; a.stay = rnd(10, 30); a.bite = rnd(1, 6); a.f.ball(a.pos.x, a.pos.y + 1.4 * a.size, a.pos.z, a.on); a.stand(); a.open = this.flock.light(a.d); } }
}

export class Wanderers extends Toy {
  constructor(level) { super(level, 'wild'); this.herds = []; this.list = []; this.top = new V(0, 1, 0); this.eye = new V(); this.nose = new V(); this.calm = this.rest = this.quiet = 0; this.ready = this.#fetch(); }
  async #fetch() {
    const S = (await smallOnes()).wanderer, into = (this.group = new THREE.Group()), L = this.level, fine = !!L.photo; for (const o of HERDS) { const h = new Herd(this, o); for (const m of o.all) { const a = new Wanderer(S, into, { ...m, fine, seed: this.list.length * 1.9 }, this, h); a.i = this.list.length; a.side = a.i % 2 ? 1 : -1; if (m.young) { a.mother = h.list[m.of]; } a.group.visible = false; h.list.push(a); this.list.push(a); } /* somewhere else each time, but not right where one comes down */ do h.s = Math.random() * h.way.length; while (apart(h.way.on(h.s, h.d), this.level.top) < 90); this.herds.push(h); } L.globe.add(into); await L.prime(into);
  }
  /** How far the leaves open there, 0 to 1. */
  light(d) { return smooth(-0.02, 0.42, d.dot(SUN)); }
  far(a) { return apart(a.d, this.top); }
  /** Where one of them is, in her world, and where she is in theirs. */
  at(a, out) { return this.level.frame.here(v.copy(a.d).setLength(R + a.pos.y), out); }
  spotOf(a) { a.f.here(v.copy(this.top).setLength(R), at0); return [at0.x, at0.z]; }
  /** Where one of them stands to greet her: a little to one side of where she looks, so that one sees both. */
  before(a, m) { const p = this.cat, q = this.at(a, u), s = wrapAngle(Math.atan2(q.x - p.pos.x, q.z - p.pos.z) - p.yaw) < 0 ? -1 : 1; let y = p.yaw; for (const o of [0.62, -0.62, 0.15, 1.3, -1.3]) { y = p.yaw + s * o; w.set(p.pos.x + Math.sin(y) * m, p.pos.y, p.pos.z + Math.cos(y) * m); w.y = this.level.heightAt(w.x, w.z); if (w.y > 0.3 && !this.level.physics.resolve(n.copy(w), 0.7 * a.size, 2.6 * a.size, 0.5)) break; } return this.level.frame.ball(p.pos.x + Math.sin(y) * m, 0, p.pos.z + Math.cos(y) * m, new V()).normalize(); }
  /** For the others who walk about, so that nobody goes through anybody: who is near a place on the ball. */
  near(b, m) { return this.list.filter((a) => a.herd.live && a.on.distanceTo(b) < m); }

  // ---- Sounds ----
  #from(a, m, make) { const d = this.far(a); if (d > m || this.level.cavern.in || this.level.story?.hush.on) return; this.at(a, u); const p = this.cat.pos, k = Math.min(1, 9 / Math.max(1, Math.hypot(u.x - p.x, u.z - p.z))); /* from as near as one still hears it, but from the right side */ u.set(p.x + (u.x - p.x) * k, 1.5, p.z + (u.z - p.z) * k); this.game.audio.from(u.clone(), () => make(clamp(1 - d / m) ** 1.3, this.game.audio)); }
  /** A foot comes down: soft, but heavy. */
  fall(a, L) { this.#from(a, 17, (g, A) => { g *= Math.min(1, a.size); A.tone({ f: 88 / Math.sqrt(a.size), f1: 44, t: 0.13, g: 0.10 * g, a: 0.004 }); A.hiss({ f0: 420, f1: 190, t: 0.11, g: 0.045 * g, q: 0.6 }); }); if (this.far(a) < 14 && a.size > 0.8 && a.v > 1.6 && L.here.y > 0.05) this.game.particles.dust(this.level.frame.here(L.at, w), 2, this.level.dust); }
  /** One calls and another one answers, so low that one hears it from far away. */
  low(a, answer = true) { const f = (a.young ? 236 : 112) / Math.sqrt(Math.min(1.1, Math.max(0.7, a.size))) * rnd(0.96, 1.05), up = rnd(1.10, 1.24); this.#from(a, 75, (g, A) => { for (const [m, k] of [[1, 0.085], [2, 0.050], [3, 0.018], [4.02, 0.007]]) { A.tone({ f: f * m, f1: f * m * up, t: 0.75, g: k * g, a: 0.16, wet: 0.6 }); A.tone({ f: f * m * up, f1: f * m * 0.94, t: 1.0, g: k * g * 0.8, a: 0.2, delay: 0.6, wet: 0.6 }); } }); if (answer) { const o = a.herd.list.filter((b) => b !== a); this.reply = { a: o[Math.floor(Math.random() * o.length)], t: rnd(2, 3.2) }; } }

  // ---- With her ----
  met(a) { const p = this.cat; p.happy = Math.max(p.happy, 0.8); a.wave = 1; /* and through the others, one after the other */ a.herd.list.forEach((b, i) => { if (b !== a) b.wave = 1.4 + 0.25 * i; }); this.low(a, false); this.rest = 45; wildFind(this, 'wanderer', 5, 'Nose to nose'); }
  /** She doesn't walk through their legs, and nobody flies through their bodies. */
  #block(a) {
    const p = this.cat, F = this.level.frame; if (this.far(a) > 4) return; const host = p.host; if (host) return; for (const L of a.legs) { F.here(L.at, w); const x = p.pos.x - w.x, z = p.pos.z - w.z, d = Math.hypot(x, z), r = 0.13 + 0.14 * a.size; if (d < r && d > 1e-4 && Math.abs(p.pos.y - w.y) < 1.2 * a.size) { const m = Math.min((r - d) / d, 0.07 / d); p.pos.x += x * m; p.pos.z += z * m; } }
    F.here(v.copy(a.d).setLength(R + a.pos.y), w); if (p.pos.y + 0.35 < w.y + 1.5 * a.size || p.pos.y > w.y + 2.75 * a.size) return; const y = a.f.yawFor(F, a.yaw), s = Math.sin(y), c = Math.cos(y), x = p.pos.x - w.x, z = p.pos.z - w.z, k = clamp(x * s + z * c, -0.95 * a.size, 0.85 * a.size), X0 = x - s * k, Z0 = z - c * k, d = Math.hypot(X0, Z0), r = 0.46 * a.size + 0.12; if (d < r && d > 1e-4) { const m = Math.min((r - d) / d, 0.10 / d); p.pos.x += X0 * m; p.pos.z += Z0 * m; }
  }
  /** Is the camera inside of it? Then it is not drawn. */
  #within(a) { a.f.here(eye, w).sub(a.hull.position).applyQuaternion(qh.copy(a.hull.quaternion).invert()).divideScalar(a.size); return Math.abs(w.x) < 0.5 && w.y > 1.35 && w.y < 2.9 && w.z > -1.25 && w.z < 1.15; }
  /** Everybody who may be in their way: her, whoever she rides, her friends, the other large ones and the donkeycorn. */
  #others() {
    const G = this.game, L = this.level, F = L.frame, p = this.cat, o = (this.crowd ||= []); o.length = 0; const ride = p.host && (L.herd.rider || (L.corn?.rider ? L.corn.a : null)), run = ride ? ride.v ?? p.speed : p.speed; F.ballWay(Math.sin(p.yaw), 0, Math.cos(p.yaw), (this.wayB ||= new V())); o.push({ b: F.ball(p.pos.x, p.pos.y, p.pos.z, (this.herB ||= new V())), r: ride ? 1.5 : 0.75, v: run, way: this.wayB, her: true }); for (const b of [G.pup, G.kevin]) if (b?.group?.visible && b.pos) o.push({ b: F.ball(b.pos.x, 0, b.pos.z, new V()), r: 0.8, soft: true }); for (const m of L.herd.list) if (m !== L.herd.rider && m.near) o.push({ b: m.near, r: 1.5 * m.size + 0.4 }); if (L.corn && !L.corn.meet && !L.corn.rider) o.push({ b: L.corn.on, r: 1.3 }); return o;
  }
  /** Somebody comes running. Whoever would be in the way takes a few long steps to the side, early enough, and looks back. */
  #threat(a, o) {
    if (a.dodge || a.herd.list.length === 0) return; a.f.here(o.b, w); const x = w.x - a.pos.x, z = w.z - a.pos.z, d = Math.hypot(x, z), fast = o.v; if (fast < 2.6 || d > 3 + fast * (o.r > 1 ? 1.9 : 1.1) || d > 34) return; a.f.hereWay(o.way, n); const l = Math.hypot(n.x, n.z) || 1, dx = n.x / l, dz = n.z / l, t = -(x * dx + z * dz); if (t < 0) return; const mx = x + dx * t, mz = z + dz * t, miss = Math.hypot(mx, mz); if (miss > 1.2 * a.size + (o.r > 1 ? 1.3 : 0.5)) return; const side = mx * dz - mz * dx > 0 ? -1 : 1, m = 5; let X1 = a.pos.x + dz * side * m, Z1 = a.pos.z - dx * side * m; if (miss > 0.25) { X1 = a.pos.x - (mx / miss) * m; Z1 = a.pos.z - (mz / miss) * m; } a.dodge = { t: 2.3, to: a.f.ball(X1, 0, Z1, new V()).normalize() }; a.plan = 0; if (this.quiet <= 0) { this.quiet = 9; this.low(a, false); }
  }

  update(dt) {
    const L = this.level, p = this.cat, F = L.frame, low = L.things.low; if (!this.herds.length || dt <= 0) return; dt = Math.min(dt, 0.05); this.group.visible = !L.cavern.in; this.top.copy(L.top); F.ball(p.pos.x, p.pos.y + 0.36, p.pos.z, this.eye); F.ball(p.pos.x + Math.sin(p.yaw) * 0.30, p.pos.y + 0.34, p.pos.z + Math.cos(p.yaw) * 0.30, this.nose); eye.copy(world.uEye.value); this.rest -= dt; this.quiet -= dt; this.calm = !p.host && p.grounded && p.speed < 0.3 ? this.calm + dt : 0;
    const r = eye.length(), c0 = Math.acos(Math.min(1, (R - 1) / r)); w.copy(eye).setLength(R); const under = r - R < 60; for (const h of this.herds) { h.update(dt); const d = Math.min(eye.distanceTo(v.copy(h.d).setLength(R)), apart(this.top, h.d)), was = h.live; h.live = under && !L.cavern.in && d < (was ? SEEN + 25 : SEEN); if (h.live && !was) h.arrive(); }
    if (this.reply && (this.reply.t -= dt) < 0) { this.low(this.reply.a, false); this.reply = null; } const crowd = this.#others(), costly = !L.farBoat || (!!L.corn && !!(L.corn.rider || L.corn.on.distanceTo(eye) < 20)); /* the donkeycorn alone is as much to draw as a whole herd, and the shuttle from close by even more */
    for (const h of this.herds) {
      if (!h.live) { for (const a of h.list) a.group.visible = false; continue; } if ((h.call -= dt) < 0) { h.call = rnd(24, 55); this.low(h.list[Math.floor(Math.random() * h.list.length)]); }
      for (const a of h.list) {
        const far = this.far(a), C = a.circles; C.length = 0; if (far < 60 || h.mode === 'walk') for (const b of this.list) if (b !== a && b.herd.live && b.on.distanceTo(a.on) < 13) { a.f.here(b.on, w); const young = b.young || a.young; C.push({ x: w.x, z: w.z, r: young ? 1.0 : 1.05 * (a.size + b.size), soft: young }); } for (const o of crowd) if (o.b.distanceTo(a.on) < 16) { a.f.here(o.b, w); if (!(o.her && (a.run || a.pal > 0))) C.push({ x: w.x, z: w.z, r: o.r + 0.55 * a.size, soft: o.soft || (o.her && !p.host) }); if (o.her) this.#threat(a, o); }
        a.update(dt); this.#block(a); const d = eye.distanceTo(a.on), W = Math.acos(Math.max(-1, Math.min(1, a.d.dot(eye) / r))); a.group.visible = d < SEEN + 20 && W < c0 + Math.acos(R / (R + a.pos.y + 4.8 * a.size)) + 0.01 && !(d < 3 && this.#within(a)); if (a.group.visible) a.detail(d, low, costly);
      }
    }
    // She has been sitting there for a while. The nearest one, or the young one, comes to see who that is
    if (this.calm > 3 && this.rest < 0 && !this.list.some((a) => a.run)) { let best = null, bd = 15; for (const a of this.list) if (a.herd.live && !a.dodge) { const d = this.far(a) * (a.young ? 0.7 : 1); if (d < bd) { bd = d; best = a; } } if (best) { this.rest = 20; best.run = best.greet(); } }
  }
}
