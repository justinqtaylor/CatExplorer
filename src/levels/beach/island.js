import { clamp, distToSegment, fbm, lerp, noise2, smooth } from '../../core/util.js';

// The whole of Salt Cay: its real outline, ponds, roads and tracks, squeezed about 7 to 1 like the town, so that what is near the town had to be moved a little to fit.
// +x is north, +z is inland (east). layout.js makes the ground from this. No three.js in here, so that it also runs outside the browser.

/** The ground one can walk on, 1 m between its points: where it begins, how many metres. Water all round. */
export const LAND = { x0: -464, z0: -128, w: 768, d: 720 };
export const inLand = (x, z, r = 0) => x > LAND.x0 + r && z > LAND.z0 + r && x < LAND.x0 + LAND.w - r && z < LAND.z0 + LAND.d - r;
/** The coarse map of the coast and the ponds, 4 m between its points. The shaders read the same one. */
export const MAP = { x0: -624, z0: -288, cell: 4, nx: 273, nz: 261 };

/** The coast by the town: the line where the middle water level meets the sand. Dunscombe Point sticks out, and past Little Bluff the coast turns away to North Bay. Also written in GLSL, in sea.js. */
export const shoreZ = (x) => { const X = Math.min(Math.abs(x), 80), n = Math.max(x - 97, 0), d = (x + 28) / 11; return -0.0026 * X * X + 1.8 * Math.sin(x * 0.055 + 0.6) - 5 * Math.exp(-d * d) + 0.05 * n * n; };
/** How much that line counts: all of it in front of the town, nothing round the corners. */
export const townSide = (x, z) => smooth(-150, -118, x) * smooth(132, 118, x) * smooth(75, 55, z);

/** The coast everywhere else, once round: from the town south along the west side, round the southern tip, up the windward side to the east end, and back along North Bay. */
const COAST = [
  ...Array.from({ length: 44 }, (_, i) => { const x = 131 - i * 6; return [x, shoreZ(x)]; }), [-140, -17], [-163, -18], [-180, -22], [-195, -23], [-223, -32], [-244, -34], [-269, -42], [-320, -49], [-366, -51], [-404, -62], [-411, -58], [-402, -44], [-401, -30], [-406, -22], [-395, -12], [-387, -21], [-366, -11], [-343, -7], [-324, 7], [-320, 14], [-326, 25], [-323, 37], [-318, 45], [-319, 53], [-306, 61], [-299, 50], [-294, 51], [-261, 75], [-248, 79], [-243, 93], [-233, 94], [-222, 118], [-212, 109], [-199, 119], [-190, 118], [-185, 112], [-191, 107], [-202, 98], [-219, 99], [-235, 79], [-233, 61], [-224, 57], [-206, 60], [-196, 80], [-186, 98], [-169, 104], [-152, 118], [-153, 155], [-143, 173], [-154, 184], [-130, 204], [-121, 220], [-90, 231], [-40, 268], [10, 304], [61, 342], [69, 350], [62, 366], [66, 380], [83, 384], [117, 425], [126, 438], [144, 452], [162, 469], [178, 475], [188, 489], [216, 500], [214, 512], [236, 519], [257, 531], [261, 526], [250, 513], [238, 449], [235, 429], [230, 388], [219, 339], [217, 304], [208, 258], [199, 217], [179, 164], [178, 132], [186, 112], [216, 75], [211, 61], [176, 49], [150, 47], [138, 48],
];

/** The far side of the Town Salina, behind the bank one can walk on. The road and the town are the other two sides, see salinaAt in layout.js. */
const FAR = [[240, -60], [-108.5, -60], [-109, 48], [-108, 66], [-103, 86], [-90, 106], [-66, 126], [-38, 141], [-13, 156], [20, 168], [44, 169], [240, 169]];
/** The other ponds: outline, colour of the brine. By the runway, two behind North Bay, the two at the east end, and the long one in the south. */
export const PONDS = [
  { id: 'runway', p: [[70, 165], [88, 156], [100, 180], [82, 189]], tint: [0.36, 0.33, 0.36] },
  { id: 'north', p: [[133, 62], [130, 57], [122, 58], [119, 66], [122, 73], [128, 73]], tint: [0.42, 0.33, 0.30] },
  { id: 'creek', p: [[121, 77], [118, 76], [113, 84], [112, 102], [117, 98], [118, 88]], tint: [0.50, 0.375, 0.42] },
  { id: 'east', p: [[163, 402], [162, 412], [152, 416], [145, 408], [140, 397], [130, 368], [122, 358], [113, 358], [102, 350], [103, 344], [112, 334], [123, 334], [134, 344], [145, 350], [158, 354], [154, 375]], tint: [0.235, 0.31, 0.40] },
  { id: 'last', p: [[183, 450], [187, 458], [185, 465], [169, 457], [167, 445], [173, 443]], tint: [0.38, 0.305, 0.40] },
  { id: 'tip', p: [[219, 471], [211, 462], [205, 463], [200, 470], [207, 479], [215, 477]], tint: [0.40, 0.34, 0.28] },
  { id: 'south', p: [[-225, 42], [-244, 61], [-258, 62], [-282, 42], [-297, 39], [-307, 31], [-302, 26], [-262, 38]], tint: [0.58, 0.30, 0.28] },
];

/** Roads and tracks away from the main street. `half`: half its width. `road` is flat even where the land is not. */
const way = (half, p, road = false) => ({ half, p, road });
export const FAR_WAYS = {
  // To the airport, on along the runway to the east end, and back by the windward side
  airport: way(1.9, [[37, 37], [37.2, 60], [40, 90], [48, 126], [60, 138], [82, 147], [98, 156], [108, 170], [112, 181]], true), runway: way(1.7, [[112, 181], [122, 187], [131, 204], [135, 222], [137, 242], [141, 268], [148, 300], [153, 317], [163, 332]], true), ring: way(1.7, [[163, 332], [179, 322], [195, 317], [197, 312]], true), east: way(1.6, [[197, 312], [189, 288], [161, 220], [157, 190], [152, 168]]), cross: way(1.7, [[152, 168], [98, 156]], true),
  // South: to the power station, and past it to the southern tip
  west: way(1.5, [[-200, 37], [-213, 29], [-228, 10], [-241, -7], [-257, -19], [-277, -29], [-312, -37], [-343, -38], [-377, -41], [-397, -51]]), pond: way(1.2, [[-202, 37], [-222, 33], [-246, 29], [-262, 31], [-281, 28], [-297, 20], [-311, 17], [-323, -1], [-346, -15], [-352, -20]]), tip: way(0.8, [[-309, 18], [-313, 32], [-308, 44], [-304, 53]]),
  // The South District: two streets down from the main one, three across, and the way round by the inlet
  south1: way(1.7, [[-121, 37], [-121, 74], [-123, 98], [-130, 113]], true), south2: way(1.7, [[-147, 37], [-147, 66], [-143, 92], [-141, 111]], true), cross1: way(1.5, [[-121, 57], [-147, 57], [-160, 56.4]], true), cross2: way(1.5, [[-122, 81], [-145, 80]], true), inlet: way(1.3, [[-130, 113], [-141, 111], [-152, 109], [-167, 96], [-186, 78], [-196, 58], [-200, 40]]), point: way(1.1, [[-130, 113], [-126, 126], [-125, 143], [-114, 167], [-114, 175]]),
  // Behind the ponds, from the South District to the airport
  back: way(1.1, [[-123, 98], [-106, 110], [-92, 128], [-74, 152], [-58, 168], [-30, 178], [-19, 189], [16, 191], [38, 188], [51, 178], [60, 162], [64, 141]]), lookout: way(0.9, [[-19, 189], [-26, 214], [-39, 240], [-40, 258]]),
  shore: way(1.0, [[-40, 258], [-13, 275], [-1, 284], [50, 326], [63, 337], [78, 336], [94, 336], [106, 327], [122, 325], [136, 336], [150, 343], [161, 344], [163, 332]]),
  // The windward side and the far east end
  far: way(1.1, [[161, 345], [156, 372], [165, 403], [170, 428], [181, 439], [189, 465], [204, 483], [217, 485], [226, 490], [231, 498], [243, 512]]), outer: way(1.1, [[197, 314], [207, 336], [215, 347], [218, 367], [227, 396], [225, 412], [233, 451], [234, 465], [226, 476], [224, 487]]), across: way(0.9, [[195, 318], [195, 342], [193, 356], [188, 378], [188, 387], [180, 402], [181, 420], [172, 428]]),
  // North Side, and the bay behind it
  north1: way(1.5, [[37.6, 68], [62, 69], [84, 66], [96, 62]], true), north2: way(1.5, [[62, 69], [63, 90], [66, 108], [70, 122]], true), north3: way(1.5, [[43, 109], [66, 108], [92, 104]], true), north4: way(1.3, [[84, 66], [88, 86], [92, 104], [92, 124], [90, 150]], true), bay: way(1.1, [[96, 62], [112, 50], [122, 50], [136, 56], [150, 57], [172, 56]]), cove: way(1.1, [[153, 168], [157, 150], [164, 147], [171, 141], [177, 122]]),
};

/** The runway: from its western end to the eastern one, half its width, and where the level ground beside it ends. 799 m in truth. */
export const RUNWAY = { a: [66, 186], b: [122.6, 314], half: 6.5, strip: 15, y: 2.2 };
RUNWAY.len = Math.hypot(RUNWAY.b[0] - RUNWAY.a[0], RUNWAY.b[1] - RUNWAY.a[1]); RUNWAY.t = [(RUNWAY.b[0] - RUNWAY.a[0]) / RUNWAY.len, (RUNWAY.b[1] - RUNWAY.a[1]) / RUNWAY.len];
/** From metres along the runway and metres to the side of the terminal to a place on the island, and back. */
export const onRunway = (along, side = 0) => [RUNWAY.a[0] + RUNWAY.t[0] * along + RUNWAY.t[1] * side, RUNWAY.a[1] + RUNWAY.t[1] * along - RUNWAY.t[0] * side];
export const runwayAt = (x, z) => { const dx = x - RUNWAY.a[0], dz = z - RUNWAY.a[1]; return { along: dx * RUNWAY.t[0] + dz * RUNWAY.t[1], side: dx * RUNWAY.t[1] - dz * RUNWAY.t[0] }; };
/** Turned so that local +z looks from the terminal to the runway, and local x runs along it. */
export const RUNWAY_YAW = Math.atan2(-RUNWAY.t[1], RUNWAY.t[0]);

/** Hills: x, z, how wide, how high. Taylor's Hill behind the airport is the highest place on the island. */
const HILLS = [[164, 243, 40, 13], [176, 276, 28, 6], [30, 236, 46, 6], [-52, 206, 40, 5.5], [70, 296, 34, 5], [186, 372, 26, 6], [214, 436, 24, 6.5], [-292, 2, 34, 6], [-352, -30, 26, 4.5], [-262, 2, 24, 4], [138, 128, 34, 5], [176, 92, 24, 4.5], [-140, 136, 16, 3]];

// ---- Distances ----
const cells = (list, size, reach) => {
  // Which pieces of a way are near a square of the map
  const map = new Map(); list.forEach((w, n) => { for (let i = 1; i < w.p.length; i++) { const [ax, az] = w.p[i - 1], [bx, bz] = w.p[i], f = (v) => Math.floor(v / size); for (let a = f(Math.min(ax, bx) - reach); a <= f(Math.max(ax, bx) + reach); a++) for (let b = f(Math.min(az, bz) - reach); b <= f(Math.max(az, bz) + reach); b++) { const k = a * 4096 + b; if (!map.has(k)) map.set(k, []); map.get(k).push([ax, az, bx, bz, w.half, w.road, n]); } } }); return (x, z) => map.get(Math.floor(x / size) * 4096 + Math.floor(z / size));
};
export const waysNear = (list) => cells(list, 24, 42);
const wayCells = waysNear(Object.values(FAR_WAYS));
/** How far the nearest of those ways is, counted as if all of them were 1.1 m to each side, and how far the nearest flat road is. No more than 42 m. */
const W = { d: 42, road: 42 };
export function farWay(x, z) { W.d = W.road = 42; const l = wayCells(x, z); if (l) for (const s of l) { const d = distToSegment(x, z, s[0], s[1], s[2], s[3]) - s[4] + 1.1; if (d < W.d) W.d = d; if (s[5] && d < W.road) W.road = d; } return W; }

/** Signed distance to a closed outline: above zero inside. */
function inside(p, x, z) { let d = 1e9, c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [ax, az] = p[j], [bx, bz] = p[i], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)), q = (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2; if (q < d) d = q; if (bz > z !== az > z && x < ((ax - bx) * (z - bz)) / (az - bz) + bx) c = !c; } return Math.sqrt(d) * (c ? 1 : -1); }

let map = null;
/** r: metres out to sea (below zero on land). g: metres inside the far side of the Town Salina. b: metres inside the nearest other pond. */
export function islandMap() {
  if (map) return map; const { x0, z0, cell, nx, nz } = MAP, a = new Float32Array(nx * nz * 4); map = a; const box = PONDS.map(({ p }) => [Math.min(...p.map((q) => q[0])), Math.max(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[1]))]);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * cell, z = z0 + j * cell, k = (j * nx + i) * 4; a[k] = -inside(COAST, x, z); a[k + 1] = z < 260 && x > -200 && x < 130 ? inside(FAR, x, z) : -60; let s = -60; box.forEach((b, n) => { if (x > b[0] - 24 && x < b[1] + 24 && z > b[2] - 24 && z < b[3] + 24) s = Math.max(s, inside(PONDS[n].p, x, z)); }); a[k + 2] = s; a[k + 3] = 1; }
  return a;
}
const read = (x, z, ch) => { const { x0, z0, cell, nx, nz } = MAP, a = islandMap(), u = clamp((x - x0) / cell, 0, nx - 1.001), v = clamp((z - z0) / cell, 0, nz - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, k = (j * nx + i) * 4 + ch, w = nx * 4; return (a[k] * (1 - f) + a[k + 4] * f) * (1 - g) + (a[k + w] * (1 - f) + a[k + w + 4] * f) * g; };
/** Metres out to sea from the coast, wherever that is. Below zero on dry land. */
export function outAt(x, z) {
  const k = townSide(x, z); if (k >= 1) return shoreZ(x) - z; const { x0, z0, cell, nx, nz } = MAP, cx = clamp(x, x0, x0 + (nx - 1) * cell), cz = clamp(z, z0, z0 + (nz - 1) * cell), u = read(cx, cz, 0) + Math.hypot(x - cx, z - cz); return k > 0 ? lerp(u, shoreZ(x) - z, k) : u;
}
/** Metres inside the far edge of the Town Salina, and inside one of the other ponds. */
export const farSalina = (x, z) => read(x, z, 1), pondAt = (x, z) => read(x, z, 2);
/** Which way it goes out to sea fastest: x and z of a step of length 1. */
export function seaward(x, z) { const e = 2, a = outAt(x + e, z) - outAt(x - e, z), b = outAt(x, z + e) - outAt(x, z - e), l = Math.hypot(a, b) || 1; return [a / l, b / l]; }

/** Rolling land away from the town: how high above the flat, given how far it is to the sea, to a pond and to a road. */
export function hillAt(x, z, u, pond, road) {
  const away = Math.max(smooth(118, 175, x), smooth(-118, -200, x), smooth(118, 178, z)); if (!away || u > -6) return 0; const { along, side } = runwayAt(x, z), da = Math.max(-along - 8, along - RUNWAY.len - 8, 0), strip = Math.hypot(da, Math.max(0, Math.abs(side) - (side > 0 ? lerp(58, 18, smooth(64, 145, along)) : 18)));
  const free = away * smooth(-6, -44, u) * smooth(-1, -26, pond) * smooth(3, 30, road) * smooth(0, 26, strip); if (free <= 0) return 0; let h = fbm(x * 0.011 + 3, z * 0.011 + 8, 3) * 3.4 - 0.9;
  for (const [hx, hz, r, y] of HILLS) { const d = Math.hypot(x - hx, z - hz) / r; if (d < 1.9) h += y * Math.exp(-d * d * 1.6) * smooth(1.9, 1.3, d); } return Math.max(0, h + (noise2(x * 0.05 + 9, z * 0.05) - 0.5) * 1.6) * free;
}
/** Where the windward coast is rock instead of sand: 0 to 1. North Bay and the west side are beach all the way. */
export function rockyAt(x, z, u) {
  if (u > 14 || u < -16) return 0; const side = Math.max(smooth(150, 205, z), smooth(-300, -330, x) * smooth(-20, 5, z), smooth(168, 182, x) * smooth(84, 104, z), smooth(-150, -175, x) * smooth(48, 62, z)); if (!side) return 0;
  const n = (noise2(x * 0.23 + 3, z * 0.23 + 8) - 0.5) * 5 + (noise2(x * 0.7, z * 0.7) - 0.5) * 2, long = noise2(x * 0.021 + 4, z * 0.021 + 11); return side * smooth(0.40, 0.52, long) * smooth(5.5, 3, u + n) * smooth(-10, -5, u + n * 0.6);
}
