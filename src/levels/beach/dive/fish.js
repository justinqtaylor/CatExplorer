import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, rng, TAU, wrapAngle } from '../../../core/util.js';
import { wet } from './water.js';
import { heightAt, noise, solid } from './ground.js';

// Reef fish. Each kind is one photo from the side: its outline says how thick the body is at every spot, so it is round where a fish is round, and the fins stay as thin as they are. See tools/dive/fish.py.

const V3 = THREE.Vector3;
/** One fish of a kind, `l` meters long, its head at +z. */
function shape(k, fine) {
  const N = fine ? 24 : 8, S = k.b.length - 1, rows = fine ? [-1, -0.82, -0.45, 0, 0.45, 0.82, 1] : [-1, 0, 1], R = rows.length + 2, P = [], T = [], X = [], L = k.l; const at = (a, u) => { const f = u * S, i = Math.min(S - 1, Math.floor(f)); return a[i] + (a[i + 1] - a[i]) * (f - i); };
  for (const s of [1, -1]) { const o = P.length / 3; for (let i = 0; i <= N; i++) { const u = i / N, m = at(k.m, u), b = at(k.b, u), t = at(k.t, u); for (let j = 0; j < R; j++) { const r = rows[j - 1], v = j === 0 ? 0 : j === R - 1 ? 1 : clamp(m + r * b), z = j === 0 || j === R - 1 ? 0 : t * Math.sqrt(1 - r * r); P.push(s * z * L, (0.5 - v) * k.h * L, (0.5 - u) * L); T.push(k.at[0] + u * k.at[2], k.at[1] + v * k.at[3]); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < R - 1; j++) { const a = o + i * R + j, b = a + 1, c = a + R, d = c + 1; if (s > 0) X.push(a, b, c, b, d, c); else X.push(a, c, b, b, c, d); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(X); g.computeVertexNormals(); return g;
}
export const fishSkin = (map) => wet(new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, roughness: 0.42 }), {
  key: 'fish', vert: 'attribute vec3 aF;', bend: '{ float k = clamp(.5 - position.z/aF.z, 0., 1.), w = aF.y*(.012 + .13*k*k); transformed.x += aF.z*w*sin(k*5.2 - aF.x); }', thin: 0.25 });

const a = new V3(), b = new V3(), d = new V3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), ONE = new V3(1, 1, 1);
/**
 * A school, or a few that go about together. `way`: places they go round, one after the other; with one place they stay there. `wide`: how far they spread, as [x, y, z]. `pace`: meters a second. `shy`: how near she may come. `look`: the way they all face while they stay.
 */
export class School {
  constructor(scene, kind, material, o) {
    Object.assign(this, { pace: 0.5, shy: 1.5, turn: 2.5, size: [0.85, 1.15], loop: true, over: 0.35 }, o); const n = o.n, R = rng(o.seed || n * 7 + kind.l * 1000); this.kind = kind; this.way = o.way.map((p) => new V3(...p)); this.lap = 0; this.at = this.way[0].clone(); this.t = R() * 50;
    this.meshes = [true, false].map((fine) => { const g = shape(kind, fine); this.f = new Float32Array(n * 3); g.setAttribute('aF', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3)); const m = new THREE.InstancedMesh(g, material, n); m.count = 0; m.frustumCulled = false; m.castShadow = fine && kind.l > 0.15; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); g.attributes.aF.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; });
    this.fish = Array.from({ length: n }, (_, i) => { let x, y, z; do { x = R() * 2 - 1; y = R() * 2 - 1; z = R() * 2 - 1; } while (x * x + y * y + z * z > 1); const s = R.range(...this.size); return { o: new V3(x, y, z), p: new V3(x * this.wide[0], y * this.wide[1], z * this.wide[2]).add(this.at), v: new V3(R() - 0.5, 0, R() - 0.5).multiplyScalar(this.pace), yaw: R() * TAU, pitch: 0, ph: R() * TAU, s, r: R(), roll: 0, fear: 0, amp: 0.5, i }; }); this.mid = this.at.clone(); this.step = 0;
  }
  /** Where the middle of the school is on its way. */
  #lead(dt) { const W = this.way; if (W.length < 2) return; const to = W[(Math.floor(this.lap) + 1) % W.length]; d.copy(to).sub(this.at); const l = d.length(); if (l < 1.5) this.lap++; else this.at.addScaledVector(d.divideScalar(l), Math.min(this.pace * 0.9 * dt, l)); }
  update(dt, cam, cat, surge) {
    this.t += dt; const { t, fish, wide, pace, shy, meshes } = this, far = this.mid.distanceTo(cam); if (far > 75) { for (const m of meshes) m.visible = false; this.#lead(dt); this.mid.copy(this.at); return; } this.#lead(dt); const near = far < 13 + wide[0], fine = near ? 0 : 1, m = meshes[fine], A = m.geometry.attributes.aF.array, B = m.instanceMatrix.array; meshes[1 - fine].visible = false; m.visible = true; this.step++; a.set(0, 0, 0);
    const still = this.way.length < 2, turn = t * (still ? 0.05 : 0.02);
    for (const f of fish) {
      // Its place in the school wanders slowly
      const c = Math.cos(turn), s = Math.sin(turn), x = f.o.x * c - f.o.z * s, z = f.o.x * s + f.o.z * c, w = t * 0.23 + f.r * 40; b.set(this.at.x + (x + 0.35 * Math.sin(w)) * wide[0], this.at.y + (f.o.y + 0.3 * Math.sin(w * 1.3 + 2)) * wide[1], this.at.z + (z + 0.35 * Math.cos(w * 0.9)) * wide[2]).sub(f.p); const l = b.length(); b.multiplyScalar(Math.min(1.6, l * 0.7 + 0.12) * pace / Math.max(l, 1e-3)); if (!still) { b.x += d.x * pace * 0.8; b.y += d.y * pace * 0.8; b.z += d.z * pace * 0.8; }
      const ex = f.p.x - cat.x, ey = f.p.y - cat.y, ez = f.p.z - cat.z, e = Math.hypot(ex, ey, ez), scare = shy + 0.7; if (e < scare) { const k = (1 - e / scare) * 5 * (0.6 + pace); b.x += (ex / e) * k; b.y += (ey / e) * k * 0.5; b.z += (ez / e) * k; f.fear = 1; } f.fear = Math.max(0, f.fear - dt * 0.8);
      if ((f.i + this.step) % 7 === 0) { const g = f.p.y - heightAt(f.p.x, f.p.z), h = f.p.z < -30 ? Math.max(solid(f.p.x, f.p.y, f.p.z), 0) : g; f.low = h < this.over ? (this.over - h) * 3 + 0.1 : 0; } if (f.low) { b.y += f.low; if (f.p.z < -34) b.z -= f.low; } if (f.p.y > -0.5) b.y -= 1;
      f.v.lerp(b, 1 - Math.exp(-(1.4 + f.fear * 5) * dt)); f.p.addScaledVector(f.v, dt); f.p.x += surge.x * dt * 0.8; f.p.z += surge.y * dt * 0.8; const sp = f.v.length(); let yaw = Math.atan2(f.v.x, f.v.z); if (sp < pace * 0.45 && this.look !== undefined) yaw = this.look + Math.sin(w * 1.7) * 0.5; const q = wrapAngle(yaw - f.yaw), r = clamp(q * this.turn, -5, 5) * dt; f.yaw += Math.abs(r) > Math.abs(q) ? q : r; f.roll += (clamp(-q * 0.5, -0.5, 0.5) - f.roll) * Math.min(1, dt * 3); f.pitch += (clamp(-f.v.y / (sp + 0.25), -0.6, 0.6) * 0.8 - f.pitch) * Math.min(1, dt * 3);
      f.ph += dt * (4 + (sp / this.kind.l) * 3.2); f.amp += ((0.45 + Math.min(1, sp / (this.kind.l * 5))) - f.amp) * Math.min(1, dt * 4); Q.setFromEuler(E.set(f.pitch, f.yaw, f.roll)); M.compose(f.p, Q, ONE.setScalar(f.s)); M.toArray(B, f.i * 16); A[f.i * 3] = f.ph; A[f.i * 3 + 1] = f.amp; A[f.i * 3 + 2] = this.kind.l; a.add(f.p);
    }
    this.mid.copy(a.divideScalar(fish.length)); m.count = fish.length; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aF.needsUpdate = true;
  }
}
/** A single fish that somebody else leads: set p, yaw, pitch, and how it beats its tail. */
export class Lone {
  constructor(scene, kind, material, size = 1) { const g = shape(kind, true); this.f = new Float32Array([0, 0.6, kind.l]); g.setAttribute('aF', new THREE.InstancedBufferAttribute(this.f, 3)); this.m = new THREE.InstancedMesh(g, material, 1); this.m.frustumCulled = false; this.m.castShadow = true; scene.add(this.m); this.p = new V3(); this.yaw = this.pitch = this.roll = 0; this.beat = 4; this.amp = 0.5; this.size = size; }
  update(dt) { this.f[0] += dt * this.beat; this.f[1] = this.amp; this.m.geometry.attributes.aF.needsUpdate = true; this.m.setMatrixAt(0, M.compose(this.p, Q.setFromEuler(E.set(this.pitch, this.yaw, this.roll)), ONE.setScalar(this.size))); this.m.instanceMatrix.needsUpdate = true; }
}
