import * as THREE from 'three';
import { MOUTH, N, R, SIDES, TAN, W, at as place, heightTo, heights, noise3, onDen } from './ball.js';
import { SUN, hour, regions } from './hours.js';
import { COLD, bogAt, coldAt, dunesAt, pond, riverAt } from './forms.js';

// What grows where, and what the hills do to the light. Worked out once for every meter of the ball, when the level is loaded: the star never moves, so a shadow of a hill is there for good.
// Four numbers for each point: how thickly it is grown over, how many flowers there are, how much of the star it sees, how much of the sky.

export const cover = new Uint8Array(6 * W * W * 4);
const V = THREE.Vector3, d = new V(), a = new V(), b = new V(), clamp = (v) => Math.max(0, Math.min(1, v)), step = (p, q, x) => { const t = clamp((x - p) / (q - p)); return t * t * (3 - 2 * t); }, o = {};
/** How thickly a place is grown over, by its region: bare and warm at noon, soft everywhere else. */
const LUSH = { noon: 0.46, morning: 0.88, dawn: 0.80, evening: 0.62, night: 0.84 }, BLOOM = { noon: 0.34, morning: 0.74, dawn: 0.50, evening: 0.46, night: 0.48 };
/** Wide beds of flowers, so that whoever goes straight ahead sees some in every region: where, and how many meters around. */
const BEDS = [[30, 13, 15], [66, -16, 19], [112, 22, 17], [205, -16, 20], [262, 18, 22], [330, 34, 16], [408, -14, 21], [520, 18, 20], [596, -20, 18], [716, 22, 18], [770, -18, 17], [880, 16, 20], [1010, 20, 18], [1080, -22, 20], [1180, -14, 19], [1240, 24, 18], [1340, 20, 20], [1400, -18, 22], [1480, 10, 20], [1535, -14, 18], [-14, -22, 13]].map(([a, l, r]) => [place(a, l), r]);
const DIRS = Array.from({ length: 6 }, (_, i) => [Math.cos(i * 1.0472), Math.sin(i * 1.0472)]);
const bed = (d, n) => { let m = 0; for (const [p, r] of BEDS) { const c = d.x * p.x + d.y * p.y + d.z * p.z; if (c > 0.985) m = Math.max(m, step(r * 1.25, r * 0.6, Math.acos(Math.min(1, c)) * R + n * 9)); } return m; };
/** One side of the cube. The light is only worked out for every other point, which is enough. */
export function survey2(s) {
  const [n, u, v] = SIDES[s], base = s * W * W, half = (W + 1) >> 1, lit = new Float32Array(half * half * 2), at = (i, j) => { const p = TAN[i], q = TAN[j], l = 1 / Math.sqrt(1 + p * p + q * q); return d.set((n[0] + u[0] * p + v[0] * q) * l, (n[1] + u[1] * p + v[1] * q) * l, (n[2] + u[2] * p + v[2] * q) * l); };
  for (let j = 0, k = 0; j < half; j++) for (let i = 0; i < half; i++, k += 2) {
    at(i * 2, j * 2); const h = heights[base + j * 2 * W + i * 2], e = d.dot(SUN); let sun = 1, sky = 0; if (e > -0.12) { const r0 = R + h + 0.35; let m = 9; for (let t = 1.6; t < 150 && m > -0.02; t *= 1.42) { const x = d.x * r0 + SUN.x * t, y = d.y * r0 + SUN.y * t, z = d.z * r0 + SUN.z * t, l = Math.sqrt(x * x + y * y + z * z), g = l - R; if (g > 27) break; m = Math.min(m, (g - Math.max(0, heightTo(x, y, z))) / t); } sun = step(-0.02, 0.035, m); }
    a.set(d.y, d.z, -d.x).cross(d).normalize(); b.crossVectors(d, a); for (const [c, q] of DIRS) for (const w of [5, 15]) { const f = w / R, g = heightTo(d.x + (a.x * c + b.x * q) * f, d.y + (a.y * c + b.y * q) * f, d.z + (a.z * c + b.z * q) * f); sky += Math.max(0, (g - h) / w); } lit[k] = sun; lit[k + 1] = 1 - clamp(sky / 12 * 1.9);
  }
  for (let j = 0, k = base; j < W; j++) for (let i = 0; i < W; i++, k++) {
    at(i, j); const { x, y, z } = d, h = heights[k], wide = noise3(x * 5.3 + 2, y * 5.3, z * 5.3), mid = noise3(x * 19, y * 19 + 5, z * 19), fine = noise3(x * 61, y * 61, z * 61 + 9), r = regions(hour(d) + wide * 14, o); let l = 0, f = 0, g0 = 1; for (const q in LUSH) { l += LUSH[q] * r[q]; f += BLOOM[q] * r[q]; }
    const low = step(9, 1.5, h) * 0.22 - step(12, 20, h) * 0.35, soft = clamp(step(-0.42, 0.42, (l - 0.5) * 1.5 + low + wide * 0.75 + mid * 0.7 + fine * 0.35)) * step(0.16, 0.75, h + fine * 0.35), bloom = step(0.02, 0.34, noise3(x * 11 + 7, y * 11, z * 11) * 0.8 + noise3(x * 37, y * 37 + 3, z * 37) * 0.55 + (f - 0.5) * 0.7 + bed(d, mid) * 0.9) * step(0.30, 0.65, soft) * step(0.5, 1.4, h);
    /* bare rock and gravel right in front of the way into the mountain */ const g = onDen(x, y, z), bare = g ? 1 - step(3.4, 1.6, Math.abs(g.z - MOUTH.z)) * step(MOUTH.x - 3.4, MOUTH.x - 2, g.x) * step(MOUTH.x + 6, MOUTH.x + 1.5, g.x) - step(13, 9, Math.abs(g.z - MOUTH.z)) * step(1.9, 0.9, Math.abs(g.x - MOUTH.x + 0.8)) * 0.8 : 1;
    /* nothing in the sand and in the dry river, but the banks are green */ if (r.noon > 0.02) { const e = riverAt(x, y, z), s = dunesAt(x, y, z), water = step(1.5, 0.5, h); g0 = 1 - r.noon * Math.max(s * (1 - water * 0.8), e * (1 - water) * 0.9); }
    /* moss all over the ridges of the bog, and hardly a flower */ let soft1 = soft, bloom1 = bloom; if (r.evening > 0.02) { const e = bogAt(x, y, z); if (e > 0) { soft1 += (step(0.12, 0.45, h) - soft) * e; bloom1 *= 1 - e * 0.75; } }
    /* where it freezes only a little moss is left, and nothing under the ice */ if (r.night > 0.02) { const e = coldAt(x, y, z); if (e > 0) { const on = h < COLD.y + 0.05 && pond(x, y, z).s < 1 ? 0 : 1; soft1 *= (1 - e * 0.62) * on; bloom1 *= (1 - e * 0.85) * on; } }
    const p = i / 2, q = j / 2, i0 = Math.min(half - 2, p | 0), j0 = Math.min(half - 2, q | 0), fx = p - i0, fy = q - j0, c = (j0 * half + i0) * 2, mix = (m) => (lit[c + m] * (1 - fx) + lit[c + 2 + m] * fx) * (1 - fy) + (lit[c + half * 2 + m] * (1 - fx) + lit[c + half * 2 + 2 + m] * fx) * fy;
    cover[k * 4] = soft1 * Math.max(0, bare) * g0 * 255; cover[k * 4 + 1] = bloom1 * Math.max(0, bare) * g0 * 255; cover[k * 4 + 2] = mix(0) * 255; cover[k * 4 + 3] = mix(1) * 255;
  }
}
/** One of the four numbers at a place, 0 to 1: `k` 0 grown over, 1 flowers, 2 star, 3 sky. */
export function coverAt(x, y, z, k) { const s = side(x, y, z), i = Math.round(s.a), j = Math.round(s.b); return cover[(s.s * W * W + (j + 1) * W + i + 1) * 4 + k] / 255; }
const q = { s: 0, a: 0, b: 0 }, K = 4 / Math.PI;
/** On which side of the cube a direction lies, and where: from 0 to N both ways. */
export function side(x, y, z) { const X = Math.abs(x), Y = Math.abs(y), Z = Math.abs(z); let n, u, v; if (X >= Y && X >= Z) { n = X; if (x > 0) { q.s = 0; u = y; v = z; } else { q.s = 1; u = z; v = y; } } else if (Y >= Z) { n = Y; if (y > 0) { q.s = 2; u = z; v = x; } else { q.s = 3; u = x; v = z; } } else { n = Z; if (z > 0) { q.s = 4; u = x; v = y; } else { q.s = 5; u = y; v = x; } } q.a = (Math.atan(u / n) * K + 1) * N / 2; q.b = (Math.atan(v / n) * K + 1) * N / 2; return q; }
/** Both as pictures for the graphics card, one layer for each side: for plants that find their own place there. */
export function maps() { const f = (d, t) => { const m = new THREE.DataArrayTexture(d, W, W, 6); if (t) { m.type = THREE.FloatType; m.format = THREE.RedFormat; m.internalFormat = 'R32F'; } m.minFilter = m.magFilter = THREE.NearestFilter; m.needsUpdate = true; return m; }; return { height: f(heights, true), cover: f(cover) }; }
