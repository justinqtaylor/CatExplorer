import * as THREE from 'three';
import { clamp, damp, lerp, noise2, smooth } from '../../core/util.js';
import { AT, PLACES, SEA, foot, low, tunnelAt, whole } from './layout.js';
import { sandMaterial, stoneMaterial } from './ground.js';

// The way through the point. The ground in there is ordinary terrain with a trench in it; this puts the roof over it, for the eye, for the paws and for the camera.

const [BX, BZ] = AT.bluff, X0 = 50 + BX, Z0 = -43 + BZ, NX = 57, NZ = 85, ST = 0.5;

/** Rock that is steeper than paws can hold is a wall: whoever has got into it is put back downhill, or into the way through if that is where she came from. Never far at once: a longer push would look like a jammed cat. */
const wall = (H) => (p) => {
  const e = 0.25, x0 = p.x, z0 = p.z, grad = (g) => { const a = g(p.x + e, p.z) - g(p.x - e, p.z), b = g(p.x, p.z + e) - g(p.x, p.z - e), l = Math.hypot(a, b) || 1; return [a / l, b / l, l / (2 * e)]; }, go = ([x, z], d) => { p.x -= x * d; p.z -= z * d; }, rock = p.x > 48 + BX && p.x < 124 + BX && p.z < 30 + BZ && p.z > -46 + BZ;
  for (let i = 0; i < 3; i++) {
    const h = H(p.x, p.z), up = h - p.y; if (up > 0.45) { const s = grad(H); if (s[2] > 1) go(s, (up - 0.4) / s[2]); } if (!rock) { if (up > 0.45) continue; break; }
    // Inside the bluff: into the tunnel. Outside: no higher up a face than a cat could jump
    const t = p.x < 80 + BX ? tunnelAt(p.x, p.z) : null; if (t && t.d < 1.6 && whole(p.x, p.z) + SEA - p.y > 1.2) { const high = h - SEA - t.y > 0.5; if (t.d > 0.45 || high) { go(grad((x, z) => tunnelAt(x, z).d), Math.max(t.d - 0.44, high ? 0.12 : 0)); continue; } break; }
    const s = grad(H); if (s[2] > 1.25 && H(p.x + s[0] * 0.9, p.z + s[1] * 0.9) - p.y > 1.15) { go(s, 0.14); continue; } if (up <= 0.45) break;
  }
  const far = Math.hypot(p.x - x0, p.z - z0); if (far > 0.4) { p.x = x0 + (p.x - x0) * 0.4 / far; p.z = z0 + (p.z - z0) * 0.4 / far; } return far > 0;
};

/** The part of the ground that is drawn in finer squares, so that the way through has walls and not teeth. */
export const TRENCH = { x0: 55 + BX, x1: 75 + BX, z0: -41 + BZ, z1: -2 + BZ };
function trench(terrain) {
  const D = 6, { x0, x1, z0, z1 } = TRENCH, W = (x1 - x0) * D + 1, N = (z1 - z0) * D + 1, G = terrain.heightAt, pos = new Float32Array(W * N * 3), nor = new Float32Array(W * N * 3), rock = new Float32Array(W * N * 3), fine = new Float32Array(W * N), ix = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < W; i++) {
    let x = x0 + i / D, z = z0 + j / D, t = tunnelAt(x, z); const k = (j * W + i) * 3, rim = smooth(0, 1.5, Math.min(x - x0, x1 - x, z - z0, z1 - z)), w = smooth(-1.6, -1.1, t.d) * smooth(4, 2, t.d) * rim;
    // Corners close to the foot of the wall move onto it, so that the edge is a line and not a saw
    if (w > 0.99) { const h = 0.74 / D, d = foot(x, z); if (Math.abs(d) < h) { const e = 0.05, a = (foot(x + e, z) - foot(x - e, z)) / (2 * e), b = (foot(x, z + e) - foot(x, z - e)) / (2 * e), l = a * a + b * b; if (l > 0.2) { x -= (d * a) / l; z -= (d * b) / l; t = tunnelAt(x, z); } } } let y = G(x, z);
    if (w > 0) {
      const h = whole(x, z), f = low(x, z, h), e = 0.2, a = tunnelAt(x + e, z).d - tunnelAt(x - e, z).d, b = tunnelAt(x, z + e).d - tunnelAt(x, z - e).d, l = Math.hypot(a, b) || 1, s = Math.max(0, t.d + 0.5), v = vault(x, z, t); y = lerp(y, SEA + f, w); fine[k / 3] = w;
      rock[k] = smooth(-0.20, -0.115, foot(x, z, h, t)) * smooth(0.02, 0.2, h - t.y); rock[k + 1] = smooth(1.5, 4, whole(x - (a / l) * s, z - (b / l) * s) - t.y) * smooth(v + 0.7, v + 0.2, f); rock[k + 2] = w * smooth(0.4, 1.2, h - t.y);
    }
    pos.set([x, y, z], k); if (i && j) { const q = j * W + i; ix.push(q - W - 1, q - 1, q - W, q - W, q - 1, q); }
  }
  for (let q = 0; q < W * N; q++) { const k = q * 3, w = fine[q], x = pos[k], z = pos[k + 2], e = 0.09, fx = w > 0 ? (low(x - e, z) - low(x + e, z)) / (2 * e) : 0, fz = w > 0 ? (low(x, z - e) - low(x, z + e)) / (2 * e) : 0, n = [w < 1 ? lerp((G(x - 1, z) - G(x + 1, z)) / 2, fx, w) : fx, 1, w < 1 ? lerp((G(x, z - 1) - G(x, z + 1)) / 2, fz, w) : fz], l = Math.hypot(...n); nor.set([n[0] / l, n[1] / l, n[2] / l], k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('aRock', new THREE.BufferAttribute(rock, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, sandMaterial(true, false, true)); m.castShadow = m.receiveShadow = true; return m;
}

/** How high the roof would be if the rock above it never ended. */
const vault = (x, z, t = tunnelAt(x, z)) => t.y + lerp(1.35 + t.w * 0.82, 0.7, smooth(-t.w, 1.3, t.d)) + (noise2(x * 0.9, z * 0.9) - 0.5) * 0.55 + (noise2(x * 2.3, z * 2.3) - 0.5) * 0.2;

export class Cave {
  constructor(level) {
    this.level = level; this.k = 0; level.scene.add(trench(level.terrain)); const n = NX * NZ, top = (this.top = new Float32Array(n)), roof = (this.roof = new Float32Array(n)), cut = new Uint8Array(n);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X0 + i * ST, z = Z0 + j * ST, q = j * NX + i, W = whole(x, z); top[q] = W; roof[q] = Math.min(W, vault(x, z)); cut[q] = W - low(x, z, W) > 0.05 ? 1 : 0; }
    const near = (i, j) => { for (let b = -2; b <= 3; b++) for (let a = -2; a <= 3; a++) { const I = i + a, J = j + b; if (I >= 0 && J >= 0 && I < NX && J < NZ && cut[J * NX + I]) return true; } return false; }, lip = new Map();
    // The edge of the opening: corners just outside it slide back to where roof and hillside really meet
    for (let q = 0; q < n; q++) { if (top[q] - roof[q] > 0.02) continue; const i = q % NX, j = Math.floor(q / NX), sum = [0, 0, 0, 0]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const I = i + a, J = j + b; if (I < 0 || J < 0 || I >= NX || J >= NZ || (a && b && sum[3])) continue; const k = J * NX + I; if (top[k] - roof[k] <= 0.02) continue; let u = 0, w = 1; for (let s = 0; s < 12; s++) { const m = (u + w) / 2, x = X0 + (i + a * m) * ST, z = Z0 + (j + b * m) * ST; if (whole(x, z) > vault(x, z)) w = m; else u = m; } const x = X0 + (i + a * w) * ST, z = Z0 + (j + b * w) * ST; sum[0] += x; sum[1] += whole(x, z); sum[2] += z; sum[3]++; } if (sum[3]) lip.set(q, sum.map((s) => s / sum[3])); }
    const make = (Y, flip, lift) => { const pos = [], ix = []; for (let q = 0; q < n; q++) { const l = lip.get(q); l ? pos.push(l[0], SEA + l[1] + lift, l[2]) : pos.push(X0 + (q % NX) * ST, SEA + Y[q] + lift, Z0 + Math.floor(q / NX) * ST); } for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = j * NX + i, b = a + NX; if (!near(i, j) || ![a, a + 1, b, b + 1].some((q) => top[q] - roof[q] > 0.02)) continue; flip ? ix.push(a, a + 1, b, a + 1, b + 1, b) : ix.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
    this.meshes = [new THREE.Mesh(make(top, false, 0.012), sandMaterial(true, true)), new THREE.Mesh(make(roof, true, 0), stoneMaterial({ inside: true }))]; for (const m of this.meshes) { m.castShadow = m.receiveShadow = true; level.scene.add(m); } this.meshes[1].material.shadowSide = THREE.DoubleSide;
    // What the sea leaves behind in the hollow
    { const { x, z } = PLACES.turtle, h = 0.5, g = new THREE.RingGeometry(0.001, 1, 72, 8).rotateX(-Math.PI / 2), P = g.attributes.position, C = new Float32Array(P.count * 4), edge = new Map(); for (let k = 0; k < P.count; k++) { const r = Math.hypot(P.getX(k), P.getZ(k)), a = Math.atan2(P.getZ(k), P.getX(k)), c = Math.cos(a), s = Math.sin(a), id = Math.round(a * 1000); let d = edge.get(id); if (!d) { d = 0.2; while (d < 2.6 && low(x + c * d, z + s * d) < h) d += 0.03; edge.set(id, d); } P.setXYZ(k, c * d * r * 1.04, 0, s * d * r * 1.04); C.set([1, 1, 1, smooth(1, 0.55, r) * 0.85 + 0.15 * smooth(1, 0.98, r)], k * 4); } g.setAttribute('color', new THREE.BufferAttribute(C, 4)); this.puddle = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x0f3335, vertexColors: true, transparent: true, opacity: 0.5, roughness: 0.04, envMapIntensity: 0.55, depthWrite: false })); this.puddle.position.set(x, SEA + h, z); this.puddle.renderOrder = 2; level.scene.add(this.puddle); }
    level.physics.under = { ground: (x, z, maxY) => { const r = this.at(x, z); return r && maxY > r.top + 0.0 && r.top - r.roof > 0.02 ? { y: r.top, col: null } : null; }, ceiling: (x, z, minY) => { const r = this.at(x, z); return r && r.top - r.roof > 0.02 && r.roof > minY ? r.roof : Infinity; }, resolve: wall(level.heightAt.bind(level)), normal: () => null, solid: (x, y, z, pad) => { const r = this.at(x, z); if (!r || r.top - r.roof < 0.02) return undefined; return y < level.heightAt(x, z) + pad || (y > r.roof - pad && y < r.top + pad); } };
  }
  /** Roof and top of the rock over x, z, or null where there is only sky. */
  at(x, z) { const u = (x - X0) / ST, w = (z - Z0) / ST; if (u < 0 || w < 0 || u >= NX - 1 || w >= NZ - 1) return null; const i = u | 0, j = w | 0, a = u - i, b = w - j, q = j * NX + i, f = (G) => lerp(lerp(G[q], G[q + 1], a), lerp(G[q + NX], G[q + NX + 1], a), b); return tunnelAt(x, z).d < 0.9 ? { roof: SEA + f(this.roof), top: SEA + f(this.top) } : null; }
  inside(x, y, z) { const r = this.at(x, z); return !!r && r.top - r.roof > 0.3 && y < r.roof; }
  update(dt, p) { this.puddle.visible = this.level.tide.y < 0.46; const r = this.inside(p.pos.x, p.pos.y + 0.2, p.pos.z), t = r ? tunnelAt(p.pos.x, p.pos.z) : null; this.k = damp(this.k, r ? clamp(smooth(0.5, 1.8, t.s) * smooth(5.9, 5.0, t.s)) : 0, 3, dt); }
}
