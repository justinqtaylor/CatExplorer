import * as THREE from 'three';
import { clamp, damp, smooth, wrapAngle } from '../../../core/util.js';
import { Motor } from '../plane.js';
import { Wake } from './wake.js';

// The dive boat under way: out from the dock round the end of the breakwater to the reef off the town, and back again. The white water it makes is in wake.js.

const V = THREE.Vector3, TOP = 9.5, HARBOR = 4.2, v = new V(), at = new V();
const line = (l) => { const c = new THREE.CatmullRomCurve3(l.map(([x, z]) => new V(x, 0, z)), false, 'centripetal'); c.arcLengthDivisions = 400; c.long = c.getLength(); return c; };
/** The way out begins where the boat lies (see DiveBoat.moor). The way back ends in open water in front of the dock: there the picture goes dark, and it lies in its place again. */
export const OUT = line([[-52.91, -48.7], [-52.91, -64], [-52.2, -86], [-45, -120], [-25, -153], [11, -180], [54, -197], [92, -203]]), BACK = line([[92, -203], [110, -203], [123, -193], [119, -175], [96, -161], [56, -148], [14, -131], [-20, -113], [-42, -96]]);

export class Ride {
  constructor(level, boat) { this.level = level; this.game = level.game; this.boat = boat; this.v = 0; this.s = 0; this.way = null; this.turn = 0; this.wake = new Wake(level); this.motor = new Motor(this.game, { fire: 72, cyl: 6, body: 58, knock: 0.22 }); }
  start(way) { this.way = way; this.s = 0; this.v = 0; this.wake.clear(); }
  /** How far along it is, 0 to 1. */
  get far() { return this.way ? this.s / this.way.long : 1; }
  /** One step on. True as long as it is under way. */
  step(dt) {
    const B = this.boat, W = this.way; if (!W) return false; const left = W.long - this.s, top = Math.min(W === OUT && this.s < 24 ? HARBOR : TOP, Math.sqrt(2 * 1.5 * Math.max(0, left)) + 0.12); this.v += clamp(top - this.v, -1.9 * dt, 1.5 * dt); this.s = Math.min(W.long, this.s + this.v * dt); const u = this.s / W.long;
    W.getPointAt(u, at); W.getTangentAt(Math.min(1, u + 2 / W.long), v); const want = wrapAngle(Math.atan2(v.x, v.z) - B.yaw), d = want * (1 - Math.exp(-2.2 * dt)); this.turn = damp(this.turn, d / Math.max(dt, 1e-3), 4, dt); B.place(at.x, at.z, B.yaw + d);
    const k = this.v / TOP, t = this.level.time; B.trim = -0.034 * smooth(0.25, 0.8, k) + 0.013 * k * Math.sin(t * 1.9) + 0.006 * k * Math.sin(t * 3.1); B.heel = clamp(-this.turn * k * 0.32, -0.09, 0.09) + 0.008 * k * Math.sin(t * 1.4); if (left > 0.3) return true; this.halt(); return false;
  }
  halt() { this.way = null; this.v = 0; this.turn = 0; this.boat.trim = this.boat.heel = 0; }
  /** on: the engine is running */
  update(dt, on) {
    const B = this.boat, G = this.game, d = Math.max(3, Math.hypot(G.camera.position.x - B.x, G.camera.position.z - B.z)), k = this.v / TOP; this.rev = damp(this.rev ?? 0.3, 0.30 + 0.62 * k, 1.6, dt); this.motor.set(dt, this.rev, on ? (0.055 + 0.06 * k) * smooth(90, 8, d) : 0, 260 + 420 * k, 0); this.wake.update(dt, B, this.v);
    if (k > 0.15 && (this.h = (this.h || 0) - dt) < 0) { this.h = 0.11; G.audio.hiss({ f0: 700 + Math.random() * 500, f1: 420, t: 0.3, g: 0.028 * k * (0.7 + Math.random() * 0.6), q: 0.5 }); }
  }
  stop() { this.halt(); this.wake.clear(); this.motor.stop(); }
}
