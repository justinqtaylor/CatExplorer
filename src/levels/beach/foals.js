import * as THREE from 'three';
import { clamp, damp, lerp, smooth, TAU, wrapAngle } from '../../core/util.js';
import { makeFoal } from '../../entities/island.js';
import { Toy } from '../toy.js';
import { AT, POND, ROAD, SEA, brineAt, inLand, outAt, roadZ, siteAt, whole } from './layout.js';
import { coastAt } from './island.js';
import { site } from './sites.js';
import { wind } from './far.js';

// The baby donkeys. They live beside their mothers, and they are the ones that carry a cat: she says where, they do the running.

const V = THREE.Vector3, rnd = (a, b) => a + Math.random() * (b - a), tmp = new V(), q = new V(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), toward = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
/** Speeds, how high the back is, how high a step it takes without a jump, how hard it jumps, how deep it wades before it swims, and how long the cat needs to get on. */
const CANTER = 14, GALLOP = 22, BACK = 0.895, STEP = 0.42, LEAP = 6.7, GRAVITY = 19, WADE = 0.50, SWIM = 0.57, UP = 0.42, TALL = 1.35;
/** The foal as the world sees it: three circles in a row. [how far ahead, radius] */
const BODY = [[0, 0.25], [0.33, 0.19], [-0.27, 0.20]];
/** How high it may stand on what is built there: not on the cart, and not on the cannon. Elsewhere it is a step or a low wall. */
const HIGH = { cart: 0.2, mill: 0.2, cannon: 0.45, light: 0.6 };
/** The big animals it goes round: circles along their length. */
const BULK = { donkey: [0.36, [0.36, -0.06, -0.46]], cow: [0.50, [0.45, -0.1, -0.65]], calf: [0.32, [0.22, -0.26]], foal: [0.24, [0.22, -0.2]] };
/** Worth a look from up here: which place, how near, and what to say. */
const SIGHTS = [['whitehouse', 7, 'Past the White House'], ['church', 6, 'Past St. John\u2019s Church'], ['shed', 7, 'Past the old salt shed'], ['brown', 6, 'Past the Brown House'], ['society', 5, 'Past the little grey hut'], ['mill', 7, 'Past the windmill'], ['cannon', 7, 'Up on Little Bluff']];
/** One of them has lost its mother: where it stands and cries, and where she looks for it. */
export const MISSING = { foal: [523, 2021], mom: [1112, 1794] };
export class Foals extends Toy {
  exit = ['Click', 'Get off'];
  constructor(level, folk, donkeys) {
    super(level, 'donkey'); this.folk = folk; this.donkeys = donkeys; this.free = true; this.rest = 0; this.rides = 0; this.told = 0; this.seen = new Set(); this.feet = new V(); this.others = [];
    this.list = [[0, 0], [1, 1], [3, 4], [4, 2], ...donkeys.list.flatMap((m, n) => (m.kid == null ? [] : [[n, m.kid]]))].map(([n, kind], i) => { const mom = donkeys.list[n], a = makeFoal(kind); Object.assign(a, { mom, pos: new V(), back: new V(), yaw: mom.yaw + rnd(-0.5, 0.5), v: 0, vy: 0, bend: 0, lean: 0, roll: 0, state: 'near', t: rnd(3, 9), up: false, bray: 0, look: 0, ears: 0, wait: 0, skip: i, block: 0, zone: mom.zone, trail: [], held: 0, tried: 0, hops: 0 }); mom.child = a; this.#place(a); level.scene.add(a.group); return a; });
    if (!this.game.noted('foal')) { const a = (this.lost = this.list[3]); a.mom.stays = true; this.#stray(a); }
  }
  /** For the camera and the fox pup: this one runs where the cat steers it. */
  get chase() { return !!this.rider && this.t > UP; }
  get air() { return !!this.rider?.up; }
  markers() { return this.list.map((a) => ({ pos: a.pos, label: 'Baby donkey' })); }
  target(p) { if (p.host || this.rest > 0) return null; let best = null, bd = 2.2; for (const a of this.list) { const d = p.pos.distanceTo(tmp.copy(a.pos).setY(a.pos.y + 0.45)); if (d < bd && !a.up) { bd = d; best = a; } } return best ? { pos: best.back.clone(), track: best, label: 'Ride the baby donkey', range: 2.2, weight: 0.2, act: () => this.ride(best) } : null; }

  // ---- Riding ----
  ride(a) {
    const p = this.cat, G = this.game, A = this.activity; this.rider = a; a.led = null; this.t = this.still = this.gone = this.leave = 0; this.from = p.pos.clone(); this.jump = 0; a.state = 'ride'; a.sniff = 0; p.attach(this); G.audio.jump(); this.rides++; a.mom.miss = 12;
    if (this.rides === 1 && A.got < A.cap) this.earn(4, 'Up on a baby donkey', a.back); if (this.told < 2) { this.told++; G.hud.hint('Steer as you like. Shift: faster. Space: jump. Click: get off', 7); }
  }
  control(dt, p, input, mv) {
    const a = this.rider, G = this.game; this.t += dt; const u = smooth(0, UP, this.t); if (u < 1) this.#go(a, dt, 0, null); else {
      this.jump = input.hit('jump') ? 0.16 : this.jump - dt; const go = mv.mag > 0.1, home = this.#shore(a, dt); if (!home) { this.#go(a, dt, go ? (input.is('stalk') ? 1.5 : input.is('sprint') ? GALLOP : CANTER) * mv.mag : 0, go ? Math.atan2(mv.x, mv.z) : null, this.jump > 0); if (a.up) this.jump = 0; }
      if (this.edge > 0 && go && !(this.said > 0)) { this.said = 8; G.hud.hint(this.level.text.far, 3); } this.still = a.v < 0.2 ? this.still + dt : 0;
      this.leave = input.hit('act') ? 0.6 : (this.leave || 0) - dt; if (this.t > UP + 0.25 && this.leave > 0 && !a.up) { this.leave = 0; this.#off(a, p); return false; }
    }
    this.#seat(a, this.feet); p.pos.copy(this.feet); if (u < 1) { p.pos.lerpVectors(this.from, this.feet, u); p.pos.y += Math.sin(u * Math.PI) * 0.32; } this.feet.y -= BACK; p.yaw += wrapAngle(a.yaw - p.yaw) * (1 - Math.exp(-13 * dt)); p.speed = u < 1 ? 0 : a.v; p.hostSpeed = 0; p.happy = Math.max(p.happy, 0.4); p.vel.set(Math.sin(a.yaw) * a.v, 0, Math.cos(a.yaw) * a.v); p.pose = u < 1 ? 'rise' : a.up || a.v > 5 ? 'stalk' : a.v > 0.6 || this.still < 1.2 ? 'loaf' : 'sit'; return true;
  }
  /** Down again, on whichever side there is room, and rather on dry land. */
  #off(a, p) {
    const ph = this.level.physics; let best = 1, bs = 1e9; for (const s of [1, -1]) { const x = a.pos.x + Math.cos(a.yaw) * 0.85 * s, z = a.pos.z - Math.sin(a.yaw) * 0.85 * s, g = ph.ground(x, z, a.pos.y + 0.9).y, bad = (ph.resolve(tmp.set(x, g, z), 0.2, 0.5, 0.3) ? 4 : 0) + Math.abs(g - a.pos.y) + Math.max(0, this.#water(x, z) - g) * 5; if (bad < bs) { bs = bad; best = s; } }
    const v = Math.min(a.v, 6) * 0.6; p.vel.set(Math.sin(a.yaw) * v + Math.cos(a.yaw) * 2.5 * best, 3.1, Math.cos(a.yaw) * v - Math.sin(a.yaw) * 2.5 * best); this.game.audio.jump();
  }
  released(p) { const a = this.rider; for (const k of [p.model, ...Object.values(this.game.cats || {})]) k.group.rotation.x = k.group.rotation.z = 0; this.rider = null; this.rest = 0.7; if (a) { a.state = 'stay'; a.t = 40; a.ears = 1; a.home = 0; } }
  /** The middle of its back, without the bounce. */
  #seat(a, out) { return out.set(a.pos.x - Math.sin(a.yaw) * 0.05, a.h + BACK, a.pos.z - Math.cos(a.yaw) * 0.05); }
  /** Points for places it has carried her past, once each, and for a long way. */
  #sights(a, dt) {
    const A = this.activity; this.gone += a.v * dt; if (A.got >= A.cap || (this.look = (this.look || 0) - dt) > 0) return; this.look = 0.25;
    for (const [id, near, text] of SIGHTS) { if (this.seen.has(id)) continue; const s = site(id); if (Math.hypot(Math.max(0, Math.abs(a.pos.x - s.x) - s.hw), Math.max(0, Math.abs(a.pos.z - s.z) - s.hd)) < near && Math.abs(a.pos.y - SEA - s.y) < 1.6) { this.seen.add(id); this.look = 1.6; this.earn(3, text, a.back); return; } }
    if (this.gone > 220) { this.gone = 0; this.earn(2, 'A good long run', a.back); }
  }

  // ---- Getting about ----
  /** Height of the calm water here. Far below if there is none. */
  #water(x, z) { return brineAt(x, z) > -1 ? SEA + POND : outAt(x, z) < -25 ? -99 : SEA + this.level.tide.y; }
  #deep(a) { return this.#water(a.pos.x, a.pos.z) - this.level.physics.ground(a.pos.x, a.pos.z, a.pos.y + 0.1).y; }
  /** May it go there? Not over its belly into the water, not up a wall of rock, not under a roof, and not into the cave. */
  #may(a, x, z, swim) {
    const L = this.level, ph = L.physics, H = L.heightAt, y = a.pos.y, r = !inLand(x, z, 6); if (r) { this.edge = 0.3; return false; }
    const g = ph.ground(x, z, y + STEP).y, deep = this.#water(x, z) - g, ground = H(x, z); if (deep > WADE && !swim && deep > this.deep + 0.004) return false;
    if (!a.up && g <= ground + 0.02) { const dx = x - a.pos.x, dz = z - a.pos.z, l = Math.hypot(dx, dz) || 1; if (H(x + (dx / l) * 0.4, z + (dz / l) * 0.4) - ground > 0.5) return false; }
    if (x > 50 + AT.bluff[0] && x < 78 + AT.bluff[0] && z < AT.bluff[1] && whole(x, z) + SEA - ground > 0.7) return false; if (L.town?.indoors?.({ x, y: g, z }) > 0.02) return false;
    const s = siteAt(x, z); if (!s.s || s.d > 0.2) return true; const id = s.s.id; if (id !== 'basin' && id !== 'slip' && g - ground > (HIGH[id] || 1.3) && g > (a.up ? a.leap : y) - 0.05) return false; return id === 'brown' || ph.ceiling(x, z, y + 1.05) > y + 7.5; // no stairs either
  }
  /** Makes way for the big animals, softly: nobody is stuck in anybody. */
  #crowd(a) {
    const P = a.pos, s = Math.sin(a.yaw), c = Math.cos(a.yaw), push = (o, [r, along]) => { if (Math.abs(o.pos.y - P.y) > 1.2 || flat(o.pos, P) > 2) return; const S = Math.sin(o.yaw || 0), C = Math.cos(o.yaw || 0); for (const k of along) for (const m of [0.24, -0.2]) { const dx = P.x + s * m - o.pos.x - S * k, dz = P.z + c * m - o.pos.z - C * k, d = Math.hypot(dx, dz), w = r + 0.22; if (d < w && d > 1e-4) { const f = Math.min(w - d, 0.05 + (w - d) * 0.25) / d; P.x += dx * f; P.z += dz * f; } } };
    for (const o of this.donkeys.list) push(o, BULK.donkey); for (const o of this.cattle?.all || []) push(o, o.calf ? BULK.calf : BULK.cow); for (const o of this.list) if (o !== a) push(o, BULK.foal); for (const o of this.others) push(o, o.bulk || BULK.donkey);
  }
  /** Out of walls and posts. In a leap, everything that is higher than a low wall is still in the way: it does not land on top of things. Returns whether it touched anything. */
  #fit(a) { const ph = this.level.physics, s = Math.sin(a.yaw), c = Math.cos(a.yaw), P = a.pos, y = a.up ? Math.min(P.y, a.leap + 0.68) : P.y; let hit = false; for (const [k, r] of BODY) { const x = P.x + s * k, z = P.z + c * k; if (ph.resolve(q.set(x, y, z), r, TALL + P.y - y, a.up ? 0.14 : STEP)) { P.x += q.x - x; P.z += q.z - z; hit = true; } } return hit; }
  /** One frame of running: speeds up, turns, jumps, and stays out of everything. `goal` is the direction, `swim` lets it leave the ground under its feet. */
  #go(a, dt, want, goal, jump, swim) {
    const ph = this.level.physics, P = a.pos, turn = goal == null ? 0 : wrapAngle(goal - a.yaw); this.deep = a.deep = this.#deep(a); const wet = smooth(0.04, WADE, a.deep), x0 = P.x, z0 = P.z;
    if (!a.up) { want *= (1 - 0.45 * wet) * (1 - 0.75 * smooth(0.8, 2.4, Math.abs(turn))); a.v = Math.max(0, a.v + clamp(want - a.v, -(want < 0.1 ? 15 : 22) * dt, (a.v < 3 ? 9 : 14) * dt)); } else if (goal != null) a.v += clamp(Math.min(want, 6) - a.v, 0, 11 * dt);
    const most = lerp(6.5, 3.0, smooth(2, 12, a.v)) * (a.up ? 0.4 : 1) * dt, by = clamp(turn * (1 - Math.exp(-9 * dt)), -most, most); a.yaw += by; a.bend = damp(a.bend, by / Math.max(dt, 1e-3), 9, dt);
    if (!jump && !a.up && a.block > 0.16 && a.hops < 3) { const s = Math.sin(a.yaw), c = Math.cos(a.yaw); let top = -99; for (const d of [0.55, 0.75, 0.95]) top = Math.max(top, ph.ground(P.x + s * d, P.z + c * d, P.y + 1).y - P.y); jump = top > STEP - 0.05 && top < 0.85; if (jump) a.hops++; } // a low wall straight ahead: over it
    if (jump && !a.up) { a.up = true; a.vy = LEAP * (a.deep > WADE ? 0.55 : 1); a.leap = P.y; this.game.audio.hiss({ f0: 420, f1: 900, t: 0.12, g: 0.05 }); }
    const n = Math.max(1, Math.ceil((Math.max(a.v, Math.abs(a.vy)) * dt) / 0.12)), h = dt / n, s = Math.sin(a.yaw), c = Math.cos(a.yaw);
    for (let i = 0; i < n; i++) {
      const px = P.x, pz = P.z, d = a.v * h; if (d > 1e-5) { const x = px + s * d, z = pz + c * d, may = (X, Z) => this.#may(a, X, Z, swim); if (may(x, z)) { P.x = x; P.z = z; } else if (Math.abs(s) > 0.2 && may(x, pz)) P.x = x; else if (Math.abs(c) > 0.2 && may(px, z)) P.z = z; }
      this.#crowd(a); const wx = P.x, wz = P.z; if (this.#fit(a) && (Math.hypot(P.x - wx, P.z - wz) > 0.34 || (Math.hypot(P.x - wx, P.z - wz) > 1e-4 && !this.#may(a, P.x, P.z, swim)))) { P.x = px; P.z = pz; }
      const g = ph.ground(P.x, P.z, P.y + (a.up ? 0.16 : STEP), 0.04), y = Math.max(g.y, this.#water(P.x, P.z) - SWIM); a.on = g.col;
      if (a.up) { a.vy = Math.max(-18, a.vy - GRAVITY * (a.vy < 0 ? 1.25 : 1) * h); if (a.vy > 0 && ph.ceiling(P.x, P.z, P.y + 1.0, 0.05) < P.y + TALL) a.vy = 0; P.y += a.vy * h; if (P.y <= y) { P.y = y; if (a.vy <= 0) { a.up = false; this.#land(a); } } }
      else if (P.y - y > 0.5) { a.up = true; a.vy = 0; a.leap = P.y; } else P.y = y;
    }
    // Running against something slows it down to what it really gets done
    const went = ((P.x - x0) * s + (P.z - z0) * c) / Math.max(dt, 1e-3); if (went < a.v * 0.85) a.v = Math.max(0, damp(a.v, Math.max(0, went), a.up ? 5 : 16, dt)); a.block = want > 0.5 && went < want * 0.2 && !a.up ? a.block + dt : 0;
    // Where it has been, to go back to when it is wedged in: it has tried every way for a while, and is still here
    const T = a.trail, l = T[T.length - 1]; if (!a.up && went > want * 0.6 && a.deep < WADE && (!l || Math.hypot(P.x - l.x, P.z - l.z) > 0.8)) { T.push(P.clone()); if (T.length > 6) T.shift(); } if (want > 0.5 && a.here && Math.hypot(P.x - a.here.x, P.z - a.here.z) < 0.6) { if (went < want * 0.3) { a.held += dt; a.tried += Math.abs(by); } if (a.held > 3 && a.tried > 5) { const b = T.pop(); if (b) { P.copy(b); a.h = P.y; a.v = a.vy = 0; a.up = false; } a.held = a.tried = 0; } } else if (want > 0.5 || !a.here) { (a.here ||= new V()).copy(P); a.held = a.tried = a.hops = 0; }
    a.h = a.up || a.h == null || Math.abs(a.h - P.y) > 0.7 ? P.y : damp(a.h, P.y, 20, dt); let lean = 0; if (!a.up && a.deep < WADE) { const f = ph.ground(P.x + s * 0.32, P.z + c * 0.32, P.y + 0.5).y, b = ph.ground(P.x - s * 0.32, P.z - c * 0.32, P.y + 0.5).y; if (Math.abs(f - b) < 0.75) lean = clamp(-Math.atan2(f - b, 0.64), -0.45, 0.45); } a.lean = damp(a.lean, lean, 9, dt); a.roll = damp(a.roll, clamp(-a.bend * a.v * 0.012, -0.2, 0.2), 7, dt);
  }
  #land(a) { const g = Math.min(1, Math.max(0, a.leap - a.pos.y) * 0.3 + 0.45), k = this.#hear(a); if (k > 0.05) this.game.audio.land(g * k); if (a.deep > 0.05) this.game.particles.splash(tmp.copy(a.pos).setY(this.#water(a.pos.x, a.pos.z)), 14); else if (!a.on && k > 0.2) this.game.particles.dust(a.pos, 7, this.level.dust); a.vy = 0; }
  #hear(a) { return a === this.rider ? 1 : clamp(1.2 - this.cat.pos.distanceTo(a.pos) / 16); }
  /** The tide has come in round it. It swims, by itself, to where it can stand and on to dry sand. */
  #shore(a, dt) {
    const deep = this.#deep(a); if (a.shore ? deep < 0.12 : deep < WADE + 0.05) { a.shore = null; return false; } if (a.up) return false;
    if (!a.shore) { a.shore = this.level.wayHome(a.pos); a.lost = 0; a.last = a.pos.clone(); a.lastT = 0; if (a === this.rider) { if (!(this.said > 0)) this.game.hud.hint('Too deep, so it is going back to the beach', 3); this.said = 12; } } const w = a.shore[0]; if (a.shore.length > 1 && flat(w, a.pos) < 1.4) a.shore.shift();
    this.#go(a, dt, 7.5, toward(a.pos, a.shore[0]), false, true); if ((a.lastT += dt) > 0.8) { if (flat(a.pos, a.last) < 0.8) a.lost++; else a.lost = 0; a.last.copy(a.pos); a.lastT = 0; } if (a.lost > 2) { const e = a.shore[a.shore.length - 1]; a.pos.set(e.x, this.level.physics.ground(e.x, e.z, 1e4).y, e.z); a.h = a.pos.y; a.lost = 0; } return true;
  }

  // ---- On its own ----
  /** Is it somewhere without its mother? */
  away(a) { return a === this.rider || a === this.lost || a.state === 'stay' || a.state === 'home' || !!a.led; }
  bring(a) { this.#place(a); }
  /** Beside its mother, where there is room. */
  #place(a) { const m = a.mom, F = this.folk; for (let i = 0; i < 40; i++) { const w = rnd(0, TAU), d = rnd(1.1, 1.7 + i * 0.05), x = m.pos.x + Math.sin(w) * d, z = m.pos.z + Math.cos(w) * d; if (!F.open(x, z, 0.32) && i < 39) continue; a.pos.set(x, this.level.heightAt(x, z), z); break; } a.h = a.pos.y; a.v = a.vy = 0; a.up = false; a.shore = a.path = a.here = null; a.trail.length = 0; a.state = 'near'; a.t = rnd(4, 9); a.yaw = m.yaw + rnd(-0.8, 0.8); }
  /** Back to where it got lost. */
  #stray(a) { const [x, z] = MISSING.foal; let X = x, Z = z; for (let i = 0; i < 60 && !this.folk.open(X, Z, 0.4); i++) { X = x + rnd(-1, 1) * (2 + i * 0.15); Z = z + rnd(-1, 1) * (2 + i * 0.15); } a.pos.set(X, this.level.heightAt(X, Z), Z); a.h = a.pos.y; a.v = a.vy = 0; a.up = a.knows = false; a.shore = a.path = a.here = null; a.trail.length = 0; a.state = 'lost'; a.t = rnd(2, 5); }
  /** Alone. It stands and looks about and calls, and goes with whoever has been kind to it. */
  #alone(a, dt) {
    const c = this.cat, d = flat(a.pos, c.pos), near = d < 6 && Math.abs(c.pos.y - a.pos.y) < 2.5; a.state = 'lost'; a.t -= dt; a.eat = a.bed = false; a.sniff = 0; a.ears = near ? 1 : 0.5; if (d < 2.6) a.knows = true; if (a.shore || this.#deep(a) > 0.25) if (this.#shore(a, dt)) return; let want = 0, goal = null;
    a.look = d < 16 ? clamp(wrapAngle(toward(a.pos, c.pos) - a.yaw), -1.2, 1.2) : Math.sin(a.clock * 0.7) * 0.9; if (a.t < 0) { a.t = rnd(7, 13); if (d < 240) this.donkeys.bray(a, 1.62, 4, 30); else if (d > 420 && this.#unseen(a.pos) && flat(a.pos, { x: MISSING.foal[0], z: MISSING.foal[1] }) > 9) { this.#stray(a); return; } }
    if (a.knows && d > 2.6 && d < 26 && !c.host) { goal = toward(a.pos, c.pos); want = Math.min(6.4, 0.9 + (d - 2.6) * 0.9); if (a.block > 0.6) { a.veer = (a.veer > 0 ? -1 : 1) * rnd(0.9, 1.5); a.veerT = rnd(0.6, 1.4); a.block = 0; } if ((a.veerT = (a.veerT || 0) - dt) > 0) goal += a.veer; } else if (near && c.speed < 0.4 && c.grounded && d < 1.3) a.sniff = c.pos.y < a.pos.y + 0.5 ? 1 : 0;
    this.#go(a, dt, want, goal, false);
  }
  /** Its mother has it back. */
  found() { const a = this.lost; this.lost = null; a.mom.stays = false; a.mom.miss = 0; a.zone = a.mom.zone; if (a !== this.rider) { a.state = 'near'; a.t = rnd(4, 8); } }
  #unseen(o) { const C = this.game.camera, look = C.getWorldDirection(tmp), x = o.x - C.position.x, z = o.z - C.position.z, d = Math.hypot(x, z); return d > 16 && (d > 80 || (x * look.x + z * look.z) / d < 0.3); }
  /** Roughly the way back: off the beach, to the road, and along it. Where there is no road it goes straight on, and round what is in the way. */
  #way(a) {
    const m = a.mom.pos, out = [], F = this.folk, on = (x) => [x, roadZ(x) + 0.4], by = (q) => q.x > ROAD.x0 && q.x < ROAD.x1 && Math.abs(q.z - roadZ(q.x)) < 70; let P = a.pos; if (flat(P, m) < 18) return out; if (outAt(P.x, P.z) > -12) { const [x, z] = coastAt(P.x, P.z, -14); out.push([x, z]); P = new V(x, this.level.heightAt(x, z), z); }
    if (!by(P) || !by(m)) return out; let x = P.x; if (Math.abs(P.z - roadZ(x)) > 4) { const d = [0, 5, -5, 11, -11, 18, -18, 27, -27].find((k) => F.line(P, ...on(P.x + k), 0.34)); if (d === undefined) return out; x += d; } out.push(on(x)); while (Math.abs(m.x - x) > 14) out.push(on((x += Math.sign(m.x - x) * 12))); out.push(on(m.x)); return out;
  }
  #live(a, dt) {
    if (a === this.lost) { this.#alone(a, dt); return; }
    if (a.led) { a.eat = a.bed = false; a.sniff = a.look = 0; const o = a.led(dt); if (o) { this.#go(a, dt, o.want, o.goal, o.jump); return; } a.led = null; a.state = 'home'; a.home = 0; a.path = null; } // runs against her, see wide/round.js
    const c = this.cat, F = this.folk, m = a.mom, far = flat(a.pos, m.pos), d = flat(a.pos, c.pos), near = d < 6 && Math.abs(c.pos.y - a.pos.y) < 2.5; let want = 0, goal = null, jump = false; a.t -= dt; a.eat = a.bed = false; a.sniff = 0; a.ears = near ? 1 : 0.25; a.look = near ? wrapAngle(toward(a.pos, c.pos) - a.yaw) : 0; a.cool = (a.cool || 0) - dt;
    if (a.shore || this.#deep(a) > 0.25) { if (this.#shore(a, dt)) return; if (a.state !== 'home') { a.state = 'home'; a.home = 0; a.path = null; } }
    const calm = near && c.speed < 0.4 && !c.host && c.grounded;
    if (a.state === 'near') {
      if (far > 4.5) { a.state = 'walk'; a.to = null; a.t = 14; } else if (a.t < 0) {
        const r = Math.random(); if (r < 0.2 && !near) { a.state = 'lie'; a.t = rnd(18, 34); } else if (r < 0.42 && d > 3.5) { const P = []; let at = a.pos; for (let i = 0; i < 24 && P.length < 4; i++) { const x = clamp(m.pos.x + rnd(-7, 7), a.zone[0], a.zone[1]), z = clamp(m.pos.z + rnd(-4, 4), a.zone[2], a.zone[3]), e = new V(x, 0, z); if (flat(e, at) > 3 && flat(e, m.pos) > 1.3 && F.line(at, x, z, 0.34)) { P.push(e); at = e; } } if (P.length > 1) { a.path = P; a.state = 'play'; a.t = 12; } else a.t = 2; }
        else { a.state = 'walk'; a.to = null; a.t = 12; }
      } else a.eat = !near && Math.sin(a.clock * 0.35 + a.mom.yaw) > -0.2;
      if (calm && d < 4.5 && d > 0.9 && a.cool < 0) { a.state = 'come'; a.t = 7; }
    } else if (a.state === 'walk') {
      if (!a.to) { for (let i = 0; i < 12 && !a.to; i++) { const w = rnd(0, TAU), l = rnd(1.1, 2.2), x = m.pos.x + Math.sin(w) * l, z = m.pos.z + Math.cos(w) * l; if (F.line(a.pos, x, z, 0.3)) a.to = new V(x, 0, z); } if (!a.to) { if (far > 9) { a.state = 'home'; a.home = 0; a.path = null; } else { a.state = 'near'; a.t = 3; } return; } }
      goal = toward(a.pos, a.to); const l = flat(a.pos, a.to); want = far > 4 ? 3.2 : 1.0; if (l < 0.35 || a.t < 0 || a.block > 0.8) { a.state = 'near'; a.t = rnd(5, 13); }
    } else if (a.state === 'play') { const e = a.path[0]; goal = toward(a.pos, e); want = 6.4; a.ears = 0.5; jump = Math.random() < dt * 0.55 && a.v > 4; if (flat(a.pos, e) < 1.1) a.path.shift(); if (!a.path.length || a.t < 0 || a.block > 0.5) { a.state = 'near'; a.t = rnd(4, 9); } }
    else if (a.state === 'lie') { a.bed = true; if (d < 2.6 || a.t < 0) { a.state = 'near'; a.t = rnd(4, 8); } }
    // A cat that sits still is worth a closer look
    else if (a.state === 'come') { goal = toward(a.pos, c.pos); if (!calm && c.speed > 1.5) { a.state = 'near'; a.t = 3; a.cool = 6; } else if (d > 1.12) want = 0.8; else { a.sniff = c.pos.y < a.pos.y + 0.5 ? 1 : 0; } if (a.t < 0) { a.state = 'near'; a.t = 5; a.cool = 25; } if (Math.abs(wrapAngle(goal - a.yaw)) < 0.12 && want === 0) goal = null; }
    // The cat has got off: it waits a while, longer if she stays near
    else if (a.state === 'stay') { if (d > 9) a.t -= dt * (d > 25 ? 5 : 1.5); a.eat = !near && a.t < 34; if (d > 3.5 && d < 9) a.look = wrapAngle(toward(a.pos, c.pos) - a.yaw); if (a.t < 0) { a.state = 'home'; a.home = 0; a.path = null; if (far > 12) this.#call(a); } if (far < 3) { a.state = 'near'; a.t = 5; } }
    else if (a.state === 'home') {
      a.home += dt; a.path ||= this.#way(a); const e = a.path[0]; tmp.set(e ? e[0] : m.pos.x, 0, e ? e[1] : m.pos.z); const l = flat(a.pos, tmp); goal = toward(a.pos, tmp); want = far < 7 ? 3 : 5.4; if (e && l < 1.5) a.path.shift(); if (far < 2.2 || (!e && l < 2)) { a.state = 'near'; a.t = rnd(4, 8); m.miss = 0; }
      // Something in the way: round it, further each time
      if (a.block > 0.6) { const n = (a.tries = ((a.tries || 0) % 6) + 1); a.veer = (a.veer > 0 ? -1 : 1) * rnd(0.9, 1.3 + n * 0.2); a.veerT = rnd(0.5, 1) * (0.7 + n * 0.45); a.block = 0; if (n > 3) a.path = null; } if ((a.veerT = (a.veerT || 0) - dt) > 0) goal += a.veer; if (a.home > 5 && far > 6 && this.#unseen(a.pos) && this.#unseen(m.pos)) { this.#place(a); return; }
    } else { a.state = 'near'; a.t = 3; }
    this.#go(a, dt, want, goal, jump);
  }
  #call(a) { this.donkeys.bray(a, 1.62, 4); }

  /** A long way to go on foot, and one of them close by: that is worth a word. */
  #quicker(dt, p) {
    const G = this.game, to = this.level.beacon?.pos; if (p.host || G.state !== 'play' || !(p.speed > 2) || (this.offers || 0) > 2 || !to || flat(to, p.pos) < (this.offers ? 450 : 350)) return; this.walked = (this.walked || 0) + dt; if (this.walked < (this.offers ? 14 : 3)) return; const a = this.list.filter((k) => k.state !== 'ride' && flat(k.pos, p.pos) < 90).sort((k, n) => flat(k.pos, p.pos) - flat(n.pos, p.pos))[0]; if (!a) return;
    this.walked = -150; this.offers = (this.offers || 0) + 1; G.hud.hint(`That is a long way, and a baby donkey would be quicker. There is one close by, to the ${wind(p.pos, a.pos)}`, 6.5);
  }
  update(dt) {
    this.#quicker(dt, this.cat);
    const c = this.cat, F = this.folk; this.rest = Math.max(0, this.rest - dt); this.edge = (this.edge || 0) - dt; this.said = (this.said || 0) - dt; if (this.rider && c.host !== this) this.released(c); // taken off by something else
    for (const a of this.list) {
      const D = flat(a.pos, c.pos); a.group.visible = D < 420; if (D > 420 && a.mom.stays && !this.away(a)) continue;
      a.bray = Math.max(0, a.bray - dt); a.hark = Math.max(0, (a.hark || 0) - dt); const mine = a === this.rider; if (mine) { a.eat = a.bed = false; a.sniff = 0; a.look = clamp(a.bend * 0.18, -0.5, 0.5); a.ears = a.v > 8 ? -0.25 : 0.5; this.#sights(a, dt); a.mom.miss = 12; if ((a.say = (a.say ?? 20) - dt) < 0) { a.say = rnd(35, 70); if (a.v < 10) this.#call(a); } } else this.#live(a, dt);
      if (a.hark > 0 && !mine) { a.ears = 1; a.eat = false; a.look = wrapAngle(toward(a.pos, a.harkAt) - a.yaw); }
      if (!mine) { F.block(a, c, 0.36, 0.62, [0.22, -0.2]); if (!c.host && !c.grounded && c.vel.y < 0 && !this.rest && !a.bed && this.game.state === 'play') { const dx = c.pos.x - a.pos.x, dz = c.pos.z - a.pos.z, s = Math.sin(a.yaw), k = Math.cos(a.yaw); if (Math.abs(dx * k - dz * s) < 0.34 && Math.abs(dx * s + dz * k + 0.05) < 0.46 && c.pos.y > a.pos.y + 0.58 && c.pos.y < a.pos.y + 1.25) this.ride(a); } }
      this.#show(a, dt, a === this.rider);
    }
  }
  /** Puts the model where the foal is, and the cat on it. */
  #show(a, dt, mine) {
    const c = this.cat, far = c.pos.distanceTo(a.pos), G = this.game; a.group.position.set(a.pos.x, a.h, a.pos.z); a.group.rotation.set(a.lean, a.yaw, a.roll, 'YXZ'); this.#seat(a, a.back); a.wait += dt; a.skip = mine ? 0 : (a.skip + 1) % (far > 70 ? 4 : far > 38 ? 2 : 1); if (a.skip) return;
    const B = a.bray > 0 ? a.called - a.bray : -1, blow = B >= 0 && this.donkeys.breath(B), swim = a.deep > WADE + 0.03 && !a.up, was = a.feetDown || 0; a.pose(a.wait, swim ? 3.4 : Math.min(17, Math.max(a.v, Math.abs(a.bend) > 0.8 && !a.up ? 0.5 : 0)), { down: a.eat, lie: a.bed, sleep: a.bed && a.t < 24 && far > 5, reach: a.sniff, ears: B >= 0 ? -0.4 : a.ears, yaw: B >= 0 ? 0 : a.look, raise: B >= 0 ? 1 : swim ? 0.7 : a.hark > 0 ? 0.35 : 0, jaw: blow ? (blow[2] ? 0.55 : 1) : 0, air: a.up, vy: a.vy }); a.wait = 0; a.detail(far);
    // Every hoof that comes down is heard, and leaves a print in the sand
    const down = a.up || a.v < 0.35 ? 15 : a.down, fresh = down & ~was; a.feetDown = down; if (fresh && far < 18 && a.v > 0.35) for (let j = 0; j < 4; j++) if (fresh & (1 << j)) this.#hoof(a, j, this.#hear(a));
    if (!mine) return; const m = c.model.group; m.rotation.order = 'YXZ'; a.group.updateMatrixWorld(); if (this.t < UP) return; tmp.set(0, BACK + a.b.body.position.y - 0.75, -0.05).applyMatrix4(a.group.matrixWorld); m.position.copy(tmp); m.rotation.x = a.lean + a.tilt * 0.75; m.rotation.z = a.roll;
    if (a.deep > 0.05 && a.v > 1 && !a.up && Math.random() < dt * 30) G.particles.splash(tmp.set(a.pos.x + rnd(-0.2, 0.2), this.#water(a.pos.x, a.pos.z), a.pos.z + rnd(-0.2, 0.2)), 3);
  }
  #hoof(a, j, k) {
    const A = this.game.audio, L = this.level, back = j % 2 === 0, side = j < 2 ? 0.08 : -0.08, f = (back ? -0.27 : 0.24) + Math.min(0.42, a.v * 0.06), s = Math.sin(a.yaw), c = Math.cos(a.yaw), x = a.pos.x + s * f + c * side, z = a.pos.z + c * f - s * side, g = Math.min(1, 0.45 + a.v * 0.05) * k * (0.8 + Math.random() * 0.4);
    if (a.deep > 0.04) { if (j % 2) A.hiss({ f0: 1500, f1: 2800, t: 0.10, g: 0.07 * g, q: 0.7 }); if (a.pos.z > 30) { if (back) L.salina?.drop(x, z, 0.8); } else if (j === 0) L.water.ripple(x, z, 0.8); return; }
    if (a.on) { const p = a.on.foot === 'salt' ? 0.6 : 1; A.tone({ f: (330 + Math.random() * 60) * p, f1: 150 * p, t: 0.045, g: 0.05 * g, type: 'triangle' }); A.hiss({ f0: 1700 * p, t: 0.02, g: 0.03 * g, q: 2 }); return; }
    A.tone({ f: 128 + Math.random() * 22, f1: 58, t: 0.075, g: 0.085 * g }); A.hiss({ f0: 620 + Math.random() * 200, f1: 260, t: 0.06, g: 0.045 * g, q: 0.8 }); L.prints?.dent(x, z, 0.030, 0.037, a.yaw, 0.95); if (a.v > 6 && !back) this.game.particles.dust(tmp.set(x, a.pos.y, z), 2, L.dust);
  }
}
