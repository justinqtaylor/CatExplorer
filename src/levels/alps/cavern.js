import { clamp, lerp, noise2, smooth } from '../../core/util.js';
import { SCOOPS, height } from './layout.js';

// The shape of the cave under the snow, as numbers only. `air` is roughly the distance to the nearest wall:
// above 0 in the open, below 0 inside snow or ice. The mesh, the collisions and the light all come from it.

export const DOOR = SCOOPS[0], DEEP = 125.4;
/** Terrain squares that are replaced by a finer piece with the opening in it. Whole metres. */
export const CUT = { x0: -67, x1: -52, z0: -49, z1: -38 };

/** The way in: x, z, floor, half-width, height. It bends, so that no daylight reaches the hall and nobody sees in. */
export const TUNNEL = [[-65.4, -44.1, 129.86, 0.8, 1.5], [-60.6, -44.1, 129.74, 0.56, 1.02], [-58.6, -44.25, 129.5, 0.62, 1.1], [-56.5, -45.7, 129.0, 0.7, 1.3], [-55.6, -48.4, 128.35, 0.76, 1.4], [-55.4, -52.5, 127.8, 0.85, 1.5], [-55.2, -57, 127.65, 1.0, 1.7]];
/** Rounded rooms: centre x, y, z, then radii. Together they are the hall. */
const ROOMS = [[-54, 126.6, -67.4, 12.2, 6.1, 9.2], [-64.6, 126.2, -68.6, 4.6, 3.9, 4.6], [-43.4, 126, -66.4, 4.2, 3.1, 4.8], [-55.2, 128.6, -58.9, 3.6, 2.5, 3.1], [-52, 127.4, -74.6, 6.2, 4.6, 4.4]];
/** Pillars of ice: x, z, radius at the waist. */
export const PILLARS = [[-59.4, -72.4, 0.5], [-47.6, -73.6, 0.58], [-60.6, -61.6, 0.42]];
export const POOL = { x: -52.3, z: -68.6, rx: 5.2, rz: 3.9 }, BALCONY = { x: -55.2, z: -59.2, y: 127.62 };
/** The ice run, from the balcony down to the pool: x, z, height. */
export const RUN = [[-53.6, -59.4, 127.62], [-50.6, -59.9, 127.3], [-47.3, -61.5, 126.55], [-46.3, -64.3, 125.85], [-48.4, -67.2, 125.4], [-51, -68.2, 125.3]];
/** Steps of snow along the wall for going back up. */
export const RAMP = [[-56.9, -59.6, 127.62], [-59.8, -60, 127.0], [-63.2, -62.4, 126.0], [-64, -65.4, 125.42]];

const sdSeg = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); return { t, d: Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) }; };
/** Nearest point of a line of points: distance, and the rest of the numbers blended there. `u` is how far along, 0 to 1. */
export function along(x, z, pts) { let best = null; for (let i = 1; i < pts.length; i++) { const s = sdSeg(x, z, pts[i - 1], pts[i]); if (!best || s.d < best.d) best = { ...s, i }; } const a = pts[best.i - 1], b = pts[best.i]; return { d: best.d, i: best.i, t: best.t, u: (best.i - 1 + best.t) / (pts.length - 1), v: a.slice(2).map((q, k) => lerp(q, b[k + 2], best.t)) }; }
const smin = (a, b, k) => { const h = clamp(0.5 + (b - a) / (2 * k)); return lerp(b, a, h) - k * h * (1 - h); }, smax = (a, b, k) => -smin(-a, -b, k);

const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Smooth 3D noise, 0 to 1. */
export function noise3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k), e = (q) => lerp(lerp(hash(i, j, k + q), hash(i + 1, j, k + q), u), lerp(hash(i, j + 1, k + q), hash(i + 1, j + 1, k + q), u), v); return lerp(e(0), e(1), w);
}

const len = (x, y) => Math.sqrt(x * x + y * y);
/** Inside the tunnel: an arch with a flat floor. Takes the nearest point of the line, as `along` returns it. */
function arch({ d, v: [f, w, h] }, y) { const r = Math.min(w, h / 2) * 0.86, qx = d - (w - r), qy = Math.abs(y - f - h / 2) - (h / 2 - r); return r - len(Math.max(qx, 0), Math.max(qy, 0)) - Math.min(Math.max(qx, qy), 0); }

const poolAt = (x, z) => Math.hypot((x - POOL.x) / POOL.rx, (z - POOL.z) / POOL.rz) + (noise2(x * 0.5 + 3, z * 0.5) - 0.5) * 0.16;
/** How far inside the edge of the bare, slippery ice a place is, in metres. Below 0 there is snow underfoot. */
export const slick = (x, z) => { const r = along(x, z, RUN); return Math.max((0.96 - poolAt(x, z)) * 4.4, Math.min(0.88 - r.d, (r.u - 0.05) * 9)); };
export function floor(x, z, t = along(x, z, TUNNEL)) {
  const p = poolAt(x, z), bump = (noise2(x * 0.55 + 7, z * 0.55 + 2) - 0.5) * 0.3 + (noise2(x * 1.7, z * 1.7 + 9) - 0.5) * 0.07; let f = lerp(DEEP - 0.1, DEEP + bump, smooth(0.94, 1.25, p));
  // Snow banked up against the walls, the balcony, the way back up, and the run with its raised edges
  const b = Math.hypot((x - BALCONY.x) / 2.9, (z - BALCONY.z) / 1.5); f = lerp(BALCONY.y, f, smooth(0.86, 1.32, b));
  const s = along(x, z, RAMP); f = Math.max(f, lerp(s.v[0] + bump * 0.2, f, smooth(0.75, 1.5, s.d)));
  const r = along(x, z, RUN), edge = 0.2 * smooth(0.5, 1.15, r.d) * smooth(0.05, 0.2, r.u) * smooth(1, 0.8, r.u), A = RUN[r.i - 1], B = RUN[r.i], out = smooth(-0.5, 0.5, Math.hypot(x + 51.5, z + 66) - Math.hypot(lerp(A[0], B[0], r.t) + 51.5, lerp(A[1], B[1], r.t) + 66)); f = lerp(r.v[0] + edge, f, smooth(1.0, lerp(1.6, 3.7, out), r.d)); return lerp(t.v[0], f, smooth(0.8, 1.9, t.d));
}

/** The hall and the inner half of the tunnel, for one column of air: give it x and z, then ask at any height. */
export function hall(x, z) {
  const t = along(x, z, TUNNEL), f = floor(x, z, t), rooms = ROOMS.map(([cx, cy, cz, a, b, c]) => { const X = x - cx, Z = z - cz; return [(X / a) ** 2 + (Z / c) ** 2, X * X / a ** 4 + Z * Z / c ** 4, cy, b]; }).filter((r) => r[0] < 2.6), posts = PILLARS.map(([px, pz, r]) => [len(x - px, z - pz), r]).filter((p) => p[0] < 3.2), rough = smooth(-60, -62, z);
  return (y) => {
    let a = t.d < 3 ? arch(t, y) : -9; for (const [p, q, cy, b] of rooms) { const Y = y - cy, k0 = Math.sqrt(p + (Y / b) ** 2), k1 = Math.sqrt(q + (Y / (b * b)) ** 2); a = smax(a, k1 < 1e-6 ? b : (k0 * (1 - k0)) / k1, 0.9); }
    for (const [d, r] of posts) { const h = (y - DEEP) / 6.4; a = smin(a, d - r * (1 + 14 * Math.abs(h - 0.42) ** 2.6) * (0.86 + 0.3 * noise3(x * 1.3, y * 0.9, z * 1.3)), 0.55); }
    if (a > -1.2 && a < 1.2 && rough > 0) { const up = smooth(0.3, 1.6, y - DEEP) * rough; if (up > 0) a += ((Math.abs(noise3(x * 0.42, y * 0.5, z * 0.42) - 0.5) - 0.22) * 1.5 + (Math.abs(noise3(x * 1.05 + 9, y * 1.2, z * 1.05) - 0.5) - 0.22) * 0.42) * up; }
    return y - f > 2.5 ? a : smin(a, (y - f) * 0.92, 0.14);
  };
}

/** The drift with the opening, for one column. `ground` is the coarse terrain it has to join up with. */
export function mouth(x, z, ground) {
  const inside = Math.min(x - CUT.x0, CUT.x1 - x, z - CUT.z0, CUT.z1 - z), w = smooth(0, 1.2, inside), e = 0.15, top = lerp(ground(x, z), height(x, z), w) - 0.02 * (1 - smooth(-0.1, 0.3, inside)), slope = len(ground(x + e, z) - ground(x - e, z), ground(x, z + e) - ground(x, z - e)) / (2 * e), k = 1 / len(1, slope), t = along(x, z, TUNNEL);
  // A cornice hangs over the way in, so it cannot be seen from above
  const u = x - DOOR.x, v = z - DOOR.z + 0.1, lx = u + 0.3 - v * v * 0.1, lz = Math.max(0, Math.abs(v) - 0.95), ly = 131.0 - v * v * 0.62, lip = Math.abs(u) < 2 && Math.abs(v) < 2.5;
  const f = (y) => { const near = t.d < 3 && y < 134, ragged = near && x < -57 && y > t.v[0] ? (noise3(x * 1.9, y * 1.9, z * 1.9) - 0.5) * 0.3 * smooth(0.1, 0.5, y - t.v[0]) : 0, a = smax((y - top) * k, near ? arch(t, y) + ragged : -9, 0.1); return lip ? smin(a, Math.sqrt(lx * lx + ((y - ly) * 1.15) ** 2 + lz * lz) - 0.3 - (noise3(x * 1.4 + 5, y * 1.4, z * 1.4) - 0.4) * 0.3, 0.2) : a; }; f.top = top; return f;
}

/** A box of samples that can be read anywhere in between. */
export class Grid {
  /** `column(x, z)` returns a function of height. */
  constructor([x0, y0, z0], [x1, y1, z1], cell, column) {
    this.o = [x0, y0, z0]; this.c = cell; const n = (this.n = [x1 - x0, y1 - y0, z1 - z0].map((d) => Math.ceil(d / cell) + 1)), [X, Y, Z] = n, D = (this.data = new Float32Array(X * Y * Z)); this.sx = Y; this.sz = X * Y;
    for (let k = 0; k < Z; k++) for (let i = 0; i < X; i++) { const f = column(x0 + i * cell, z0 + k * cell); for (let j = 0, p = k * this.sz + i * Y; j < Y; j++) D[p + j] = f(y0 + j * cell); }
  }
  has(x, y, z) { const [a, b, c] = this.o, n = this.n, s = this.c; return x >= a && y >= b && z >= c && x < a + (n[0] - 1) * s && y < b + (n[1] - 1) * s && z < c + (n[2] - 1) * s; }
  at(x, y, z) {
    const n = this.n, s = 1 / this.c, u = clamp((x - this.o[0]) * s, 0, n[0] - 1.001), v = clamp((y - this.o[1]) * s, 0, n[1] - 1.001), w = clamp((z - this.o[2]) * s, 0, n[2] - 1.001), i = u | 0, j = v | 0, k = w | 0, a = u - i, b = v - j, c = w - k, D = this.data, X = this.sx, Z = this.sz, p = k * Z + i * X + j;
    const e = (q) => { const l = D[q] + (D[q + 1] - D[q]) * b, m = D[q + X] + (D[q + X + 1] - D[q + X]) * b; return l + (m - l) * a; }, l = e(p); return l + (e(p + Z) - l) * c;
  }
  /** Which way leads out of the wall. */
  slope(x, y, z, out, e = this.c * 0.8) { out[0] = this.at(x + e, y, z) - this.at(x - e, y, z); out[1] = this.at(x, y + e, z) - this.at(x, y - e, z); out[2] = this.at(x, y, z + e) - this.at(x, y, z - e); const l = Math.hypot(...out) || 1; out[0] /= l; out[1] /= l; out[2] /= l; return out; }
  /** How far a ray gets before it hits something, up to `max`. */
  ray(x, y, z, dx, dy, dz, max) { let t = this.c * 0.6; while (t < max) { const d = this.at(x + dx * t, y + dy * t, z + dz * t); if (d < 0.01) return t; t += Math.max(this.c * 0.35, d * 0.8); } return max; }

  /** The surface as triangles, seen from the open side: one point in every cell the surface passes through, joined up with its neighbours. */
  mesh() {
    const [X, Y, Z] = this.n, D = this.data, s = this.c, [ox, oy, oz] = this.o, SX = this.sx, SZ = this.sz, id = new Int32Array(D.length).fill(-1), pos = [], ix = [], at = (i, j, k) => k * SZ + i * SX + j;
    for (let k = 0; k < Z - 1; k++) for (let i = 0; i < X - 1; i++) for (let j = 0; j < Y - 1; j++) {
      const p = at(i, j, k), c = [D[p], D[p + SX], D[p + 1], D[p + SX + 1], D[p + SZ], D[p + SZ + SX], D[p + SZ + 1], D[p + SZ + SX + 1]]; let m = 0; for (let q = 0; q < 8; q++) if (c[q] > 0) m |= 1 << q; if (m === 0 || m === 255) continue; let x = 0, y = 0, z = 0, n = 0;
      for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) { const da = c[a], db = c[a | b]; if (da > 0 === db > 0) continue; const t = da / (da - db); x += (a & 1) + (b === 1 ? t : 0); y += ((a >> 1) & 1) + (b === 2 ? t : 0); z += ((a >> 2) & 1) + (b === 4 ? t : 0); n++; }
      id[p] = pos.length / 3; pos.push(ox + (i + x / n) * s, oy + (j + y / n) * s, oz + (k + z / n) * s);
    }
    const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) ix.push(a, c, b, a, d, c); else ix.push(a, b, c, a, c, d); };
    for (let k = 1; k < Z - 1; k++) for (let i = 1; i < X - 1; i++) for (let j = 1; j < Y - 1; j++) {
      const p = at(i, j, k), o = D[p] > 0; if (o !== D[p + SX] > 0) quad(id[p], id[p - 1], id[p - 1 - SZ], id[p - SZ], o); if (o !== D[p + 1] > 0) quad(id[p], id[p - SZ], id[p - SZ - SX], id[p - SX], o); if (o !== D[p + SZ] > 0) quad(id[p], id[p - SX], id[p - SX - 1], id[p - 1], o);
    }
    return { pos, ix };
  }
}
