import * as THREE from 'three';
import { clamp, smooth } from '../../core/util.js';
import { deckAt, where } from './plan.js';

const V3 = THREE.Vector3, v = new V3(), w = new V3(), q = new THREE.Quaternion(), r = new THREE.Quaternion(), UP = new V3(0, 1, 0), AXES = [new V3(1, 0, 0), new V3(0, 1, 0), new V3(0, 0, 1)];

/**
 * Everything that is not tied down. For bumping into things each one is a ball, and when it comes to rest it lies on one of its sides.
 * While nothing has any weight they rise, turn and drift, and afterwards they stay where they land.
 */
export class Loose {
  constructor(level) { this.level = level; this.list = []; }
  /** `mesh` stands with its middle at its position. `h`: half its measures. `round`: rolls instead of lying down on a side. `foot`: the sound of it, as [Hz, how loud] */
  add(mesh, { h, round = false, foot = [900, 0.05], ways = [0, 1, 2], kind }) { const o = { mesh, pos: mesh.position, h, r: Math.min(0.2, (h[0] + h[1] + h[2]) / 3), v: new V3(), w: new V3(), still: true, round, foot, ways, kind, home: mesh.position.clone(), lay: mesh.quaternion.clone(), calm: 0, near: true }; mesh.matrixAutoUpdate = true; this.list.push(o); return o; }
  /** The engines have stopped: off they go, each in its own time */
  lift() { for (const o of this.list) { if (o.held) continue; o.still = false; o.calm = 0; o.v.set((Math.random() - 0.5) * 0.12, 0.06 + Math.random() * 0.22, (Math.random() - 0.5) * 0.12); o.w.set((Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.7); } }
  wake(o) { o.still = false; o.calm = 0; }
  /** While she is on another deck, somebody puts everything back where it belongs. A chess piece or a tomato belongs to a story and stays where it is */
  #tidy() { const cat = this.level.cat, y = deckAt(cat.pos.y), cam = deckAt(this.level.game.camera.position.y); for (const o of this.list) { if (o.held || !o.kind || o.kind === 'tomato' || !o.still) continue; const k = deckAt(o.home.y); if (k === y || k === cam || deckAt(o.pos.y) === y || deckAt(o.pos.y) === cam || o.pos.distanceToSquared(o.home) < 0.01) continue; o.pos.copy(o.home); o.mesh.quaternion.copy(o.lay); o.v.set(0, 0, 0); o.w.set(0, 0, 0); if (o.edge) o.held = o.mat = true; /* only those have a mat */ } }
  /** The three nearest to her throw a soft shadow */
  shade(bodies, p) { const near = [null, null, null], far = [9, 9, 9]; for (const o of this.list) { if (o.held) continue; const d = o.pos.distanceToSquared(p); for (let i = 0; i < 3; i++) if (d < far[i]) { near.splice(i, 0, o); far.splice(i, 0, d); near.length = far.length = 3; break; } } for (const o of near) if (o) bodies.add(o.pos.x, o.pos.y, o.pos.z, o.r * 0.9); }
  update(dt, g) {
    if (g > 0.95 && (this.neat = (this.neat || 0) + dt) > 4) { this.neat = 0; this.#tidy(); }
    if (g < 0.1 !== !!this.up) { this.up = g < 0.1; if (this.up) this.lift(); }
    const { list, level } = this, p = level.cat, float = level.drift.paddler, fly = p.host === float, c = v.copy(p.pos).setY(p.pos.y + (fly ? 0.3 : 0.24)), cx = c.x, cy = c.y, cz = c.z, s = fly ? float.v : p.vel, R = fly ? 0.27 : 0.2;
    for (const o of list) {
      if (o.held) continue; const d = Math.hypot(o.pos.x - cx, (o.pos.y - cy) * (fly ? 1 : 0.8), o.pos.z - cz), D = R + o.r; if (d < D && (fly || !p.grounded || s.lengthSq() > 0.1)) { this.wake(o); w.set(o.pos.x - cx, fly ? o.pos.y - cy : 0, o.pos.z - cz).normalize(); const k = s.dot(w) * (fly ? 1 : 0.9) - o.v.dot(w) + 0.05; if (k > 0) { o.v.addScaledVector(w, k); o.w.x += (Math.random() - 0.5) * k * 2.4; o.w.z += (Math.random() - 0.5) * k * 2.4; if (k > 0.6 && !o.hush) this.#clink(o, k * 0.5); } o.pos.addScaledVector(w, Math.min(D - d, 0.05)); }
      if (g < 0.5 && !o.still && o.r > 0.03) this.#aside(o, cx, cy, cz, dt); if (!o.still) this.#move(o, dt, g);
    }
    if (g < 0.5) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const A = list[i], B = list[j]; if (A.held || B.held) continue; w.copy(A.pos).sub(B.pos); const l = w.length(), D = A.r + B.r; if (l > D || l < 1e-5) continue; w.divideScalar(l); A.pos.addScaledVector(w, (D - l) / 2); B.pos.addScaledVector(w, (l - D) / 2); const k = A.v.dot(w) - B.v.dot(w); if (k < 0) { A.v.addScaledVector(w, -k * 0.85); B.v.addScaledVector(w, k * 0.85); if (k < -0.35) this.#clink(A, -k * 0.4); } }
  }
  /** Nothing that floats stays between her and the eye that looks at her: it is moved aside, gently */
  #aside(o, x, y, z, dt) {
    const e = this.level.game.camera.position, a = x - e.x, b = y - e.y, c = z - e.z, l = a * a + b * b + c * c, u = ((o.pos.x - e.x) * a + (o.pos.y - e.y) * b + (o.pos.z - e.z) * c) / (l || 1); if (u < -0.05 || u > 0.8 || l > 36) return;
    w.set(o.pos.x - e.x - a * u, o.pos.y - e.y - b * u, o.pos.z - e.z - c * u); const d = w.length(), D = 0.34 + o.r; if (d >= D) return; if (d < 0.02) w.set(-c, 0.3, a); w.normalize(); const s = o.v.dot(w), k = (1 - d / D) * 1.6 + 0.12 - s; if (k > 0) o.v.addScaledVector(w, Math.min(k, 2.4 * dt));
  }
  #move(o, dt, g) {
    const ph = this.level.physics, n = Math.max(1, Math.ceil((o.v.length() * dt) / 0.06)), h = dt / n; let floor = false; o.v.y = Math.max(-7, o.v.y - 9.8 * g * dt); if (g < 0.5) { o.v.multiplyScalar(Math.exp(-0.05 * dt)); o.w.multiplyScalar(Math.exp(-0.05 * dt)); }
    for (let i = 0; i < n; i++) { const x = o.pos.x, y = o.pos.y, z = o.pos.z; o.pos.addScaledVector(o.v, h); let deep = 0; ph.touch(o.pos.x, o.pos.y, o.pos.z, o.r, (a, b, c, d) => { const k = o.r - d; if (b > 0.7) floor = true; if (k > deep) { deep = k; w.set(a, b, c); } });
      if (deep > 0) { o.pos.addScaledVector(w, Math.min(deep, 0.05)); const s = o.v.dot(w); if (s < 0) { o.v.addScaledVector(w, -s * (g > 0.5 ? 1.28 : 1.5)); if (s < -0.5) { this.#clink(o, -s * 0.35); o.w.x += (Math.random() - 0.5) * -s * 2; o.w.z += (Math.random() - 0.5) * -s * 2; } } }
      if (!where(o.pos.x, o.pos.y, o.pos.z)) { o.pos.set(x, y, z); if (!where(x, y, z)) o.pos.copy(o.home); o.v.multiplyScalar(-0.3); } }
    o.floor = floor; if (floor && g > 0.4) { const k = Math.exp((o.round ? -0.9 : -7) * dt); o.v.x *= k; o.v.z *= k; o.w.multiplyScalar(Math.exp(-(o.round ? 0.5 : 12) * dt)); if (o.round) { o.w.x = o.v.z / o.r; o.w.z = -o.v.x / o.r; } }
    const s = o.w.length(); if (s > 1e-3) o.mesh.quaternion.premultiply(q.setFromAxisAngle(w.copy(o.w).divideScalar(s), Math.min(s, 9) * dt)).normalize();
    // Down again, and slow: over onto its nearest side, and then it lies
    if (floor && g > 0.8 && o.v.length() < 0.45) { o.calm += dt; let best = -1, a = 1, sign = 1; for (const i of o.ways) { w.copy(AXES[i]).applyQuaternion(o.mesh.quaternion); if (Math.abs(w.y) > best) { best = Math.abs(w.y); a = i; sign = Math.sign(w.y) || 1; } } const top = ph.ground(o.pos.x, o.pos.z, o.pos.y + 0.03).y, tall = o.round ? o.r : o.h[a], k = 1 - Math.exp(-14 * dt);
      if (!o.round) { w.copy(AXES[a]).multiplyScalar(sign).applyQuaternion(o.mesh.quaternion); q.setFromUnitVectors(w, UP); o.mesh.quaternion.premultiply(r.identity().slerp(q, k)).normalize(); } if (o.pos.y - top < 0.35) o.pos.y += (top + tall - o.pos.y) * k; o.v.y = 0; if (o.calm > 0.5) { o.still = true; o.v.set(0, 0, 0); o.w.set(0, 0, 0); if (o.pos.y - top < 0.35) o.pos.y = top + tall; } } else o.calm = 0;
  }
  /** What it sounds like when it touches something. Not everything at once: only what is near her, and a few each second */
  #clink(o, k) { const t = this.level.time, A = this.level.game.audio; if (!A.ctx || t - (this.last || 0) < 0.07 || this.level.game.state !== 'play') return; const d = o.pos.distanceTo(this.level.cat.pos); if (d > 9 || deckAt(o.pos.y) !== deckAt(this.level.cat.pos.y)) return; this.last = t; const g = o.foot[1] * clamp(k, 0.1, 1) * smooth(9, 1, d); for (const [m, l, s] of [[1, 1, 0.16], [2.7, 0.4, 0.07]]) A.tone({ f: o.foot[0] * m * (0.97 + Math.random() * 0.06), t: s, g: g * l, wet: 1, a: 0.002 }); }
}
