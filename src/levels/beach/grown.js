import { TAU, noise2, rng, smooth } from '../../core/util.js';
import { RUNWAY, airfield, rockyAt, runwayAt, shelfAt } from './island.js';
import { SEA, bluffAt, brineAt, canalAt, clear, height, ironAt, lushAt, outAt, profile, siteAt, streetAt, tended, tunnelAt, wayAt } from './layout.js';
import { site } from './sites.js';
import { sighted } from './wide/lines.js';
import { SITES } from './sites.js';
import { T } from './tile.js';
import { bushes } from './corn/place.js';

// What grows where, and what lies about: scrub that is thick in some places and thin in others, sea grape and dune grass along every beach, cactus, weeds beside the runway, stones, shells, and rocks on the windward side.
// Always the same for the same square of land. flora.js draws it. No three.js in here, see tile.js.

/** The first number of every kind. Most of them come in a few shapes. */
export const KIND = { scrub: 0, thicket: 6, grape: 12, pear: 14, turk: 16, tuft: 18, oats: 21, weed: 23, chip: 25, rock: 27, shell: 31, wrack: 35, tree: 37, ledge: 40 }, KINDS = 50;
/** Plants are kept in little squares of 16 m, so that only those in view need drawing. */
export const CELL = 16, CELLS = T / CELL;

/** Metres to the level ground along the runway, in any direction, and where planes come in and go out just above the ground. */
export const nearField = airfield;
export const flownOver = (x, z) => { const { along, side } = runwayAt(x, z); return Math.abs(side) < 19 && along > -90 && along < RUNWAY.len + 70; };
const seed = (i, j) => (Math.imul(i + 911, 73856093) ^ Math.imul(j + 577, 19349663)) >>> 0;

/** The trees of one square: x, y, z, size, turn, shape. Single ones, and little woods where the wind has let them be, all leaning the same way. */
function trees(i, j) {
  const R = rng(seed(i, j) + 5), out = [], x0 = i * T, z0 = j * T; if (outAt(x0 + T / 2, z0 + T / 2) > 40) return out;
  for (let n = 0; n < 34; n++) { const x = x0 + 1.5 + R() * (T - 3), z = z0 + 1.5 + R() * (T - 3), a = R(), s = R.range(0.72, 1.15), ry = 0.62 + R.range(-0.35, 0.35), f = Math.floor(R() * 3), wood = noise2(x * 0.011 + 30, z * 0.011 + 6); if (a > smooth(0.60, 0.80, wood) * 0.8 + 0.014) continue; if (outAt(x, z) > -13 || tended(x, z) > 0.5 || !clear(x, z, 1.6) || brineAt(x, z) > -5 || nearField(x, z) < 12 || flownOver(x, z) || sighted(x, z) || out.some((t) => Math.hypot(t[0] - x, t[2] - z) < 4.5)) continue; const y = height(x, z); if (y - SEA > 14) continue; out.push([x, y - 0.05, z, s, ry, f]); }
  return out;
}
export function treesIn(i0, i1, j0, j1) { const out = []; for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) for (const t of trees(i, j)) out.push(...t); return Float32Array.from(out); }

/** The overhang along the edge of the rock (see `shelfAt`), in pieces of about six metres that run into each other: x, y, z, turn, how much longer and higher. */
export const LEDGES = 5;
export function ledges(x0, z0, R) {
  const S = 2, n = T / S + 1, D = new Float32Array(n * n).fill(99), at = (x, z) => { const g = shelfAt(x, z, outAt(x, z)); return g && g.k > 0.55 ? g.d : 99; }, dots = [], out = []; for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) D[b * n + a] = at(x0 + a * S, z0 + b * S);
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) for (const [i, j] of [[1, 0], [0, 1]]) { if (a + i >= n || b + j >= n) continue; const p = D[b * n + a], q = D[(b + j) * n + a + i]; if (p > 90 || q > 90 || p < 0 === q < 0) continue; const f = p / (p - q); dots.push([x0 + (a + i * f) * S, z0 + (b + j * f) * S]); }
  // First where the edge crosses the border of the square: the neighbor puts one there too, and only one of them counts. Then always the next one a little further along, and at last what is still open between two
  const edge = ([x, z]) => x === x0 || z === z0 || x === x0 + T || z === z0 + T, near = (x, z) => out.reduce((m, o) => Math.min(m, Math.hypot(o[0] - x, o[1] - z)), 99), left = [];
  const lay = ([x, z], sx) => { const e = 1.6, gx = at(x + e, z) - at(x - e, z), gz = at(x, z + e) - at(x, z - e), l = Math.hypot(gx, gz); if (!(l > 0.5) || l > 20 || siteAt(x, z, true).d < 3 || canalAt(x, z).d < 6) return; out.push([x, z, gx / l, gz / l, shelfAt(x, z, outAt(x, z)).top, sx, x < x0 + T && z < z0 + T]); };
  for (const p of dots.filter(edge)) if (near(...p) > 4.3) lay(p, 0);
  while (dots.length) { let k = dots.findIndex((p) => near(...p) < 5.4); if (k < 0) k = 0; const p = dots.splice(k, 1)[0]; if (near(...p) < 4.3) left.push(p); else lay(p, 0); }
  while (left.length) { let k = 0, m = 0; left.forEach((p, i) => { const d = near(...p); if (d > m) { m = d; k = i; } }); if (m < 2.75) break; lay(left.splice(k, 1)[0], 0.8); }
  return out.filter((o) => o[6]).map(([x, z, gx, gz, top, sx]) => ({ x: x + gx * 0.5, y: SEA + top + 0.03, z: z + gz * 0.5, ry: Math.atan2(gx, gz), kind: Math.floor(R() * LEDGES * 2), sx: sx || R.range(0.97, 1.14), sy: (top + 1.5) / 2.3, sz: R.range(0.92, 1.12) }));
}

/** What one sees from the pot on Taylor's Hill, out to the sea: the whalers kept that free, so no tree stands there, and the bushes are low. */
const HILL = site('lookout'), LS = Math.sin(HILL.yaw), LC = Math.cos(HILL.yaw);
function seen(x, z) { const dx = x - HILL.x, dz = z - HILL.z, d = dx * LS + dz * LC; return d > 4 && d < 170 && Math.abs(dx * LC - dz * LS) < 3 + d * 0.34; }

/** Everything on one square, as places for the graphics card: m holds 16 numbers for each thing, at says where each kind begins in each little square. */
export function plantsIn(i, j, tile, low) {
  const R = rng(seed(i, j)), x0 = i * T, z0 = j * T, H = tile.H, N = T + 1, list = [], step = low ? 3.6 : 2.4;
  const ground = (x, z) => { const u = x - x0, v = z - z0; if (u < 0 || v < 0 || u >= T || v >= T) return height(x, z); const p = u | 0, q = v | 0, a = u - p, b = v - q, k = q * N + p; return a + b <= 1 ? H[k] + (H[k + 1] - H[k]) * a + (H[k + N] - H[k]) * b : H[k + N + 1] + (H[k + N] - H[k + N + 1]) * (1 - a) + (H[k + 1] - H[k + N + 1]) * (1 - b); };
  // Bushes beside the shore track in the south do not hang over it: the sail cart needs the room (wide/sailcart.js)
  const put = (kind, x, y, z, s, o = 0) => { const v = kind < KIND.pear || kind >= KIND.tree ? seen(x, z) : 0; if (v && kind >= KIND.tree && kind < KIND.ledge) return; if (v && kind < KIND.pear) { if (kind >= KIND.thicket && kind < KIND.grape) kind -= KIND.thicket; s *= 0.5; } const e = [kind, x, y, z, s * (o.sx || 1), s * (o.sy || 1), s * (o.sz || 1), o.rx || 0, o.ry ?? R() * TAU, o.rz || 0], d = kind < KIND.turk && x < -1885 && z < 168 ? wayAt(x, z).d : 99; if (d < 1.7) return; if (d < 4) { const k = Math.min(1, (d - 0.9) / (1.05 * s)); for (const q of [4, 5, 6]) e[q] *= k; } list.push(e); };
  const mid = outAt(x0 + T / 2, z0 + T / 2), mine = (x, z) => x >= x0 && z >= z0 && x < x0 + T && z < z0 + T;
  if (mid < 60) for (let c = 0; c < T; c += step) for (let d = 0; d < T; d += step) {
    const x = x0 + d + R() * step, z = z0 + c + R() * step, a = R(), b = R(), e = R(); if (!mine(x, z)) continue; const u = outAt(x, z); if (u > 6) continue; const g = tile.green[(z - z0 | 0) * T + (x - x0 | 0)], y = ground(x, z);
    if (u > -6) { const g = shelfAt(x, z, u), foot = g && g.k > 0.4; if (u > -4 && rockyAt(x, z, u) > 0.7 && a < (low ? 0.04 : 0.065) && (!foot || (g.d > 2 && g.d < 7) || a < 0.008)) put(KIND.rock + (R() * 4 | 0), x, y - 0.12, z, 0.45 + 1.15 * b * b, { sx: R.range(0.85, 1.3), sy: R.range(0.65, 1) }); continue; }
    const L = bluffAt(x, z).L, hill = L > 0.8, field = nearField(x, z), way = wayAt(x, z).d, plot = siteAt(x, z, true).d, wet = brineAt(x, z); if (wet > -0.8 || plot < 0.6 || way < 1 || streetAt(x, z) < 4 || field < -6 || (L > -1.5 && !hill) || (L > -4 && tunnelAt(x, z).d < 1.6) || ironAt(x, z) > 0.2) continue;
    if (field < 3) { if (a < 0.40) put(KIND.weed + (e * 2 | 0), x, y - 0.03, z, R.range(0.5, 0.85)); continue; }
    const town = tended(x, z), beach = hill ? 0 : smooth(-24, -9, u) * (rockyAt(x, z, u) > 0.3 ? 0.25 : 1), thick = lushAt(x, z);
    if (beach > 0.2 && b < beach) { if (u < -8.5 && u > -15 && a < 0.034 && clear(x, z, 1.5)) put(KIND.grape + (e * 2 | 0), x, y - 0.1, z, R.range(0.7, 1.35)); else if (a < 0.44 - town * 0.2) for (let k = 0; k < (low ? 1 : 3); k++) { const X = x + R.range(-1.1, 1.1), Z = z + R.range(-1.1, 1.1), Y = ground(X, Z) - 0.03, s = R.range(0.6, 1); if (Y - SEA < 1.92 || wayAt(X, Z).d < 1 || siteAt(X, Z, true).d < 0.3 || streetAt(X, Z) < 3.8) continue; put(KIND.tuft + (R() * 3 | 0), X, Y, Z, s); if (R() < 0.3) put(KIND.oats + (R() * 2 | 0), X, Y, Z, R.range(0.75, 1.05), { ry: R.range(-0.4, 0.4) }); } if (u > -15) continue; }
    if (a < (0.04 + g * (0.35 + 1.1 * thick)) * (1 - 0.35 * town) && (g > 0.04 || !town)) { const k = b < 0.16 ? 2 : noise2(x * 0.05 + 40, z * 0.05) > 0.5 ? 0 : 1, tall = !hill && g > 0.5 && way > 2.2 && town < 0.4 && b > 0.93 - 0.55 * smooth(0.45, 0.7, thick); put((tall ? KIND.thicket : KIND.scrub) + k * 2 + (e * 2 | 0), x, y - 0.08, z, tall ? R.range(0.75, 1.35) : R.range(0.7, 1.45) * (0.65 + g * 0.55), { sy: R.range(0.75, 1.25) }); }
    else if (g > 0.03 && b < 0.03) put(KIND.pear + (e * 2 | 0), x, y, z, R.range(0.8, 1.6)); else if (b > (hill ? 0.86 : 0.972)) put(KIND.turk + (e * 2 | 0), x, y - 0.02, z, R.range(0.8, 1.9));
    else if (b > 0.83) for (let k = 0; k < 3; k++) { const X = x + R.range(-1.5, 1.5), Z = z + R.range(-1.5, 1.5), s = 0.035 + 0.13 * R() ** 3; if (brineAt(X, Z) < 0 && siteAt(X, Z, true).d > 0.2 && wayAt(X, Z).d > 1.2) put(KIND.chip + (R() * 2 | 0), X, ground(X, Z) - s * 0.15, Z, s, { rx: R() * 0.6, rz: R() * 0.6 }); }
  }
  // What the sea has left: shells, bits of coral, brown weed
  if (Math.abs(mid) < 52) for (let n = 0; n < (low ? 900 : 1800); n++) { const x = x0 + R() * T, z = z0 + R() * T, a = R(), b = R(), u = outAt(x, z); if (u < -7 || u > 14) continue; const h = profile(u); if (h > 1.7 || (a < 0.86 ? Math.abs(h - 1) > 0.18 && b > 0.16 : Math.abs(h - 1.03) > 0.1) || rockyAt(x, z, u) > 0.2 || ironAt(x, z) > 0.1 || bluffAt(x, z).L > -1.5 || siteAt(x, z, true).d < 0.6) continue; const y = ground(x, z);
    if (a > 0.86) { put(KIND.wrack + (b * 2 | 0), x, y, z, R.range(0.3, 0.8)); continue; } const k = R() < 0.36 ? 0 : R() < 0.16 ? 1 : R() < 0.55 ? 2 : 3, s = [0.024, 0.03, 0.022, 0.019][k] * R.range(0.7, 1.5); put(KIND.shell + k, x, y + (k > 1 ? s * 0.15 : 0.002), z, s, { rz: R.range(-0.2, 0.2) }); }
  if (Math.abs(mid) < 60) for (const l of ledges(x0, z0, rng(seed(i, j) + 9))) put(KIND.ledge + l.kind, l.x, l.y, l.z, 1, l);
  // And the cactus that has its fixed place
  for (const s of SITES) for (const [dx, dz, k, size, ry] of s.pears || []) if (mine(s.x + dx, s.z + dz)) put(KIND.pear + k, s.x + dx, ground(s.x + dx, s.z + dz) - 0.07 * size, s.z + dz, size, { ry });
  for (const s of SITES) for (const [x, z, k, size, ry] of bushes(s)) if (mine(x, z)) put(KIND.thicket + k, x, ground(x, z) - 0.08, z, size, { ry });
  for (const [x, y, z, s, ry, f] of trees(i, j)) put(KIND.tree + f, x, y, z, s, { ry });
  // Sorted by kind, then by little square
  const C2 = CELLS * CELLS, slot = (q) => q[0] * C2 + Math.min(CELLS - 1, Math.max(0, Math.floor((q[3] - z0) / CELL))) * CELLS + Math.min(CELLS - 1, Math.max(0, Math.floor((q[1] - x0) / CELL))), at = new Uint16Array(KINDS * C2 + 1); for (const q of list) at[slot(q) + 1]++; for (let k = 0; k < KINDS * C2; k++) at[k + 1] += at[k]; const next = at.slice(), m = new Float32Array(list.length * 16);
  for (const q of list) { const o = next[slot(q)]++ * 16, [, x, y, z, sx, sy, sz, rx, ry, rz] = q, a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz); m[o] = c * e * sx; m[o + 1] = (a * f + b * e * d) * sx; m[o + 2] = (b * f - a * e * d) * sx; m[o + 4] = -c * f * sy; m[o + 5] = (a * e - b * f * d) * sy; m[o + 6] = (b * e + a * f * d) * sy; m[o + 8] = d * sz; m[o + 9] = -b * c * sz; m[o + 10] = a * c * sz; m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1; }
  return { m, at };
}
