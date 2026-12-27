import { clamp, distToPath, distToSegment, fbm, lerp, noise2, rng, smooth } from '../../core/util.js';
import { LAND, RUNWAY, WAYS, barAt, basinAt, farWay, hillAt, inside, outAt, roadZ, rockyAt, runwayAt, seaward, shelfAt, airfield } from './island.js';
import { INLET, WALLS as TRACED } from './salt.js';
import { MOLE } from './truth.js';
import { AT, from } from './at.js';
import { CELLAR, SITES } from './sites.js';
export { LAND, inLand, outAt, roadZ } from './island.js';
export { AT, from, moved } from './at.js';

// Salt Cay, Turks and Caicos: where everything is. The sea by the town lies toward -z, and that is about west: +x is north, +z is inland, over the road and the salt ponds.
// This file says what the ground is like everywhere, one metre for one metre. The outline of the island, its ponds and its roads are in island.js. Heights in here count from the middle water level, SEA is added at the end:
// the shared code takes everything below y = 0 for deep water, and this island has a sea of its own.
// Buildings stand in sites.js. The ground under each site is made level at its y; `flat: false` leaves it alone (for things in the water).

export const SEA = 20;
/** The tide: how low, how high, and how far up the sand a wave still runs on top of that. */
export const LOW = -1.05, HIGH = 0.8, RUN = 0.26;
/** Still water in the salt ponds, and the top of the loose stone walls between them. */
export const POND = 1.42, WALL = 1.88;

/** The beach from the side: metres out to sea, height. A short steep upper part, a wide flat floor that only low tide uncovers, then shallows, and at last the edge where the sea turns deep blue. */
const PROFILE = [[-60, 2.2], [-22, 2.2], [-14, 2.1], [-7, 1.65], [0, 0.9], [6, 0.32], [12, -0.12], [20, -0.46], [34, -0.82], [50, -1.16], [64, -1.8], [84, -2.7], [120, -3.7], [170, -5], [205, -7], [235, -14], [300, -34], [4000, -60]];
const raw = (u) => { let i = 1; while (i < PROFILE.length - 1 && PROFILE[i][0] < u) i++; const [a, p] = PROFILE[i - 1], [b, q] = PROFILE[i]; return lerp(p, q, clamp((u - a) / (b - a))); };
const TAB = Float32Array.from({ length: 561 }, (_, i) => { const u = -60 + i * 0.5; let s = 0; for (let k = -6; k <= 6; k++) s += raw(u + k * 0.6); return s / 13; });
export const profile = (u) => { const t = (u + 60) * 2; if (t <= 0) return TAB[0]; if (t >= 560) return raw(u); const i = t | 0; return lerp(TAB[i], TAB[i + 1], t - i); };
/** How far out the edge of the water is when it stands at `y`. */
export function edgeAt(y) { let a = -20, b = 90; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (profile(m) > y) a = m; else b = m; } return a; }
/** Victoria Street: white sand between two low walls, 6 m wide, from the power station in the south to the houses of the North District. `town` is where its old part begins. */
export const ROAD = { x0: -1866, town: -1080, x1: 351, half: 3, y: 2.15 };
const F = (at, o) => ({ ...o, x: o.x + AT[at][0], z: o.z + AT[at][1] }), dock = F('dock', { x: 42, z: 0 });
export const PLACES = {
  spawn: { x: 6.5, z: -8, yaw: 1.2 }, portal: { x: -146, z: 14, yaw: 1.9 }, bar: F('bar', { x: 4, z: -61, rx: 13, rz: 6 }), hammock: { a: from('trees', 16.6, 10.2), b: from('trees', 20.4, 7.6) },
  dock: { x: dock.x, z0: 1.5, z1: -26 + dock.z }, turtle: F('bluff', { x: 66.6, z: -22.6, r: 1.7 }), stone: { x: -84, z: 0.5 }, cannon: F('bluff', { x: 78, z: -15 }), tower: F('bluff', { x: 86, z: -8 }), causeway: { x: -893, half: 3.2, y: 1.95, z1: 254 }, heap: F('heap', { x: -34, z: 100.4 }), stump: F('stump', { x: -14.5, z: 102.4 }),
};
/** Pools in the ironshore of Dunscombe Point: x, z, radius of the basin. */
export const POOLS = [[-24, -26, 1.9], [-29.5, -30.5, 1.45], [-32.5, -24, 2.2], [-37, -32.5, 1.6], [-27.5, -37, 1.7]].map(([x, z, r]) => [...from('point', x, z), r]);
const road = Array.from({ length: 112 }, (_, i) => { const x = lerp(ROAD.x0, ROAD.x1, i / 111); return [x, roadZ(x)]; });
/** The little canal that let the sea into the last pond in the north, cut by hand and lined with stone: x, z, height of its floor. The first point is in the sea, and from the third on the highest tide does not reach the floor. */
export const CANAL = [[1259, 2680, 0.2], [1269, 2664, 0.6], [1277.5, 2657.2, 1.09], [1289, 2648, 1.10], [1317, 2626, 1.11], [1344, 2606, 1.12], [1364, 2592, 1.13], [1377, 2585, 1.13]], CANAL_WIDE = 0.75;
/** Metres from the middle of it, the height of the floor there, and how far along from the sea. Far away it says 99. */
const far99 = { d: 99, y: 0, s: 0 }, near99 = { d: 99, y: 0, s: 0 };
export function canalAt(x, z) { if (x < 1250 || x > 1386 || z < 2576 || z > 2690) return far99; near99.d = 99; let s = 0; for (let i = 1; i < CANAL.length; i++) { const [ax, az, ay] = CANAL[i - 1], [bx, bz, by] = CANAL[i], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz), t = clamp(((x - ax) * dx + (z - az) * dz) / (l * l)), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < near99.d) { near99.d = d; near99.y = lerp(ay, by, t); near99.s = s + l * t; } s += l; } return near99; }
/** Ways of bare white sand that the map does not have: round the Brown House, down to the beaches, out to Dunscombe Point, and the paths up Little Bluff and Taylor's Hill, and to the blowhole. Then what the cattle have trodden on their way to an old well, and the canal. */
const LANES = [[[8, 38], [9.5, 12], [15, -6]], [[45, -7], [50, 4], [50, 40]], [[-824.4, 42], [-824.6, 27], [-826, 13]], [[-839, 42], [-839.5, 25], [-841, 11]], [[-64.5, 36], [-67, 18], [-60, 3.5]], [[-757, 40], [-757, 0], [-761, -42], [-763, -74]], [[-79, 38], [-78, 10], [-76, -2]], [[-948, 46], [-948, 10]], [[-560, 36], [-560, 0], [-556, -28]], [[-430, 36], [-431, -26]], [[-250, 36], [-250, -18]], [[592, -8], [588, -42], [586, -70], [578, -84]], [[586, -70], [560, -66], [520, -62], [497, -44]], [[350, 30], [410, -16], [441, -20], [440, -50], [436, -72]], [[526.5, 2023.5], [548, 2062], [583, 2098], [612, 2134], [640, 2148]], [[1984, 2903], [1981, 2924], [1987, 2946], [1984, 2963]], [[-392, 1092], [-405, 1088], [-419, 1080], [-432, 1069], [-443, 1062]], CANAL.map(([x, z]) => [x, z])];
export const PATHS = [road, ...LANES, ...Object.values(WAYS).map((w) => w.p)];
const laneBox = LANES.map((p) => [Math.min(...p.map((q) => q[0])) - 8, Math.max(...p.map((q) => q[0])) + 8, Math.min(...p.map((q) => q[1])) - 8, Math.max(...p.map((q) => q[1])) + 8]), off2 = { d: 42, road: 42, off: 9 };
/** How far it is to the nearest lane or track, counted as if all were 1.1 m to each side, and to the nearest level road, main street left out. No more than 42 m. */
export function wayAt(x, z) { const w = farWay(x, z); off2.d = w.d; off2.road = w.road; off2.off = w.off; LANES.forEach((p, i) => { const b = laneBox[i]; if (x > b[0] && x < b[1] && z > b[2] && z < b[3]) off2.d = Math.min(off2.d, distToPath(x, z, p)); }); return off2; }
/** The same for the main street: metres from the middle of it, or from its end. */
export const streetAt = (x, z) => (x > ROAD.x0 - 60 && x < ROAD.x1 + 60 ? Math.abs(z - roadZ(x)) * (x < -930 && x > -1866 ? 0.985 : 1) + Math.max(0, x - ROAD.x1, ROAD.x0 - x) : 99);

/** The breakwater of Deane's Dock: from the shore out to sea, then along the coast to the south. Points of its middle line. */
export const HOOK = MOLE.slice().reverse();
const HARBOUR = [...MOLE, [88, -26], [62, -13], [38, -15], [0, -14], [-46, -14]];
/** How calm the water is: 1 behind the breakwater, 0 in the open. The land knows it metre by metre, and the shaders read it there. */
export function calmAt(x, z) { if (x < -70 || x > 106 || z < -84 || z > 0) return 0; return smooth(-1.5, 2, inside(HARBOUR, x, z)) * smooth(-52, -18, x); }

/** Salt ponds: metres inside the edge of the water, negative outside, on a causeway and on dry land. */
export const brineAt = (x, z) => { const b = basinAt(x, z); if (b < -8) return b; return Math.min(b, barAt(x, z), x > -1270 && x < 0 && z < 130 ? z - roadZ(x) - 5.6 : 99); };
/** The same for the Town Salina only. */
export const salinaAt = (x, z) => (x > -1270 && x < 330 && z > 30 && z < 945 ? brineAt(x, z) : -60);
/** How deep the old channel is dug that let the sea in. */
export const inletAt = (x, z) => (x > -110 && x < -44 && z > -16 && z < 240 ? smooth(4.2, 2.2, distToPath(x, z, INLET)) * smooth(2.8, 4.4, Math.abs(z - roadZ(x))) : 0);

/** Where two walls meet, or one ends. */
export const NODES = []; const node = (x, z) => { let n = NODES.find((q) => Math.hypot(q.x - x, q.z - z) < 2.6); if (!n) NODES.push((n = { id: 'n' + NODES.length, x, z, n: 0 })); n.n++; return n; };
/** The walls: from, to, the bends between, and cuts. A cut of 2 m can be jumped. Here and there the stones have slid into the pond over a longer stretch, and `steps` says where one still sticks out. */
export const EDGES = TRACED.map((P, k) => {
  const R = rng(k * 71 + 9), len = [0]; for (let i = 1; i < P.length; i++) len.push(len[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const l = len[len.length - 1], at = (d) => { let i = 1; while (i < P.length - 1 && len[i] < d) i++; const t = (d - len[i - 1]) / (len[i] - len[i - 1]); return [lerp(P[i - 1][0], P[i][0], t), lerp(P[i - 1][1], P[i][1], t)]; };
  const near = (d) => { const [x, z] = at(d); return TRACED.some((Q, j) => j !== k && [Q[0], Q[Q.length - 1]].some(([a, b]) => Math.hypot(a - x, b - z) < 3.5)) || P.some(([a, b]) => Math.hypot(a - x, b - z) < 2.5) || barAt(x, z) < 1.5; }, open = [], steps = [];
  for (let d = 9 + R() * 20; d < l - 9; d += 24 + R() * 46) { const long = R() < 0.2, w = long ? 5.4 : 1.85 + R() * 0.3; if (near(d) || near(d + w)) continue; open.push([d, d + w]); if (long) steps.push([...at(d + 1.85), 0.5], [...at(d + 3.6), 0.47]); }
  const parts = []; let d0 = 0; for (const [p, q] of [...open, [l, l]]) { for (let i = 1; i < P.length; i++) { const s = Math.max(d0, len[i - 1]), e = Math.min(p, len[i]); if (e - s > 0.3) parts.push([...at(s), ...at(e)]); } d0 = q; }
  return { a: node(...P[0]).id, b: node(...P[P.length - 1]).id, P, len: l, at, cuts: open, parts, steps };
});

/** The way through Little Bluff: x, z, height of the floor, half its width. The first one is the opening to the sea, the last one the dry way out. */
export const TUNNEL = [[60.5, -36, -0.62, 2.6], [62, -30.5, -0.42, 2.1], [65, -25.5, 0.25, 2], [68, -20.8, 1.32, 4.1], [65.6, -15.4, 1.55, 1.35], [62.6, -10.6, 1.5, 1.15], [60, -6.5, 1.3, 1.6]].map(([x, z, y, w]) => [...from('bluff', x, z), y, w]);
const [BX, BZ] = AT.bluff, [IX, IZ] = AT.point;
const off = [], along = [];
/** Nearest point of that way: how far off it is, how high its floor, how wide it is there, and how far along, 0 to 6. */
export function tunnelAt(x, z) {
  let best = 1e9, w = 1, s = 0, y = 0, sum = 0; const n = TUNNEL.length; for (let i = 1; i < n; i++) { const [ax, az, , aw] = TUNNEL[i - 1], [bx, bz, , bw] = TUNNEL[i], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)), W = lerp(aw, bw, t), d = Math.hypot(x - ax - dx * t, z - az - dz * t) - W; off[i] = d; along[i] = t; if (d < best) { best = d; w = W; s = i - 1 + t; } }
  // Where two pieces meet in a bend the floor goes gently from one to the other
  for (let i = 1; i < n; i++) { const k = Math.exp((best - off[i]) * 2.2); y += k * lerp(TUNNEL[i - 1][2], TUNNEL[i][2], along[i]); sum += k; } y /= sum;
  return { d: best, y, w, s };
}
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
/** Little Bluff: metres behind the edge of the rock, and how high it is there. Steep toward the sea, a gentle slope toward the town. */
const FLAT = { L: -20, top: 0, soft: 1 };
export function bluffAt(X, Z) {
  const x = X - BX, z = Z - BZ; if (x < 40 || x > 160 || z > 60 || z < -60) return FLAT; let L = smax(13 - distToSegment(x, z, 64, -21, 104, -20), 15 - distToSegment(x, z, 79, -8, 98, 6), 6); L = smax(L, 20 - distToSegment(x, z, 88, 16, 110, 20), 8); const soft = smooth(2, 16, z);
  const n = fbm(x * 0.17 + 30, z * 0.17 + 30, 3) - 0.5, rib = Math.abs(noise2(x * 0.42 + 9, z * 0.42 + 5) - 0.5); L += (n * 4.2 + (rib - 0.25) * 1.7) * (1 - soft * 0.8);
  return { L, soft, top: (5.0 + 0.7 * noise2(x * 0.06 + 5, z * 0.06 + 5)) * smooth(37, 6, z) };
}
/** Low ironshore by hand, grey and sharp, where there is no sand: 0 to 1. The rest of it is in `rockyAt`. */
export function ironAt(X, Z) {
  let d = 9; if (Math.abs(X + 762) < 60 && Z < -50) { const x = X - IX, z = Z - IZ; d = Math.min(distToSegment(x, z, -37, -11, -20, -12) - 5.5, distToSegment(x, z, -30, -14, -31, -20) - 4.5); } else if (X > 535 && X < 570 && Z < -60) d = distToSegment(X - BX, Z - BZ, 55, -6, 57, -12) - 4; else if (X > -910 && X < -875 && Z < 10) d = distToSegment(X, Z, -904, -7, -892, -8) - 4; else return 0;
  const n = (noise2(X * 0.23 + 3, Z * 0.23 + 8) - 0.5) * 5 + (noise2(X * 0.7, Z * 0.7) - 0.5) * 2; return smooth(0.6, -1, d + n);
}
/** Which building plots are within 32 m of a square of the map. */
const plots = new Map(), PLOT = 16, plotsNear = (x, z) => { const i = Math.floor(x / PLOT), j = Math.floor(z / PLOT), k = i * 4096 + j; let l = plots.get(k); if (!l) plots.set(k, (l = SITES.filter((q) => { const R = (q.R ||= Math.hypot(q.hw, q.hd)); return Math.hypot((i + 0.5) * PLOT - q.x, (j + 0.5) * PLOT - q.z) < R + PLOT * 0.71 + 32; }))); return l; };
/** Inside which building's ground is this? Metres outside its edge, and the site. Nothing further away than 32 m. */
export function siteAt(x, z, all = false) { let best = 1e9, s = null; for (const q of plotsNear(x, z)) { if (q.flat === false && !all) continue; const dx = x - q.x, dz = z - q.z, R = q.R; if (Math.abs(dx) - R > best || Math.abs(dz) - R > best) continue; const c = Math.cos(q.yaw || 0), n = Math.sin(q.yaw || 0), a = Math.abs(dx * c - dz * n) - q.hw, b = Math.abs(dx * n + dz * c) - q.hd, d = Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0); if (d < best) { best = d; s = q; } } return { d: best, s }; }

/** The sea bed far out. In the west it falls off into the blue not far from the shore. North Bay stays shallow for a kilometre and more. On the windward side a reef lies in front of the beaches. */
export function seabed(x, z, u) {
  const west = profile(u); if (u < 40) return west; const [sx, sz] = seaward(x, z), n = smooth(0.25, 0.8, sx), w = smooth(0.15, 0.7, -sz) * (1 - n), e = 1 - n - w, k = smooth(40, 90, u);
  const north = -1.16 - 1.3 * smooth(50, 220, u) - 1.5 * smooth(260, 900, u) - 3 * smooth(900, 2400, u) + (noise2(x * 0.011, z * 0.011) - 0.5) * 1.1 * smooth(60, 160, u), east = lerp(-1.5 - 0.5 * smooth(40, 80, u), -0.62, smooth(62, 88, u) * smooth(132, 104, u)) - 4.5 * smooth(118, 190, u) - 6 * smooth(200, 520, u) - 14 * smooth(600, 2000, u);
  return lerp(west, west * w + north * n + east * e, k);
}

/** The ground as if there were no cave in the bluff. */
export function whole(x, z) {
  const u = outAt(x, z); let h = seabed(x, z, u); const B = PLACES.bar, bar = Math.abs(x - B.x) < 30 && z < 0; if (u > 85 && !bar) return h; const w = wayAt(x, z), way = w.d, street = streetAt(x, z), at = siteAt(x, z), s = brineAt(x, z), strip = z > 940 && z < 1680 && x > 320 && x < 920 ? airfield(x, z) : 99;
  const open = smooth(1, 4.2, way) * smooth(3, 6, street) * smooth(1, 5, at.d) * smooth(0, 5, strip);
  // Low dunes along the top of the beach, higher behind North Bay, and bumpy waste ground behind them
  const wild = smooth(420, 640, x) + smooth(-1300, -1500, x) + smooth(300, 500, z), dune = u > -34 ? smooth(-5, -9, u) * smooth(lerp(-24, -34, wild), -15, u) * open * smooth(1.5, 6, Math.hypot(x + 5.5, z + 1)) : 0; if (dune > 0) h += dune * (Math.max(0, noise2(x * 0.09 + 3, z * 0.13 + 8) - 0.25) * (2.1 + 0.9 * clamp(wild)) + noise2(x * 0.22 + 60, z * 0.24 + 8) * 0.35); h += (noise2(x * 0.5, z * 0.5) - 0.5) * 0.06 * smooth(2, -8, u) + (noise2(x * 0.13 + 7, z * 0.13) - 0.5) * 0.36 * open * smooth(-18, -26, u);
  // The flat floor has shallow hollows, where water stays behind
  h += smooth(9, 16, u) * smooth(75, 55, u) * (noise2(x * 0.11 + 5, z * 0.16 + 5) - 0.5) * 0.17;
  // Hills, only away from the town
  h += hillAt(x, z, u, basinAt(x, z), Math.min(w.road, street)) * (at.s?.free ? 1 : smooth(2, 12, at.d));
  if (bar) { // the sandbar, and the tongue of sand that leads out to it
    const lx = x - AT.bar[0], lz = z - AT.bar[1], r = Math.hypot((x - B.x - 2 * Math.sin(lz * 0.2)) / B.rx, (z - B.z) / B.rz), tongue = Math.abs(x - B.x + 3 - 2.4 * Math.sin(lz * 0.11)); h = Math.max(h, lerp(h, -0.44 + 0.06 * noise2(lx * 0.3, lz * 0.3), smooth(1.35, 0.55, r)), u > 20 && u < 62 ? lerp(h, -0.6, smooth(6.5, 2.2, tongue)) : -99); }
  // The harbour: dug out, so that boats float in there at any tide
  if (x > -110 && x < 108 && z < -10 && z > -100) { const c = Math.max(inside(HARBOUR, x, z), 14 - Math.hypot((x + 58) * 0.8, (z + 50) * 0.7)) + 3 * noise2(x * 0.2, z * 0.2) - 2, basin = smooth(0.5, 7, Math.min(c, u + 2)) * smooth(92, 60, x + z * 0.2 + 10); if (basin > 0) h = lerp(h, Math.min(h, -2.3), basin); }
  // Ironshore: a low shelf in steps
  const iron = Math.max(ironAt(x, z), rockyAt(x, z, u)); if (iron > 0) { const n = 0.55 + 0.5 * noise2(x * 0.3 + 5, z * 0.3) + smooth(4, -6, u) * 0.75, q = n / 0.22, f = Math.floor(q); h = lerp(h, Math.max(h + 0.12, (f + smooth(0.3, 0.7, q - f)) * 0.22 + (noise2(x * 1.4, z * 1.4) - 0.5) * 0.22), iron); }
  // Where all of the coast is rock it ends in a ledge as high as a person, hollow below, with deep water in front. The overhang itself is not ground, see `ledges` in grown.js
  const g = shelfAt(x, z, u), kept = g ? g.k * smooth(4, 9, canalAt(x, z).d) : 0; if (kept > 0) {
    const { d, top } = g, bed = lerp(h, Math.min(h, -1.42 + 0.22 * noise2(x * 0.35, z * 0.35)), smooth(36, 15, u)), step = noise2(x * 0.17 + 3, z * 0.17 + 14) * 4 - 2, crust = 0.42 * smooth(-3.6, -4.6, d + step) + 0.34 * smooth(-7, -8, d + step * 1.6) + (noise2(x * 0.62 + 5, z * 0.62) - 0.5) * 0.30 * smooth(-1.4, -3.5, d);
    h = lerp(h, d > 0 ? lerp(top, bed, smooth(0, 1.1, d)) : lerp(h, Math.max(h * 0.55 + top * 0.45, top + crust), smooth(-13, -8, d)), kept);
  }
  if (Math.abs(x + 762) < 40 && z < -80) for (const [px, pz, pr] of POOLS) h = lerp(h, Math.max(Math.min(h, 0.2), profile(outAt(px, pz)) + 0.02), smooth(pr + 4, pr + 1, Math.hypot(x - px, z - pz)));
  // Little Bluff
  const { L, top, soft } = bluffAt(x, z); if (L > -4 && top > 0) { const wide = lerp(2.8, 17, soft), foot = 0.10 * smooth(-3.4, 0.6, L), wall = 0.9 * smooth(0, wide, L); h = lerp(h, Math.max(h, 1.9) + top, foot + wall); }
  // The road, the ponds and the causeways
  h = lerp(h, ROAD.y + 0.03 * noise2(x * 0.4, z * 0.4), smooth(4.9, 3.2, street)); if (w.road < 6) h = lerp(h, Math.min(h, lerp(h, 2.2, 0.8)), smooth(5, 1.4, w.road));
  if (s > -1.5) h = lerp(h, POND - 0.10 - 0.16 * smooth(0, 5, s) + (noise2(x * 0.09 + 4, z * 0.09 + 2) - 0.42) * 0.42 + (noise2(x * 0.45, z * 0.45) - 0.5) * 0.05, smooth(-1.5, 0.8, s));
  else if (s > -9) { const bar = barAt(x, z), b = basinAt(x, z); if (bar < 1 && b > 0) h = lerp(h, 1.95 + 0.07 * noise2(x * 0.7, z * 0.7), 1); else if (b > -9 && h > 1.9) h = lerp(1.9 + 0.16 * noise2(x * 0.5, z * 0.5), h, smooth(-1.5, -9, b)); }
  { const c = inletAt(x, z); if (c > 0) h = lerp(h, Math.min(h, -1.4 + 2.4 * smooth(-6, 30, z)), c); }
  { const c = canalAt(x, z); if (c.d < 9) h = Math.min(h, c.y + (c.d < CANAL_WIDE + 0.2 ? 0 : 0.62 + (c.d - CANAL_WIDE - 0.2) * 0.8)); }
  if (strip < 12) h = lerp(h, RUNWAY.y, smooth(12, 0, strip));
  if (at.s && at.s.y != null) h = lerp(h, at.s.y, smooth(3, 0.2, at.d)); if (x > CELLAR.x0 && x < CELLAR.x1 && z > CELLAR.z0 && z < CELLAR.z1) h = CELLAR.y; return h;
}

/** The bluff with the way through it cut out. */
/** How far it is to the foot of the wall of that way: below 0 on its floor, 0.9 where the wall is at its full height. */
export const foot = (x, z, h = whole(x, z), t = tunnelAt(x, z)) => t.d + (noise2((x - BX) * 0.6 + 4, (z - BZ) * 0.6) - 0.5) * 0.9 * smooth(0.2, 1.5, h - t.y);
export function low(x, z, h = whole(x, z)) { if (x < 50 + BX || x > 78 + BX || z < -42 + BZ || z > BZ) return h; const t = tunnelAt(x, z); h = h > t.y ? lerp(t.y + (noise2((x - BX) * 0.8, (z - BZ) * 0.8) - 0.5) * 0.1, h, smooth(0, 0.9, foot(x, z, h, t))) : h; const T = PLACES.turtle, d = Math.hypot(x - T.x, z - T.z); return d < T.r + 1 ? Math.min(h, lerp(0.34, h, smooth(T.r * 0.5, T.r + 0.9, d))) : h; }
export const height = (x, z) => SEA + low(x, z);

const SEABED = [0, 0, 0];
/** Bare ground where the salt keeps everything away: the rubble round the ponds. And how thick the scrub grows, slowly changing over the island. */
const salty = (x, z) => { const b = basinAt(x, z); return b > -46 ? smooth(-46, -10, b + (noise2(x * 0.03 + 5, z * 0.03) - 0.5) * 50) : 0; };
export const lushAt = (x, z) => noise2(x * 0.0065 + 11, z * 0.0065 + 3) * 0.6 + noise2(x * 0.021 + 2, z * 0.021 + 9) * 0.4;
/** The old town: a strip along the street where people keep the ground clear. */
export const tended = (x, z) => smooth(-1040, -1000, x) * smooth(150, 110, x) * smooth(60, 46, z);
/** What covers the ground: plants (or, below zero, bare trodden sand), how rocky it is, and how far under the rock. */
export function cover(x, z, h, slope) {
  const u = outAt(x, z); if (u > 60) return SEABED; const y = h - SEA, s = brineAt(x, z), way = wayAt(x, z).d, street = streetAt(x, z), { L, soft } = bluffAt(x, z), at = siteAt(x, z), iron = Math.max(ironAt(x, z), rockyAt(x, z, u)), air = z > 940 && z < 1680 && x > 320 && x < 920 ? runwayAt(x, z) : null, strip = air ? Math.min(Math.max(Math.abs(air.side) - RUNWAY.half - 3, -air.along - 6, air.along - RUNWAY.len - 6), Math.max(44 - air.along, air.along - 140, 20 - air.side, air.side - 76)) : 99;
  const bar = s < 0 && s > -9 && basinAt(x, z) > 0 ? smooth(0.6, -0.4, barAt(x, z)) * 0.8 : 0, path = Math.max(smooth(1.5, 0.7, way), smooth(4.2, 3.1, street), bar), dense = noise2(x * 0.1 + 20, z * 0.1 + 7) * 0.7 + noise2(x * 0.4, z * 0.4) * 0.3;
  const wild = 1 - tended(x, z), lush = (lushAt(x, z) - 0.42) * 0.55; // away from the town nobody clears the scrub
  const green = Math.max(smooth(-9, -15, u), smooth(2.2, 4, L)) * smooth(0, -2, s) * smooth(0.6, 2.2, at.d) * smooth(0, 5, strip) * smooth(lerp(0.52, 0.30, Math.max(smooth(-26, -44, u), smooth(-1, 3, L))) - wild * (0.16 + lush), 0.62 - wild * (0.16 + lush), dense) * (1 - path) * (1 - 0.85 * salty(x, z));
  const w = x > 50 + BX && x < 78 + BX && z > -42 + BZ && z < BZ ? whole(x, z) - y : 0, dark = w > 1.5 ? smooth(1.5, 4, w) : 0, hole = w > 0.4 ? 0 : 1, rock = Math.max(iron, smooth(-1.6, 0.4, L) * smooth(3.4, 1.8, L) * (1 - soft), smooth(0.75, 1.25, slope));
  return [path > 0.02 ? -clamp(path) : clamp(green) * hole, clamp(rock) * (dark && slope < 0.8 ? 0 : 1) * (y > -1.6 || iron ? 1 : 0), dark];
}
/** What the shaders have to know besides: how far to the side of the middle of a road (9: far from any), and how far inside the brine. */
export function lines(x, z) { const st = streetAt(x, z); return [clamp(st < 5 ? z - roadZ(x) : wayAt(x, z).off, -9, 9), clamp(brineAt(x, z), -9, 60), calmAt(x, z), 0]; }

const KEEP = [[PLACES.portal, 4.5], [PLACES.spawn, 2.5], [{ x: PLACES.dock.x, z: PLACES.dock.z0 }, 6], [{ x: PLACES.hammock.a[0] + 1.9, z: PLACES.hammock.a[1] - 1.2 }, 3.4], [PLACES.stone, 1.8], ...POOLS.map(([a, b, c]) => [{ x: a, z: b }, c * 1.6])];
/** Open ground, for putting things: not in a building, on a road, in a pond, on rock or in somebody's way. */
export const clear = (x, z, r = 1) => siteAt(x, z, true).d > r && brineAt(x, z) < -r && bluffAt(x, z).L < -1.5 - r && ironAt(x, z) < 0.1 && KEEP.every(([p, d]) => Math.abs(x - p.x) > d + r || Math.hypot(x - p.x, z - p.z) > d + r) && wayAt(x, z).d > 0.9 + r && streetAt(x, z) > ROAD.half + 0.4 + r && inletAt(x, z) < 0.05;

/** Open sand by the sea: no rock, no pier, no wall, no channel. */
export const sandy = (x, z, r = 1.4) => Math.max(ironAt(x, z), rockyAt(x, z, outAt(x, z))) < 0.02 && siteAt(x, z, true).d > r && inletAt(x, z) < 0.02 && bluffAt(x, z).L < -1.5;
/** The coast in front of the town: the line where the middle water level meets the sand, at x. */
const shore = new Map(); const shoreOf = (i) => { let v = shore.get(i); if (v == null) { const x = i * 2; let z = Math.min(150, Math.max(-130, roadZ(x) + 40)); while (z > LAND.z0 && outAt(x, z) < 0) z -= 1.5; let a = z, b = z + 1.5; for (let k = 0; k < 12; k++) { const m = (a + b) / 2; if (outAt(x, m) < 0) b = m; else a = m; } shore.set(i, (v = a)); } return v; };
export const shoreZ = (x) => { const u = x / 2, i = Math.floor(u); return lerp(shoreOf(i), shoreOf(i + 1), u - i); };
/** How far the open beach goes on to both sides of x on that coast, no more than `far` metres: from, to. Nothing if there is no sand. */
export function strand(x, far = 40) { if (x < -1840 || x > 470) return null; const ok = (q) => sandy(q, shoreZ(q) + 3, 2.5); if (!ok(x)) return null; let a = x, b = x; while (a > x - far && ok(a - 3)) a -= 3; while (b < x + far && ok(b + 3)) b += 3; return b - a > 16 ? [a, b] : null; }
