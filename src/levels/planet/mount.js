import * as THREE from 'three';
import { clamp, damp, lerp, smooth, wrapAngle } from '../../core/util.js';
import { Toy } from '../toy.js';
import { world } from './air.js';
import { Frame, R, apart, at, carry, heightTo } from './ball.js';
import { RoundPhysics } from './physics.js';
import { inLake } from './salt.js';
import { Walker } from './walker.js';

// The large animals that carry a cat around the world: how they go, how they are steered, how one gets on and off, and what they do when nobody asks anything of them. Their bodies and steps are in walker.js.
// Each of them has a world of its own that rolls under it (Frame), so it can walk anywhere on the ball, also on the far side, by the same rules as she does. While she rides, hers follows: the ball rolls under the seat.

const V = THREE.Vector3, tmp = new V(), q = new V(), turn = new THREE.Quaternion(), flat = new THREE.Quaternion(), tip = new THREE.Euler(0, 0, 0, 'YXZ'), UPWARD = new V(0, 1, 0), rnd = (a, b) => a + Math.random() * (b - a);
/** Speeds, how high a step it takes, how hard it jumps, how long the cat needs to get on, and how tall it is. */
const TROT = 9, RUN = 14, STEP = 0.5, LEAP = 6.6, GRAVITY = 19, UP = 0.5, TALL = 1.5, BODY = [[0.55, 0.40], [-0.5, 0.40]];
/** Who there is: where it lives (meters straight ahead from the start, and to the left), which way it stands, who it goes with, and what it wears (see coat.js). The colors are those of fur in daylight. */
const HERD = 1, CENTER = [47, -25], ALL = [
  { at: [6, -4.5, 0.5], look: { ink: [0.200, 0.140, 0.090], pale: [0.62, 0.55, 0.44], moss: [0.085, 0.135, 0.030], mane: [0.36, 0.27, 0.18], from: 'morning', seed: 1 } },
  { at: [44, -20, 2.2], kin: HERD, look: { ink: [0.155, 0.128, 0.106], pale: [0.60, 0.56, 0.48], moss: [0.070, 0.120, 0.034], mane: [0.30, 0.26, 0.21], from: 'morning', seed: 2 } },
  { at: [45, -22, 1.4], kin: HERD, of: 1, look: { ink: [0.270, 0.195, 0.125], pale: [0.68, 0.61, 0.50], moss: [0.100, 0.145, 0.040], mane: [0.46, 0.36, 0.24], from: 'morning', seed: 3, much: 0.35, young: true, size: 0.50 } },
  { at: [53, -29, 0.4], kin: HERD, look: { ink: [0.215, 0.112, 0.062], pale: [0.62, 0.52, 0.40], moss: [0.095, 0.130, 0.028], mane: [0.34, 0.19, 0.10], from: 'noon', seed: 4, size: 0.97 } },
  { at: [41, -32, 4.4], kin: HERD, look: { ink: [0.092, 0.068, 0.052], pale: [0.52, 0.46, 0.38], moss: [0.062, 0.110, 0.030], mane: [0.17, 0.125, 0.09], from: 'morning', seed: 5, size: 1.04 } },
  { at: [56, -20, 3.3], kin: HERD, look: { ink: [0.350, 0.290, 0.215], pale: [0.70, 0.64, 0.54], moss: [0.105, 0.150, 0.040], mane: [0.55, 0.47, 0.35], from: 'dawn', seed: 6, much: 1.2 } },
  { at: [448, 93, 1] /* halfway up from the lake to the highest point, where nothing else is */, look: { ink: [0.175, 0.128, 0.112], pale: [0.62, 0.53, 0.47], moss: [0.105, 0.120, 0.045], mane: [0.36, 0.25, 0.21], from: 'evening', seed: 7 } },
  { at: [1085, -14, 3], look: { ink: [0.120, 0.112, 0.112], pale: [0.58, 0.57, 0.55], moss: [0.050, 0.105, 0.056], mane: [0.26, 0.25, 0.25], from: 'night', seed: 8 } },
  { at: [1284, -49, 5], look: { ink: [0.080, 0.084, 0.098], pale: [0.66, 0.67, 0.68], moss: [0.045, 0.100, 0.062], mane: [0.42, 0.43, 0.46], from: 'night', seed: 9, size: 1.03 } },
  { at: [604.95, 40, 0], look: { ink: [0.300, 0.232, 0.190], pale: [0.72, 0.66, 0.60], moss: [0.110, 0.122, 0.052], mane: [0.56, 0.44, 0.37], from: 'evening', seed: 10, size: 1.02 } },
];

export class Herd extends Toy {
  exit = ['Click', 'Get off'];
  constructor(level) {
    super(level, 'ride'); this.free = true; this.rest = 0; this.feet = new V(); this.told = this.warned = 0; this.sat = this.hush = 0; this.guest = null; this.fine = !!level.photo; this.list = ALL.map((o) => this.#make(o)); for (const a of this.list) if (a.of !== undefined) { a.mother = this.list[a.of]; a.mother.child = a; } this.middle = [...CENTER]; this.graze = rnd(40, 80);
  }
  #make(o) {
    const d = at(o.at[0], o.at[1]), w = new Walker(o.look, this.fine), a = { w, size: w.size, of: o.of, kin: o.kin ? [o.at[0] - CENTER[0], o.at[1] - CENTER[1]] : null, f: new Frame().put(d), pos: new V(), yaw: o.at[2], v: 0, vy: 0, up: false, fell: 0, bend: 0, lean: 0, roll: 0, h: 0, went: 0, side: 0, stuck: 0, act: Math.random() < 0.6 ? 'graze' : 'stand', t: rnd(3, 12), goal: null, home: d.clone(), she: new V(), far: 0, others: [] };
    a.ground = new RoundPhysics(a.f, this.level.things); a.pos.y = a.h = carry(d.x, d.y, d.z); this.level.globe.add(w.group); w.stand(a); w.pose(a, 1 / 60); return a;
  }
  /** Their hairs one by one: too fine to be seen in the water. */
  get hairs() { return (this.all ||= this.list.map((a) => a.w.hair).filter(Boolean)); }
  /** For the camera and whoever follows her: this one runs where she steers it. */
  get chase() { return !!this.rider && this.t > UP; }
  get air() { return !!this.rider?.up; }
  /** Where it is, on the ball. */
  spot(a, up = 0) { return a.f.ball(a.pos.x, a.pos.y + up, a.pos.z, new V()); }
  markers() { return this.rider ? [] : this.list.filter((a) => !a.mother).sort((a, b) => a.far - b.far).slice(0, 3).map((a) => this.level.lead(this.spot(a, 1.7), 'An animal to ride', a)); }
  target(p) { if (p.host || this.rest > 0) return null; let best = null, bd = 2.6; for (const a of this.list) { const d = p.pos.distanceTo(this.level.frame.here(this.spot(a, 0.7), tmp)); if (d < bd && !a.up && !a.mother && !a.called?.stays) { bd = d; best = a; } } return best && { pos: this.level.frame.here(this.spot(best, 1.2), new V()), label: 'Ride', range: 2.6, act: () => this.ride(best) }; }

  // ---- For whoever needs them somewhere ----
  /** Asks one of them to come and to lie down: `d` is where, `to` what it faces then, both places on the ball. */
  send(a, d, to) { a.called = { d, to, there: false, lies: false, t: 0 }; a.kin = null; if (this.guest === a) this.guest = null; }
  /**
   * Somebody calls out at `d`, a direction from the middle of the ball: a bark, for example. All who can hear it lift their heads and look there, the near ones first. Up to `most` of those who have nothing else to do come over, stand around the place for `stay` seconds, and then go back to where they were. A young one comes with its mother.
   * Gives back those who come, and calls `then(a)` for each of them when it has arrived. It may be called again at any time.
   */
  call(d, { ears = 90, most = 3, stay = 10, then } = {}) {
    d = d.clone().normalize(); const away = new Map(this.list.map((a) => [a, apart(this.spot(a, 0).normalize(), d)])), hear = this.list.filter((a) => a !== this.rider && !a.called && away.get(a) < ears).sort((a, b) => away.get(a) - away.get(b)), x = new V(0.31, 0.2, 0.93).cross(d).normalize(), z = new V().crossVectors(x, d), used = [], go = [];
    for (const a of hear) { const m = away.get(a); a.hears = { d, wait: 0.2 + m / 70 + rnd(0, 0.35), t: rnd(3.5, 6) }; if (go.length >= most || a.mother || a.up || a.act === 'rest' || a === this.guest || a.thanks > 0) continue; const to = this.#beside(d, x, z, this.spot(a, 0), used); if (!to) continue; a.hears.t = rnd(1.1, 2.2); a.hears.go = { to, stay, then }; go.push(a); } return go;
  }
  /** A place in front of `d` to stand, on the side from which it comes: dry, with nothing in the way, and not where another one will be. */
  #beside(d, x, z, from, used) { const F = this.level.frame, w0 = Math.atan2(from.dot(x), from.dot(z)); for (let i = 0; i < 13; i++) { const w = w0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.45, m = 3.2, o = d.clone().addScaledVector(x, (Math.sin(w) * m) / R).addScaledVector(z, (Math.cos(w) * m) / R).normalize(); if (used.some((u) => Math.abs(wrapAngle(u - w)) < 0.8) || heightTo(o.x, o.y, o.z) < 0.3) continue; F.here(q.copy(o).multiplyScalar(R + heightTo(o.x, o.y, o.z)), tmp); if (Math.hypot(tmp.x - F.x, tmp.z - F.z) < 60 && this.level.physics.resolve(tmp, 0.7, 1.6, STEP)) continue; used.push(w); return o; } return null; }
  /** A place on the ball, a little over the ground, as this one sees it from where it stands. */
  #eye(a, d) { return a.f.here(q.copy(d).multiplyScalar(R + carry(d.x, d.y, d.z) + 0.4), (a.eye ||= new V())); }
  /** It has heard something. It stops, lifts its head and listens. Says whether it still does. */
  #hears(a, dt) { const h = a.hears, W = a.w.want; if (!h || (h.wait -= dt) > 0) return false; if ((h.t -= dt) < 0) { a.hears = null; if (h.go) { const back = { kin: a.kin, home: a.home.clone() }; this.send(a, h.go.to, h.d); Object.assign(a.called, { gather: h.go.stay, then: h.go.then, back }); } return false; } W.look = this.#eye(a, h.d); W.ears = -1; W.lie = a.act === 'rest' ? 1 : 0; this.#go(a, dt, 0, null, false); return true; }
  /** The one that lives where the night is deepest */
  get night() { return this.list[8]; }
  /** The one that lives on the far shore of the evening lake */
  get shore() { return this.list[9]; }
  /** The same, but it comes to feed there, and then it goes to her, if she is still near and on her own feet. */
  visit(a, d, to) { this.send(a, d, to); a.called.feed = 8; }
  /** It may go about its own things again. It stays lying (or whatever `act` says) for `t` seconds, and lives here from now on. */
  dismiss(a, t, act = 'rest') { if (!a.called) return; a.home.copy(a.called.d); a.called = null; a.act = act; a.t = t; }
  /** Puts one of them somewhere else, which nobody may see. `where(i)`: places to try, until there is one on which it can stand; `to`: what it looks at. */
  bring(a, where, to) { for (let i = 0; i < 40; i++) { const d = where(i); a.f.put(d); a.pos.set(0, carry(d.x, d.y, d.z), 0); if (a.pos.y > -1.05 && !a.ground.resolve(q.copy(a.pos), 0.9, 1.6, STEP)) break; } a.f.here(tmp.copy(to).multiplyScalar(R), tmp); a.yaw = Math.atan2(tmp.x, tmp.z); a.h = a.y0 = a.pos.y; a.v = a.vy = a.lean = a.roll = 0; a.g0 = undefined; a.up = false; a.w.lie = 0; a.w.stand(a); }
  /** It lives there from the beginning. */
  settle(a, d) { this.bring(a, (i) => (i ? turned(d, i * 2.4, 0.5 * i) : d), a.home); a.home.copy(this.spot(a, 0)).normalize(); a.kin = null; a.act = 'rest'; a.t = rnd(20, 60); }

  // ---- Riding ----
  ride(a) { const p = this.cat, G = this.game; this.rider = a; this.guest = a.called = a.hears = null; a.act = 'stand'; a.t = 5; this.t = this.leave = this.jump = this.still = 0; this.on = false; this.from = this.level.frame.ball(p.pos.x, p.pos.y, p.pos.z, new V()); this.begin = this.spot(a).normalize(); this.far = false; this.time = this.gone = 0; p.attach(this); G.audio.jump(); this.earn(4, 'Up on its back', p.pos); if (this.told < 2) { this.told++; G.hud.hint('Steer as you like. Shift: faster. Space: jump. Click: get off', 7); } }
  control(dt, p, input, mv) {
    const a = this.rider, F = this.level.frame; this.t += dt; const u = smooth(0, UP, this.t); if (u < 1) this.#go(a, dt, 0, null); else {
      const lying = a.w.lie > 0.02; /* it gets up first */ this.jump = input.hit('jump') && !lying ? 0.16 : this.jump - dt; const go = mv.mag > 0.1 && !lying; this.#go(a, dt, go ? (input.is('stalk') ? 2.2 : input.is('sprint') ? RUN : TROT) * mv.mag : 0, go ? this.#keep(a, F.yawFor(a.f, Math.atan2(mv.x, mv.z)), input.move) : null, this.jump > 0); if (!go) a.way = null; if (a.up) this.jump = 0; this.still = a.v < 0.2 ? this.still + dt : 0;
      this.leave = input.hit('act') ? 0.6 : this.leave - dt; if (this.t > UP + 0.25 && this.leave > 0 && !a.up) { if (this.#off(a, p)) return false; this.leave = 0; this.game.hud.hint('Too wet here, so ride out of the water first', 3); } this.#lap(a, dt); if (go && a.v < 0.8 && !a.up && this.t > (this.warned || 0) && this.#thin(a)) { this.warned = this.t + 12; this.game.hud.hint('The salt won\u2019t hold an animal this heavy. Ride along the gravel, or get off and walk', 5); }
    }
    // First the animal takes its step, then she sits on what its back is doing right now
    const G = this.game, W = a.w.want, calm = this.still > 1.5; W.look = null; W.low = W.meet = W.ears = W.lie = 0; W.calm = calm ? 0.8 : 0; if (calm) this.#hum(a, dt, 0.8); this.#walk(a, dt); a.w.saddle(tmp, turn); const yaw = a.f.yawFor(F, a.yaw); a.f.ball(tmp.x, tmp.y, tmp.z, q); if (u < 1) { q.lerpVectors(this.from, q, u); q.addScaledVector(tmp.copy(q).normalize(), Math.sin(u * Math.PI) * 0.35); } else if (!this.on) { this.on = true; a.w.give(1.3); G.audio.land(0.25); } F.here(q, p.pos); F.here(a.f.ball(a.pos.x, a.pos.y, a.pos.z, q), this.feet);
    p.yaw += wrapAngle(yaw - p.yaw) * (1 - Math.exp(-13 * dt)); p.speed = u < 1 ? 0 : a.v; p.hostSpeed = 0; p.happy = Math.max(p.happy, 0.4); p.vel.set(Math.sin(yaw) * a.v, 0, Math.cos(yaw) * a.v); p.pose = u < 1 ? 'rise' : a.up || a.v > 6 ? 'stalk' : a.v > 0.6 || this.still < 1.2 ? 'loaf' : 'sit'; const g = p.model.group.rotation; g.order = 'YXZ'; tip.setFromQuaternion(turn.premultiply(flat.setFromAxisAngle(UPWARD, -a.yaw))); g.x = tip.x * u; g.z = tip.z * u; if (!a.up) p.along(dt); return true;
  }
  /** Down again, on whichever side there is room, but not into the water. Says whether there was a place. */
  #off(a, p) {
    const F = this.level.frame, ph = this.level.physics, yaw = a.f.yawFor(F, a.yaw), x0 = this.feet.x, z0 = this.feet.z, y0 = this.feet.y; let best = 1, bs = 1e9; for (const s of [1, -1]) { const x = x0 + Math.cos(yaw) * s, z = z0 - Math.sin(yaw) * s, g = ph.ground(x, z, y0 + 0.9).y, bad = (ph.resolve(tmp.set(x, g, z), 0.2, 0.5, 0.3) ? 4 : 0) + Math.abs(g - y0) + (g < 0.05 ? 99 : 0); if (bad < bs) { bs = bad; best = s; } } if (bs >= 99) return false;
    const v = Math.min(a.v, 6) * 0.6; p.vel.set(Math.sin(yaw) * v + Math.cos(yaw) * 2.6 * best, 3.1, Math.cos(yaw) * v - Math.sin(yaw) * 2.6 * best); this.game.audio.jump(); return true;
  }
  /** It stays where she got off, and feeds there from now on. */
  released(p) { const a = this.rider; for (const k of [p.model, ...Object.values(this.game.cats || {})]) k.group.rotation.set(0, k.group.rotation.y, 0, 'XYZ'); this.rider = null; this.rest = 0.7; if (a) { a.way = a.kin = a.goal = null; a.home.copy(this.spot(a)).normalize(); a.act = 'stand'; a.t = 9; } }
  /** All the way around the world: once on the far side, and back where she got on. */
  #lap(a, dt) { this.time += dt; this.gone += a.v * dt; const d = apart(this.begin, this.spot(a).normalize()); if (d > R * 2.6) this.far = true; if (this.far && d < 30) { const t = Math.round(this.time); this.last = { time: this.time, way: this.gone }; this.far = false; this.time = this.gone = 0; this.begin = this.spot(a).normalize(); this.earn(8, 'All the way around', this.cat.pos); this.game.hud.hint(`Once around the world in ${Math.floor(t / 60)} min ${t % 60} s`, 6); } }

  // ---- Getting about ----
  /** Is there salt over the water there? It would break through. */
  #salt(a, x, z) { a.f.ball(x, 0, z, q3); return inLake(q3.x, q3.y, q3.z); }
  /** Does it stand before the salt? */
  #thin(a) { const s = Math.sin(a.yaw), c = Math.cos(a.yaw), P = a.pos; for (const m of [0.9, 1.6]) { const x = P.x + s * m, z = P.z + c * m; if (a.ground.heightAt(x, z) < -0.05 && this.#salt(a, x, z)) return true; } return false; }
  /** May it go there? Not up or down a wall, not onto the salt, and not where it is too deep for its legs. */
  #may(a, x, z) { const P = a.pos, H = a.ground.heightAt, y = H(x, z); if (y < (a.mother ? -0.42 : -1.05) || (y < -0.12 && this.#salt(a, x, z))) return false; for (const o of a.others) if (Math.hypot(x - o.x, z - o.z) < o.r && (x - o.x) * (x - P.x) + (z - o.z) * (z - P.z) < 0) return false; const dx = x - P.x, dz = z - P.z, l = Math.hypot(dx, dz) || 1, on = H(x + (dx / l) * 0.6, z + (dz / l) * 0.6); return on - y < 0.72; }
  #fit(a) { const s = Math.sin(a.yaw), c = Math.cos(a.yaw), P = a.pos; let hit = false; for (const [k, r] of BODY) { const x = P.x + s * k * a.size, z = P.z + c * k * a.size; if (a.ground.resolve(q.set(x, P.y, z), r * a.size, TALL * a.size, a.up ? 0.2 : STEP)) { P.x += q.x - x; P.z += q.z - z; hit = true; } } return hit; }
  /** Is the way free in this direction? `over`: what is lower than this is not in the way. */
  #free(a, yaw, over) { const P = a.pos, s = Math.sin(yaw), c = Math.cos(yaw), far = 1.8 + a.v * 0.36; for (let m = 1.1; m <= far; m += 0.9) { const x = P.x + s * m, z = P.z + c * m; if (this.#salt(a, x, z) && a.ground.heightAt(x, z) < -0.12) return false; if (a.ground.resolve(q.set(x, a.ground.heightAt(x, z), z), 0.5 * a.size, over + 0.6, over)) return false; for (const o of a.others) if (Math.hypot(x - o.x, z - o.z) < o.r && Math.hypot(P.x - o.x, P.z - o.z) > o.r * 0.8) return false; } return true; }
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
    const most = lerp(4.2, 1.9, smooth(2, RUN, a.v)) * (a.up ? 0.35 : 1) * dt, by = clamp(turn * (1 - Math.exp(-7 * dt)), -most, most); a.yaw += by; a.bend = damp(a.bend, by / Math.max(dt, 1e-3), 8, dt); if (jump && !a.up) { a.up = true; a.vy = LEAP * Math.sqrt(a.size); if (a === this.rider) this.game.audio.hiss({ f0: 420, f1: 900, t: 0.12, g: 0.05 }); }
    const n = Math.max(1, Math.ceil((Math.max(a.v, Math.abs(a.vy)) * dt) / 0.15)), h = dt / n, s = Math.sin(a.yaw), c = Math.cos(a.yaw); for (let i = 0; i < n; i++) {
      const px = P.x, pz = P.z, d = a.v * h; if (d > 1e-5) { const x = px + s * d, z = pz + c * d; if (this.#may(a, x, z)) { P.x = x; P.z = z; } else if (Math.abs(s) > 0.2 && this.#may(a, x, pz)) P.x = x; else if (Math.abs(c) > 0.2 && this.#may(a, px, z)) P.z = z; } const wx = P.x, wz = P.z; if ((d > 1e-5 || a === this.rider) && this.#fit(a) && Math.hypot(P.x - wx, P.z - wz) > 0.4) { P.x = px; P.z = pz; }
      const g = H.ground(P.x, P.z, P.y + (a.up ? 0.2 : STEP)).y; if (a.up) { a.vy = Math.max(-18, a.vy - GRAVITY * (a.vy < 0 ? 1.2 : 0.9) * h); P.y += a.vy * h; if (P.y <= g) { P.y = g; if (a.vy <= 0) { a.up = false; a.fell = -a.vy; if (a === this.rider) { this.game.audio.land(0.7); if (g > 0) this.game.particles.dust(this.level.frame.here(this.spot(a), tmp), 8, this.level.dust); } a.vy = 0; } } } else if (P.y - g > 0.6) { a.up = true; a.vy = 0; } else P.y = g;
    }
    const went = ((P.x - x0) * s + (P.z - z0) * c) / Math.max(dt, 1e-3); if (went < a.v * 0.85) a.v = Math.max(0, damp(a.v, Math.max(0, went), a.up ? 5 : 14, dt)); a.went = went;
    // Its back follows the ground under all of its length, not every bump under its middle
    let g = 0, f = 0, b = 0; for (const k of [0.62, 0.31, 0, -0.31, -0.62]) { const y = H.ground(P.x + s * k * a.size, P.z + c * k * a.size, P.y + STEP).y; g += y * 0.2; if (k > 0.5) f = y; if (k < -0.5) b = y; } g = Math.max(g, P.y - 0.25); a.h = a.up ? P.y + damp(clamp(a.h - a.y0, -0.3, 0.3), 0, 14, dt) : Math.abs(a.h - g) > 0.8 ? g : damp(a.h, g, 22, dt) + (g - (a.g0 ?? g)) * 0.4; a.g0 = g; a.y0 = P.y; a.lean = damp(a.lean, a.up ? clamp(-a.vy * 0.03, -0.2, 0.2) : clamp(-Math.atan2(f - b, 1.24 * a.size), -0.45, 0.45), 9, dt); a.roll = damp(a.roll, clamp(-a.bend * a.v * 0.011, -0.16, 0.16) + (a.w.lie > 0 ? a.w.lie * clamp(Math.atan2(H.heightAt(P.x + c * 0.3, P.z - s * 0.3) - H.heightAt(P.x - c * 0.3, P.z + s * 0.3), 0.6), -0.35, 0.35) : 0), 6, dt); /* lying, it leans the way the ground does */
    a.f.roll(P); a.f.x = a.f.z = P.x = P.z = 0;
  }

  /** Legs, back, neck and eyes, and what one hears and sees of its steps. */
  #walk(a, dt) {
    const mine = a === this.rider; for (const l of a.w.step(a, dt)) if (mine) this.#thud(a, l); else if (a.far < 9 && a.v > 0.3) this.game.audio.hiss({ f0: 420, f1: 180, t: 0.07, g: 0.028 * (1 - a.far / 9) * a.size, q: 0.7 }); a.w.pose(a, dt);
  }
  #thud(a, l) { if (a.v < 0.5) return; const A = this.game.audio, k = smooth(1, 12, a.v), at0 = this.level.frame.here(l.at, tmp); if (a.pos.y < -0.02) { if ((this.beat = !this.beat)) { A.step('hard'); this.game.particles.splash(this.level.frame.here(tmp.copy(l.at).setLength(R), tmp), 5); } return; } A.tone({ f: 96 - 20 * k, f1: 46, t: 0.09, g: 0.025 + 0.055 * k }); if ((this.beat = !this.beat)) { A.step('grass'); if (a.v > 7) this.game.particles.dust(at0, 1, this.level.dust); } }
  /** Content, it hums: very low, with a slow beat in it. The higher parts are there because small loudspeakers cannot play the lowest one. */
  #hum(a, dt, k) { if ((this.hush -= dt) > 0 || this.level.story?.hush.on) return; this.hush = rnd(3.4, 5.6); const b = rnd(176, 196) / Math.sqrt(a.size), g = k * clamp(1.15 - a.far / 14), up = Math.random() < 0.5 ? 1.12 : 0.89; /* high enough that nobody takes it for an engine, and it goes up or down like a voice */ for (const [m, v] of [[1, 0.046], [2, 0.016], [3, 0.007]]) this.game.audio.tone({ f: b * m, f1: b * m * up, t: rnd(1.3, 1.6), g: v * g, a: 0.35, wet: 1 }); }

  // ---- On their own ----
  /** They stand about, feed, and wander slowly together. If she sits still for a while, the nearest one comes to her. */
  #alone(a, dt) {
    const W = a.w.want, she = a.she, d = Math.hypot(she.x, she.z), to = Math.atan2(she.x, she.z), free = !this.cat.host; a.t -= dt; let want = 0, goal = null; W.look = d < 5 || (d < 16 && Math.sin(this.level.time * 0.23 + a.home.x * 40) > 0.1) ? she : null; W.low = W.meet = W.calm = W.ears = W.lie = 0; she.y += 0.3; if (a.called) { a.hears = null; return this.#called(a, dt); } if (a.hears && this.#hears(a, dt)) return; if (a.called) return;
    if (a.act === 'rest' && this.guest !== a) { W.lie = 1; W.calm = 0.55; if (a.t < 0) { a.act = 'stand'; a.t = rnd(5, 9); } } if (W.lie || a.w.lie > 0) return this.#go(a, dt, 0, null, false);
    if (a.thanks > 0) a.thanks -= dt; if (this.guest === a || (a.thanks > 0 && free && d < 18)) { // It comes near slowly, stops an arm's length away, and brings its head down to hers
      const near = d - 1.80 * a.size, off = Math.abs(wrapAngle(to - a.yaw)); W.look = she; a.there = a.there ? near < 0.5 && off < 0.6 : near < 0.08 && off < 0.12; if (!a.there) { goal = to; want = near > 0.08 ? clamp(near * 0.9, 0.35, 1.7) : 0; } if (near < 0.5) { this.#greet(a, dt); if (a.with > 2) { this.cat.happy = Math.max(this.cat.happy, 0.4); this.#hum(a, dt, 1); if (!this.met) { this.met = true; this.earn(4, 'It came to you', this.cat.pos); } } } this.#go(a, dt, want, goal, false); return;
    }
    a.down = a.with = 0; a.there = false; if (a.mother) return this.#small(a, dt, d, free);
    if (a.act === 'walk') { const h = a.f.here(q.copy(a.home).multiplyScalar(R), q), far = Math.hypot(h.x, h.z); if (a.t < 0 || (a.went < 0.15 && a.t < 3)) this.#next(a); else { goal = a.goal = far > 3.5 ? Math.atan2(h.x, h.z) : (a.goal ?? a.yaw) + Math.sin(this.level.time * 0.5 + a.home.z * 30) * 0.4 * dt; want = far > 9 ? 1.5 : 0.95; } if (free && d < 2.6) want = 0; } else if (a.act === 'graze') W.low = 1; if (a.t < 0) this.#next(a); if (free && d < 3.2 && a.act === 'graze' && Math.sin(this.level.time * 0.4) > 0) W.low = 0; this.#go(a, dt, want, want ? goal : null, false);
  }
  /** It brings its head down to hers. */
  #greet(a, dt) { const W = a.w.want; a.w.muzzle(tmp); a.down = clamp((a.down || 0) + clamp((tmp.y - a.she.y - 0.17) * 1.3, -0.5, 0.5) * dt, 0, 0.95); W.low = a.down; W.meet = 1; W.calm = smooth(0, 3, (a.with = (a.with || 0) + dt)); }
  /** On its way to where somebody wants it: at a trot from far away, the last part slowly and from behind, so that it arrives facing the right way. */
  #called(a, dt) {
    const c = a.called, W = a.w.want, h = a.f.here(q.copy(c.d).multiplyScalar(R), q), hx = h.x, hz = h.z, far = Math.hypot(hx, hz), t = a.f.here(tmp.copy(c.to).multiplyScalar(R), tmp), face = Math.atan2(t.x - hx, t.z - hz); let want = 0, goal = null; c.t += dt; W.look = far < 14 ? a.she : null;
    if (c.gather && (c.stood > c.gather || (c.t > 45 && !c.there))) { a.called = null; a.kin = c.back.kin; a.home.copy(c.back.home); a.act = 'walk'; a.t = 14; return this.#go(a, dt, 0, null, false); } if (!c.there) { const lead = Math.min(2.4, far * 0.55); goal = Math.atan2(hx - Math.sin(face) * lead, hz - Math.cos(face) * lead); want = far > 3 ? lerp(1.3, 5.6, smooth(3, 13, far)) : clamp(far * 0.9, 0.4, 1.3); if (far < 0.13 || (far < 0.7 && hx * Math.sin(a.yaw) + hz * Math.cos(a.yaw) < 0) || (far < 2.2 && a.went < 0.08 && (c.stay = (c.stay || 0) + dt) > 2.5)) c.there = true; }
    else if (c.stays) { const off = Math.abs(wrapAngle(face - a.yaw)); if (off > (c.turn ? 0.06 : 0.3)) { goal = face; c.turn = true; } else c.turn = false; const m = Math.hypot(a.she.x, a.she.z); W.look = m < 40 ? a.she : null; W.ears = -0.5; if (c.bow !== undefined && (c.bow += dt) > 0 && c.bow < 5.5) { /* down to her, and up again */ if (!c.sung) { c.sung = true; this.#hum(a, dt, 0.8); } W.low = 0.52 * smooth(0, 1.2, c.bow) * smooth(5.5, 4, c.bow); W.calm = 1; } if (far > 1.2) c.there = false; if (m < 2.6 * a.size && !this.cat.host && !a.w.hit) { this.#greet(a, dt); if (a.with > 1.5) { this.cat.happy = Math.max(this.cat.happy, 0.4); this.#hum(a, dt, 1); } } else a.with = a.down = 0; } else if (c.gather) { if (!c.stood) { c.then?.(a); this.#hum(a, dt, 0.8); } c.stood = (c.stood || 0) + dt; if (Math.abs(wrapAngle(face - a.yaw)) > 0.12) goal = face; W.look = this.#eye(a, c.to); W.ears = -0.7; } else if (c.feed) { c.eating = (c.eating || 0) + dt; W.low = 1; W.calm = 0.5; if (c.eating > c.feed) { this.dismiss(a, 6, 'stand'); a.thanks = 18; } } else if (!c.lies) { if (Math.abs(wrapAngle(face - a.yaw)) > 0.07) goal = face; else if ((c.wait = (c.wait || 0) + dt) > 0.7) c.lies = true; } if (c.lies) { W.lie = 1; W.calm = a.w.lie; if (a.w.lie > 0.95) this.#hum(a, dt, 0.8); } this.#go(a, dt, want, goal, false);
  }
  /** What it does next. If the others have gone on, it goes after them. */
  #next(a) { const h = a.f.here(q.copy(a.home).multiplyScalar(R), q), far = Math.hypot(h.x, h.z), r = Math.random(); a.act = far > 6 ? 'walk' : a.act === 'graze' ? (r < 0.65 ? 'walk' : 'stand') : r < 0.55 ? 'graze' : r < 0.72 && !a.child ? 'rest' : 'walk'; a.goal = a.yaw + rnd(-1.2, 1.2); a.t = a.act === 'graze' ? rnd(7, 17) : a.act === 'rest' ? rnd(25, 60) : a.act === 'walk' ? (far > 6 ? 14 : rnd(3, 7)) : rnd(3, 8); }
  /** The young one keeps close to its mother, also when she carries somebody, and now and then it runs a round for no reason. */
  #small(a, dt, d, free) {
    const m = a.f.here(this.spot(a.mother), tmp), yaw = a.mother.f.yawFor(a.f, a.mother.yaw), gone = Math.hypot(m.x, m.z), W = a.w.want, x = m.x + Math.cos(yaw) * 1.5 - Math.sin(yaw) * 0.5, z = m.z - Math.sin(yaw) * 1.5 - Math.cos(yaw) * 0.5, far = Math.hypot(x, z), fast = a.mother.v > 2; let want = 0, goal = null, hop = false;
    if (a.act === 'play') { a.goal += a.way0 * 1.35 * dt; goal = a.goal; want = 3.6; hop = a.t < a.hop; if (hop) a.hop = -9; if (a.t < 0 || gone > 9 || fast) { a.act = 'stand'; a.t = rnd(8, 16); } } else if (gone < 70 && (far > (a.act === 'walk' ? 0.7 : 2.4) || fast)) { a.act = 'walk'; goal = Math.atan2(x, z); want = clamp(far * (fast ? 2 : 0.8) + (fast ? a.mother.v : 0), 0.5, 9.5); if (far < 0.6 && fast) goal = yaw; }
    else if (a.act === 'walk') { a.act = 'stand'; a.t = rnd(2, 6); } else if (a.t < 0) { const r = Math.random(); a.act = r < 0.3 && d > 5 ? 'play' : r < 0.65 ? 'graze' : 'stand'; a.t = a.act === 'play' ? rnd(3.5, 6) : rnd(4, 11); a.way0 = r < 0.15 ? 1 : -1; a.goal = a.yaw; a.hop = a.t * rnd(0.3, 0.6); } if (a.act === 'graze') W.low = 1; if (free && d < 1.5) want = 0; this.#go(a, dt, want, want ? goal : null, hop);
  }
  update(dt) {
    this.rest = Math.max(0, this.rest - dt); if (this.rider && this.cat.host !== this) this.released(this.cat); const L = this.level, p = this.cat, F = L.frame, eye = world.uEye.value;
    // Somebody who sits still is worth a look
    this.sat = !p.host && p.grounded && p.speed < 0.1 && !p.stalking ? this.sat + dt : 0; if (this.guest && !this.sat) { this.guest.act = 'stand'; this.guest.t = rnd(2, 5); this.guest = null; } if (this.sat > 3.5 && !this.guest) { let bd = 32; for (const a of this.list) if (a.far < bd && !a.mother && !a.up && !a.called && !(a.act === 'rest' && a.far < 5)) { bd = a.far; this.guest = a; } /* one that lies beside her has come already */ }
    // The herd goes on a little every minute or so
    if ((this.graze -= dt) < 0) { this.graze = rnd(45, 90); const m = [CENTER[0] + rnd(-13, 13), CENTER[1] + rnd(-11, 11)], d = at(...m); if (heightTo(d.x, d.y, d.z) > 1.2) this.middle = m; }
    { const c = this.list.find((a) => a.mother), m = c.mother; if (m !== this.rider && m.far > 90 && c.far > 90 && apart(this.spot(m, 0).normalize(), this.spot(c, 0).normalize()) > 40) this.#home(m, c); }
    F.ball(p.pos.x, p.pos.y, p.pos.z, mine); /* they don't fit into the mountain, and wait in front of it */ if (this.level.cavern.k) mine.copy(this.level.cavern.door); let n = 0; for (const a of this.list) { a.near = this.spot(a, 1); a.far = a.near.distanceTo(mine); a.seen = a.near.distanceTo(eye); if (a.kin) a.home.copy(at(this.middle[0] + a.kin[0], this.middle[1] + a.kin[1])); } const by = [...this.list].sort((a, b) => a.seen - b.seen);
    for (const a of by) {
      a.w.group.visible = a.seen < 170 && !(a.seen < 2 && this.#within(a, eye)); if (a.far > 130 && a !== this.rider) continue; a.w.detail(a.seen, n++ < 2, L.things.low); a.f.here(mine, a.she); a.others.length = 0; for (const o of this.list) if (o !== a && o.near.distanceTo(a.near) < 14) { a.f.here(o.near, tmp); a.others.push({ x: tmp.x, z: tmp.z, r: 0.95 * (a.size + o.size) }); } { const C = L.corn; if (C && !C.meet && C.on.distanceTo(a.near) < 14) { a.f.here(C.on, tmp); a.others.push({ x: tmp.x, z: tmp.z, r: 0.95 * (a.size + 0.5) }); } } for (const o of L.wander?.near(a.near, 14) || []) { a.f.here(o.on, tmp); a.others.push({ x: tmp.x, z: tmp.z, r: 0.8 * a.size + 1.1 * o.size }); }
      if (a !== this.rider) { this.#alone(a, dt); this.#walk(a, dt); this.#block(a); }
    }
  }
  /** A mother who was ridden far away has found her way back to her young one, as long as nobody was there to see it. */
  #home(m, c) { const d = this.spot(c, 0).normalize(); q.copy(d).applyAxisAngle(tmp.set(d.z, d.x, d.y).cross(d).normalize(), 2.6 / R).normalize(); m.f.put(q); m.pos.set(0, carry(q.x, q.y, q.z), 0); m.h = m.pos.y; m.v = 0; m.kin = ALL[c.of].at.slice(0, 2).map((v, i) => v - CENTER[i]); m.w.stand(m); }
  /** Is the camera inside of it? Then it is not drawn. */
  #within(a, eye) { const e = a.f.here(eye, tmp), s = Math.sin(a.yaw), c = Math.cos(a.yaw), k = a.size, x = (c * e.x - s * e.z) / k, y = (e.y - a.h) / k, z = (s * e.x + c * e.z) / k; return Math.abs(x) < 0.42 && y > 0.68 && y < 1.6 && z > -0.9 && z < 0.8; }
  /** She does not walk through its legs, nor through a small one. If she comes down on a back, she is up. */
  #block(a) {
    const p = this.cat, F = this.level.frame; if (p.host || a.far > 3.5) return; if (!p.grounded && p.vel.y < 0 && this.rest <= 0 && !a.mother && !a.up) { a.w.saddle(tmp, turn); F.here(a.f.ball(tmp.x, tmp.y, tmp.z, q), q); if (Math.hypot(q.x - p.pos.x, q.z - p.pos.z) < 0.42 && Math.abs(q.y - p.pos.y) < 0.3) { this.ride(a); return; } }
    const lying = a.w.lie > 0.5; if (a.mother || lying) { const y = a.f.yawFor(F, a.yaw), z = lying ? a.size : 0.5; F.here(this.spot(a), q); for (const k of [0.48 * z, -0.48 * z]) { const dx = p.pos.x - q.x - Math.sin(y) * k, dz = p.pos.z - q.z - Math.cos(y) * k, d = Math.hypot(dx, dz), r = lying ? 0.46 * z : 0.47; if (d < r && d > 1e-4 && Math.abs(p.pos.y - q.y) < 0.6) { const m = Math.min((r - d) / d, 0.06 / d); p.pos.x += dx * m; p.pos.z += dz * m; } } }
    if (!lying) for (const l of a.w.legs) { F.here(l.at, tmp); const dx = p.pos.x - tmp.x, dz = p.pos.z - tmp.z, d = Math.hypot(dx, dz), r = 0.13 + 0.11 * a.size; if (d < r && d > 1e-4 && Math.abs(p.pos.y - tmp.y) < 0.9 * a.size) { const k = Math.min((r - d) / d, 0.06 / d); p.pos.x += dx * k; p.pos.z += dz * k; } }
  }
}
const mine = new V(), q3 = new V();
/** The place `m` meters from another on the ball, in the direction w. */
const turned = (d, w, m) => { const a = new V(d.y, d.z, d.x).cross(d).normalize(), b = new V().crossVectors(d, a); return new V().copy(d).addScaledVector(a, (Math.cos(w) * m) / R).addScaledVector(b, (Math.sin(w) * m) / R).normalize(); };
