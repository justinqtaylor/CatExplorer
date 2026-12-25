import * as THREE from 'three';
import { clamp, damp, lerp, noise2, smooth } from '../../core/util.js';
import { SEA, cliffAt, low, tunnelAt, whole } from './layout.js';
import { sandMaterial, stoneMaterial } from './ground.js';

// The way through the point. The ground in there is ordinary terrain with a trench in it; this puts the roof over it, for the eye, for the paws and for the camera.

const X0 = 50, Z0 = -43, NX = 57, NZ = 85, ST = 0.5;

/** Rock that is steeper than paws can hold is a wall: whoever has got into it is put back downhill. Past the foot of the cliffs all of it counts, and the way out is onto the beach or into the way through, whichever is nearer. Never far at once: a longer push would look like a jammed cat. */
const wall = (H) => (p) => {
  const e = 0.25, x0 = p.x, z0 = p.z, grad = (g) => { const a = g(p.x + e, p.z) - g(p.x - e, p.z), b = g(p.x, p.z + e) - g(p.x, p.z - e), l = Math.hypot(a, b) || 1; return [a / l, b / l, l / (2 * e)]; }, go = ([x, z], d) => { p.x -= x * d; p.z -= z * d; };
  for (let i = 0; i < 3; i++) {
    const up = H(p.x, p.z) - p.y; if (up > 0.45) { const s = grad(H); if (s[2] > 1) go(s, (up - 0.4) / s[2]); }
    const L = cliffAt(p.x, p.z).L, t = L < 0.6 ? null : tunnelAt(p.x, p.z), high = t && H(p.x, p.z) - SEA - t.y > 0.5; if (!t || (t.d < 0.45 && !high)) { if (up > 0.45) continue; break; }
    const out = grad((x, z) => cliffAt(x, z).L), d = (L - 0.58) / clamp(out[2], 0.4, 3), back = Math.max(t.d - 0.44, high ? 0.12 : 0); if (back < d) go(grad((x, z) => tunnelAt(x, z).d), back); else go(out, d);
  }
  const far = Math.hypot(p.x - x0, p.z - z0); if (far > 0.4) { p.x = x0 + (p.x - x0) * 0.4 / far; p.z = z0 + (p.z - z0) * 0.4 / far; } return far > 0;
};

/** The part of the ground that is drawn in finer squares, so that the way through has walls and not teeth. */
export const TRENCH = { x0: 55, x1: 75, z0: -41, z1: -2 };
function trench(terrain) {
  const D = 4, { x0, x1, z0, z1 } = TRENCH, W = (x1 - x0) * D + 1, N = (z1 - z0) * D + 1, G = terrain.heightAt, pos = new Float32Array(W * N * 3), nor = new Float32Array(W * N * 3), rock = new Float32Array(W * N * 3), fine = new Float32Array(W * N), ix = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < W; i++) {
    const x = x0 + i / D, z = z0 + j / D, k = (j * W + i) * 3, t = tunnelAt(x, z), rim = smooth(0, 1.5, Math.min(x - x0, x1 - x, z - z0, z1 - z)); const w = smooth(-1.6, -1.1, t.d) * smooth(4, 2, t.d) * rim; let y = G(x, z);
    if (w > 0) {
      const h = whole(x, z), f = low(x, z, h), e = 0.2, a = tunnelAt(x + e, z).d - tunnelAt(x - e, z).d, b = tunnelAt(x, z + e).d - tunnelAt(x, z - e).d, l = Math.hypot(a, b) || 1, s = Math.max(0, t.d + 0.5), v = vault(x, z, t); y = lerp(y, SEA + f, w); fine[k / 3] = w;
      const o = low(x + (a / l) * 0.3, z + (b / l) * 0.3); rock[k] = smooth(0.08, 0.35, Math.max(f, o) - t.y); rock[k + 1] = smooth(1.5, 4, whole(x - (a / l) * s, z - (b / l) * s) - t.y) * smooth(v + 0.7, v + 0.2, f); rock[k + 2] = w * smooth(0.4, 1.2, h - t.y);
    }
    pos.set([x, y, z], k); if (i && j) { const q = j * W + i; ix.push(q - W - 1, q - 1, q - W, q - W, q - 1, q); }
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < W; i++) {
    const q = j * W + i, k = q * 3, w = fine[q], x = pos[k], z = pos[k + 2], Y = (a, b) => pos[(clamp(b, 0, N - 1) * W + clamp(a, 0, W - 1)) * 3 + 1], n = [lerp((G(x - 1, z) - G(x + 1, z)) / 2, (Y(i - 1, j) - Y(i + 1, j)) * D / 2, w), 1, lerp((G(x, z - 1) - G(x, z + 1)) / 2, (Y(i, j - 1) - Y(i, j + 1)) * D / 2, w)], l = Math.hypot(...n); nor.set([n[0] / l, n[1] / l, n[2] / l], k);
  }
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
    level.physics.under = { ground: (x, z, maxY) => { const r = this.at(x, z); return r && maxY > r.top + 0.0 && r.top - r.roof > 0.02 ? { y: r.top, col: null } : null; }, ceiling: (x, z, minY) => { const r = this.at(x, z); return r && r.top - r.roof > 0.02 && r.roof > minY ? r.roof : Infinity; }, resolve: wall(level.heightAt.bind(level)), normal: () => null, solid: (x, y, z, pad) => { const r = this.at(x, z); if (!r || r.top - r.roof < 0.02) return undefined; return y < level.heightAt(x, z) + pad || (y > r.roof - pad && y < r.top + pad); } };
  }
  /** Roof and top of the rock over x, z, or null where there is only sky. */
  at(x, z) { const u = (x - X0) / ST, w = (z - Z0) / ST; if (u < 0 || w < 0 || u >= NX - 1 || w >= NZ - 1) return null; const i = u | 0, j = w | 0, a = u - i, b = w - j, q = j * NX + i, f = (G) => lerp(lerp(G[q], G[q + 1], a), lerp(G[q + NX], G[q + NX + 1], a), b); return tunnelAt(x, z).d < 0.9 ? { roof: SEA + f(this.roof), top: SEA + f(this.top) } : null; }
  inside(x, y, z) { const r = this.at(x, z); return !!r && r.top - r.roof > 0.3 && y < r.roof; }
  update(dt, p) { const r = this.inside(p.pos.x, p.pos.y + 0.2, p.pos.z), t = r ? tunnelAt(p.pos.x, p.pos.z) : null; this.k = damp(this.k, r ? clamp(smooth(0.5, 1.8, t.s) * smooth(5.9, 5.0, t.s)) : 0, 3, dt); }
}
