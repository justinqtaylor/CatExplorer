import * as THREE from 'three';
import { clamp } from '../../core/util.js';
import { far } from './hull.js';

// Everything out here that nobody holds on to. It keeps going the way it was pushed, it turns, and it bumps into other things. Nothing gets lost: what drifts too far from its place slowly comes back.

const V = THREE.Vector3, d = new V(), n = new V(), r = new V(), t = new V(), q = new THREE.Quaternion();
/**
 * One thing. `r`: how wide it is, half of it. `heavy`: how hard it is to move. `how`: what the arms do with it: 'take' or 'bat'. `name`: what stands on the screen. `home`: where it belongs, and how far from there it may go
 */
export class Adrift {
  constructor(level) { this.level = level; this.list = []; }
  add(mesh, o) { mesh.position.copy(o.at); mesh.quaternion.random(); const k = { mesh, pos: mesh.position, vel: new V(), spin: new V((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5), r: 0.3, heavy: 1, how: 'bat', wide: 14, slow: 0.05, ...o, home: o.at.clone() }; mesh.userData.noWall = true; mesh.traverse((c) => { c.userData.noWall = true; c.castShadow = c.receiveShadow = true; }); this.level.scene.add(mesh); this.list.push(k); return k; }
  drop(k) { this.list = this.list.filter((o) => o !== k); k.mesh.removeFromParent(); k.gone = true; }
  /** A push at the place `at`: it moves, and if it was not hit in the middle, it turns as well */
  hit(k, at, way) { k.vel.addScaledVector(way, 1 / k.heavy); r.copy(at).sub(k.pos); t.crossVectors(r, way).multiplyScalar(1.6 / (k.heavy * Math.max(0.05, k.r * k.r))); k.spin.add(t).clampLength(0, 5); }
  update(dt) {
    const L = this.list, T = this.level.tern, F = this.level.flight; for (const k of L) {
      if (k.stuck) continue; k.ghost = (k.ghost || 0) - dt;
      if (!k.held) { k.pos.addScaledVector(k.vel, dt); const m = d.copy(k.home).sub(k.pos).length(); if (m > k.wide) k.vel.addScaledVector(d.divideScalar(m), Math.min(1.2, (m - k.wide) * 0.05) * dt); const v = k.vel.length(), keep = m > k.wide || k.pulled ? 0.25 : k.slow; k.vel.multiplyScalar(Math.exp(-dt * (keep + Math.max(0, v - 6) * 0.05))); k.spin.multiplyScalar(Math.exp(-dt * 0.06 * (1 + k.spin.length()))); }
      const w = k.spin.length(); if (w > 1e-4) k.mesh.quaternion.premultiply(q.setFromAxisAngle(n.copy(k.spin).divideScalar(w), w * dt)); if (k.held) continue;
      const e = far(k.pos, n) - k.r; if (e < 0 && k.ghost <= 0) { k.pos.addScaledVector(n, -e); const i = k.vel.dot(n); if (i < 0) { k.vel.addScaledVector(n, -1.5 * i); k.spin.multiplyScalar(0.8); k.bumped?.(-i); } }
      if (!k.pulled) for (const z of [1.2, -1.2]) { d.set(0, -0.05, z).applyQuaternion(T.group.quaternion).add(F.pos); n.copy(k.pos).sub(d); const m = n.length(), s = m - k.r - 1.1; if (s < 0 && m > 1e-3) { n.divideScalar(m); k.pos.addScaledVector(n, -s); const i = k.vel.dot(n) - F.vel.dot(n); if (i < 0) k.vel.addScaledVector(n, -1.4 * i); } }
    }
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (a.held || b.held || a.stuck || b.stuck) continue; n.copy(b.pos).sub(a.pos); const m = n.lengthSq(), s = a.r + b.r; if (m >= s * s || m < 1e-6) continue; const l = Math.sqrt(m), A = a.heavy, B = b.heavy; n.divideScalar(l); a.pos.addScaledVector(n, ((l - s) * B) / (A + B)); b.pos.addScaledVector(n, ((s - l) * A) / (A + B)); const v = b.vel.dot(n) - a.vel.dot(n); if (v < 0) { const J = (-1.75 * v) / (1 / A + 1 / B); a.vel.addScaledVector(n, -J / A); b.vel.addScaledVector(n, J / B); if (v < -0.4) this.level.knock?.(a, b, clamp(-v / 5)); } }
  }
}
