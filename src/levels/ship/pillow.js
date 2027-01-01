import * as THREE from 'three';
import { clamp, damp } from '../../core/util.js';
import { Toy } from '../toy.js';
import { DECK } from './plan.js';
import { place } from './furnish.js';
import PLAN from './cabins.json';

// An old pillow on the laundry cart, in the passage in front of the cabins. One of its seams is open. While the engines rest she bats it, feathers come out, and with the third one all of them. They hang in the passage like snow that has stopped, give way to her when she flies through, and come down slowly when the weight is back.
// When nobody is there somebody sweeps up, fills the pillow and puts it back.

const V = THREE.Vector3, Q = THREE.Quaternion, v = new V(), w = new V(), q = new Q(), q1 = new Q(), M = new THREE.Matrix4(), E = new THREE.Euler(), N = 220, Y = DECK.cabins.y, NEAR = 3.86, FAR = PLAN.wall[0] - 0.06, TOP = 2.35;
export const CARD = () => ({ id: 'pillow', name: 'An old pillow', hint: 'On the laundry cart in front of the cabins, to the left of the door to the shaft. Bat it while the engines rest', cap: 3, got: 0, again: true });
/** A pillow: a flat cushion with four corners that stand out a little, and a crease here and there */
function cushion() { const g = new THREE.SphereGeometry(1, 40, 28), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const e = 0.42, X = Math.sign(x) * Math.abs(x) ** e, Z = Math.sign(z) * Math.abs(z) ** e, m = Math.max(Math.abs(X), Math.abs(Z)), edge = 1 - Math.min(1, m) ** 5; p.setXYZ(i, X * 0.25, y * (0.075 * edge + 0.004) + Math.sin(X * 7 + Z * 3) * 0.004 * edge, Z * 0.175); } g.computeVertexNormals(); return g; }
/** A feather: a bent, narrow leaf with its quill */
function feather() { const g = new THREE.PlaneGeometry(1, 1, 2, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) + 0.5, x = p.getX(i) * 2, wide = 0.0078 * Math.sin(Math.PI * clamp(0.06 + t * 0.94)) ** 0.7 * (t < 0.12 ? 0.25 : 1); p.setXYZ(i, x * wide, (t - 0.5) * 0.072, (t - 0.5) ** 2 * 0.028 - Math.abs(x) * 0.0035); } g.computeVertexNormals(); return g; }

export class Pillow extends Toy {
  constructor(level) { super(level, 'pillow'); const k = place([-2, 5.5, -0.95], 'cabins', 0.94); this.at = new V(k.x, k.y, k.z); this.yaw = k.yaw + 0.3; this.hits = 0; this.out = 0; this.done = this.game.noted('cab_pillow'); this.t = 0; }
  join(group) {
    const cloth = new THREE.MeshStandardMaterial({ color: 0xb9c3cc, roughness: 0.95 }), m = new THREE.Mesh(cushion(), cloth); m.castShadow = true; m.userData.noWall = true; m.position.copy(this.at); m.rotation.set(0, this.yaw, 0.05); group.add(m); this.m = m; this.o = this.level.loose.add(m, { h: [0.24, 0.062, 0.165], foot: [110, 0.012], ways: [1], kind: 'pillow' }); this.o.r = 0.13; this.o.held = true;
    const f = (this.f = new THREE.InstancedMesh(feather(), new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 1, side: THREE.DoubleSide, emissive: 0x4a4842, emissiveIntensity: 0.6 }), N)); f.frustumCulled = false; f.userData.noWall = true; f.count = 0; f.name = 'feathers'; group.add(f); this.p = Array.from({ length: N }, () => ({ at: new V(), v: new V(), q: new Q(), w: new V(), s: 0.7 + Math.random() * 0.7, k: Math.random() * 99, down: false }));
  }
  #puff(n, hard) { const c = this.o.pos; for (let i = 0; i < n && this.out < N; i++) { const b = this.p[this.out++]; b.at.set(c.x + (Math.random() - 0.5) * 0.3, c.y + (Math.random() - 0.5) * 0.14, c.z + (Math.random() - 0.5) * 0.3); b.v.set(Math.random() - 0.5, Math.random() - 0.35, Math.random() - 0.5).normalize().multiplyScalar(hard * (0.25 + Math.random())); b.q.setFromEuler(E.set(Math.random() * 6, Math.random() * 6, Math.random() * 6)); b.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(3); b.down = false; } this.f.count = this.out; }
  #bats(p) {
    const D = this.level.drift, o = this.o, A = this.game.audio, fly = p.host === D.paddler; p.swat(); A.from(o.pos, () => { A.hiss({ f0: 420, f1: 240, t: 0.14, g: 0.13, q: 0.6 }); A.hiss({ f0: 2600, t: 0.10, g: 0.02, q: 0.8 }); }); o.held = false; this.level.loose.wake(o); v.copy(o.pos).sub(p.pos).setY(0).normalize();
    if (D.weight > 0.4) { o.v.copy(v).multiplyScalar(1.5).setY(0.9); o.w.set(v.z * 2, 0, -v.x * 2); this.#puff(Math.min(5, N - this.out), 0.5); return; }
    o.v.copy(v).multiplyScalar(0.5).setY(0.10); o.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(2.2); if (++this.hits < 3) { this.#puff(14, 0.5); return; } if (this.hits === 3) { this.#puff(N, 2.6); A.from(o.pos, () => A.hiss({ f0: 900, f1: 300, t: 0.4, g: 0.12, q: 0.4 })); if (!this.done) { this.done = true; this.game.note('cab_pillow'); this.earn(3, 'Feathers everywhere', o.pos.clone()); } }
  }
  /** Swept up, filled and put back, while nobody is looking */
  tidy() { if (!this.o || (!this.out && this.o.held)) return; this.out = this.hits = 0; this.f.count = 0; const o = this.o; o.held = true; o.still = true; o.v.set(0, 0, 0); o.w.set(0, 0, 0); o.pos.copy(this.at); o.mesh.rotation.set(0, this.yaw, 0.05); }
  target(p) { const D = this.level.drift, fly = p.host === D.paddler; if (!this.o || (p.host && !fly)) return null; const o = this.o, d = fly ? o.pos.distanceTo(D.paddler.c) : Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z); if (d > 1.35 || Math.abs(o.pos.y - p.pos.y - 0.3) > (fly ? 1.1 : 0.75)) return null; return { pos: o.pos, label: 'Bat the pillow', range: 1.4, weight: -0.2, act: () => this.#bats(p) }; }
  update(dt) {
    if (!this.f || !this.out) return; const L = this.level, D = L.drift, g = D.weight, p = this.cat, fly = p.host === D.paddler, cx = p.pos.x, cy = p.pos.y + 0.3, cz = p.pos.z, s = fly ? D.paddler.v : p.vel, t = (this.t += dt), fast = Math.min(3, s.length()); let busy = false;
    for (let i = 0; i < this.out; i++) {
      const b = this.p[i]; w.set(b.at.x - cx, b.at.y - cy, b.at.z - cz); const d = w.length(); if (b.down) { if (g < 0.5) { b.down = false; b.v.y = 0.05 + Math.random() * 0.15; } else if (d < 0.55 && fast > 1.2) { b.down = false; b.v.set(w.x, 0.5 + Math.random() * 0.5, w.z).multiplyScalar(0.9); } else continue; } busy = true;
      /* the air she pushes along */ if (d < 0.75 && fast > 0.2) { const k = (1 - d / 0.75) * dt * 5; b.v.addScaledVector(s, k * 0.35); b.v.addScaledVector(w, (k * fast * 0.5) / (d + 0.1)); b.w.x += k * 3; b.w.z -= k * 2; }
      b.v.multiplyScalar(Math.exp(-(0.55 + g * 1.7) * dt)); b.v.x += (Math.sin(t * 0.7 + b.k) * 0.03 + Math.sin(t * 2.6 + b.k * 3) * 0.55 * g) * dt; b.v.z += (Math.cos(t * 0.6 + b.k * 2) * 0.03 + Math.cos(t * 2.3 + b.k * 5) * 0.55 * g) * dt; b.v.y += (Math.sin(t * 0.5 + b.k * 4) * 0.02 - 1.25 * g) * dt; b.at.addScaledVector(b.v, dt);
      const r = Math.hypot(b.at.x, b.at.z), far = b.at.z > 0 && Math.abs(b.at.x) < 0.42 ? 11 : FAR; if (r > far || r < NEAR) { const to = r > far ? far : NEAR, nx = b.at.x / r, nz = b.at.z / r, o = b.v.x * nx + b.v.z * nz; b.at.x = nx * to; b.at.z = nz * to; if (o > 0 === r > far) { b.v.x -= nx * o * 1.2; b.v.z -= nz * o * 1.2; } } if (b.at.y > Y + TOP) { b.at.y = Y + TOP; b.v.y *= -0.3; }
      if (b.at.y < Y + 0.006) { b.at.y = Y + 0.006; if (g > 0.5) { b.down = true; b.v.set(0, 0, 0); q1.setFromEuler(E.set(-Math.PI / 2, 0, b.k)); b.q.copy(q1); } else b.v.y = Math.abs(b.v.y) * 0.3; }
      b.w.multiplyScalar(Math.exp(-0.5 * dt)); const l = b.w.length() + 0.15; if (!b.down) { b.q.premultiply(q.setFromAxisAngle(v.copy(b.w).addScalar(0.01).normalize(), l * dt)); if (g > 0.3) { q1.setFromEuler(E.set(-Math.PI / 2 + Math.sin(t * 2.6 + b.k * 3) * 0.6, 0, b.k + Math.sin(t * 1.3 + b.k) * 0.8)); b.q.slerp(q1, 1 - Math.exp(-2.5 * g * dt)); } } M.compose(b.at, b.q, v.setScalar(b.s)); this.f.setMatrixAt(i, M);
    } if (busy) this.f.instanceMatrix.needsUpdate = true;
  }
  markers() { return this.done || !this.o ? [] : [this.level.lead(this.o.pos.clone(), 'The pillow on the laundry cart')]; }
}
