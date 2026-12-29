import * as THREE from 'three';
import { clamp } from '../../../core/util.js';

// The body of a reef fish, from one photo of its side: see fish.js, and corn/shoal.js for those one sees from above.

/** One fish of a kind, `l` meters long, its head at +z. */
export function shape(k, fine) {
  const N = fine ? 24 : 8, S = k.b.length - 1, rows = fine ? [-1, -0.82, -0.45, 0, 0.45, 0.82, 1] : [-1, 0, 1], R = rows.length + 2, P = [], T = [], X = [], L = k.l; const at = (a, u) => { const f = u * S, i = Math.min(S - 1, Math.floor(f)); return a[i] + (a[i + 1] - a[i]) * (f - i); };
  for (const s of [1, -1]) { const o = P.length / 3; for (let i = 0; i <= N; i++) { const u = i / N, m = at(k.m, u), b = at(k.b, u), t = at(k.t, u); for (let j = 0; j < R; j++) { const r = rows[j - 1], v = j === 0 ? 0 : j === R - 1 ? 1 : clamp(m + r * b), z = j === 0 || j === R - 1 ? 0 : t * Math.sqrt(1 - r * r); P.push(s * z * L, (0.5 - v) * k.h * L, (0.5 - u) * L); T.push(k.at[0] + u * k.at[2], k.at[1] + v * k.at[3]); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < R - 1; j++) { const a = o + i * R + j, b = a + 1, c = a + R, d = c + 1; if (s > 0) X.push(a, b, c, b, d, c); else X.push(a, c, b, b, c, d); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(X); g.computeVertexNormals(); return g;
}
