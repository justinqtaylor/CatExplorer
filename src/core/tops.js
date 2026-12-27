import { Matrix4, Vector3 } from 'three';

// How high things are as they are drawn, for the small animals that walk on them. The boxes and mounds in physics.js are plainer than rocks, walls, hay, cushions, or a roof with snow on it, and an animal half as big as a cat visibly sinks in or floats there.
// It takes the triangles that walls.js has sorted already, one square metre at a time, when somebody gets there for the first time: painted once into a small map of heights, and from then on it only looks things up. It stops nobody; that is what the physics is for.

const N = 20, W = N + 1, LAYERS = 6, NONE = -1e9, KEEP = 400, A = new Matrix4(), v = new Vector3(), tri = new Float32Array(9);

export class Tops {
  /** `stones`: heaps of the same few rocks many times over (InstancedMesh), which are too much for walls.js and yet walked on. */
  constructor(walls, stones = []) { this.stones = stones; this.lists = !walls ? [] : walls.T ? [walls] : walls.list; this.maps = new Map(); this.painted = 0; }
  /** The height of what is drawn at x, z, if that is no more than `up` above and `down` below y, the height one walks on there. Otherwise null. */
  at(x, z, y, up, down) {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), key = ((X + 4096) * 8192 + Z + 4096) * 512 + Y + 128; let m = this.maps.get(key); if (m === undefined) { if (this.maps.size >= KEEP) this.maps.clear(); this.maps.set(key, (m = this.#paint(X, Y, Z))); } if (!m) return null;
    const u = (x - X) * N, w = (z - Z) * N, i = Math.min(N - 1, Math.floor(u)), j = Math.min(N - 1, Math.floor(w)), fu = u - i, fw = w - j; let sum = 0, n = 0; for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const k = (a ? fu : 1 - fu) * (b ? fw : 1 - fw); if (k < 1e-4) continue; const q = ((j + b) * W + i + a) * LAYERS; for (let l = 0; l < LAYERS; l++) { const h = m[q + l]; if (h > y + up) continue; if (h >= y - down) { sum += h * k; n += k; } break; } }
    return n > 0.05 ? sum / n : null;
  }
  /** One square metre: at every point of a grid the heights of all that faces up there, the highest first. */
  #paint(X, Y, Z) {
    let m = null; const put = (T, o, both) => {
      const ax = (T[o] - X) * N, ay = T[o + 1], az = (T[o + 2] - Z) * N, bx = (T[o + 3] - X) * N, by = T[o + 4], bz = (T[o + 5] - Z) * N, dx = (T[o + 6] - X) * N, dy = T[o + 7], dz = (T[o + 8] - Z) * N, D = (bz - dz) * (ax - dx) + (dx - bx) * (az - dz); if ((D < 1e-7 && D > -1e-7) || (D > 0 && !both)) return; const lo = Math.min(ay, by, dy), hi = Math.max(ay, by, dy); if (hi < Y - 0.4 || lo > Y + 1.4) return;
      // Steeper than about 75 degrees is a side and not a top
      if ((hi - lo) ** 2 > Math.abs(D) * 0.04 && Math.hypot((by - ay) * (dz - az) - (dy - ay) * (bz - az), (by - ay) * (dx - ax) - (dy - ay) * (bx - ax)) * N > Math.abs(D) * 3.7) return;
      const i1 = Math.min(N, Math.floor(Math.max(ax, bx, dx) + 1e-4)), j1 = Math.min(N, Math.floor(Math.max(az, bz, dz) + 1e-4)); for (let k = Math.max(0, Math.ceil(Math.min(az, bz, dz) - 1e-4)); k <= j1; k++) for (let l = Math.max(0, Math.ceil(Math.min(ax, bx, dx) - 1e-4)); l <= i1; l++) {
        const p = ((bz - dz) * (l - dx) + (dx - bx) * (k - dz)) / D, r = ((dz - az) * (l - dx) + (ax - dx) * (k - dz)) / D, s = 1 - p - r; if (p < -1e-4 || r < -1e-4 || s < -1e-4) continue; const h = p * ay + r * by + s * dy; if (h < Y - 0.4 || h > Y + 1.4) continue;
        m ||= new Float32Array(W * W * LAYERS).fill(NONE); const f = (k * W + l) * LAYERS; let g = 0; while (g < LAYERS && m[f + g] > h + 0.004) g++; if (g === LAYERS || m[f + g] > h - 0.004) continue; for (let v = LAYERS - 1; v > g; v--) m[f + v] = m[f + v - 1]; m[f + g] = h;
      }
    };
    const w = this.lists.find((q) => X >= q.x0 && Z >= q.z0 && X < q.x0 + q.w && Z < q.z0 + q.d); if (w) {
      const c = (X - w.x0) * w.d + Z - w.z0, { T, I, who, list } = w, seen = new Set(), still = new Map(); for (let y = Math.max(Y - 1, w.lo[c]); y <= Math.min(Y + 1, w.hi[c]); y++) { const q = w.from[c] + y - w.lo[c]; for (let i = w.first[q], e = w.first[q + 1]; i < e; i++) { const t = I[i]; if (seen.has(t)) continue; seen.add(t); let ok = still.get(who[t]); if (ok === undefined) still.set(who[t], (ok = stays(list[who[t]]))); if (ok) put(T, t * 9, ok > 1); } }
    }
    for (const o of this.stones) {
      const g = o.geometry, P = g.attributes.position.array, ix = g.index?.array, M = o.instanceMatrix.array, n = ix ? ix.length : P.length / 3; g.boundingSphere || g.computeBoundingSphere(); const R = g.boundingSphere.radius + g.boundingSphere.center.length(); for (let i = 0; i < o.count; i++) {
        A.fromArray(M, i * 16); const e = A.elements, r = R * A.getMaxScaleOnAxis(); if (Math.abs(e[12] - X - 0.5) > r + 0.5 || Math.abs(e[14] - Z - 0.5) > r + 0.5 || Math.abs(e[13] - Y - 0.5) > r + 1) continue; for (let t = 0; t < n; t += 3) { for (let j = 0; j < 3; j++) v.fromArray(P, (ix ? ix[t + j] : t + j) * 3).applyMatrix4(A).toArray(tri, j * 3); put(tri, 0, false); }
      }
    }
    this.painted++; return m;
  }
}
/** 0: it is not where it was any more when the level was built. 2: one can see its undersides as well, such as a cloth. */
function stays({ o, at }) { const a = at.elements, b = o.matrixWorld.elements; for (const i of [12, 13, 14, 0, 2, 5]) if (Math.abs(a[i] - b[i]) > 0.01) return 0; const both = [o.material].flat()[0].side === 2 || o.matrixWorld.determinant() < 0; for (; o; o = o.parent) if (!o.visible) return 0; return both ? 2 : 1; }
