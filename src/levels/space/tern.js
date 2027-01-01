import * as THREE from 'three';
import { clamp, damp, smooth } from '../../core/util.js';

// Tern 2: the small boat that goes outside, as one sees her from the pilot's seat and from behind, and her two arms. Her nose looks along +z, her middle is the middle of the boat.

const V = THREE.Vector3, Q = THREE.Quaternion, Y = new V(0, 1, 0), v = new V(), w = new V(), x = new V(), q = new Q();
/** Where the pilot sits, where one looks from, where the beam comes out, and where a thing is held */
export const SEAT = new V(0, -0.82, 1.12), EYE = new V(0, 0.42, -0.42), OUT = new V(0, 1.55, -7.4), LAMP = new V(0, -0.72, 2.45), HOLD = new V(0, -0.30, 4.25);
const UP = 1.32, LOW = 1.28, HAND = 0.34;

/** One arm: shoulder, elbow, wrist, three fingers. It is told where its hand should be, and works out the rest itself */
class Arm {
  constructor(side, make) {
    this.side = side; this.group = new THREE.Group(); this.root = new V(side * 0.98, -0.52, 1.95); this.at = new V(side * 0.95, -0.95, 3.0); this.to = this.at.clone(); this.grip = 0; this.open = 0.4; this.aim = new V(0, 0, 1); this.look = this.aim.clone(); this.sw = 0;
    this.a = make('upper'); this.b = make('lower'); this.h = make('hand'); this.f = [0, 1, 2].map((i) => { const k = new THREE.Group(), e = make('tip'); k.add(make('finger'), e); e.position.y = 0.17; k.e = e; k.position.set(Math.sin((i * Math.PI * 2) / 3) * 0.055, 0.11, Math.cos((i * Math.PI * 2) / 3) * 0.055); k.rotation.order = 'YXZ'; k.rotation.y = (i * Math.PI * 2) / 3; this.h.add(k); return k; }); this.group.add(this.a, this.b, this.h);
  }
  static #along(o, from, to) { o.position.copy(from); v.copy(to).sub(from).normalize(); o.quaternion.setFromUnitVectors(Y, v); }
  update(dt) {
    const k = this.quick || 7; this.at.x = damp(this.at.x, this.to.x, k, dt); this.at.y = damp(this.at.y, this.to.y, k, dt); this.at.z = damp(this.at.z, this.to.z, k, dt); this.look.lerp(this.aim, 1 - Math.exp(-6 * dt)).normalize(); this.grip = damp(this.grip, this.open, 9, dt);
    // Two bars and a point: the elbow goes out and down, like that of somebody rowing
    const hand = w.copy(this.at).addScaledVector(this.look, -HAND), d = v.copy(hand).sub(this.root), l = clamp(d.length(), 0.35, UP + LOW - 0.02); d.normalize(); hand.copy(this.root).addScaledVector(d, l); const c = (UP * UP + l * l - LOW * LOW) / (2 * l), h = Math.sqrt(Math.max(0, UP * UP - c * c)); (this.high ? x.set(this.side * 0.75, 0.8, -0.1) /* on the ground they are bent upwards, like the legs of a grasshopper */ : x.set(this.side * 0.9, -0.55, -0.35)).addScaledVector(d, -x.dot(d)); x.addScaledVector(d, -x.dot(d)).normalize(); const elbow = new V().copy(this.root).addScaledVector(d, c).addScaledVector(x, h);
    const end = hand.clone(); Arm.#along(this.a, this.root, elbow); Arm.#along(this.b, elbow, end); this.h.position.copy(end); this.h.quaternion.setFromUnitVectors(Y, this.look); for (const f of this.f) { f.rotation.x = 0.12 + this.grip * 0.75; f.e.rotation.x = -0.2 - this.grip * 0.35; }
  }
}

export class Tern {
  constructor(level) {
    const { make } = level, g = (this.group = new THREE.Group()); this.level = level; g.rotation.order = 'YXZ'; this.lamps = { value: 1 }; this.glow = { value: 0.05 };
    this.inside = make('tern', { key: 'cabin', both: true, lit: this.lamps, glow: this.glow }); this.outside = make('boat'); g.add(this.inside, this.outside); this.arms = [-1, 1].map((s) => new Arm(s, make)); for (const a of this.arms) g.add(a.group); level.scene.add(g); this.t = 0;
    // Two small lamps in the cabin, so that one sees who is flying, and the headlight under the nose
    this.warm = new THREE.PointLight(new THREE.Color(1, 0.74, 0.46), 0.9, 3.4, 1.6); this.warm.position.set(0, 0.55, 0.3); this.head = new THREE.SpotLight(new THREE.Color(1, 0.93, 0.82), 9, 60, 0.62, 0.9, 1); this.head.position.copy(LAMP); this.head.target.position.set(0, -0.6, 12); g.add(this.warm, this.head, this.head.target);
  }
  /** The lamp under the nose: on or off */
  set shine(on) { this.head.intensity = on ? 9 : 0; }
  /** From the boat into the world, and back */
  world(p, out = new V()) { return out.copy(p).applyQuaternion(this.group.quaternion).add(this.group.position); }
  local(p, out = new V()) { return out.copy(p).sub(this.group.position).applyQuaternion(q.copy(this.group.quaternion).invert()); }
  /** Reach out for a place in the world with one arm or both. `r`: how wide the thing is */
  reach(at, r, open = 0.15) { const p = this.local(at, new V()); for (const a of this.arms) { a.to.set(p.x + a.side * r * 0.82, p.y - r * 0.12, p.z - r * 0.15); a.aim.set(-a.side * 0.62, 0.04, 0.78).normalize(); a.open = open; a.quick = 7; a.busy = 0.2; } }
  /** One paw, from the side: out, across, and back */
  swat(side, at) { const a = this.arms[side > 0 ? 1 : 0]; if (a.sw > 0) return false; a.sw = 0.62; a.hit = this.local(at, new V()); return true; }
  update(dt, move) {
    this.t += dt; for (const a of this.arms) {
      if (a.sw > 0) { a.sw -= dt; const t = 1 - a.sw / 0.62, h = a.hit, s = a.side, back = smooth(0, 0.3, t), on = smooth(0.3, 0.52, t), home = smooth(0.62, 1, t); a.to.set(h.x + s * (0.75 * back - 1.25 * on) * (1 - home) + s * 0.6 * home, h.y + 0.25 * back * (1 - on), h.z - 0.35 * back + 0.35 * on); a.aim.set(-s * (0.3 + 0.5 * on), -0.1, 0.8).normalize(); a.open = 0.7; a.quick = 16; a.busy = 0; }
      else if ((a.busy = (a.busy || 0) - dt) <= 0) { const s = Math.sin(this.t * 0.9 + a.side) * 0.03; a.to.set(a.side * 1.02 - (move?.x || 0) * 0.05, -0.92 + s - (move?.y || 0) * 0.05, 3.05 - (move?.z || 0) * 0.08); a.aim.set(-a.side * 0.12, -0.06, 1).normalize(); a.open = 0.45; a.quick = 5; if (a.high) { a.to.set(a.side * 1.12, -0.78 + s * 0.3, 3.0); a.aim.set(-a.side * 0.1, -0.12, 1).normalize(); } }
      a.update(dt); }
  }
}
