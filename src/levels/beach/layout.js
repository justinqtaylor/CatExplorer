import { clamp, distToPath, distToSegment, fbm, lerp, noise2, smooth } from '../../core/util.js';
import { FAR_WAYS, RUNWAY, farSalina, farWay, hillAt, outAt, pondAt, rockyAt, runwayAt } from './island.js';
import { CELLAR, SITES } from './sites.js';
export { LAND, inLand, outAt, pondAt, shoreZ } from './island.js';

// Salt Cay, Turks and Caicos: where everything is. The sea lies toward -z, and that is west: +x is north, +z is inland, over the road and the salt ponds.
// This file is the town and what the ground is like everywhere. The outline of the whole island, its other ponds and its far roads are in island.js. Distances along the coast are squeezed, about 7 to 1. Heights in here count from the middle water level, SEA is added at the end:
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

/** Victoria Street: the middle of the road at x. White sand, 5 m wide, from ROAD.x0 at the power station to ROAD.x1, along the edge of the salt ponds. The pond wall and the old part of the town begin at `town`. */
export const ROAD = { x0: -200, town: -100, x1: 70, half: 2.5, y: 2.15 };
export const roadZ = (x) => 36.6 + 0.9 * Math.sin(x * 0.035 + 1);
export const PLACES = {
  spawn: { x: -19, z: 3.4, yaw: -1.78 }, portal: { x: -72, z: 17, yaw: 1.9 }, bar: { x: 4, z: -61, rx: 13, rz: 6 }, hammock: { a: [16.6, 10.2], b: [20.4, 7.6] },
  dock: { x: 42, z0: 7, z1: -26 }, turtle: { x: 66.6, z: -22.6, r: 1.7 }, stone: { x: -9.5, z: 6.2 }, cannon: { x: 78, z: -15 }, tower: { x: 86, z: -8 }, causeway: { x: -52, half: 2.7, y: 1.95, z1: 71 }, heap: { x: -34, z: 100.4 }, stump: { x: -14.5, z: 102.4 },
};
/** Pools in the ironshore of Dunscombe Point: x, z, radius of the basin. */
export const POOLS = [[-24, -26, 1.9], [-29.5, -30.5, 1.45], [-32.5, -24, 2.2], [-37, -32.5, 1.6], [-27.5, -37, 1.7]];
const road = Array.from({ length: 28 }, (_, i) => { const x = lerp(ROAD.x0, ROAD.x1, i / 27); return [x, roadZ(x)]; });
/** Ways of bare white sand: the road, its corner by the old salt shed, lanes down to the beach, and the path up Little Bluff. */
const LANES = [[[-17.4, 37], [-17.6, 22], [-19, 8]], [[-32, 37], [-32.5, 20], [-34, 6]], [[41.6, 37], [41.9, 20], [42, 5]], [[68, 37], [74, 28], [79, 18], [78, 4], [78, -11]], [[78, 2], [85, -6]]];
export const PATHS = [road, ...LANES, ...Object.values(FAR_WAYS).map((w) => w.p)];
const inTown = (x, z) => Math.abs(x) < 126 && Math.abs(z) < 126, off2 = { d: 42, road: 42 };
/** How far it is to the nearest lane or track, counted as if all were 1.1 m to each side, and to the nearest flat road, main street left out. No more than 42 m. */
export function wayAt(x, z) { const w = farWay(x, z); off2.d = w.d; off2.road = w.road; if (inTown(x, z)) for (const p of LANES) off2.d = Math.min(off2.d, distToPath(x, z, p)); return off2; }
/** The same for the main street: metres from the middle of it, or from its end. */
export const streetAt = (x, z) => Math.abs(z - roadZ(x)) + Math.max(0, x - ROAD.x1, ROAD.x0 - x);

/** The breakwater of Deane's Dock: from the shore out to sea, then hooked round to the south. Points of its middle line. */
export const HOOK = [[54, -3], [52.5, -22], [47, -35], [39, -41.5]];
/** How calm the water is: 1 behind the breakwater, 0 in the open. The same in GLSL in sea.js; change both together. */
export function calmAt(x, z) { if (x < 33 || x > 56 || z < -46) return 0; const n = x < 47 ? lerp(-41.5, -35, (x - 39) / 8) : lerp(-35, -22, (x - 47) / 5.5); return smooth(33, 41, x) * smooth(56, 52, x) * smooth(n - 1, n + 1, z); }

/** Salt ponds: metres inside the edge of the Town Salina, negative outside. */
export const salinaAt = (x, z) => Math.min(z - roadZ(x) - 5.4, 18.5 - x + 1.6 * Math.sin(z * 0.11) - Math.max(0, z - 95) * -0.35, farSalina(x, z));
/** The same for every salt pond on the island. */
export const brineAt = (x, z) => Math.max(x < 80 ? salinaAt(x, z) : -60, pondAt(x, z));
/** The far bank: a broad heap of rubble on the other side of the ponds. In the north it runs on to dry land. */
export const BANK = [[-88, 66], [-74, 82], [-47, 99], [-18, 102], [26, 100]];
/** The narrow channel beside the causeway that let the sea in, between two walls of its own. The bank between it and the causeway is where the windmill stands. */
export const DITCH = { x0: -45.2, x1: -43.4 };
/** Where walls meet, or end. The causeway stops behind the windmill; from there on it is walls only. */
const N = {
  a0: [-92, 40.9], a1: [-90.5, 57], aw: [-88, 65.4], b0: [-78, 40.8], b1: [-79, 57.5], b2: [-76, 71], bw: [-73.4, 81.6], c0: [-65, 40.6], c1: [-66, 60], c2: [-64, 76], cw: [-61.6, 89], k: [-54.8, 63], m: [-52.4, 71], e: [-54, 81.5], ew: [-53.6, 94.4],
  l0: [-45.6, 70.5], l1: [-45.6, 81], lw: [-45.7, 98.6], r0: [-42.9, 40.9], r1: [-42.9, 57.5], r2: [-42.9, 66], r3: [-42.9, 81], rw: [-42.9, 98.8], f0: [-29, 41.4], f1: [-28.5, 60], f2: [-30.5, 78], f3: [-27, 90.5], fw: [-26.6, 100.4], g0: [-12, 41.7], g1: [-11, 62.5], g2: [-13.5, 80.5], gw: [-12, 101.2], j1: [17.4, 55.5], j2: [18.6, 75],
};
export const NODES = Object.entries(N).map(([id, [x, z]]) => ({ id, x, z }));
/** The walls: from, to, the bends between, and cuts [metres from the start, how long]. A cut of 2 m can be jumped. In the long ones the stones have slid into the pond, and `steps` says where one still sticks out. */
export const EDGES = [
  ['a0', 'a1'], ['a1', 'aw', [], [[0.4, 8.1]]], ['a1', 'b1', [[-85, 59.2]]], ['b0', 'b1', [], [[3.4, 8.8]]], ['b1', 'b2', [], [[6, 2.1]]], ['b2', 'bw'], ['c0', 'c1', [], [[8, 1.9]]], ['b1', 'c1', [[-72, 56.4]]], ['b2', 'c2', [[-70, 74]], [[2.2, 8.8]]], ['c1', 'c2'], ['c2', 'cw', [], [[2.5, 8.8]]], ['c1', 'k', [[-60, 61]], [[5.4, 2]]], ['m', 'e', [], [[2.6, 2]]], ['c2', 'e', [[-59, 78.5]]], ['e', 'ew', [], [[2, 8.9]]],
  ['l0', 'l1', [], [[4.6, 1.9]]], ['l1', 'lw', [], [[3.5, 9]]], ['r0', 'r1', [], [[9.5, 1.8]]], ['r1', 'r2'], ['r2', 'r3', [], [[7.2, 1.9]]], ['r3', 'rw', [], [[4, 9]]], ['r1', 'f1', [[-36, 61.4]]], ['r3', 'f2', [[-37, 78]], [[6.4, 20]]],
  ['f0', 'f1', [], [[4.4, 9.4]], [[7.4, 0.5], [10.5, 0.46]]], ['f1', 'f2', [], [[8, 2]]], ['f2', 'f3', [], [[5, 2.2]]], ['f3', 'fw', [], [[1.4, 9]]], ['f1', 'g1', [[-20, 58.8]]], ['f2', 'g2', [[-22, 81]], [[10.5, 2]]], ['f3', 'g2', [[-20, 89.4]], [[7.6, 20]]], ['g0', 'g1', [], [[10, 2.1]]], ['g1', 'g2', [], [[4.6, 8.9]]], ['g2', 'gw', [], [[9, 2]]], ['g1', 'j1', [[-2, 60.5], [8, 57]]], ['g2', 'j2', [[2, 78.6]], [[9, 2]]],
].map(([a, b, via = [], cuts = [], steps = []]) => {
  const P = [N[a], ...via, N[b]], len = [0]; for (let i = 1; i < P.length; i++) len.push(len[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const l = len[len.length - 1], at = (d) => { let i = 1; while (i < P.length - 1 && len[i] < d) i++; const t = (d - len[i - 1]) / (len[i] - len[i - 1]); return [lerp(P[i - 1][0], P[i][0], t), lerp(P[i - 1][1], P[i][1], t)]; };
  const open = cuts.map(([d, w]) => [d, Math.min(l, d + w)]), parts = []; let d0 = 0; for (const [p, q] of [...open, [l, l]]) { for (let i = 1; i < P.length; i++) { const s = Math.max(d0, len[i - 1]), e = Math.min(p, len[i]); if (e - s > 0.3) parts.push([...at(s), ...at(e)]); } d0 = q; }
  return { a, b, P, len: l, at, cuts: open, parts, steps: steps.map(([d, r]) => [...at(d), r]) };
});
/** Boards from one wall to the next, over the channel: x, z, x, z. */
export const BOARDS = [[-46.6, 66, -42.6, 66.1], [-46, 81.1, -42.5, 80.9]];

/** The way through Little Bluff: x, z, height of the floor, half its width. The first one is the opening to the sea, the last one the dry way out. */
export const TUNNEL = [[60.5, -36, -0.62, 2.6], [62, -30.5, -0.42, 2.1], [65, -25.5, 0.25, 2], [68, -20.8, 1.32, 4.1], [65.6, -15.4, 1.55, 1.35], [62.6, -10.6, 1.5, 1.15], [60, -6.5, 1.3, 1.6]];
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
export function bluffAt(x, z) {
  if (x < 40 || x > 160 || z > 60) return { L: -20, top: 0, soft: 1 }; let L = smax(13 - distToSegment(x, z, 64, -21, 104, -20), 15 - distToSegment(x, z, 79, -8, 98, 6), 6); L = smax(L, 20 - distToSegment(x, z, 88, 16, 110, 20), 8); const soft = smooth(2, 16, z);
  const n = fbm(x * 0.17 + 30, z * 0.17 + 30, 3) - 0.5, rib = Math.abs(noise2(x * 0.42 + 9, z * 0.42 + 5) - 0.5); L += (n * 4.2 + (rib - 0.25) * 1.7) * (1 - soft * 0.8);
  return { L, soft, top: (5.0 + 0.7 * noise2(x * 0.06 + 5, z * 0.06 + 5)) * smooth(37, 6, z) };
}
/** Low ironshore, grey and sharp, where there is no sand: 0 to 1. */
export function ironAt(x, z) {
  if (x < -125 || x > 90 || z > 30) return 0;
  const n = (noise2(x * 0.23 + 3, z * 0.23 + 8) - 0.5) * 5 + (noise2(x * 0.7, z * 0.7) - 0.5) * 2; let d = Math.min(distToSegment(x, z, -37, -11, -20, -12) - 5.5, distToSegment(x, z, -30, -14, -31, -20) - 4.5, distToSegment(x, z, 9, -5, 15, -6) - 2.6, distToSegment(x, z, 55, -6, 57, -12) - 4, distToSegment(x, z, -92, -14, -80, -15) - 4);
  return smooth(0.6, -1, d + n);
}
/** Which building plots are within 32 m of a square of the map. */
const plots = new Map(), PLOT = 16, plotsNear = (x, z) => { const i = Math.floor(x / PLOT), j = Math.floor(z / PLOT), k = i * 4096 + j; let l = plots.get(k); if (!l) plots.set(k, (l = SITES.filter((q) => { const R = (q.R ||= Math.hypot(q.hw, q.hd)); return Math.hypot((i + 0.5) * PLOT - q.x, (j + 0.5) * PLOT - q.z) < R + PLOT * 0.71 + 32; }))); return l; };
/** Inside which building's ground is this? Metres outside its edge, and the site. Nothing further away than 32 m. */
export function siteAt(x, z, all = false) { let best = 1e9, s = null; for (const q of plotsNear(x, z)) { if (q.flat === false && !all) continue; const dx = x - q.x, dz = z - q.z, R = q.R; if (Math.abs(dx) - R > best || Math.abs(dz) - R > best) continue; const c = Math.cos(q.yaw || 0), n = Math.sin(q.yaw || 0), a = Math.abs(dx * c - dz * n) - q.hw, b = Math.abs(dx * n + dz * c) - q.hd, d = Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0); if (d < best) { best = d; s = q; } } return { d: best, s }; }

/** The ground as if there were no cave in the bluff. */
export function whole(x, z) {
  const u = outAt(x, z), town = inTown(x, z); let h = profile(u); if (u > 80 && !town) return h; const w = wayAt(x, z), way = w.d, street = streetAt(x, z), at = siteAt(x, z), s = brineAt(x, z), air = z > 150 && z < 350 ? runwayAt(x, z) : null, strip = air ? Math.max(Math.abs(air.side) - RUNWAY.strip, -air.along - 6, air.along - RUNWAY.len - 6) : 99;
  const open = smooth(1, 4.2, way) * smooth(3, 6, street) * smooth(1, 5, at.d) * smooth(0, 5, strip) * (town ? smooth(2.6, 5.5, Math.hypot(x - 18.5, z - 9)) * smooth(3, 8, distToSegment(x, z, -18, 4, -37, 1.5)) : 1);
  // Low dunes along the top of the beach, bumpy waste ground behind them
  const dune = smooth(-5, -9, u) * smooth(-24, -15, u) * open; if (dune > 0) h += dune * (Math.max(0, noise2(x * 0.09 + 3, z * 0.13 + 8) - 0.25) * 2.1 + noise2(x * 0.22 + 60, z * 0.24 + 8) * 0.35); h += (noise2(x * 0.5, z * 0.5) - 0.5) * 0.06 * smooth(2, -8, u) + (noise2(x * 0.13 + 7, z * 0.13) - 0.5) * 0.36 * open * smooth(-18, -26, u);
  // The flat floor has shallow hollows, where water stays behind
  h += smooth(9, 16, u) * smooth(75, 55, u) * (noise2(x * 0.11 + 5, z * 0.16 + 5) - 0.5) * 0.17;
  // Hills, only away from the town
  h += hillAt(x, z, u, s, Math.min(w.road, street)) * smooth(2, 12, at.d);
  if (town) {
    // The sandbar, and the tongue of sand that leads out to it
    const B = PLACES.bar, r = Math.hypot((x - B.x - 2 * Math.sin(z * 0.2)) / B.rx, (z - B.z) / B.rz), tongue = Math.abs(x - B.x + 3 - 2.4 * Math.sin(z * 0.11)); h = Math.max(h, lerp(h, -0.44 + 0.06 * noise2(x * 0.3, z * 0.3), smooth(1.35, 0.55, r)), u > 20 && u < 62 ? lerp(h, -0.6, smooth(6.5, 2.2, tongue)) : -99);
    // Deane's Dock: dug out, so that boats float in there at any tide
    const basin = smooth(0.5, 9, Math.min(x - 17 - 4 * Math.sin(z * 0.11 + 1) - 3 * noise2(x * 0.2, z * 0.2), (54.5 - x) * 1.4, z + 47 + 3 * Math.sin(x * 0.2), (-1.2 - z) * 1.3)); if (basin > 0) h = lerp(h, Math.min(h, -2.3), basin);
  }
  // Ironshore: a low shelf in steps
  const iron = Math.max(ironAt(x, z), rockyAt(x, z, u)); if (iron > 0) { const n = 0.55 + 0.5 * noise2(x * 0.3 + 5, z * 0.3) + smooth(4, -6, u) * 0.75, q = n / 0.22, f = Math.floor(q); h = lerp(h, Math.max(h + 0.12, (f + smooth(0.3, 0.7, q - f)) * 0.22 + (noise2(x * 1.4, z * 1.4) - 0.5) * 0.22), iron); }
  if (town) for (const [px, pz, pr] of POOLS) h = lerp(h, Math.max(Math.min(h, 0.2), profile(outAt(px, pz)) + 0.02), smooth(pr + 4, pr + 1, Math.hypot(x - px, z - pz)));
  // Little Bluff
  const { L, top, soft } = bluffAt(x, z); if (L > -4 && top > 0) { const wide = lerp(2.8, 17, soft), foot = 0.10 * smooth(-3.4, 0.6, L), wall = 0.9 * smooth(0, wide, L); h = lerp(h, Math.max(h, 1.9) + top, foot + wall); }
  // The road, the lanes, the ponds and the causeway
  h = lerp(h, ROAD.y + 0.03 * noise2(x * 0.4, z * 0.4), smooth(4.4, 2.7, street)); const C = PLACES.causeway; if (s > -1.5) {
    const end = smooth(C.z1 + 0.6, C.z1 - 0.8, z), bed = POND - 0.10 - 0.16 * smooth(0, 5, s) + (noise2(x * 0.09 + 4, z * 0.09 + 2) - 0.42) * 0.42 + (noise2(x * 0.45, z * 0.45) - 0.5) * 0.05, way2 = smooth(C.half + 1.1, C.half, Math.abs(x - C.x)) * end, ditch = town ? smooth(1.5, 0.7, Math.abs(x - (DITCH.x0 + DITCH.x1) / 2)) : 0, heap = x > C.x && x < DITCH.x0 ? smooth(DITCH.x0 - 0.1, DITCH.x0 - 1, x) * end : 0, far = town && z > 60 ? smooth(3.1, 1.9, distToPath(x, z, BANK) + (noise2(x * 0.7, z * 0.7) - 0.5) * 0.7) : 0;
    h = lerp(h, lerp(lerp(lerp(lerp(bed, 1.6 + 0.12 * noise2(x * 0.6, z * 0.3), heap), POND - 0.24, ditch), C.y + 0.05 * noise2(x * 0.7, z * 0.7), way2), 1.9 + 0.16 * noise2(x * 0.5, z * 0.5), far), smooth(-1.5, 0.8, s)); }
  if (strip < 9) h = lerp(h, RUNWAY.y, smooth(9, 0, strip));
  if (at.s && at.s.y != null) h = lerp(h, at.s.y, smooth(3, 0.2, at.d)); if (x > CELLAR.x0 && x < CELLAR.x1 && z > CELLAR.z0 && z < CELLAR.z1) h = CELLAR.y; return h;
}

/** The bluff with the way through it cut out. */
/** How far it is to the foot of the wall of that way: below 0 on its floor, 0.9 where the wall is at its full height. */
export const foot = (x, z, h = whole(x, z), t = tunnelAt(x, z)) => t.d + (noise2(x * 0.6 + 4, z * 0.6) - 0.5) * 0.9 * smooth(0.2, 1.5, h - t.y);
export function low(x, z, h = whole(x, z)) { if (x < 50 || x > 78 || z < -42 || z > 0) return h; const t = tunnelAt(x, z); h = h > t.y ? lerp(t.y + (noise2(x * 0.8, z * 0.8) - 0.5) * 0.1, h, smooth(0, 0.9, foot(x, z, h, t))) : h; const T = PLACES.turtle, d = Math.hypot(x - T.x, z - T.z); return d < T.r + 1 ? Math.min(h, lerp(0.34, h, smooth(T.r * 0.5, T.r + 0.9, d))) : h; }
export const height = (x, z) => SEA + low(x, z);

const SEABED = [0, 0, 0];
/** What covers the ground: plants (or, below zero, bare trodden sand), how rocky it is, and how far under the rock. */
export function cover(x, z, h, slope) {
  const u = outAt(x, z); if (u > 80 && !inTown(x, z)) return SEABED; const y = h - SEA, s = brineAt(x, z), way = wayAt(x, z).d, street = streetAt(x, z), { L, soft } = bluffAt(x, z), at = siteAt(x, z), iron = u < 60 ? Math.max(ironAt(x, z), rockyAt(x, z, u)) : 0, air = z > 150 && z < 350 ? runwayAt(x, z) : null, strip = air ? Math.max(Math.abs(air.side) - RUNWAY.half - 1.5, -air.along - 3, air.along - RUNWAY.len - 3) : 99;
  const path = Math.max(smooth(1.5, 0.7, way), smooth(3.2, 2.2, street), s > 0 ? smooth(PLACES.causeway.half + 0.3, PLACES.causeway.half - 0.5, Math.abs(x - PLACES.causeway.x)) * smooth(PLACES.causeway.z1, PLACES.causeway.z1 - 1.5, z) : 0), dense = noise2(x * 0.1 + 20, z * 0.1 + 7) * 0.7 + noise2(x * 0.4, z * 0.4) * 0.3;
  const wild = smooth(0, 16, Math.max(Math.abs(x), z) - 118); // away from the town nobody clears the scrub
  const green = Math.max(smooth(-9, -15, u), smooth(2.2, 4, L)) * smooth(0, -2, s) * smooth(0.6, 2.2, at.d) * smooth(0, 5, strip) * smooth(lerp(0.52, 0.30, Math.max(smooth(-26, -44, u), smooth(-1, 3, L))) - wild * 0.16, 0.62 - wild * 0.16, dense) * (1 - path);
  const w = x > 50 && x < 78 && z > -42 && z < 0 ? whole(x, z) - y : 0, dark = w > 1.5 ? smooth(1.5, 4, w) : 0, hole = w > 0.4 ? 0 : 1, rock = Math.max(iron, smooth(-1.6, 0.4, L) * smooth(3.4, 1.8, L) * (1 - soft), smooth(0.75, 1.25, slope));
  return [path > 0.02 ? -clamp(path) : clamp(green) * hole, clamp(rock) * (dark && slope < 0.8 ? 0 : 1) * (y > -1.6 || iron ? 1 : 0), dark];
}
/** Open ground, for putting things: not in a building, on a road, in a pond, on rock or in somebody's way. */
export const clear = (x, z, r = 1) => siteAt(x, z, true).d > r && brineAt(x, z) < -r && bluffAt(x, z).L < -1.5 - r && ironAt(x, z) < 0.1 && [[PLACES.portal, 4.5], [PLACES.spawn, 2.5], [{ x: 42, z }, z < 9 ? 5 : 1.6], [{ x: 18.5, z: 9 }, 3.4], [PLACES.stone, 1.8], ...POOLS.map(([a, b, c]) => [{ x: a, z: b }, c * 1.6])].every(([p, d]) => Math.hypot(x - p.x, z - p.z) > d + r) && wayAt(x, z).d > 0.9 + r && streetAt(x, z) > 2.8 + r;
