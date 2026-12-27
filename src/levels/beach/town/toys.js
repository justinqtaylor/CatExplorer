import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth, wrapAngle } from '../../../core/util.js';
import { Toy } from '../../toy.js';

const V = THREE.Vector3, tmp = new V(), tmp2 = new V();

/** The rope under the church tower. Jump at it, hang on, and her weight does the rest. */
export class BellRope extends Toy {
  exit = 'Let go';
  constructor(level, church, heard) {
    super(level, 'bell'); this.bell = church.bell; this.top = church.ropeTop; this.y = church.ropeY; this.heard = heard; this.a = 0; this.w = 0; this.pull = 0; this.rung = 0; const m = new THREE.MeshStandardMaterial({ color: 0xb59a6e, roughness: 1 }); this.rope = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 1, 7).translate(0, -0.5, 0), m); const g = (this.knot = new THREE.Group()), a = new THREE.Mesh(new THREE.SphereGeometry(0.047, 12, 9), m), b = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.042, 0.2, 9), m); a.position.y = 0.04; b.position.y = -0.09; g.add(a, b); for (const o of [this.rope, a, b]) o.castShadow = o.receiveShadow = true; level.scene.add(this.rope, g); this.end = new V(this.top.x, this.y, this.top.z); this.#hang(0);
  }
  #hang(dt) { const s = Math.sin(this.level.time * 0.9) * 0.02 * (this.on ? 0 : 1), dy = -Math.sin(this.a) * 0.62; this.end.set(this.top.x + s, this.y + dy - this.pull * 0.1, this.top.z + s * 0.6); this.rope.position.set(this.top.x, this.top.y + dy, this.top.z); this.rope.lookAt(this.end); this.rope.rotateX(-Math.PI / 2); this.rope.scale.y = this.rope.position.distanceTo(this.end); this.knot.position.copy(this.end); }
  markers() { return [{ pos: this.end, label: 'Bell rope' }]; }
  target(p) { const d = Math.hypot(p.pos.x - this.end.x, p.pos.z - this.end.z); return d < 1.7 && p.pos.y > this.y - 1.5 && p.pos.y < this.y + 0.5 ? { pos: this.end.clone(), label: 'Ring the bell', range: 1.7, weight: -0.2, act: () => { this.from = p.pos.clone(); this.t = 0; this.n = 0; p.attach(this); this.game.audio.jump(); } } : null; }
  #ring(k) {
    const A = this.game.audio, d = this.cat.pos.distanceTo(this.bell.position), g = clamp(16 / (d + 8)) * k; for (const [m, a, t] of [[0.5, 0.55, 4.2], [1, 1, 3.2], [1.19, 0.5, 2.4], [1.5, 0.35, 1.9], [2, 0.6, 1.6], [2.67, 0.28, 0.9], [3.02, 0.2, 0.7], [4.2, 0.13, 0.4]]) A.tone({ f: 392 * m, f1: 391 * m, t, g: 0.085 * a * g, wet: 1, a: 0.003 }); A.hiss({ f0: 2600, t: 0.03, g: 0.08 * g }); this.heard(this.bell.position);
    if (this.cat.host === this) { const first = !this.rung++; this.earn(first ? 4 : 2, ['Ding', 'Dong'][this.n++ % 2], this.end); }
  }
  control(dt, p, input) {
    this.t += dt; const u = smooth(0, 0.3, this.t); this.on = u >= 1; tmp.set(this.end.x - Math.sin(p.yaw) * 0.12, this.end.y - 0.92, this.end.z - Math.cos(p.yaw) * 0.12); p.pos.lerpVectors(this.from, tmp, u); if (this.t < 0.3) p.yaw = dampAngle(p.yaw, Math.atan2(this.end.x - this.from.x, this.end.z - this.from.z), 12, dt); p.pose = u < 1 ? 'rise' : 'hang'; p.happy = 1; if (this.on) this.game.hud.hint('Press Space to let go', 0.4);
    // Three good pulls, each one as the rope comes up again
    if (this.on && this.w > -0.2 && this.a < 0.12 && this.t < 5.4) this.w += dt * 9; if (this.t > 6.4 || (this.t > 0.6 && input.hit('jump'))) { p.vel.set(-Math.sin(p.yaw) * 1.2, 1.2, -Math.cos(p.yaw) * 1.2); return false; } return true;
  }
  released() { this.on = false; }
  update(dt) { this.pull = damp(this.pull, this.on ? 1 : 0, 8, dt); const before = this.w, moving = Math.abs(this.a) > 0.002 || Math.abs(this.w) > 0.01; if (moving || this.on) { this.w += (-this.a * 11 - this.w * (this.on ? 0.35 : 0.55)) * dt; this.a = clamp(this.a + this.w * dt, -0.62, 0.62); this.bell.rotation.x = this.a; if (before * this.w < 0 && Math.abs(this.a) > 0.2) this.#ring(clamp(Math.abs(this.a) * 2.2)); } this.#hang(dt); }
}

/** Three hundred years of work in one white heap: jump into it, or slide down. */
export class SaltHeap extends Toy {
  exit = 'Hop off';
  constructor(level, house) { super(level, 'salt'); this.house = house; this.air = 0; this.rest = 0; }
  markers() { return [{ pos: this.house.top, label: 'Salt' }]; }
  target(p) { const h = this.house; return !this.rest && p.grounded && p.surface?.foot === 'salt' && p.pos.y > h.top.y - 0.75 ? { pos: tmp.copy(p.pos).setY(p.pos.y + 0.3).clone(), label: 'Slide down the salt', range: 1.5, weight: 0.1, act: () => { this.t = 0; this.v = 1.2; this.fall = 0; this.way = this.#down(p); p.attach(this); this.game.audio.jump(); } } : null; }
  #slope(x, z) { const f = this.house.heap, e = 0.12; return [(f(x + e, z) - f(x - e, z)) / (2 * e), (f(x, z + e) - f(x, z - e)) / (2 * e)]; }
  /** The best way down from here; the way the cat looks counts a little. */
  #down(p) { const f = this.house.heap, y = f(p.pos.x, p.pos.z); let best = -9, way = p.yaw; for (let k = 0; k < 16; k++) { const a = p.yaw + k * Math.PI / 8, x = p.pos.x + Math.sin(a) * 2, z = p.pos.z + Math.cos(a) * 2, v = (x < this.house.room.x0 + 0.4 || x > this.house.room.x1 - 0.4 || z < this.house.room.z0 + 0.4 ? -2 : y - f(x, z)) + 0.35 * Math.cos(a - p.yaw); if (v > best) { best = v; way = a; } } return way; }
  #puff(pos, n) { this.game.particles.burst(n, pos, () => ({ x: pos.x + (Math.random() - 0.5) * 0.4, y: pos.y + 0.05, z: pos.z + (Math.random() - 0.5) * 0.4, vx: (Math.random() - 0.5) * 1.8, vy: 0.4 + Math.random() * 1.3, vz: (Math.random() - 0.5) * 1.8, g: -4, drag: 1.6, life: 0.4 + Math.random() * 0.4, size: 0.03 + Math.random() * 0.05, r: 0.95, gr: 0.95, b: 0.93, a: 0.8 })); }
  control(dt, p, input, mv) {
    this.t += dt; const [gx, gz] = this.#slope(p.pos.x, p.pos.z), s = Math.hypot(gx, gz); let want = s > 0.2 ? Math.atan2(-gx, -gz) : this.way; if (this.t < 0.7) want = this.way; if (mv.mag > 0.2) want += clamp(wrapAngle(Math.atan2(mv.x, mv.z) - want), -0.7, 0.7); p.yaw = dampAngle(p.yaw, want, 7, dt); this.v = damp(this.v, 1.0 + s * 5.5, 2.2, dt); const y0 = p.pos.y; p.pos.x += Math.sin(p.yaw) * this.v * dt; p.pos.z += Math.cos(p.yaw) * this.v * dt; const wall = this.level.physics.resolve(p.pos, 0.2, 0.5, 0.32); p.pos.y = this.level.physics.ground(p.pos.x, p.pos.z, p.pos.y + 0.32).y; this.fall += Math.max(0, y0 - p.pos.y); p.pose = 'belly'; p.happy = 1;
    if ((this.dust = (this.dust || 0) - dt) < 0) { this.dust = 0.05; this.#puff(p.pos, 3); this.game.audio.hiss({ f0: 3200, f1: 2200, t: 0.12, g: 0.05, q: 0.7 }); } if (input.hit('jump') || this.t > 4 || (this.t > 0.5 && ((s < 0.1 && (this.fall > 0.5 || this.t > 2)) || wall))) { if (this.fall > 0.7) this.earn(4, 'Down the salt', p.pos); this.rest = 0.6; p.vel.set(Math.sin(p.yaw) * this.v * 0.6, input.hit('jump') ? 5 : 0.6, Math.cos(p.yaw) * this.v * 0.6); return false; } return true;
  }
  update(dt) { const p = this.cat; this.rest = Math.max(0, this.rest - dt); if (p.host) { this.air = 0; return; } if (!p.grounded) { this.high = this.air ? Math.max(this.high, p.pos.y) : p.pos.y; this.air += dt; } else { if (this.air > 0.25 && p.surface?.foot === 'salt' && this.high - p.pos.y > 0.55 && !this.soft) { this.soft = 1.2; this.#puff(p.pos, 22); this.game.audio.hiss({ f0: 2600, f1: 1300, t: 0.35, g: 0.16, q: 0.6 }); this.earn(2, 'Into the salt', p.pos); } this.air = 0; } this.soft = Math.max(0, (this.soft || 0) - dt); }
}

/** High places with a view. Being there is enough. places: [{ pos, r, text }] */
export class Lookout extends Toy {
  constructor(level, places) { super(level, 'high'); this.places = places; }
  markers() { return this.places.filter((k) => !k.done).map((k) => ({ pos: k.pos, label: 'A high place' })); }
  update(dt) { const p = this.cat; if (p.host || !p.grounded || this.game.state !== 'play') return; for (const k of this.places) if (!k.done && Math.abs(p.pos.y - k.pos.y) < 0.7 && Math.hypot(p.pos.x - k.pos.x, p.pos.z - k.pos.z) < k.r) { k.t = (k.t || 0) + dt; if (k.t > 0.7) { k.done = true; this.earn(5, k.text, tmp2.copy(p.pos).setY(p.pos.y + 0.4)); this.game.particles.sparkle(tmp2, 10, [2.2, 2.0, 1.4], 0.5); } } else k.t = 0; }
}
