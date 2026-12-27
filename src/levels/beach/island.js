import { clamp, distToSegment, fbm, lerp, noise2, smooth } from '../../core/util.js';
import { COAST, ISLETS, PONDS, RUNWAY_ENDS, SALINA, STREET, WAYS } from './truth.js';
import { BARS } from './salt.js';
export { PONDS, WAYS } from './truth.js';

// The whole of Salt Cay, one metre for one metre. Its outline, ponds and roads are in truth.js, made from the open map; the walls of the salt ponds in salt.js, traced from above.
// +x runs along the main street, about north, +z inland (east). layout.js makes the ground from this. No three.js in here: the same code also runs in the workers that build the land.

/** Where one may go at all: everything beyond is open sea. */
export const LAND = { x0: -3500, z0: -240, w: 5760, d: 3330 };
export const inLand = (x, z, r = 0) => x > LAND.x0 + r && z > LAND.z0 + r && x < LAND.x0 + LAND.w - r && z < LAND.z0 + LAND.d - r;
/** The map of the coast and the ponds, 4 m between its points. The shaders read the same one. */
export const MAP = { x0: -3840, z0: -576, cell: 4, nx: 1601, nz: 1025 };

// ---- Distances ----
/** Which pieces of a way are near a square of the map. Every piece knows how far along its way it begins. */
const cells = (list, size, reach) => {
  const map = new Map(), f = (v) => Math.floor(v / size); list.forEach((w, n) => { for (let i = 1; i < w.p.length; i++) { const [ax, az] = w.p[i - 1], [bx, bz] = w.p[i], s = [ax, az, bx, bz, w.half, w.road, n, i]; for (let a = f(Math.min(ax, bx) - reach); a <= f(Math.max(ax, bx) + reach); a++) for (let b = f(Math.min(az, bz) - reach); b <= f(Math.max(az, bz) + reach); b++) {
    if (distToSegment((a + 0.5) * size, (b + 0.5) * size, ax, az, bx, bz) > reach + size * 0.72) continue; const k = (a + 2048) * 4096 + b + 2048; let l = map.get(k); if (!l) map.set(k, (l = [])); l.push(s); } } }); return (x, z) => map.get((f(x) + 2048) * 4096 + f(z) + 2048); };
export const waysNear = (list) => cells(list, 32, 42);
const wayCells = waysNear(Object.values(WAYS)), barCells = cells(BARS, 16, 8);
/** How far the nearest of the ways is, counted as if all of them were 1.1 m to each side, how far the nearest level road is, and how far to the left of its middle (`off`). No more than 42 m. */
const W = { d: 42, road: 42, off: 9 };
export function farWay(x, z) {
  W.d = W.road = 42; W.off = 9; const l = wayCells(x, z); if (l) for (const s of l) { const c = distToSegment(x, z, s[0], s[1], s[2], s[3]), d = c - s[4] + 1.1; if (d < W.d) { W.d = d; if (c < 4) W.off = Math.sign((s[2] - s[0]) * (z - s[1]) - (s[3] - s[1]) * (x - s[0])) * c * (s[2] < s[0] ? -1 : 1); } if (s[5] && d < W.road) W.road = d; } return W;
}

/** Signed distance to a closed outline: above zero inside. */
export function inside(p, x, z) { let d = 1e9, c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [ax, az] = p[j], [bx, bz] = p[i], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)), q = (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2; if (q < d) d = q; if (bz > z !== az > z && x < ((ax - bx) * (z - bz)) / (az - bz) + bx) c = !c; } return Math.sqrt(d) * (c ? 1 : -1); }

/** The same for a whole map at once: every point asks its neighbours which piece of the outline is nearest to them. */
function field(outlines, { x0, z0, cell, nx, nz }) {
  const S = [], near = new Int32Array(nx * nz).fill(-1), D = new Float32Array(nx * nz).fill(1e9), odd = new Uint8Array(nx * nz);
  const ask = (k, x, z, s) => { if (s < 0 || s === near[k]) return; const q = S[s], dx = q[2] - q[0], dz = q[3] - q[1], t = clamp(((x - q[0]) * dx + (z - q[1]) * dz) / (dx * dx + dz * dz || 1)), a = x - q[0] - dx * t, b = z - q[1] - dz * t, d = a * a + b * b; if (d < D[k]) { D[k] = d; near[k] = s; } };
  for (const p of outlines) for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [ax, az] = p[j], [bx, bz] = p[i], s = S.length, l = Math.hypot(bx - ax, bz - az); S.push([ax, az, bx, bz]);
    for (let q = 0, n = Math.max(1, Math.ceil(l / cell)); q <= n; q++) { const u = Math.round((lerp(ax, bx, q / n) - x0) / cell), v = Math.round((lerp(az, bz, q / n) - z0) / cell); for (let b = v - 1; b <= v + 1; b++) for (let a = u - 1; a <= u + 1; a++) if (a >= 0 && b >= 0 && a < nx && b < nz) ask(b * nx + a, x0 + a * cell, z0 + b * cell, s); }
    // Every crossing of a row of the map turns what lies beyond it from outside to inside, or back
    for (let v = Math.max(0, Math.ceil((Math.min(az, bz) - z0) / cell)); v < nz && z0 + v * cell < Math.max(az, bz); v++) { const z = z0 + v * cell; if (bz > z === az > z) continue; const u = Math.max(0, Math.ceil((((ax - bx) * (z - bz)) / (az - bz) + bx - x0) / cell)); if (u < nx) odd[v * nx + u] ^= 1; }
  }
  for (let pass = 0; pass < 2; pass++) {
    for (let v = 0; v < nz; v++) { const z = z0 + v * cell; for (let u = 0; u < nx; u++) { const k = v * nx + u, x = x0 + u * cell; if (u) ask(k, x, z, near[k - 1]); if (v) { ask(k, x, z, near[k - nx]); if (u) ask(k, x, z, near[k - nx - 1]); if (u < nx - 1) ask(k, x, z, near[k - nx + 1]); } } for (let u = nx - 2; u >= 0; u--) ask(v * nx + u, x0 + u * cell, z, near[v * nx + u + 1]); }
    for (let v = nz - 1; v >= 0; v--) { const z = z0 + v * cell; for (let u = nx - 1; u >= 0; u--) { const k = v * nx + u, x = x0 + u * cell; if (u < nx - 1) ask(k, x, z, near[k + 1]); if (v < nz - 1) { ask(k, x, z, near[k + nx]); if (u) ask(k, x, z, near[k + nx - 1]); if (u < nx - 1) ask(k, x, z, near[k + nx + 1]); } } for (let u = 1; u < nx; u++) ask(v * nx + u, x0 + u * cell, z, near[v * nx + u - 1]); }
  }
  for (let v = 0; v < nz; v++) { let c = 0; for (let u = 0; u < nx; u++) { const k = v * nx + u; c ^= odd[k]; D[k] = Math.sqrt(D[k]) * (c ? 1 : -1); } } return D;
}

let sea = null, pond = null;
/** The two distances the workers need: they get them from the page and do not work them out again. */
export const islandMaps = () => { if (!sea) { sea = field([COAST, ...ISLETS], MAP); for (let k = 0; k < sea.length; k++) sea[k] = -sea[k]; pond = field([SALINA, ...PONDS.map((q) => q.p)], MAP); } return { sea, pond }; };
export const useMaps = (m) => { sea = m.sea; pond = m.pond; };
const read = (a, x, z) => { const { x0, z0, cell, nx, nz } = MAP, u = clamp((x - x0) / cell, 0, nx - 1.001), v = clamp((z - z0) / cell, 0, nz - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * nx + i; return (a[k] * (1 - f) + a[k + 1] * f) * (1 - g) + (a[k + nx] * (1 - f) + a[k + nx + 1] * f) * g; };
/** Metres out to sea from the coast, wherever that is. Below zero on dry land. */
export function outAt(x, z) { if (!sea) islandMaps(); const { x0, z0, cell, nx, nz } = MAP, cx = clamp(x, x0, x0 + (nx - 1) * cell), cz = clamp(z, z0, z0 + (nz - 1) * cell); return read(sea, cx, cz) + (cx === x && cz === z ? 0 : Math.hypot(x - cx, z - cz)); }
/** Metres inside the nearest pond, whatever stands or lies in it. */
/** The same distance as the waves know it. Lines at the same distance from a bay meet in a sharp corner in its middle; out at sea they bend round softly, the more the further out. */
let swell = null; const soft = (a, r) => { const { nx, nz } = MAP; let b = a; for (let k = 0; k < 2; k++) { const h = new Float32Array(a.length), v = new Float32Array(a.length), n = 2 * r + 1; for (let j = 0; j < nz; j++) { const o = j * nx; let s = 0; for (let i = -r; i <= r; i++) s += b[o + clamp(i, 0, nx - 1)]; for (let i = 0; i < nx; i++) { h[o + i] = s / n; s += b[o + Math.min(nx - 1, i + r + 1)] - b[o + Math.max(0, i - r)]; } } const s = new Float64Array(nx); for (let j = -r; j <= r; j++) { const o = clamp(j, 0, nz - 1) * nx; for (let i = 0; i < nx; i++) s[i] += h[o + i]; } for (let j = 0; j < nz; j++) { const o = j * nx, p = Math.min(nz - 1, j + r + 1) * nx, q = Math.max(0, j - r) * nx; for (let i = 0; i < nx; i++) { v[o + i] = s[i] / n; s[i] += h[p + i] - h[q + i]; } } b = v; } return b; };
export function swellMap() { if (swell) return swell; const { sea: a } = islandMaps(), b = soft(a, 3), c = soft(a, 9); swell = new Float32Array(a.length); for (let k = 0; k < a.length; k++) { const u = a[k], s = clamp((u - 6) / 16, 0, 1), t = clamp((u - 24) / 40, 0, 1); swell[k] = u > 6 ? lerp(lerp(u, b[k], s * s * (3 - 2 * s)), c[k], t * t * (3 - 2 * t)) : u; } return swell; }
/** Metres out to sea along the way the waves come in. */
export const swellAt = (x, z) => read(swellMap(), x, z);
export const basinAt = (x, z) => { if (!sea) islandMaps(); return read(pond, x, z); };
/** How far it is to the nearest causeway through the ponds, below zero on it. No more than 8 m. */
export function barAt(x, z) { let d = 8; const l = barCells(x, z); if (l) for (const s of l) d = Math.min(d, distToSegment(x, z, s[0], s[1], s[2], s[3]) - s[4]); return d < 8 ? d + (noise2(x * 0.31 + 5, z * 0.31) - 0.5) * 0.7 : d; }
/** Which way it goes out to sea fastest: x and z of a step of length 1. */
export function seaward(x, z) { const e = 3, a = outAt(x + e, z) - outAt(x - e, z), b = outAt(x, z + e) - outAt(x, z - e), l = Math.hypot(a, b) || 1; return [a / l, b / l]; }
/** The place `out` metres from the coast that is nearest to x, z. */
export function coastAt(x, z, out = 0) { for (let i = 0; i < 6; i++) { const d = outAt(x, z) - out; if (Math.abs(d) < 0.05) break; const [a, b] = seaward(x, z); x -= a * d; z -= b * d; } return [x, z]; }

// ---- Victoria Street ----
const slope = STREET.map((_, i) => { const g = (a, b) => (STREET[b][1] - STREET[a][1]) / (STREET[b][0] - STREET[a][0]), l = i ? g(i - 1, i) : 0, r = i < STREET.length - 1 ? g(i, i + 1) : 0; return i && i < STREET.length - 1 ? (l * r > 0 ? (2 * l * r) / (l + r) : 0) : l || r; });
/** The middle of the road at x: one soft curve through its points. */
export function roadZ(x) { let a = 0, b = STREET.length - 1; if (x <= STREET[0][0]) return STREET[0][1]; if (x >= STREET[b][0]) return STREET[b][1]; while (b - a > 1) { const m = (a + b) >> 1; if (STREET[m][0] > x) b = m; else a = m; } const h = STREET[b][0] - STREET[a][0], t = (x - STREET[a][0]) / h, q = t * t, c = q * t; return (2 * c - 3 * q + 1) * STREET[a][1] + (c - 2 * q + t) * h * slope[a] + (3 * q - 2 * c) * STREET[b][1] + (c - q) * h * slope[b]; }

// ---- The runway ----
/** From its end by the terminal to the far one, half its width, and where the level ground beside it ends. */
export const RUNWAY = { a: RUNWAY_ENDS[0], b: RUNWAY_ENDS[1], half: 11, strip: 24, y: 2.2 };
RUNWAY.len = Math.hypot(RUNWAY.b[0] - RUNWAY.a[0], RUNWAY.b[1] - RUNWAY.a[1]); RUNWAY.t = [(RUNWAY.b[0] - RUNWAY.a[0]) / RUNWAY.len, (RUNWAY.b[1] - RUNWAY.a[1]) / RUNWAY.len];
/** From metres along the runway and metres to the side of the terminal to a place on the island, and back. */
export const onRunway = (along, side = 0) => [RUNWAY.a[0] + RUNWAY.t[0] * along + RUNWAY.t[1] * side, RUNWAY.a[1] + RUNWAY.t[1] * along - RUNWAY.t[0] * side];
export const runwayAt = (x, z) => { const dx = x - RUNWAY.a[0], dz = z - RUNWAY.a[1]; return { along: dx * RUNWAY.t[0] + dz * RUNWAY.t[1], side: dx * RUNWAY.t[1] - dz * RUNWAY.t[0] }; };
/** The level ground of the airfield: the runway, the apron in front of the terminal and what lies between. Metres outside its edge, below zero inside. */
export const airfield = (x, z) => { const { along, side } = runwayAt(x, z); return Math.min(Math.max(Math.abs(side) - RUNWAY.strip, -along - 10, along - RUNWAY.len - 10), Math.max(42 - along, along - 142, 20 - side, side - 98)); };
/** Turned so that local +z looks from the terminal to the runway, and local x runs along it. */
export const RUNWAY_YAW = Math.atan2(-RUNWAY.t[1], RUNWAY.t[0]);

// ---- The land ----
/** Hills: x, z, how wide, how high. Taylor's Hill over Whale House Bay is the highest place on the island. */
const HILLS = [[640, 2150, 150, 13], [820, 2330, 90, 7], [470, 1900, 120, 5], [180, 1560, 190, 5], [-120, 1480, 150, 4], [760, 1230, 140, 4], [1500, 2180, 130, 6], [1750, 2420, 120, 7], [1990, 2820, 90, 6], [-760, 760, 120, 3], [-2250, 230, 130, 6], [-2700, 260, 120, 5], [-3080, 90, 110, 6], [-3330, 70, 60, 5], [-1950, 280, 90, 4], [-1460, 620, 90, 3], [620, -50, 80, 3], [900, 150, 120, 4], [-1150, 1330, 60, 3]];
/** Rolling land: how high above the flat, given how far it is to the sea, to a pond and to a road. Behind North Bay old beaches lie one behind the other, long low waves of sand. */
export function hillAt(x, z, u, pond, road) {
  const town = smooth(560, 470, x) * smooth(-1900, -1780, x) * smooth(420, 300, z); if (u > -6 || town >= 1) return 0; const { along, side } = runwayAt(x, z), da = Math.max(-along - 10, along - RUNWAY.len - 10, 0), strip = Math.hypot(da, Math.max(0, Math.abs(side) - (side > 0 ? lerp(104, 27, smooth(170, 290, along)) : 27)));
  const free = (1 - town) * smooth(-8, -60, u) * smooth(-2, -40, pond) * smooth(3, 34, road) * smooth(0, 34, strip); if (free <= 0) return 0; let h = fbm(x * 0.008 + 3, z * 0.008 + 8, 3) * 3.2 - 1.0;
  const north = smooth(430, 620, x) * smooth(1300, 700, z) * smooth(-420, -300, u); if (north > 0) h += north * (0.5 + 0.8 * Math.sin(u * 0.17 + 3 * noise2(x * 0.006, z * 0.006)) * (0.6 + 0.8 * noise2(x * 0.02, z * 0.02)));
  for (const [hx, hz, r, y] of HILLS) { const dx = x - hx, dz = z - hz; if (dx * dx + dz * dz > r * r * 3.6) continue; const d = Math.hypot(dx, dz) / r; h += y * Math.exp(-d * d * 1.6) * smooth(1.9, 1.3, d); } return Math.max(0, h + (noise2(x * 0.05 + 9, z * 0.05) - 0.5) * 1.4) * free;
}
/** Long Bay, the beach of the windward side, and North Bay: sand all the way. South and east of them the coast is rock: 0 to 1. */
function stony(x, z) {
  const long = noise2(x * 0.013 + 4, z * 0.013 + 11); let side = Math.max(smooth(1990, 2060, z) * smooth(470, 530, x), smooth(1330, 1300, z) * smooth(1130, 1210, z) * smooth(-900, -1000, x), smooth(-985, -1010, x) * smooth(1330, 1400, z), smooth(-1560, -1640, x) * smooth(470, 560, z), smooth(-1950, -2050, x) * 0.98 * (z > 330 ? 1 : smooth(0.35, 0.5, long)), smooth(460, 500, x) * smooth(760, 680, x) * smooth(30, 0, z), smooth(-3180, -3260, x)); if (side <= 0) return 0;
  // Round the north-east point the sand of North Bay goes on
  if (x > 1000 && z > 1200) side *= smooth(0.45, 0.1, seaward(x, z)[0]); return side <= 0 ? 0 : side * smooth(0.22, 0.34, long);
}
/** The edge of that rock does not follow the line of the coast: it has little bays and noses. How many metres further out it is at this place. */
const nose = (x, z) => (noise2(x * 0.052 + 17, z * 0.052 + 5) - 0.5) * 9 + (noise2(x * 0.15 + 2, z * 0.15 + 31) - 0.5) * 3.4 - 0.8;
export function rockyAt(x, z, u) {
  if (u > 14 || u < -16) return 0; const side = stony(x, z); if (side <= 0) return 0; const n = (noise2(x * 0.23 + 3, z * 0.23 + 8) - 0.5) * 5 + (noise2(x * 0.7, z * 0.7) - 0.5) * 2, d = u - nose(x, z) * smooth(0.5, 0.9, side); return side * smooth(6.5, 4, d + n) * smooth(-10, -5, u + n * 0.6);
}
/** Where the rock stands above the water as a shelf: k 0 to 1, d metres out from its edge, top how high it is there. Round Little Bluff it has a shape of its own. */
const shelf = { k: 0, d: 0, top: 0 };
export function shelfAt(x, z, u) {
  if (u > 36 || u < -16 || (x > 440 && x < 790 && z < 60)) return null; const k = smooth(0.62, 0.92, stony(x, z)); if (k <= 0) return null; shelf.k = k; shelf.d = u - nose(x, z); shelf.top = 1.52 + 0.62 * smooth(0.25, 0.75, noise2(x * 0.021 + 6, z * 0.021 + 21)); return shelf;
}
