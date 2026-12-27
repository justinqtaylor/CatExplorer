import * as THREE from 'three';

// What is really drawn of the houses, the furniture and the rocks, sorted into cells of one metre, so that the camera can keep out of it. The boxes that the cat bumps into only have roughly the same shape.
// Left out: the ground (the terrain knows its own height), leaves, glass, small things, tree trunks (they would make the view jump all the time in a wood), everything that has moved since the level was built, and what says noWall in its userData.

const near = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };

const AROUND = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]];

/** Is this drawn thing something a camera must not be in? */
const counts = (o) => { const m = Array.isArray(o.material) ? o.material[0] : o.material; return o.isMesh && !o.isSkinnedMesh && m && !m.transparent && !m.alphaTest && m.visible && m.colorWrite && !m.isShaderMaterial && !m.isMeshBasicMaterial; };

export class Walls {
  /** `area`: how much of the level is looked at. */
  constructor(level, area) {
    const { x0: X0, z0: Z0, w: NX, d: NZ } = Object.assign(this, area), list = [], A = new THREE.Matrix4(), B = new THREE.Matrix4(), v = new THREE.Vector3(), c = new THREE.Vector3(); let cap = 0;
    level.scene.updateMatrixWorld(true); const visit = (o) => {
      if (!o.visible || o.userData.noWall || o === level.terrain.group) return; for (const k of o.children) visit(k); if (!counts(o)) return;
      const g = o.geometry, n = Math.floor((g.index ? g.index.count : g.attributes.position.count) / 3); g.boundingSphere || g.computeBoundingSphere(); const many = o.isInstancedMesh; if (many && !o.userData.wall && (g.boundingSphere.radius > 2.5 || (n > 400 && n * o.count > 8000))) return; if (!many) { c.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld); const r = g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis(); if (c.x < X0 - r || c.z < Z0 - r || c.x > X0 + NX + r || c.z > Z0 + NZ + r) return; }
      cap += n * (many ? o.count : 1); list.push({ o, g, n, many, at: o.matrixWorld.clone() });
    }; visit(level.scene);
    const T = (this.T = new Float32Array(cap * 9)), who = (this.who = new Uint16Array(cap)), lo = new Float32Array(NX * NZ).fill(1e9), hi = new Float32Array(NX * NZ).fill(-1e9); this.list = list; let n = 0; const cx = (q) => Math.max(0, Math.min(NX - 1, Math.floor(q - X0))), cz = (q) => Math.max(0, Math.min(NZ - 1, Math.floor(q - Z0)));
    // The columns of the grid that a triangle touches, and how high it reaches
    const span = (t) => { const a = t * 9; let x0 = T[a], x1 = x0, y0 = T[a + 1], y1 = y0, z0 = T[a + 2], z1 = z0; for (let j = 3; j < 9; j += 3) { const x = T[a + j], y = T[a + j + 1], z = T[a + j + 2]; if (x < x0) x0 = x; else if (x > x1) x1 = x; if (y < y0) y0 = y; else if (y > y1) y1 = y; if (z < z0) z0 = z; else if (z > z1) z1 = z; } S.i0 = cx(x0); S.i1 = cx(x1); S.j0 = cz(z0); S.j1 = cz(z1); S.y0 = Math.floor(y0); S.y1 = Math.floor(y1); }, S = {};
    list.forEach((m, id) => {
      const p = m.g.attributes.position, ix = m.g.index, r = m.g.boundingSphere.radius; for (let i = 0; i < (m.many ? m.o.count : 1); i++) {
        if (m.many) { m.o.getMatrixAt(i, B); A.multiplyMatrices(m.at, B); } else A.copy(m.at); const R = r * A.getMaxScaleOnAxis(); c.copy(m.g.boundingSphere.center).applyMatrix4(A); if (R < (m.many ? 0.35 : 0.25) || c.x < X0 - R || c.z < Z0 - R || c.x > X0 + NX + R || c.z > Z0 + NZ + R) continue;
        for (let t = 0; t < m.n; t++) {
          let here = false; for (let j = 0; j < 3; j++) { v.fromBufferAttribute(p, ix ? ix.getX(t * 3 + j) : t * 3 + j).applyMatrix4(A); const a = n * 9 + j * 3; T[a] = v.x; T[a + 1] = v.y; T[a + 2] = v.z; if (v.x > X0 && v.z > Z0 && v.x < X0 + NX && v.z < Z0 + NZ) here = true; } if (!here) continue;
          who[n] = id; span(n); for (let x = S.i0; x <= S.i1; x++) for (let z = S.j0; z <= S.j1; z++) { const k = x * NZ + z; if (S.y0 < lo[k]) lo[k] = S.y0; if (S.y1 > hi[k]) hi[k] = S.y1; } n++;
        }
      }
    });
    const from = (this.from = new Uint32Array(NX * NZ)); this.lo = lo; this.hi = hi; let cells = 0; for (let k = 0; k < NX * NZ; k++) { from[k] = cells; if (hi[k] >= lo[k]) cells += hi[k] - lo[k] + 1; }
    const first = (this.first = new Uint32Array(cells + 1)), each = (t, f) => { span(t); for (let x = S.i0; x <= S.i1; x++) for (let z = S.j0; z <= S.j1; z++) { const k = x * NZ + z; for (let y = S.y0; y <= S.y1; y++) f(from[k] + y - lo[k]); } };
    for (let t = 0; t < n; t++) each(t, (k) => first[k + 1]++); for (let k = 0; k < cells; k++) first[k + 1] += first[k]; const at = first.slice(), I = (this.I = new Uint32Array(first[cells])); for (let t = 0; t < n; t++) each(t, (k) => { I[at[k]++] = t; });
    if (n < cap) this.T = T.slice(0, n * 9); this.n = n;
  }
  /** Has this thing moved or gone since the level was built? Then it is not a wall any more. */
  #gone(m) { const a = m.at.elements, b = m.o.matrixWorld.elements; for (const i of [12, 13, 14, 0, 2, 5]) if (Math.abs(a[i] - b[i]) > 0.01) return true; return !near(m.o); }

  /** How far it is from a point in a direction (of length 1) to the first thing drawn there, or `max`. */
  ray(ax, ay, az, dx, dy, dz, max) {
    const { T, I, lo, hi, from, first, who, list, x0: X0, z0: Z0, w: NX, d: NZ } = this; let x = Math.floor(ax - X0), y = Math.floor(ay), z = Math.floor(az - Z0), best = max, t = 0, back = false; const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, ex = Math.abs(1 / (dx || 1e-9)), ey = Math.abs(1 / (dy || 1e-9)), ez = Math.abs(1 / (dz || 1e-9));
    let nx = (dx > 0 ? x + 1 - ax + X0 : ax - X0 - x) * ex, ny = (dy > 0 ? y + 1 - ay : ay - y) * ey, nz = (dz > 0 ? z + 1 - az + Z0 : az - Z0 - z) * ez;
    while (t < best) {
      const k = x * NZ + z; if (x >= 0 && z >= 0 && x < NX && z < NZ && y >= lo[k] && y <= hi[k]) { const q = from[k] + y - lo[k]; for (let i = first[q], e = first[q + 1]; i < e; i++) {
        const a = I[i] * 9, ox = T[a], oy = T[a + 1], oz = T[a + 2], px = T[a + 3] - ox, py = T[a + 4] - oy, pz = T[a + 5] - oz, qx = T[a + 6] - ox, qy = T[a + 7] - oy, qz = T[a + 8] - oz, hx = dy * qz - dz * qy, hy = dz * qx - dx * qz, hz = dx * qy - dy * qx, det = px * hx + py * hy + pz * hz; if (det > -1e-10 && det < 1e-10) continue;
        const v = 1 / det, wx = ax - ox, wy = ay - oy, wz = az - oz, u = (wx * hx + wy * hy + wz * hz) * v; if (u < 0 || u > 1) continue; const rx = wy * pz - wz * py, ry = wz * px - wx * pz, rz = wx * py - wy * px, w = (dx * rx + dy * ry + dz * rz) * v; if (w < 0 || u + w > 1) continue;
        const d = (qx * rx + qy * ry + qz * rz) * v; if (d >= 0 && d < best && !this.#gone(list[who[I[i]]])) { best = d; back = det < 0; }
      } }
      if (nx < ny && nx < nz) { t = nx; nx += ex; x += sx; } else if (ny < nz) { t = ny; ny += ey; y += sy; } else { t = nz; nz += ez; z += sz; }
    }
    this.back = back; return best;
  }
  /** Is a point inside something, such as a heap of hay? Then most looks from it end at a wall seen from behind. */
  inside(x, y, z) { let n = 0; for (const [a, b, c] of AROUND) if (this.ray(x, y, z, a, b, c, 1.5) < 1.5 && this.back) n++; return n > 3; }
  /** Is there something between two points? */
  between(a, b) { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, l = Math.hypot(x, y, z) || 1e-6; return this.ray(a.x, a.y, a.z, x / l, y / l, z / l, l) < l; }
}

/** What stands there many times over, such as the houses of a village: one set of walls for each kind, and a list of places. Each is { x, y, z, yaw, r: how far it reaches, group: what it looks like, counted from its own middle }. */
class Copies {
  constructor(places) { const kinds = new Map(); this.x = 1e9; this.z = 0; this.near = []; this.back = false; this.list = places.map((q) => { let w = kinds.get(q.group); if (!w) { const R = Math.ceil(q.r) + 1; kinds.set(q.group, (w = new Walls({ scene: q.group, terrain: {} }, { x0: -R, z0: -R, w: 2 * R, d: 2 * R }))); } return { x: q.x, y: q.y, z: q.z, r: q.r, c: Math.cos(q.yaw), s: Math.sin(q.yaw), w }; }); }
  ray(ax, ay, az, dx, dy, dz, max) {
    if (Math.abs(ax - this.x) + Math.abs(az - this.z) > 4) { this.x = ax; this.z = az; this.near = this.list.filter((q) => Math.hypot(q.x - ax, q.z - az) < q.r + 40); } let best = max; this.back = false;
    for (const q of this.near) { const x = ax - q.x, z = az - q.z, t = Math.max(0, Math.min(best, -(x * dx + z * dz))); if (Math.hypot(x + dx * t, z + dz * t) > q.r + 1) continue; const d = q.w.ray(x * q.c - z * q.s, ay - q.y, x * q.s + z * q.c, dx * q.c - dz * q.s, dy, dx * q.s + dz * q.c, best); if (d < best) { best = d; this.back = q.w.back; } } return best;
  }
}

/** The walls of a level: 150 m to each side of the middle, or one or more places that the level names itself. */
export function wallsOf(level) {
  const list = [level.walled || { x0: -150, z0: -150, w: 300, d: 300 }].flat().map((a) => new Walls(level, a)); if (list.length < 2) return list[0];
  const at = (x, z) => list.find((w) => x >= w.x0 && z >= w.z0 && x < w.x0 + w.w && z < w.z0 + w.d) || list[0], more = level.copies && new Copies(level.copies()), all = { list, back: false, ray: (x, y, z, dx, dy, dz, max) => { const w = at(x, z); let d = w.ray(x, y, z, dx, dy, dz, max); all.back = w.back; if (more) { const e = more.ray(x, y, z, dx, dy, dz, d); if (e < d) { d = e; all.back = more.back; } } return d; }, inside: Walls.prototype.inside, between: Walls.prototype.between }; return all;
}
