import { clamp, distToPath, distToSegment, fbm, lerp, noise2, smooth } from '../../core/util.js';

// Where everything on the beach is. The sea lies toward -z, the cliffs toward +z. Heights in here count from the middle water level, SEA is added at the end:
// the shared code takes everything below y = 0 for deep water, and this beach has a sea of its own.

export const SEA = 20, SIZE = 250, BOUND = 104;
/** How high the water stands at low and at high tide, and how far a wave can climb above that. */
export const LOW = -1.05, HIGH = 0.8, RUN = 0.26;

/** The bay: the line where the middle water level meets the sand. Also written in GLSL, in sea.js. */
export const shoreZ = (x) => { const X = Math.min(Math.abs(x), 80); return -0.0026 * X * X + 1.8 * Math.sin(x * 0.055 + 0.6); };
/** Metres out to sea from that line. Negative on the dry side. */
export const outAt = (x, z) => shoreZ(x) - z;

/** The beach from the side: metres out to sea, height. A steep upper part, then a wide flat floor that only low tide uncovers. */
const PROFILE = [[-60, 3.6], [-36, 3.1], [-22, 2.75], [-14, 2.3], [-7, 1.65], [0, 0.9], [6, 0.32], [12, -0.12], [20, -0.46], [34, -0.82], [50, -1.16], [64, -1.8], [80, -3], [110, -5.6], [200, -9], [4000, -12]];
const raw = (u) => { let i = 1; while (i < PROFILE.length - 1 && PROFILE[i][0] < u) i++; const [a, p] = PROFILE[i - 1], [b, q] = PROFILE[i]; return lerp(p, q, clamp((u - a) / (b - a))); };
const TAB = Float32Array.from({ length: 561 }, (_, i) => { const u = -60 + i * 0.5; let s = 0; for (let k = -6; k <= 6; k++) s += raw(u + k * 0.6); return s / 13; });
export const profile = (u) => { const t = (u + 60) * 2; if (t <= 0) return TAB[0]; if (t >= 560) return raw(u); const i = t | 0; return lerp(TAB[i], TAB[i + 1], t - i); };
/** How far out the edge of the water is when it stands at `y`. */
export function edgeAt(y) { let a = -20, b = 90; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (profile(m) > y) a = m; else b = m; } return a; }

export const PLACES = {
  spawn: { x: 1, z: 22, yaw: Math.PI }, van: { x: -17, z: 21.5, yaw: Math.PI - 0.12 }, tower: { x: 11, z: 9.5, yaw: 0.25 }, pier: { x: 34, z0: 13, z1: -62 }, portal: { x: -61, z: 13.5, yaw: 2.2 },
  bar: { x: 4, z: -61, rx: 13, rz: 6 }, hammock: { a: [-29.6, 17.4], b: [-26.1, 14.6] }, fire: { x: -13.5, z: 14.5 }, seal: { x: 70.2, z: -20.6 },
  castles: [[-3.5, 7.2, 0.4], [21.5, 8.4, 1.9], [-38, 2.6, 3.1]],
};
/** Pools in the rock on the flat floor to the west: x, z, radius, depth of the basin. */
export const POOLS = [[-41, -23, 1.9], [-46.5, -27.5, 1.45], [-49.5, -21, 2.2], [-54, -29.5, 1.6], [-44.5, -34, 1.7]];
/** Worn tracks over the dunes. */
export const PATHS = [[[1, 30], [1, 20], [2, 10]], [[-13, 18], [-6, 16], [1, 17]], [[-61, 16], [-48, 14], [-34, 12], [-22, 15]], [[34, 19], [24, 17], [10, 18], [1, 19]]];
/** Rocks standing in the sea: x, z, radius, height. */
const STACKS = [[-44, -88, 8, 15], [-56, -78, 4.5, 6.5], [27, -106, 6, 9], [63, -84, 5, 7.5], [-6, -118, 4, 4]];

/** The way through the point in the east: x, z, height of the floor, half its width. The first one is the opening to the sea, the last one the dry way out. */
export const TUNNEL = [[60.5, -36, -0.62, 2.6], [62, -30.5, -0.42, 2.1], [65, -25.5, 0.25, 2], [68, -20.8, 1.32, 4.1], [65.6, -15.4, 1.55, 1.35], [62.6, -10.6, 1.5, 1.15], [60, -6.5, 1.3, 1.6]];
/** Nearest point of that way: how far off it is, how high its floor, how wide it is there, and how far along, 0 to 6. */
export function tunnelAt(x, z) {
  let best = 1e9, y = 0, w = 1, s = 0; for (let i = 1; i < TUNNEL.length; i++) { const [ax, az, ay, aw] = TUNNEL[i - 1], [bx, bz, by, bw] = TUNNEL[i], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)), W = lerp(aw, bw, t), d = Math.hypot(x - ax - dx * t, z - az - dz * t) - W; if (d < best) { best = d; y = lerp(ay, by, t); w = W; s = i - 1 + t; } }
  return { d: best, y, w, s };
}

const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
/** Metres behind the foot of the cliffs, and how high they are there. Negative on the beach. */
export function cliffAt(x, z) {
  const end = -62 - 26 * noise2(x * 0.012 + 40, 3.3) - smooth(120, 900, Math.abs(x)) * (x < 0 ? 520 : 260) * (0.35 + noise2(x * 0.0021 + 7, 9.1));
  const back = z - 35 - 3 * Math.sin(x * 0.047 + 2), west = Math.min(-x - 75 - 5 * Math.sin(z * 0.075 + 1), (z - end) * 0.8), east = Math.min(x - 80 - 4 * Math.sin(z * 0.08), (z - end) * 0.8), point = 9 - distToSegment(x, z, 90, -19, 57, -22);
  let L = smax(smax(back, west, 9), east, 9); L = smax(L, point, 5); const n = fbm(x * 0.13 + 30, z * 0.13 + 30, 3) - 0.5, rib = Math.abs(noise2(x * 0.42 + 9, z * 0.42 + 5) - 0.5); L += n * 4.6 + (rib - 0.25) * 1.7;
  return { L, top: lerp(13.5 + 4 * (noise2(x * 0.02 + 5, z * 0.02 + 5) - 0.5), 7.2, smooth(-6, 3, point - Math.max(back, west, east)) ) };
}

/** The ground as if nothing had been dug out of the point. */
export function whole(x, z) {
  const u = outAt(x, z), { L, top } = cliffAt(x, z); let h = profile(u);
  if (L < 6) {
    // Dunes under the cliffs, with room for the van, the tower and the tracks between them
    const v = PLACES.van, t = PLACES.tower, open = Math.min(smooth(6.5, 12, Math.hypot(x - v.x, (z - v.z) * 1.15)), smooth(3, 7.5, Math.hypot(x - t.x, z - t.z)), smooth(1, 4.2, Math.min(...PATHS.map((p) => distToPath(x, z, p)))), smooth(3, 9, Math.hypot(x - PLACES.portal.x, z - PLACES.portal.z)), smooth(1.8, 4.5, Math.abs(x - PLACES.pier.x) + Math.max(0, 10 - z)), smooth(2.6, 5.5, Math.hypot(x + 27.8, z - 16)));
    const d = smooth(-10.5, -19, u) * open; if (d > 0) { const a = noise2(x * 0.085 + 3, z * 0.12 + 8), b = noise2(x * 0.2 + 60, z * 0.24 + 8); h += d * (Math.max(0, a - 0.28) * 3.1 + b * 0.55 - 0.1); }
    // The flat floor has shallow hollows, where water stays behind
    h += smooth(9, 16, u) * smooth(75, 55, u) * (noise2(x * 0.11 + 5, z * 0.16 + 5) - 0.5) * 0.17 + (noise2(x * 0.5, z * 0.5) - 0.5) * 0.05 * smooth(2, -8, u);
    // The sandbar, and the tongue of sand that leads out to it
    const B = PLACES.bar, r = Math.hypot((x - B.x - 2 * Math.sin(z * 0.2)) / B.rx, (z - B.z) / B.rz), way = Math.abs(x - B.x + 3 - 2.4 * Math.sin(z * 0.11)); h = Math.max(h, lerp(h, -0.44 + 0.06 * noise2(x * 0.3, z * 0.3), smooth(1.35, 0.55, r)), u > 20 && u < 62 ? lerp(h, -0.6, smooth(6.5, 2.2, way)) : -99);
    for (const [px, pz, pr] of POOLS) h = lerp(h, Math.max(h, profile(outAt(px, pz)) + 0.02), smooth(pr + 4, pr + 1, Math.hypot(x - px, z - pz)));
  }
  if (L > -4) { const foot = 0.10 * smooth(-3.6, 0.6, L), wall = 0.9 * smooth(0, 4.4, L); h = lerp(h, Math.max(h, 0) + top, foot + wall) + Math.max(0, L - 5) * 0.035; if (L > 6) h += smooth(8, 40, L) * (noise2(x * 0.05, z * 0.05) - 0.4) * 2.4; }
  // The hills behind, seen from far off
  const back = z - 60; if (back > 0 || Math.abs(x) > 130) { const k = smooth(0, 620, Math.max(back, 0) + Math.max(0, Math.abs(x) - 190) * 0.3) * smooth(4, 60, L); h += k * (30 + 120 * fbm(x * 0.0032 + 11, z * 0.0032 + 4, 4)); }
  for (const [sx, sz, r, top2] of STACKS) { const d = Math.hypot(x - sx, z - sz); if (d < r * 1.7) { const e = r - d + (fbm(x * 0.24 + sx, z * 0.24, 2) - 0.5) * 4; h = Math.max(h, lerp(h, top2 * (0.8 + 0.4 * noise2(x * 0.3, z * 0.3)), smooth(-0.6, 2.2, e))); } }
  return h;
}

/** The point with the way through it cut out. */
export function low(x, z, h = whole(x, z)) { if (x < 50 || x > 78 || z < -42 || z > 0) return h; const t = tunnelAt(x, z), wob = (noise2(x * 0.6 + 4, z * 0.6) - 0.5) * 0.9; return h > t.y ? lerp(t.y + (noise2(x * 0.8, z * 0.8) - 0.5) * 0.1, h, smooth(0, 0.9, t.d + wob * smooth(0.2, 1.5, h - t.y))) : h; }
export const height = (x, z) => SEA + low(x, z);

/** What covers the ground: plants on the dunes, how rocky it is, and how far under the rock. */
export function cover(x, z, h, slope) {
  const u = outAt(x, z), y = h - SEA, { L } = cliffAt(x, z), path = Math.min(...PATHS.map((p) => distToPath(x, z, p))), v = PLACES.van;
  const green = smooth(-12.5, -19, u) * smooth(2, -2, L) * smooth(0.9, 2.6, path) * smooth(5, 9, Math.hypot(x - v.x, z - v.z + 2)) * smooth(0.36, 0.58, noise2(x * 0.11 + 20, z * 0.11 + 7) * 0.7 + noise2(x * 0.4, z * 0.4) * 0.3);
  const w = x > 50 && x < 78 && z > -42 && z < 0 ? whole(x, z) - y : 0, dark = w > 1.5 ? smooth(1.5, 4, w) : 0;
  return [clamp(green), clamp(Math.max(smooth(-1.2, 0.8, L), smooth(0.75, 1.25, slope))) * (dark && slope < 0.8 ? 0 : 1), dark];
}
/** Open sand, for putting things: not on rock, path, water's edge or in somebody's way. */
export const clear = (x, z, r = 1) => cliffAt(x, z).L < -1.5 - r && [[PLACES.van, 6], [PLACES.tower, 4], [PLACES.portal, 4], [PLACES.fire, 3], [{ x: 34, z }, 3], [{ x: -28, z: 16 }, 3.4], ...POOLS.map(([a, b, c]) => [{ x: a, z: b }, c * 1.6]), ...PLACES.castles.map(([a, b]) => [{ x: a, z: b }, 1.6])].every(([p, d]) => Math.hypot(x - p.x, z - p.z) > d + r) && PATHS.every((p) => distToPath(x, z, p) > 0.8 + r);
