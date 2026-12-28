import * as THREE from 'three';
import { clamp, damp, lerp, smooth, wrapAngle } from '../../core/util.js';
import { Toy } from '../toy.js';
import { Frame, R, apart, at, heightTo } from './ball.js';
import { RoundPhysics } from './physics.js';
import { lit } from './air.js';
import { rough, tube } from './things.js';

// The animals that carry a cat around the world. This one is only a stand-in: a calm body on long legs that really step. How it goes, how it is steered and how one gets on and off is meant to stay.
// Each of them has a world of its own that rolls under it (Frame), so it can walk anywhere on the ball, also on the far side, by the same rules as she does. While she rides, hers follows: the ball rolls under the seat.

const V = THREE.Vector3, tmp = new V(), q = new V(), hip = new V(), knee = new V(), foot = new V(), dir = new V(), Y = new V(0, 1, 0), quat = new THREE.Quaternion(), rnd = (a, b) => a + Math.random() * (b - a);
/** Speeds, how high the seat is, how high a step it takes, how hard it jumps, how long the cat needs to get on, and how tall it is. */
const TROT = 9, RUN = 14, BACK = 1.33, STEP = 0.5, LEAP = 6.6, GRAVITY = 19, UP = 0.5, TALL = 1.5, BODY = [[0.55, 0.40], [-0.5, 0.40]];
/** Its legs: to the side, along the body, and when in the step it is its turn. Any number of them works. */
const LEGS = [[0.27, 0.58, 0], [-0.27, 0.58, 0.5], [0.27, -0.60, 0.54], [-0.27, -0.60, 0.04]], HIP = 0.95, THIGH = 0.62, SHIN = 0.63;
const HOMES = [[6, -4.5, 0.5], [318, 26, 2], [560, -22, 1], [842, 12, 4], [1085, -14, 3], [1395, 14, 5]];

export class Herd extends Toy {
  exit = ['Click', 'Get off'];
  constructor(level) {
    super(level, 'ride'); this.free = true; this.rest = 0; this.feet = new V(); this.told = 0; const parts = shapes(); this.list = HOMES.map(([a, b, yaw], i) => this.#make(parts, at(a, b), yaw, i));
  }
  #make(parts, d, yaw, i) {
    const a = { f: new Frame().put(d), pos: new V(), yaw, v: 0, vy: 0, up: false, bend: 0, lean: 0, roll: 0, h: 0, ph: i * 0.3, t: rnd(2, 6), home: d.clone(), want: 0, goal: null, look: 0, back: new V(), nod: 0 }; a.ground = new RoundPhysics(a.f, this.level.things); a.pos.y = a.h = heightTo(d.x, d.y, d.z);
    const g = (a.root = new THREE.Group()), hull = (a.hull = new THREE.Group()), mesh = (geo, to = g) => { const m = new THREE.Mesh(geo, parts.mat); m.castShadow = m.receiveShadow = true; to.add(m); return m; }; g.add(hull); mesh(parts.body, hull); a.neck = new THREE.Group(); a.neck.position.set(0, 0.08, 0.86); hull.add(a.neck); mesh(parts.neck, a.neck); a.head = new THREE.Group(); a.head.position.set(0, 0.66, 0.50); a.neck.add(a.head); mesh(parts.head, a.head); for (const s of [1, -1]) { const e = new THREE.Mesh(parts.eye, parts.black); e.position.set(0.098 * s, 0.045, 0.15); a.head.add(e); } a.tail = new THREE.Group(); a.tail.position.set(0, 0.02, -0.98); hull.add(a.tail); mesh(parts.tail, a.tail);
    a.legs = LEGS.map(([x, z, off]) => ({ x, z, off, at: new V(), from: new V(), here: new V(), down: false, thigh: mesh(parts.thigh), shin: mesh(parts.shin) })); this.level.globe.add(g); this.#stand(a); return a;
  }
  /** For the camera and whoever follows her: this one runs where she steers it. */
  get chase() { return !!this.rider && this.t > UP; }
  get air() { return !!this.rider?.up; }
  /** Where it is, on the ball. */
  spot(a, up = 0) { return a.f.ball(a.pos.x, a.pos.y + up, a.pos.z, new V()); }
  markers() { return this.rider ? [] : this.list.map((a) => this.level.lead(this.spot(a, 1.3), 'An animal to ride', a)); }
  target(p) { if (p.host || this.rest > 0) return null; let best = null, bd = 2.6; for (const a of this.list) { const d = p.pos.distanceTo(this.level.frame.here(this.spot(a, 0.7), tmp)); if (d < bd && !a.up) { bd = d; best = a; } } return best && { pos: this.level.frame.here(this.spot(best, 1.2), new V()), label: 'Ride', range: 2.6, act: () => this.ride(best) }; }

  // ---- Riding ----
  ride(a) { const p = this.cat, G = this.game; this.rider = a; this.t = this.leave = this.jump = this.still = 0; this.from = this.level.frame.ball(p.pos.x, p.pos.y, p.pos.z, new V()); this.begin = this.spot(a).normalize(); this.far = false; this.time = this.gone = 0; p.attach(this); G.audio.jump(); this.earn(4, 'Up on its back', p.pos); if (this.told < 2) { this.told++; G.hud.hint('Steer as you like. Shift: faster. Space: jump. Click: get off', 7); } }
  control(dt, p, input, mv) {
    const a = this.rider, F = this.level.frame; this.t += dt; const u = smooth(0, UP, this.t); if (u < 1) this.#go(a, dt, 0, null); else {
      this.jump = input.hit('jump') ? 0.16 : this.jump - dt; const go = mv.mag > 0.1; this.#go(a, dt, go ? (input.is('stalk') ? 2.2 : input.is('sprint') ? RUN : TROT) * mv.mag : 0, go ? this.#keep(a, F.yawFor(a.f, Math.atan2(mv.x, mv.z)), input.move) : null, this.jump > 0); if (!go) a.way = null; if (a.up) this.jump = 0; this.still = a.v < 0.2 ? this.still + dt : 0;
      this.leave = input.hit('act') ? 0.6 : this.leave - dt; if (this.t > UP + 0.25 && this.leave > 0 && !a.up) { if (this.#off(a, p)) return false; this.leave = 0; this.game.hud.hint('Too wet here. Ride out of the water first', 3); } this.#lap(a, dt);
    }
    const s = Math.sin(a.yaw), c = Math.cos(a.yaw), k = this.#seat(a), yaw = a.f.yawFor(F, a.yaw); a.f.ball(k.x, k.y, k.z, q); if (u < 1) { q.lerpVectors(this.from, q, u); q.addScaledVector(tmp.copy(q).normalize(), Math.sin(u * Math.PI) * 0.35); } F.here(q, p.pos); F.here(a.f.ball(a.pos.x, a.pos.y, a.pos.z, q), this.feet);
    p.yaw += wrapAngle(yaw - p.yaw) * (1 - Math.exp(-13 * dt)); p.speed = u < 1 ? 0 : a.v; p.hostSpeed = 0; p.happy = Math.max(p.happy, 0.4); p.vel.set(Math.sin(yaw) * a.v, 0, Math.cos(yaw) * a.v); p.pose = u < 1 ? 'rise' : a.up || a.v > 6 ? 'stalk' : a.v > 0.6 || this.still < 1.2 ? 'loaf' : 'sit'; p.model.group.rotation.x = a.lean * u; p.model.group.rotation.z = a.roll * u; return true;
  }
  /** Down again, on whichever side there is room, but not into the water. Says whether there was a place. */
  #off(a, p) {
    const F = this.level.frame, ph = this.level.physics, yaw = a.f.yawFor(F, a.yaw), x0 = this.feet.x, z0 = this.feet.z, y0 = this.feet.y; let best = 1, bs = 1e9; for (const s of [1, -1]) { const x = x0 + Math.cos(yaw) * s, z = z0 - Math.sin(yaw) * s, g = ph.ground(x, z, y0 + 0.9).y, bad = (ph.resolve(tmp.set(x, g, z), 0.2, 0.5, 0.3) ? 4 : 0) + Math.abs(g - y0) + (g < 0.05 ? 99 : 0); if (bad < bs) { bs = bad; best = s; } } if (bs >= 99) return false;
    const v = Math.min(a.v, 6) * 0.6; p.vel.set(Math.sin(yaw) * v + Math.cos(yaw) * 2.6 * best, 3.1, Math.cos(yaw) * v - Math.sin(yaw) * 2.6 * best); this.game.audio.jump(); return true;
  }
  released(p) { const a = this.rider; for (const k of [p.model, ...Object.values(this.game.cats || {})]) k.group.rotation.x = k.group.rotation.z = 0; this.rider = null; this.rest = 0.7; if (a) { a.way = null; a.home.copy(this.spot(a)).normalize(); a.want = 0; a.goal = null; a.t = 9; } }
  /** All the way around the world: once on the far side, and back where she got on. */
  #lap(a, dt) { this.time += dt; this.gone += a.v * dt; const d = apart(this.begin, this.spot(a).normalize()); if (d > R * 2.6) this.far = true; if (this.far && d < 30) { const t = Math.round(this.time); this.last = { time: this.time, way: this.gone }; this.far = false; this.time = this.gone = 0; this.begin = this.spot(a).normalize(); this.earn(8, 'All the way around', this.cat.pos); this.game.hud.hint(`Once around the world in ${Math.floor(t / 60)} min ${t % 60} s`, 6); } }
  #seat(a) { const s = Math.sin(a.yaw), c = Math.cos(a.yaw), f = 0.08; return tmp.set(a.pos.x + s * f, a.h + BACK + a.bob - Math.sin(a.lean) * f, a.pos.z + c * f); }

  // ---- Getting about ----
  /** May it go there? Not up or down a wall, and not where it is too deep for its legs. */
  #may(a, x, z) { const P = a.pos, H = a.ground.heightAt, y = H(x, z); if (y < -1.05) return false; const dx = x - P.x, dz = z - P.z, l = Math.hypot(dx, dz) || 1, on = H(x + (dx / l) * 0.6, z + (dz / l) * 0.6); return on - y < 0.72; }
  #fit(a) { const s = Math.sin(a.yaw), c = Math.cos(a.yaw), P = a.pos; let hit = false; for (const [k, r] of BODY) { const x = P.x + s * k, z = P.z + c * k; if (a.ground.resolve(q.set(x, P.y, z), r, TALL, a.up ? 0.2 : STEP)) { P.x += q.x - x; P.z += q.z - z; hit = true; } } return hit; }
  /** Is the way free in this direction? `over`: what is lower than this is not in the way. */
  #free(a, yaw, over) { const P = a.pos, s = Math.sin(yaw), c = Math.cos(yaw), far = 1.8 + a.v * 0.36; for (let m = 1.1; m <= far; m += 0.9) { const x = P.x + s * m, z = P.z + c * m; if (a.ground.resolve(q.set(x, a.ground.heightAt(x, z), z), 0.5, over + 0.6, over)) return false; } return true; }
  /** As long as she is only told "straight on", it keeps its way around the world, and comes back to it behind a tree. Without this every tree would turn it a little, and nobody would ever get back to where they began. */
  #keep(a, goal, move) {
    if (Math.abs(move.x) > 0.15 || move.y < 0.3 || this.game.rig.idle < 0.3) { a.way = null; return goal; } const d = this.spot(a, 0).normalize(); if (!a.way) a.way = new V().crossVectors(d, a.f.ballWay(Math.sin(goal), 0, Math.cos(goal), q)).normalize();
    const off = d.dot(a.way) * R; if (Math.abs(off) > 45) { a.way = null; return goal; } a.f.hereWay(q.crossVectors(a.way, d).normalize().addScaledVector(a.way, -clamp(off / 16, -0.5, 0.5)), q); return Math.atan2(q.x, q.z);
  }
  /** It goes around trees and large rocks by itself, as any animal does: the smallest turn that leads past, on the side it has begun with. Lower rocks it can jump on, so it only goes around those when it has run into one. */
  #around(a, goal, dt) { a.stuck = clamp((a.stuck || 0) + (a.went < 0.6 ? dt : -dt * 0.4), 0, 0.9); const over = a.stuck > 0.3 ? STEP : 1.2; if (this.#free(a, goal, over)) { a.side = damp(a.side || 0, 0, 1.5, dt); return goal; } const s = a.side < 0 ? -1 : 1; for (const o of [0.28, -0.28, 0.56, -0.56, 0.9, -0.9, 1.3, -1.3, 1.75, -1.75]) { const w = goal + o * s; if (Math.abs(a.side || 0) > 0.4 && o < 0) continue; if (this.#free(a, w, over)) { a.side = Math.sign(o * s); return w; } } a.side = 0; return goal; }
  /** One picture of walking: it speeds up, turns, jumps, and keeps out of everything. `goal` is the direction in its own world. */
  #go(a, dt, want, goal, jump) {
    if (goal != null && want > 1 && !a.up && !jump) goal = this.#around(a, goal, dt); const P = a.pos, H = a.ground, turn = goal == null ? 0 : wrapAngle(goal - a.yaw), wet = smooth(0.05, 0.9, -H.heightAt(P.x, P.z)), x0 = P.x, z0 = P.z;
    if (!a.up) { want *= (1 - 0.38 * wet) * (1 - 0.7 * smooth(0.8, 2.4, Math.abs(turn))); a.v = Math.max(0, a.v + clamp(want - a.v, -(want < 0.1 ? 13 : 16) * dt, (a.v < 3 ? 7 : 9) * dt)); }
    const most = lerp(4.2, 1.9, smooth(2, RUN, a.v)) * (a.up ? 0.35 : 1) * dt, by = clamp(turn * (1 - Math.exp(-7 * dt)), -most, most); a.yaw += by; a.bend = damp(a.bend, by / Math.max(dt, 1e-3), 8, dt); if (jump && !a.up) { a.up = true; a.vy = LEAP; a.leap = P.y; this.game.audio.hiss({ f0: 420, f1: 900, t: 0.12, g: 0.05 }); }
    const n = Math.max(1, Math.ceil((Math.max(a.v, Math.abs(a.vy)) * dt) / 0.15)), h = dt / n, s = Math.sin(a.yaw), c = Math.cos(a.yaw); for (let i = 0; i < n; i++) {
      const px = P.x, pz = P.z, d = a.v * h; if (d > 1e-5) { const x = px + s * d, z = pz + c * d; if (this.#may(a, x, z)) { P.x = x; P.z = z; } else if (Math.abs(s) > 0.2 && this.#may(a, x, pz)) P.x = x; else if (Math.abs(c) > 0.2 && this.#may(a, px, z)) P.z = z; } const wx = P.x, wz = P.z; if ((d > 1e-5 || a === this.rider) && this.#fit(a) && Math.hypot(P.x - wx, P.z - wz) > 0.4) { P.x = px; P.z = pz; }
      const g = H.ground(P.x, P.z, P.y + (a.up ? 0.2 : STEP)).y; if (a.up) { a.vy = Math.max(-18, a.vy - GRAVITY * (a.vy < 0 ? 1.2 : 0.9) * h); P.y += a.vy * h; if (P.y <= g) { P.y = g; if (a.vy <= 0) { a.up = false; if (a === this.rider) { this.game.audio.land(0.7); if (g > 0) this.game.particles.dust(this.level.frame.here(this.spot(a), tmp), 8, this.level.dust); } a.vy = 0; } } } else if (P.y - g > 0.6) { a.up = true; a.vy = 0; a.leap = P.y; } else P.y = g;
    }
    const went = ((P.x - x0) * s + (P.z - z0) * c) / Math.max(dt, 1e-3); if (went < a.v * 0.85) a.v = Math.max(0, damp(a.v, Math.max(0, went), a.up ? 5 : 14, dt)); a.went = went;
    // Its back follows the ground under all of its length, not every bump under its middle
    let g = 0, f = 0, b = 0; for (const [k, w] of [[0.8, 0.2], [0.4, 0.2], [0, 0.2], [-0.4, 0.2], [-0.8, 0.2]]) { const y = H.ground(P.x + s * k, P.z + c * k, P.y + STEP).y; g += y * w; if (k > 0.5) f = y; if (k < -0.5) b = y; } g = Math.max(g, P.y - 0.25); a.h = a.up ? damp(a.h, P.y, 30, dt) : Math.abs(a.h - g) > 0.8 ? g : damp(a.h, g, 22, dt) + (g - (a.g0 ?? g)) * 0.4; a.g0 = g; a.lean = damp(a.lean, a.up ? clamp(-a.vy * 0.03, -0.2, 0.2) : clamp(-Math.atan2(f - b, 1.6), -0.45, 0.45), 9, dt); a.roll = damp(a.roll, clamp(-a.bend * a.v * 0.011, -0.16, 0.16), 6, dt);
    a.f.roll(P); a.f.x = a.f.z = P.x = P.z = 0;
  }

  /** The legs. A foot that is down stays where it is on the ball, and the others swing to where they will be needed. */
  #step(a, dt) {
    const v = a.v, F = a.f, s = Math.sin(a.yaw), c = Math.cos(a.yaw), duty = lerp(0.68, 0.45, smooth(2, 9, v)), L = lerp(0.75, 3.5, smooth(0, 11, v)); let off = 0; for (const l of a.legs) { F.here(l.at, l.here); off = Math.max(off, Math.hypot(l.here.x - (c * l.x * 1.35 + s * l.z), l.here.z - (-s * l.x * 1.35 + c * l.z))); }
    const go = Math.max(v, Math.abs(a.bend) * 0.5, off > 0.28 && v < 0.3 ? 0.7 : 0); a.ph = (a.ph + (go * dt) / L) % 1; const reach = v * (duty * L) / Math.max(go, 0.1) / 2; a.bob = damp(a.bob || 0, a.up ? 0 : Math.sin(a.ph * Math.PI * 4) * 0.012 * smooth(1, 8, v) * 2, 20, dt);
    for (const l of a.legs) {
      const p = (a.ph + l.off) % 1, hx = c * l.x * 1.35 + s * l.z, hz = -s * l.x * 1.35 + c * l.z; let y;
      if (a.up) { l.down = false; foot.set(hx * 1.1 - s * 0.35, a.pos.y + 0.12 + (l.z < 0 ? 0.08 : 0), hz * 1.1 - c * 0.35); l.here.lerp(foot, 1 - Math.exp(-12 * dt)); F.ball(l.here.x, l.here.y, l.here.z, l.at); l.from.copy(l.at); }
      else if (p < duty || go < 0.05) { if (!l.down) { l.down = true; if (v > 5 && a === this.rider) this.#thud(a, l); y = a.ground.ground(l.here.x, l.here.z, a.pos.y + STEP).y; F.ball(l.here.x, y, l.here.z, l.at); l.here.y = y; } l.from.copy(l.at); }
      else { l.down = false; const k = (p - duty) / (1 - duty), e = k * k * (3 - 2 * k), left = ((1 - k) * (1 - duty) * L * v) / Math.max(go, 0.1), x = hx + s * (reach + left), z = hz + c * (reach + left); y = a.ground.ground(x, z, a.pos.y + STEP).y; F.here(l.from, foot); l.here.set(lerp(foot.x, x, e), lerp(foot.y, y, e) + Math.sin(k * Math.PI) * (0.13 + v * 0.018), lerp(foot.z, z, e)); F.ball(l.here.x, l.here.y, l.here.z, l.at); }
    }
  }
  #thud(a, l) { if ((this.beat = !this.beat)) return; this.game.audio.step(a.pos.y < 0 ? 'hard' : 'grass'); if (a.pos.y < -0.02) this.game.particles.splash(this.level.frame.here(tmp.copy(l.at).setLength(R), tmp), 5); else if (a.v > 7) this.game.particles.dust(this.level.frame.here(l.at, tmp), 1, this.level.dust); }
  #limb(m, a, b) { dir.subVectors(b, a); const l = dir.length(); m.position.copy(a); m.quaternion.setFromUnitVectors(Y, dir.divideScalar(l || 1)); }
  #stand(a) { for (const l of a.legs) { const s = Math.sin(a.yaw), c = Math.cos(a.yaw), x = c * l.x * 1.35 + s * l.z, z = -s * l.x * 1.35 + c * l.z; l.here.set(x, a.ground.heightAt(x, z), z); a.f.ball(l.here.x, l.here.y, l.here.z, l.at); l.from.copy(l.at); l.down = true; } a.bob = 0; this.#show(a, 0); }
  #show(a, dt) {
    const F = a.f, s = Math.sin(a.yaw), c = Math.cos(a.yaw), y = a.h + a.bob; F.ball(0, 0, 0, a.root.position); a.root.quaternion.copy(F.q).invert(); a.hull.position.set(0, y + 1.0, 0); a.hull.rotation.set(a.lean, a.yaw, a.roll, 'YXZ'); this.time0 = (this.time0 || 0) + dt; const t = this.level.time + a.home.x * 9;
    a.nod = damp(a.nod, a.v > 1 ? 0.12 + a.v * 0.018 : a.graze ? 0.95 : Math.sin(t * 0.4) * 0.08, 2.5, dt); a.look = damp(a.look, clamp(a.bend * 0.25, -0.5, 0.5) + (a.v < 1 ? Math.sin(t * 0.31) * 0.25 : 0), 3, dt); a.neck.rotation.set(a.nod - a.lean * 0.6 + Math.sin(a.ph * Math.PI * 4) * 0.025 * smooth(1, 6, a.v), a.look, 0); a.head.rotation.set(-a.nod * 0.55, a.look * 0.5, 0); a.tail.rotation.set(0.12 + a.v * 0.012 + Math.sin(t * 0.9) * 0.05, Math.sin(t * 0.7) * 0.16 - a.bend * 0.2, 0);
    for (const l of a.legs) {
      hip.set(l.x, 0, l.z).applyAxisAngle(tmp.set(1, 0, 0), a.lean); hip.set(c * hip.x + s * hip.z, y + HIP + hip.y, -s * hip.x + c * hip.z); foot.copy(l.here); foot.y += 0.045; dir.subVectors(foot, hip); let d = dir.length(); const max = THIGH + SHIN - 0.012; if (d > max) { foot.copy(hip).addScaledVector(dir, max / d); d = max; } dir.normalize();
      // The knee points outward, and a little to the back
      const o = Math.sign(l.x), w = (THIGH * THIGH - SHIN * SHIN + d * d) / (2 * d), up = Math.sqrt(Math.max(0, THIGH * THIGH - w * w)); q.set(c * o - s * 0.55, 0.35, -s * o - c * 0.55); q.addScaledVector(dir, -q.dot(dir)).normalize(); knee.copy(hip).addScaledVector(dir, w).addScaledVector(q, up); this.#limb(l.thigh, hip, knee); this.#limb(l.shin, knee, foot);
    }
  }

  /** On its own: it stands about, feeds, and walks a few steps now and then, never far from its place. */
  #alone(a, dt) {
    a.t -= dt; if (a.t < 0) { if (a.want || a.graze) { a.want = 0; a.graze = false; a.t = rnd(3, 8); } else if (Math.random() < 0.5) { a.graze = true; a.t = rnd(4, 9); } else { const h = a.f.here(q.copy(a.home).multiplyScalar(R), q), far = Math.hypot(h.x, h.z); a.goal = far > 9 ? Math.atan2(h.x, h.z) + rnd(-0.4, 0.4) : rnd(-3, 3); a.want = 1.3; a.t = rnd(2, 5); } } if (a.want && a.went < 0.2 && a.t < 1.5) a.t = 0;
    const near = this.level.frame.here(this.spot(a), tmp).distanceTo(this.cat.pos) < 3.2; this.#go(a, dt, near ? 0 : a.want, a.want && !near ? a.goal : null, false);
  }
  update(dt) {
    this.rest = Math.max(0, this.rest - dt); if (this.rider && this.cat.host !== this) this.released(this.cat); const me = this.level.top; for (const a of this.list) { const d = a.f.ballWay(0, 1, 0, tmp).dot(me), on = d > 0.45 || this.level.high > 30; a.root.visible = on; if (d < 0.45) continue; if (a !== this.rider) { this.#alone(a, dt); this.#block(a); } this.#step(a, dt); this.#show(a, dt); }
  }
  /** She does not walk through it. */
  #block(a) { const p = this.cat, F = this.level.frame; if (p.host) return; const m = F.here(this.spot(a), tmp); if (Math.abs(p.pos.y - m.y) > 1.6 || m.distanceTo(p.pos) > 2.4) return; const y = a.f.yawFor(F, a.yaw), s = Math.sin(y), c = Math.cos(y); for (const l of a.legs) { const x = m.x + (Math.cos(y) * l.x * 1.2 + s * l.z), z = m.z + (-Math.sin(y) * l.x * 1.2 + c * l.z), dx = p.pos.x - x, dz = p.pos.z - z, d = Math.hypot(dx, dz), r = 0.27; if (d < r && d > 1e-4) { const k = Math.min((r - d) / d, 0.06 / d); p.pos.x += dx * k; p.pos.z += dz * k; } } }
}

/** What it is made of, once for all of them. */
function shapes() {
  const mat = lit(new THREE.MeshStandardMaterial({ roughness: 0.82 }), 'hide', { color: 'vec3 hn = pow(abs(normalize(vNO)), vec3(4.)); hn /= hn.x+hn.y+hn.z; vec4 h1 = tri(vP*.55, hn), h2 = tri(vP*2.6, hn), h3 = tri(vP*9., hn); diffuseColor.rgb = mix(vec3(.105,.095,.100), vec3(.34,.285,.235), smoothstep(.38,.62,h1.g*.6+h2.r*.4))*(.72 + h3.g*.5);', bump: 'normal = leanN(triG(vP*2.6, hn)*.6 + triG(vP*9., hn)*.7);' });
  const prof = (l) => (t) => { const x = t * (l.length - 1), i = Math.min(l.length - 2, Math.floor(x)), u = x - i, k = u * u * (3 - 2 * u); return lerp(l[i], l[i + 1], k); }, rb = prof([0.05, 0.27, 0.38, 0.385, 0.35, 0.34, 0.27, 0.06]), rn = prof([0.24, 0.17, 0.125, 0.11, 0.11, 0.06]), rh = prof([0.03, 0.115, 0.135, 0.115, 0.088, 0.03]);
  return { mat, black: new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 0.12 }), eye: new THREE.SphereGeometry(0.03, 12, 8), body: rough(tube(30, 18, (t) => [0, -0.02 + 0.05 * Math.cos((t - 0.5) * 5) - 0.055 * Math.exp(-(((t - 0.56) / 0.13) ** 2)), -1.06 + t * 2.1, rb(t) * 0.98, rb(t) * 0.92], [0, 1, 0]), 0.018, 3), neck: tube(16, 12, (t) => [0, -0.12 + t * 0.80 + 0.06 * Math.sin(t * 3), -0.14 + t * 0.70 - 0.12 * Math.sin(t * Math.PI), rn(t)], [1, 0, 0]), head: tube(14, 12, (t) => [0, 0.03 - t * t * 0.10, -0.12 + t * 0.52, rh(t), rh(t) * 0.86], [0, 1, 0]), tail: tube(16, 8, (t) => [0, -t * t * 0.55, -t * 0.72, 0.085 * (1 - t) ** 0.8 + 0.008]), thigh: tube(10, 9, (t) => [0, t * THIGH, 0, lerp(0.125, 0.062, smooth(0, 0.85, t)) * (t > 0.97 ? 0.8 : 1)], [1, 0, 0]), shin: tube(12, 9, (t) => [0, t * SHIN, 0, lerp(0.062, 0.036, smooth(0, 0.6, t)) + 0.030 * smooth(0.84, 0.97, t)], [1, 0, 0]) };
}
