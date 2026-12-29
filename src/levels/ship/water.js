import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, smooth } from '../../core/util.js';
import { Glow } from '../beach/glow.js';
import { Toy } from '../toy.js';
import { Drops } from './drops.js';
import { place } from './furnish.js';
import { deckAt, where } from './plan.js';
import { PROBES } from './picture.js';

const V = THREE.Vector3, w = new V(), d_ = new V(), rnd = (a, b) => a + (b - a) * Math.random();
const BIG = 0.078, SMALL = 0.043, INTO = 5, RUNS = 12, TOP = 0.84, SPOUT = 0.35; // how big the ball is and what it breaks into, how many seconds the tap runs, and how high the counter and the mouth of the tap are

/**
 * The tap in the galley. It is a button that comes up again by itself. Under way it gives a stream, and she drinks from it. While the engines rest the same water comes out as a ball that hangs in the air:
 * one tap of hers breaks it into five drops, and she drinks them out of the air. What is left when the weight comes back falls down, and dries.
 */
export class Water extends Toy {
  constructor(level) {
    super(level, 'water'); this.exit = 'Stop drinking'; const at = place([-2, 12.345, -0.9], 'commons', TOP), k = place([-2, 12.44, -0.9], 'commons', TOP + 0.3);  this.spout = new V(at.x, at.y + SPOUT, at.z); this.tap = new V(k.x, k.y, k.z); this.out = new V(-Math.sin(at.yaw), 0, -Math.cos(at.yaw)); this.sides = [-0.38, -1.42].map((x) => { const q = place([-2, 12.3, x], 'commons', TOP), yaw = Math.atan2(at.x - q.x, at.z - q.z), w = at.yaw + Math.PI; return { at: new V(q.x, q.y, q.z), yaw, view: { look: new V((q.x + at.x) / 2, q.y + 0.24, (q.z + at.z) / 2), yaw: w + 0.45 * Math.sign(Math.sin(yaw - w)), pitch: 0.16, dist: 1.55 } }; });
    this.drops = new Drops(level, PROBES.commons[0]); this.drops.from.value.set(this.spout.x, this.spout.y, this.spout.z, 0.0105); this.list = []; this.pools = []; this.runs = 0; this.made = 0; this.glow = new Glow(level.scene, undefined, { r: 0.24, k: 0.8, front: 0.3 });
  }
  get fly() { return this.cat.host === this.level.drift.paddler; }
  target(p) {
    const { level } = this, D = level.drift, fly = this.fly; if (deckAt(p.pos.y).key !== 'commons') return null; if (fly) { let best = null, bd = 1.7; w.copy(p.pos).y += 0.3; for (const b of this.list) { if (b.t < 0.9 || b.drunk) continue; const d = w.distanceTo(b.pos) - (b.big ? 0 : 0.15); if (d < bd && (!b.big || d < 1.15)) { bd = d; best = b; } } if (best) return { pos: best.pos, label: best.big ? 'Tap the water' : 'Drink the drop', range: 1.7, weight: -0.5, act: () => (best.big ? this.#tap(best, p) : this.#chase(best)) }; }
    const flat = Math.hypot(this.tap.x - p.pos.x, this.tap.z - p.pos.z), up = p.pos.y - this.sides[0].at.y; if (fly ? w.distanceTo(this.tap) > 1.25 || D.weight > 0.3 || this.list.length + INTO > 13 /* there is enough of it in the air */ : flat > 1.5 || up < -0.95 || up > 0.5) return null;
    if (!fly && up < -0.2) return { pos: this.sides[0].at, label: 'Jump up to the sink', range: 1.8, weight: 0.2, act: () => this.#up(p) };
    if (!fly && this.runs > 1) return { pos: this.spout, label: 'Drink', range: 1.5, act: () => this.#drink(p, 0) }; return { pos: this.tap, label: 'Press the tap', range: 1.5, act: () => this.#press(p) };
  }
  markers() { if (this.fly) { const l = this.list.filter((b) => !b.drunk); if (l.length) return l.map((b) => ({ pos: b.pos, label: 'Water' })); } return [this.level.lead(this.tap, 'The tap in the galley, next to the stove')]; }
  #press(p) {
    const { level } = this, D = level.drift; p.swat(); level.sound.tap(); if (D.weight > 0.5) { p.yaw = Math.atan2(this.tap.x - p.pos.x, this.tap.z - p.pos.z); this.runs = RUNS; this.#drink(p, 0.9); return; }
    if (this.list.some((b) => b.big && b.t < 2)) return; const b = this.#ball(this.spout, BIG, new V()); b.big = true; b.grow = 1; b.a2 = 0; b.axis.set(0, 1, 0); level.sound.blob(0.9);
  }
  #ball(pos, r, v) { const b = { pos: pos.clone(), v, r, r0: r, t: 0, a2: 0, a3: 0, w2: 0.13, w3: 0.07, ph: rnd(0, 6), axis: new V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(), wet: 0 }; this.list.push(b); return b; }
  /** One paw into the big one, and there are five */
  #tap(b, p) {
    p.swat(); const i = this.list.indexOf(b); if (i < 0) return; this.list.splice(i, 1); d_.copy(b.pos).sub(p.pos).setY(0).normalize(); const y0 = Math.atan2(d_.x, d_.z); for (let k = 0; k < INTO; k++) { const a = y0 + (k - (INTO - 1) / 2) * 0.62, up = (k % 2 ? 1 : -1) * rnd(0.10, 0.24), v = rnd(0.24, 0.4), o = this.#ball(w.set(b.pos.x + Math.sin(a) * 0.07, b.pos.y + up * 0.25, b.pos.z + Math.cos(a) * 0.07), SMALL * rnd(0.92, 1.1), new V(Math.sin(a) * v, up * 0.8, Math.cos(a) * v)); o.t = 0.35; o.w2 = 0.3; o.w3 = 0.16; }
    this.level.sound.pop(); this.game.particles.burst(9, b.pos, () => ({ vx: rnd(-0.5, 0.5), vy: rnd(-0.4, 0.5), vz: rnd(-0.5, 0.5), life: 1.6, size: 0.012, r: 0.8, gr: 0.9, b: 0.95, a: 0.7 })); if (this.made++ < 2) this.earn(3, 'One becomes five', b.pos.clone()); if (this.made === 1) this.game.hud.hint('Glide to the drops to drink them, or press Click close to one', 6);
  }
  /** She goes for one: the last bit of the way she steers toward it by herself */
  #chase(b) { this.level.drift.paddler.goal = { at: b.pos, t: 4, near: 0, on: () => !b.drunk && this.list.includes(b) }; }
  #near(p) { this.from = p.pos.clone(); this.side = this.sides[p.pos.distanceTo(this.sides[1].at) < p.pos.distanceTo(this.sides[0].at) ? 1 : 0]; }
  /** From the floor onto the counter, beside the sink */
  #up(p) { this.#near(p); this.hop = true; this.t = 0; this.game.audio.jump(); p.attach(this); }
  /** Under way: to the stream, on the side where she is. `after`: how long she watches the water first */
  #drink(p, after) { this.t = -after; this.n = 0; this.#near(p); this.hop = false; this.view = this.side.view; p.attach(this); }
  control(dt, p, input, mv) {
    this.t += dt; if (this.hop) { const h = this.t / 0.6, k = smooth(0.12, 1, h), { at, yaw } = this.side; p.pos.set(lerp(this.from.x, at.x, k), lerp(this.from.y, at.y, smooth(0, 0.62, h)) + Math.sin(Math.min(h, 1) * Math.PI) * 0.16, lerp(this.from.z, at.z, k)); p.yaw = dampAngle(p.yaw, h < 0.55 ? Math.atan2(at.x - this.from.x, at.z - this.from.z) : yaw, 12, dt); p.pose = h < 0.55 ? 'rise' : 'fall'; p.hostSpeed = 0; if (h < 1) return true; this.game.audio.land(0.25); return false; }
    const u = smooth(0, 0.45, this.t); p.pos.lerpVectors(this.from, this.side.at, u); if (this.t > 0) p.yaw = dampAngle(p.yaw, this.side.yaw, 10, dt); p.pose = 'stalk'; p.hostSpeed = u > 0 && u < 1 ? 1 : 0; this.stands = true; p.model.lookT.yaw = 0; p.model.lookT.pitch = this.t < 0.5 ? 0.1 : 0.05 + 0.06 * Math.sin(this.t * 17); this.runs = Math.max(this.runs, this.t < 6 ? 1.2 : 0);
    if (this.t > 0.7 && this.t / 0.27 > this.n) { this.n = Math.ceil(this.t / 0.27); this.game.audio.lap(); if (this.n % 3 === 0) this.game.particles.burst(2, w.copy(this.spout).setY(this.spout.y - 0.1), () => ({ vx: rnd(-0.4, 0.4), vy: rnd(0, 0.5), vz: rnd(-0.4, 0.4), g: -9, life: 0.4, size: 0.014, r: 0.85, gr: 0.92, b: 0.95, a: 0.8 })); } p.happy = 1;
    if (this.runs <= 0 || this.level.drift.phase === 'drift' || (this.t > 0.5 && (mv.mag > 0.4 || input.hit('jump') || input.hit('act')))) { p.vel.set(mv.x * 2, 0, mv.z * 2); return false; } return true;
  }
  released(p) { p.hostSpeed = 0; this.view = null; }

  update(dt) {
    const { level, game, drops } = this, D = level.drift, g = D.weight, p = this.cat, ph = level.physics, fly = this.fly, here = deckAt(p.pos.y).key === 'commons'; const done = this.activity.got >= this.activity.cap; this.glow.at(this.tap, here && !done && g < 0.5 && !this.list.some((b) => !b.drunk), dt);
    // The stream
    const L = drops.long.value; this.runs = g < 0.6 ? 0 : Math.max(0, this.runs - dt); if (this.runs) { L.x = 0; L.y = Math.min(1, L.y + dt * 3.2); if (L.y >= 1 && Math.random() < dt * 22) game.particles.burst(1, w.copy(this.spout).setY(this.spout.y - 0.6), () => ({ vx: rnd(-0.35, 0.35), vy: rnd(0.3, 0.9), vz: rnd(-0.35, 0.35), g: -9.8, life: 0.22, size: 0.013, r: 0.85, gr: 0.92, b: 0.95, a: 0.7 })); } else if (L.y > 0) { L.x = Math.min(1, L.x + dt * 3.2); if (L.x >= 1) L.y = L.x = 0; } drops.stream.visible = L.y > 0;
    // Her mouth, and whether she is on her way anywhere: a drop that floats into a sleeping cat does not count
    const pd = D.paddler; if (fly) pd.mouth(w); const mx = w.x, my = w.y, mz = w.z, wants = fly && (pd.goal || pd.wish > 0);
    for (const b of this.list) {
      b.t += dt; b.ph += dt * 2.2; const om = 2.3 * (SMALL / b.r0) ** 1.5 + 0.9, fade = Math.exp(-0.22 * dt); b.w2 *= fade; b.w3 *= fade; b.a2 = b.w2 * Math.sin(b.t * om) + 0.012; b.a3 = b.w3 * Math.sin(b.t * om * 1.8 + 1);
      if (b.drunk) { b.k -= dt / 0.85; b.pos.set(damp(b.pos.x, mx, 14, dt), damp(b.pos.y, my, 14, dt), damp(b.pos.z, mz, 14, dt)); b.r = b.r0 * Math.cbrt(clamp(b.k)); if (b.k < b.lap) { b.lap -= 0.3; game.audio.lap(); b.w2 = 0.22; } if (b.k <= 0) { b.gone = true; this.earn(3, 'Out of the air', b.pos.clone()); } continue; }
      if (b.grow > 0) { // it swells at the mouth of the tap, hangs on for a moment, and comes loose
        b.grow -= dt / 1.15; const k = clamp(1 - b.grow); b.r = BIG * Math.cbrt(Math.max(k, 0.02)); b.pos.set(this.spout.x, this.spout.y - b.r * 0.93, this.spout.z); b.a2 = 0.10 * k; if (b.grow <= 0) { const y = game.rig.yaw, c = Math.cos(y), z = Math.sin(y), to = (b.pos.x - p.pos.x) * c - (b.pos.z - p.pos.z) * z < 0 ? -0.12 : 0.12; b.v.copy(this.out).multiplyScalar(0.2).setY(0.015); b.v.x += c * to; b.v.z -= z * to; /* a little to the side, or she would hide it */ b.w2 = 0.2; level.sound.blob(0.6); if (this.made === 0) game.hud.hint('The water doesn\u2019t fall', 4); } if (g > 0.4) b.grow = 0; continue;
      }
      b.v.y -= 9.8 * g * dt; if (g < 0.3) b.v.multiplyScalar(Math.exp(-0.10 * dt)); const s = b.v.length(), n = Math.max(1, Math.ceil((s * dt) / 0.04)); let hit = 0, floor = null; for (let i = 0; i < n; i++) { b.pos.addScaledVector(b.v, dt / n); ph.touch(b.pos.x, b.pos.y, b.pos.z, b.r, (x, y, z, d, c) => { b.pos.x += x * (b.r - d); b.pos.y += y * (b.r - d); b.pos.z += z * (b.r - d); const k = b.v.x * x + b.v.y * y + b.v.z * z; if (y > 0.7) floor = c; if (k < 0) { b.v.x -= x * k * 1.5; b.v.y -= y * k * 1.5; b.v.z -= z * k * 1.5; hit = Math.max(hit, -k); d_.set(x, y, z); } }); }
      if (g > 0.35 && floor) { this.#splat(b); continue; } if (hit > 0.05) { b.axis.copy(d_); b.w2 = Math.min(0.3, b.w2 + hit * 0.5); b.t = 1; if (hit > 0.12) level.sound.blob(0.25); } if (!where(b.pos.x, b.pos.y, b.pos.z)) { b.gone = true; continue; }
      // She pushes the big one along without breaking it, and drinks a small one that touches her mouth
      if (fly && b.t > 0.6) { const r = b.pos.distanceTo(pd.c); if (b.big && r < 0.26 + b.r) { d_.copy(b.pos).sub(pd.c).normalize(); const k = pd.v.dot(d_) - b.v.dot(d_) + 0.06; if (k > 0) { b.v.addScaledVector(d_, k); b.axis.copy(d_); b.w2 = Math.min(0.3, b.w2 + k * 0.25); } } if (!b.big && wants && Math.hypot(b.pos.x - mx, b.pos.y - my, b.pos.z - mz) < b.r + (pd.goal?.at === b.pos && Math.hypot(b.pos.x - mx, b.pos.y - my, b.pos.z - mz) < 0.42 && (pd.goal.near += dt) > 0.7 ? 0.4 : 0.13)) { b.drunk = true; b.k = 1; b.lap = 0.98; p.happy = 1.5; if (pd.goal?.at === b.pos) pd.goal = null; } }
    }
    if (this.list.some((b) => b.gone)) this.list = this.list.filter((b) => !b.gone); for (const q of this.pools) q.left -= dt, q.k = smooth(0, 5, q.left) * smooth(26, 25.6, q.left); if (this.pools.some((q) => q.left <= 0)) this.pools = this.pools.filter((q) => q.left > 0);
    drops.draw(this.list, this.pools, (b) => (!fly || b.drunk || b.big ? 0 : smooth(0.4, 1.2, b.t)));
  }
  /** Down it comes */
  #splat(b) {
    b.gone = true; const p = this.cat.pos, near = b.pos.distanceTo(p) < 9 && deckAt(b.pos.y) === deckAt(p.y), y = this.level.physics.ground(b.pos.x, b.pos.z, b.pos.y + 0.02).y; if (near) { this.level.sound.splat(b.big ? 1 : 0.55); this.game.particles.burst(b.big ? 26 : 10, w.set(b.pos.x, y + 0.02, b.pos.z), () => ({ vx: rnd(-1.1, 1.1), vy: rnd(0.4, 1.7), vz: rnd(-1.1, 1.1), g: -9.8, life: rnd(0.25, 0.5), size: rnd(0.012, 0.03), r: 0.85, gr: 0.92, b: 0.95, a: 0.8 })); }
    if (Math.abs(y - this.sides[0].at.y + 0.24) < 0.02 && Math.hypot(b.pos.x - this.spout.x, b.pos.z - this.spout.z) < 0.5) return; /* into the sink */
    this.pools.push({ pos: new V(b.pos.x, y + 0.003, b.pos.z), r: b.big ? 0.26 : 0.13, k: 0, ph: rnd(0, 6), left: 26 }); if (this.pools.length > 13) this.pools.shift();
  }
}
