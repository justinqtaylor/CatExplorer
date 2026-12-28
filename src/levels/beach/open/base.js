import * as THREE from 'three';
import { clamp, damp, dampAngle, noise2, rng, smooth, wrapAngle } from '../../../core/util.js';
import { Spot, V, flat, rnd } from '../isle/base.js';
import { shallow } from '../wild.js';

// What the things out in the open have in common: the empty country between the town, the airport and the two ends of the island. Each of them is about something that really lives or lies there.

export * from '../isle/base.js';
export const toward = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);

/** A thing in the open. It wakes up when she is nearer than `near`, and what it needs for that is only made then, see wake(). */
export class Wild extends Spot {
  constructor(level, id, x, z, near = 150) { super(level, id, x, z); this.near = near; this.on = false; this.still = 0; }
  wake() {} sleep() {} live() {}
  /** Behind the loading screen, see ahead.js: made at once, so that nobody waits for it in the middle of a run. It is only part of the scene where it can be seen. */
  ahead() {
    const L = this.level, S = L.scene, n = S.children.length, f = L.fades.length; this.made = true; this.make?.(); this.sleep(); this.own = S.children.slice(n); for (const o of this.own) o.userData.noWall = true; this.reach = Math.max(this.near + 30, ...L.fades.slice(f).map((k) => k.to + k.r));
  }
  #part(d) { const S = this.level.scene, out = d > this.reach + (this.apart ? 0 : 20); if (out === !!this.apart) return; if (out) { this.own = this.own.filter((o) => o.parent === S); S.remove(...this.own); } else S.add(...this.own); this.apart = out; }
  /** She stands, sits or crouches somewhere without a move: for how long already. */
  update(dt) {
    this.rest -= dt; const d = this.far, p = this.cat; if (this.own?.length && this.level.shown && !this.level.air?.up) this.#part(d); if (d > this.near + (this.on ? 25 : 0)) { if (this.on) { this.on = false; this.sleep(); } return; }
    if (!this.on) { this.on = true; if (!this.made) { this.made = true; this.make?.(); } this.wake(); } this.still = !p.host && p.grounded && p.speed < 0.25 && !p.lunging && p.swatT <= 0 ? this.still + dt : 0; this.live(Math.min(dt, 0.05), d);
  }
  floor(x, z) { return this.level.heightAt(x, z); }
  /** No hoof on the eggs: a foal goes round what lies at `o`. */
  spare(o, r) { for (const a of this.level.town?.folk?.foals?.list || []) { const x = a.pos.x - o.x, z = a.pos.z - o.z, d = Math.hypot(x, z); if (d > r || d < 1e-3) continue; const h = Math.sin(a.yaw) * z - Math.cos(a.yaw) * x, w = Math.atan2(x, z) + (a.v > 0.4 && Math.sin(a.yaw) * x + Math.cos(a.yaw) * z < 0 ? (h > 0 ? -1 : 1) * 0.14 : 0); a.pos.x = o.x + Math.sin(w) * r; a.pos.z = o.z + Math.cos(w) * r; } }
  /** How well something at `o` can be heard: 1 beside her, 0 at r metres. */
  ear(o, r = 60) { return clamp(1.1 - this.cat.pos.distanceTo(o) / r); }
}

/** A thing that flies toward a place: it turns, leans into the turn, and speeds up or slows down gently. b: { pos, v, yaw, bank, nose, group }. Returns how far it still is. */
export function fly(b, to, speed, dt, { k = 1.8, level = false, stop = 0.6 } = {}) {
  const dx = to.x - b.pos.x, dy = to.y - b.pos.y, dz = to.z - b.pos.z, l = Math.hypot(dx, dy, dz) || 1, s = Math.min(speed, l * 1.7 + stop); b.v.x = damp(b.v.x, (dx / l) * s, k, dt); b.v.y = damp(b.v.y, (dy / l) * s, k, dt); b.v.z = damp(b.v.z, (dz / l) * s, k, dt); b.pos.addScaledVector(b.v, dt);
  const f = Math.hypot(b.v.x, b.v.z); if (f > 0.3) { const w = Math.atan2(b.v.x, b.v.z), turn = wrapAngle(w - b.yaw); b.yaw = dampAngle(b.yaw, w, 5, dt); b.bank = damp(b.bank || 0, clamp(-turn * 1.5, -0.8, 0.8), 4, dt); } b.nose = damp(b.nose || 0, level ? 0 : clamp(-Math.atan2(b.v.y, Math.max(f, 1)) * 0.8, -0.7, 1.2), 5, dt);
  b.group.position.copy(b.pos); b.group.rotation.set(b.nose, b.yaw, b.bank || 0, 'YXZ'); return l;
}
/** A bird from entities/, with what fly() needs. The bird itself has names like v and fly of its own, so it stays in `model`. */
export const bird = (m, pos) => ({ model: m, group: m.group, pos: pos ? pos.clone() : new V(), v: new V(), yaw: rnd(-3, 3), bank: 0, nose: 0, update: (dt, s) => m.update(dt, s), detail: (d) => m.detail(d), pose: (dt, s) => m.pose(dt, s) });

/** Trodden or scratched ground: a sheet that lies on the land, thin toward its edge. paint(r 0..1, a, x, z) gives [r, g, b, alpha]. */
export function patch(level, x, z, R, paint, { rings = 14, around = 40, squash = 1, yaw = 0, lift = 0.014 } = {}) {
  const P = [], C = [], ix = [], c = Math.cos(yaw), s = Math.sin(yaw); for (let i = 0; i <= rings; i++) for (let j = 0; j <= around; j++) { const r = i / rings, a = (j / around) * Math.PI * 2, u = Math.sin(a) * r * R, w = Math.cos(a) * r * R * squash, X = x + u * c + w * s, Z = z - u * s + w * c; P.push(X, level.heightAt(X, Z) + lift, Z); C.push(...paint(r * (1 + (noise2(X * 0.9, Z * 0.9) - 0.5) * 0.35), a, X, Z)); if (i && j) { const q = i * (around + 1) + j, o = q - around - 1; ix.push(o - 1, q - 1, q, o - 1, q, o); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, (patch.mat ||= new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))); m.receiveShadow = true; m.renderOrder = 1; level.scene.add(m); level.fade(m, 0, 150); return m;
}
/** An egg the color of sand, with dark spots and scribbles on it. */
export function eggGeo(seed) {
  const g = new THREE.SphereGeometry(1, 28, 20), P = g.attributes.position, C = [], R = rng(seed), spots = Array.from({ length: 34 }, () => { const u = R.range(-1, 1), a = R() * 6.28, q = Math.sqrt(1 - u * u); return [q * Math.cos(a), u, q * Math.sin(a), R.range(0.04, 0.17) * (u > 0.2 ? 1.2 : 0.8)]; }); for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); let d = 0; for (const [a, b, c, r] of spots) d = Math.max(d, smooth(r, r * 0.55, Math.hypot(x - a, y - b, z - c))); C.push(0.66 - 0.56 * d, 0.57 - 0.50 * d, 0.41 - 0.36 * d); P.setXYZ(i, x * 0.0125 * (1 - 0.16 * y), y * 0.0170, z * 0.0125 * (1 - 0.16 * y)); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}
/** The mouth of a burrow: dark in the middle, and lying on the slope of the ground. */
export function hole(level, x, z, r = 0.09) {
  if (!hole.geo) { const g = (hole.geo = new THREE.CircleGeometry(1, 28, 0, Math.PI * 2).rotateX(-Math.PI / 2)), P = [], C = [], ix = [], R = [[0, 1], [0.55, 1], [0.8, 0.8], [1, 0]]; R.forEach(([q, a], i) => { for (let j = 0; j <= 28; j++) { const w = (j / 28) * Math.PI * 2, k = 1 + 0.10 * Math.sin(w * 3 + 1) + 0.06 * Math.sin(w * 5); P.push(Math.sin(w) * q * k, 0, Math.cos(w) * q * k); C.push(0.035, 0.026, 0.018, a); if (i && j) { const c = i * 29 + j, o = c - 29; ix.push(o - 1, c - 1, c, o - 1, c, o); } } }); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(ix); hole.mat = shallow(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); }
  const H = level.heightAt, e = 0.12, m = new THREE.Mesh(hole.geo, hole.mat); m.position.set(x, H(x, z) + 0.012, z); m.quaternion.setFromUnitVectors(new V(0, 1, 0), new V(H(x - e, z) - H(x + e, z), 2 * e, H(x, z - e) - H(x, z + e)).normalize()); m.scale.set(r * 1.1, 1, r); m.renderOrder = 2; level.scene.add(m); level.fade(m, 0, 50); return m;
}
export { flat };
