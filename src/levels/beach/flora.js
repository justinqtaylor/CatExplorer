import * as THREE from 'three';
import { noise2, rng, TAU } from '../../core/util.js';
import { SEA } from './layout.js';
import { CELL, CELLS, KIND, KINDS } from './grown.js';
import { BASE, T } from './tile.js';

// Draws what grows on the island, see grown.js. Every shape is one mesh, however often it is needed: whenever the view has changed a little, the places of all the pieces in view are written into it anew.
// Beyond the fine ground only the trees are left, thinner, and low heaps of green instead of bushes.

const C2 = CELLS * CELLS, REACH = 420;
/** The same leaves, but only every `n`th card, `grow` times as large. `v`: corners of a card. */
export function fewer(geo, v, n, grow) {
  const P = geo.attributes.position, cards = P.count / v, I = geo.index.array, per = I.length / cards, out = {}, ix = []; for (const [k, a] of Object.entries(geo.attributes)) out[k] = [a.itemSize, []]; let w = 0;
  for (let c = Math.floor(n / 2); c < cards; c += n) { let x = 0, y = 0, z = 0; for (let i = 0; i < v; i++) { x += P.getX(c * v + i) / v; y += P.getY(c * v + i) / v; z += P.getZ(c * v + i) / v; } for (const [k, a] of Object.entries(geo.attributes)) for (let i = 0; i < v; i++) for (let q = 0; q < a.itemSize; q++) { const e = a.array[(c * v + i) * a.itemSize + q], m = [x, y, z][q]; out[k][1].push(k === 'position' ? Math.max(q === 1 ? 0 : -1e9, m + (e - m) * grow) : e); } for (let i = 0; i < per; i++) ix.push(I[c * per + i] - c * v + w * v); w++; }
  const g = new THREE.BufferGeometry(); for (const [k, [s, a]] of Object.entries(out)) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(ix); return g;
}

export class Flora {
  /** shapes: for some kinds a list of { geo, mat, cast, from, to }, in metres from the camera. solid(kind, m, o): what the paws find there. heap, wood: { geo, mat } for far away. */
  constructor(level, { shapes, solid, heap, wood }) {
    this.level = level; this.land = level.terrain; this.solid = solid; this.group = new THREE.Group(); level.scene.add(this.group); this.sets = []; this.near = new Map(); this.key = [1e9, 0, 0, 0, 0]; this.turn = 0;
    shapes.forEach((list, kind) => list?.forEach((s) => this.sets.push({ kind, from: 0, to: 340, ...s, mesh: null, cap: 0 }))); this.land.on.tile.push((t) => this.#take(t)); this.land.on.gone.push((t) => this.#leave(t)); for (const t of this.land.slots) if (t) this.#take(t); this.#far(heap, wood);
  }
  /** Plants that would stand in something that was built go away. */
  #take(t) { this.turn++; const g = t.grown, { town } = this.level; if (!g || !town) return; const near = town.near?.(t.i * T, t.j * T, T); if (!near) return; for (let q = 0; q < g.m.length; q += 16) if (!town.clear(g.m[q + 12], g.m[q + 14], 0.35)) g.m.fill(0, q, q + 12); }
  #leave(t) { this.turn++; this.#soft(t); }
  #soft(t) { const l = this.near.get(t); if (l) { this.near.delete(t); this.level.physics.drop(l); } }
  /** Only the plants close to the cat are solid. */
  #hard(p) {
    const i = Math.floor(p.x / T), j = Math.floor(p.z / T); for (const t of [...this.near.keys()]) if (Math.max(Math.abs(t.i - i), Math.abs(t.j - j)) > 2) this.#soft(t);
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const t = this.land.at(i + a, j + b); if (!t?.grown || this.near.has(t)) continue; const { m, at } = t.grown; this.near.set(t, this.level.physics.loose(() => { for (const k in this.solid) for (let q = at[k * C2]; q < at[(+k + 1) * C2]; q++) if (m[q * 16 + 5]) this.solid[k](m, q * 16); })); return; }
  }
  /** Heaps of green and thin trees for the land beyond the fine ground, in pieces of 512 m, sorted by the squares of the ground. */
  #far(heap, wood) {
    this.pieces = []; const S = T * 8, piece = new Map(), get = (x, z) => { const i = Math.floor((x - BASE.x0) / S), j = Math.floor((z - BASE.z0) / S), k = i + ',' + j; if (!piece.has(k)) { const p = { x: BASE.x0 + (i + 0.5) * S, z: BASE.z0 + (j + 0.5) * S, y: 0, heap: new Map(), wood: new Map() }; piece.set(k, p); this.pieces.push(p); } return piece.get(k); }, m4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), Z = new THREE.Vector3(), put = (map, x, y, z, sx, sy, ry) => { const k = Math.floor(x / T) + ',' + Math.floor(z / T); if (!map.has(k)) map.set(k, []); m4.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, ry, 0)), Z.set(sx, sy, sx)); map.get(k).push(m4.toArray()); };
    const { nx, nz, x0, z0, cell } = BASE, F = this.land.F, H = this.land.H, R = rng(88), half = THREE.DataUtils.fromHalfFloat; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, g = F[k * 4 + 1]; if (g === 0 || g & 0x8000) continue; const v = half(g), a = R(); if (v < 0.2 || a > v * 0.95) continue; const x = x0 + (i + R() - 0.5) * cell, z = z0 + (j + R() - 0.5) * cell; put(get(x, z).heap, x, SEA + H[k] - 0.25, z, 2.3 + R() * 1.6, 1.1 + R() * 0.9 + noise2(x * 0.045 + 7, z * 0.045 + 2), R() * TAU); }
    for (const l of this.land.woods) for (let q = 0; q < l.length; q += 6) put(get(l[q], l[q + 2]).wood, l[q], l[q + 1], l[q + 2], l[q + 3], l[q + 3], l[q + 4]);
    for (const p of this.pieces) for (const [name, s] of [['heap', heap], ['wood', wood]]) { let n = 0; for (const l of p[name].values()) n += l.length; if (!n) { p[name] = null; continue; } const m = new THREE.InstancedMesh(s.geo, s.mat, n); m.castShadow = false; m.receiveShadow = true; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(p.x, SEA + 5, p.z), S * 0.75); this.group.add(m); p[name] = { m, map: p[name] }; } this.farTurn = -1;
  }
  #beyond() { for (const p of this.pieces) { const x = Math.floor((p.x - T * 4) / T), z = Math.floor((p.z - T * 4) / T), in0 = this.land.ci != null && Math.abs(x + 4 - this.land.ci) < 12 && Math.abs(z + 4 - this.land.cj) < 12; if (!in0 && p.whole) continue; for (const s of [p.heap, p.wood]) { if (!s) continue; let n = 0; const A = s.m.instanceMatrix.array; for (const [k, l] of s.map) { const [i, j] = k.split(',').map(Number); if (this.land.at(i, j)) continue; for (const e of l) { A.set(e, n * 16); n++; } } s.m.count = n; s.m.instanceMatrix.needsUpdate = true; } p.whole = !in0; } }
  update(cam, p) {
    this.#hard(p); if (this.farTurn !== this.turn) { this.farTurn = this.turn; this.#beyond(); }
    const c = cam.position, D = (this.D ||= new THREE.Vector3()); cam.getWorldDirection(D); const yaw = Math.atan2(D.x, D.z), K = this.key; let dy = Math.abs(yaw - K[2]); if (dy > Math.PI) dy = TAU - dy; for (const q of this.pieces) { const d = Math.hypot(q.x - c.x, q.z - c.z) - T * 5.7; if (q.heap) q.heap.m.visible = d < 1300; if (q.wood) q.wood.m.visible = d < 2200; }
    if (Math.hypot(c.x - K[0], c.z - K[1]) < 3.5 && dy < 0.10 && Math.abs(D.y - K[3]) < 0.15 && K[4] === this.turn) return; this.key = [c.x, c.z, yaw, D.y, this.turn];
    // The little squares in view, and those so near that their shadows may fall into it
    const wide = Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect) * (1 + Math.max(0, Math.abs(D.y) - 0.3)) + 0.16, cells = []; for (const t of this.land.slots) { if (!t?.grown) continue; for (let b = 0; b < CELLS; b++) for (let a = 0; a < CELLS; a++) { const x = t.i * T + (a + 0.5) * CELL - c.x, z = t.j * T + (b + 0.5) * CELL - c.z, d = Math.hypot(x, z); if (d > REACH) continue; if (d > 44 && Math.abs(D.y) < 0.8) { let e = Math.abs(Math.atan2(x, z) - yaw); if (e > Math.PI) e = TAU - e; if (e > wide + Math.asin(Math.min(1, 13 / d))) continue; } cells.push([t.grown, b * CELLS + a, Math.max(0, d - 8)]); } }
    for (const s of this.sets) {
      let n = 0; const o = s.kind * C2; for (const q of cells) if (q[2] >= s.from && q[2] < s.to) n += q[0].at[o + q[1] + 1] - q[0].at[o + q[1]]; if (n > s.cap) { s.cap = Math.ceil(n * 1.4) + 8; if (s.mesh) { this.group.remove(s.mesh); s.mesh.dispose(); } const m = (s.mesh = new THREE.InstancedMesh(s.geo, s.mat, s.cap)); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.castShadow = !!s.cast; m.receiveShadow = true; m.frustumCulled = false; this.group.add(m); } if (!s.mesh) continue; s.mesh.count = n; s.mesh.visible = n > 0; if (!n) continue;
      const A = s.mesh.instanceMatrix.array; let w = 0; for (const q of cells) { if (q[2] < s.from || q[2] >= s.to) continue; const a = q[0].at[o + q[1]], b = q[0].at[o + q[1] + 1]; if (a === b) continue; A.set(q[0].m.subarray(a * 16, b * 16), w); w += (b - a) * 16; } s.mesh.instanceMatrix.clearUpdateRanges(); s.mesh.instanceMatrix.addUpdateRange(0, w); s.mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
export { KIND, KINDS };
