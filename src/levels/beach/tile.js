import { MAP, basinAt, islandMaps, swellMap } from './island.js';
import { SEA, brineAt, cover, lines, low } from './layout.js';

// The land in squares: 64 m to a side, one point per metre, made when the cat comes near. And the whole island at once in points 8 m apart, for everything further away.
// No three.js in here: this runs in the workers, and on the page if there are none.

export const T = 64;
/** The coarse map covers the same place as MAP, and a little more to the north. */
export const BASE = { x0: MAP.x0, z0: MAP.z0, cell: 8, nx: 833, nz: 513 };

const F = new Float32Array(1), I = new Int32Array(F.buffer);
/** A number as a half float, the way the graphics card wants it. */
export const half = (v) => { F[0] = v; const b = I[0], s = (b >> 16) & 0x8000, e = ((b >> 23) & 255) - 112; if (e <= 0) return e < -10 ? s : s | (((b & 0x7fffff) | 0x800000) >> (14 - e)); return e > 30 ? s | 0x7bff : s | (e << 10) | ((b & 0x7fffff) >> 13); };

/** One square. H: heights, one point more to each side than there are metres. pos, nor: the same as corners of a mesh. field: height from the water, cover. lines: see `lines` in layout.js. */
export function makeTile(i, j) {
  const x0 = i * T, z0 = j * T, n = T + 3, G = new Float32Array(n * n), m = T + 1, H = new Float32Array(m * m), pos = new Float32Array(m * m * 3), nor = new Float32Array(m * m * 3), field = new Uint16Array(T * T * 4), line = new Uint16Array(T * T * 4), green = new Float32Array(T * T); let lo = 1e9, hi = -1e9;
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) G[b * n + a] = low(x0 + a - 1, z0 + b - 1);
  for (let b = 0; b < m; b++) for (let a = 0; a < m; a++) {
    const k = b * m + a, g = (b + 1) * n + a + 1, h = SEA + G[g], sx = (G[g + 1] - G[g - 1]) / 2, sz = (G[g + n] - G[g - n]) / 2, l = 1 / Math.hypot(sx, 1, sz); H[k] = h; pos[k * 3] = x0 + a; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z0 + b; nor[k * 3] = -sx * l; nor[k * 3 + 1] = l; nor[k * 3 + 2] = -sz * l; if (h < lo) lo = h; if (h > hi) hi = h;
    if (a < T && b < T) { const x = x0 + a, z = z0 + b, c = cover(x, z, h, Math.hypot(sx, sz)), e = lines(x, z), q = (b * T + a) * 4; green[q / 4] = c[0]; field[q] = half(G[g]); field[q + 1] = half(c[0]); field[q + 2] = half(c[1]); field[q + 3] = half(c[2]); for (let r = 0; r < 4; r++) line[q + r] = half(e[r]); }
  }
  return { i, j, H, pos, nor, field, line, green, lo, hi };
}

/** Some rows of the coarse map: heights, and the same with the cover as half floats. */
export function makeBase(from, to) {
  const { x0, z0, cell, nx } = BASE, n = to - from, H = new Float32Array(nx * n), field = new Uint16Array(nx * n * 4), L = new Float32Array(nx * (n + 2)); for (let b = -1; b <= n; b++) for (let a = 0; a < nx; a++) L[(b + 1) * nx + a] = low(x0 + a * cell, z0 + (from + b) * cell);
  for (let b = 0; b < n; b++) for (let a = 0; a < nx; a++) { const k = b * nx + a, g = k + nx, h = L[g], c = cover(x0 + a * cell, z0 + (from + b) * cell, SEA + h, Math.hypot(L[a < nx - 1 ? g + 1 : g] - L[a ? g - 1 : g], L[g + nx] - L[g - nx]) / (2 * cell)); H[k] = h; field[k * 4] = half(h); field[k * 4 + 1] = half(c[0]); field[k * 4 + 2] = half(c[1]); }
  return { from, H, field };
}

/** The map of the coast and the ponds as the shaders read it: metres out to sea, metres inside the brine. */
export function mapTexels() {
  const { sea } = islandMaps(), { x0, z0, cell, nx, nz } = MAP, deep = swellMap(), out = new Uint16Array(nx * nz * 4); for (let v = 0; v < nz; v++) for (let u = 0; u < nx; u++) { const k = v * nx + u, x = x0 + u * cell, z = z0 + v * cell, b = basinAt(x, z); out[k * 4] = half(sea[k]); out[k * 4 + 1] = half(b > -8 ? brineAt(x, z) : b); out[k * 4 + 2] = half(deep[k]); } return out;
}
