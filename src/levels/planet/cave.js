import * as THREE from 'three';
import { lerp, smooth } from '../../core/util.js';
import { DEN, heightTo, noise3 } from './ball.js';

// The hollow inside the mountain: where its chambers and ways are, and for every point how far it is to the rock. Nothing here is drawn. cave.worker.js makes the walls out of it, cavern.js the place one walks through.

const V = THREE.Vector3;

// ---- The plan. x to the left, z ahead, y how high the floor lies ----
/** Chambers: half as wide as `a` (x) and `b` (z), `h` high in the middle, turned by `w`. */
export const ROOMS = {
  first: { x: 1, z: -21, y: 7.7, a: 6.6, b: 8.6, h: 5.2, w: 0.25 }, hall: { x: -14, z: 4, y: 3.7, a: 14.5, b: 17.5, h: 12.8, w: 0.2 }, bells: { x: -3, z: 29, y: 4.7, a: 7.4, b: 8.8, h: 7.2, w: -0.3 }, nook: { x: -35.5, z: -10, y: 6.7, a: 4.3, b: 5.2, h: 4.3, w: 0.4 }, deep: { x: -33, z: 28, y: 2.75, a: 8.6, b: 11, h: 4.7, w: 0.5 },
};
/** One more, which nothing speaks of: no name, no mark, no light. The large crystal that leans on the west wall of the hall leads up to it, and what is written on its wall is in script.js. */
export const SILENT = { x: -41.2, z: 2.6, y: 8.8, a: 3.3, b: 4.1, h: 3.6, w: 0.3 };
/** Ways: points of [x, z, floor, half the width, height]. */
export const WAYS = {
  in: [[35, 1.4, 11.0, 2.5, 3.6], [29.5, 1.05, 10.76, 2.3, 3.6], [27, 0.9, 10.58, 2.1, 3.5], [22, -0.5, 10.3, 1.9, 3.1], [16, -4.6, 9.6, 2.1, 3.3], [11.5, -10.5, 8.8, 1.8, 3.0], [7, -16, 7.9, 2.3, 3.4], [2, -20, 7.7, 3, 3.6]],
  down: [[-2, -20.5, 7.7, 2.6, 3.4], [-8.5, -18.5, 7.5, 1.75, 2.9], [-12.5, -14.5, 7.4, 2.4, 3.6], [-13.5, -10, 7.3, 3, 5]],
  bells: [[-7, 15, 3.8, 2.6, 4], [-5, 21, 4.4, 2.1, 3.1], [-4, 26, 4.7, 2.6, 3.6]],
  nook: [[-25, -4, 4.1, 2.4, 3.6], [-29, -7.6, 5.4, 1.35, 2.3], [-33.5, -9.4, 6.6, 1.6, 2.4]],
  deep: [[-22, 15, 3.6, 2.5, 3.8], [-26, 19, 3.1, 1.7, 2.7], [-30.5, 24, 2.9, 2.6, 3.4]],
  silent: [[-28.4, 2.6, 6.95, 0.95, 2.0], [-29.1, 0.8, 7.0, 0.85, 1.8], [-30.1, -0.9, 7.0, 0.9, 1.9], [-32.0, -1.0, 7.1, 1.0, 2.0], [-33.5, 1.2, 7.15, 1.05, 2.0], [-33.2, 5.2, 7.3, 1.05, 2.0], [-33.6, 8.6, 7.6, 1.1, 2.1], [-36.2, 10.6, 7.95, 1.2, 2.2], [-38.9, 9.4, 8.35, 1.25, 2.3], [-40.4, 6.6, 8.7, 1.6, 2.6]],
};
/** The crystals in the blue chamber that ring (chimes.js): where they stand, how thick and how tall they are, how far and which way they lean, and their note. The thicker, the lower. */
export const CHIMES = [[-5.7, 28.7, 0.27, 1.62, 0.10, 0.4, 440], [-4.75, 30.75, 0.235, 1.3, 0.07, 2.6, 523.3], [-2.2, 31.5, 0.21, 1.06, 0.12, 4.4, 587.3], [-0.45, 30.1, 0.17, 0.86, 0.09, 1.3, 659.3], [0.6, 28.4, 0.145, 0.66, 0.13, 5.5, 784]];
/** Where one walks through the chambers. Nothing grows or lies in the way there: points of [x, z]. */
export const PATHS = [...CHIMES.map(([x, z]) => [[x, z], [x + 0.01, z]]), [[-4, 10], [-7, 14.5], [-9, 4], [-11, -3.6], [-17, -8], [-24.5, -5.2]], [[-7, 14.5], [-13, 16.3], [-22, 15]], [[-9, 4], [-8.4, 9], [-7, 14.5]], [[2, -20], [-2, -20.5]], [[-33.5, -9.4], [-37, -11]], [[-30.5, 24], [-28.5, 32]], [[-4, 26], [-3, 33]], [[-40.4, 6.6], [-41.2, 2.6], [-41.3, -0.2]]];
/** Rock left standing in a chamber with a path on it: points of [x, z, height, half the width]. The first one is the ledge from which one looks down into the hall, and the way from there to its floor. */
const RAMPS = [[[-10, -14.5, 7.4, 3.2], [-13.5, -10.5, 7.35, 2.9], [-8.5, -7.5, 6.9, 1.7], [-4.2, -2.5, 5.9, 1.6], [-2.6, 4, 4.7, 1.7], [-4, 10, 3.75, 1.9]], [[-26.8, 2.4, 6.9, 0.8], [-28.6, 2.4, 7.0, 1.1]]];
/** Hollows in the floor that hold water: the middle, half the widths, how deep, and how high the water stands. */
export const POOLS = { lake: { x: -19.5, z: 3, a: 6.6, b: 8.8, w: 0.35, deep: 1.5, y: 3.42 }, tarn: { x: -36, z: 30, a: 5.6, b: 7.4, w: 0.6, deep: 1.1, y: 2.52 } };
/** Pillars of rock from the floor to the roof: the middle and how thick. */
const PILLARS = [[-23.5, -8.5, 1.1], [-10.5, 14.5, 0.9], [-28.6, 33.5, 0.8], /* two that stand before the niche in the west wall */ [-26.4, 4.6, 0.95], [-27.4, -0.5, 1.5]];

/** The large crystals: from one end to the other, how thick, and how much light comes out of them. Those in the hall reach up to the slope outside, where the sun always shines, and carry the daylight down. */
const SUNNY = [1, 0.9, 0.72];
export const BEAMS = [
  { a: [-9.3, 17, -2.5], b: [-17.4, 1.9, 6.6], r: 0.95, light: 1.25, room: 'hall', tone: SUNNY }, { a: [-15.6, 17, 9.4], b: [-24.6, 1.9, 0.6], r: 0.7, light: 1, room: 'hall', tone: SUNNY }, { a: [-20.4, 15.8, 3.4], b: [-11.6, 2.9, 13.2], r: 0.55, light: 0.8, room: 'hall', tone: SUNNY }, { a: [-27.1, 6.55, 2.95], b: [-19.9, 2.42, -6.25], r: 0.72, light: 0.4, room: 'hall', turn: 2.848 /* one can walk up on it: this turn puts its widest face on top */ }, { a: [-10.4, 4.1, 1.2], b: [-6.4, 4.2, 9.6], r: 0.46, light: 0.12, room: 'hall' }, { a: [-21.2, 13.6, -7.6], b: [-27.4, 3.4, -1.8], r: 0.4, light: 0.45, room: 'hall' }, { a: [-13.6, 15.4, -8.4], b: [-7.7, 6.5, -11.6], r: 0.34, light: 0.4, room: 'hall', tone: SUNNY },
  { a: [-5.4, 8.1, -25.6], b: [4.6, 10.8, -27.6], r: 0.5, light: 0.3, room: 'first' }, { a: [5.6, 7.4, -26.6], b: [2.8, 12.4, -24.4], r: 0.3, light: 0.2, room: 'first' },
];
/** The color of the light in every chamber, and how far one sees in it. */
export const TONE = { first: [1, 0.62, 0.46], hall: [0.5, 0.88, 1], bells: [0.46, 0.66, 1], nook: [0.74, 0.5, 1], deep: [0.36, 0.95, 0.78], silent: [0.94, 0.90, 1] };
/** Something that grows on the walls in small dots and shines a little: the middle of a patch, how far it goes, how bright it is. It grows along the ways, so nobody walks into the dark. */
export const MOSS = [[19.8, 10.9, -3.7, 2.1, 1.8], [12.4, 10.2, -7.6, 2.2, 2.4], [6.4, 9.4, -13.6, 2.3, 2.3], [-1.8, 9.7, -14.4, 2.6, 2], [-6.2, 9, -21, 2, 1.5], [-10.9, 8.7, -18.4, 2, 1.6], [-27, 4.8, 7.6, 2.6, 3.0], [-20.5, 4.8, 13.8, 2.6, 2.6], [-26.2, 5, -3.2, 2.4, 2], [-5.8, 5.5, 20.4, 2.1, 1.6], [-28.6, 6.8, -7.6, 1.8, 1.2], [-22.8, 5.1, 16.4, 2.1, 1.6], [-27, 4.4, 20, 2, 1.5], [-40.6, 4.2, 26, 2.8, 2.4], [-28.2, 5, 36.4, 2.4, 2.2], [-3.6, 6.6, 36, 2.4, 1.8]].map(([x, y, z, r, i]) => ({ p: [x, y, z], r, i, c: [0.42, 1, 0.72] }));
/** Everything that gives light without ever changing: where, how strong, its color, and how large it is. */
export const LAMPS = [{ p: [31.6, 12.7, 1.3], i: 24, c: [1, 0.96, 0.88], r: 1.5 }, { p: [31.2, 16.4, 1.2], i: 44, c: [1, 0.97, 0.92], r: 2.4 }, { p: [30.4, 11.2, 1.1], i: 5, c: [1, 0.74, 0.5], r: 1.2 }, ...BEAMS.flatMap(({ a, b, r, light, room, tone = TONE[room] }) => [0.16, 0.38, 0.6, 0.82].map((k) => ({ p: a.map((v, i) => lerp(v, b[i], k)), i: light * (room === 'hall' ? 17 : 12) * (1.3 - k * 0.9), c: tone.map((v) => v ** 2), r: 0.8 + r, own: r }))),
  ...MOSS.map(({ p, i, c }) => ({ p, i, c, r: 0.7 })), { p: [2.4, 9.8, -21], i: 5, c: TONE.first, r: 1.2 }, { p: [-3, 7.4, 29.5], i: 9, c: TONE.bells, r: 1.4 }, { p: [-36, 8.1, -10.4], i: 4.6, c: TONE.nook, r: 1 }, { p: [-35.5, 3.6, 30], i: 4.5, c: TONE.deep, r: 1.6 }, { p: [-20.5, 4.1, 4], i: 9, c: [0.24, 0.8, 1], r: 2 }];

/** Where crystals grow, in patches as in a druse: the middle of each, how far it goes, and the chamber. */
export const SEATS = [[2.01, 8.23, 34.24, 1.23, 'bells'], [9.31, 10.8, -16.35, 1.16, 'first'], [-36.17, 10.38, -11.56, 1.29, 'nook'], [-19.99, 7.79, 19.39, 1.11, 'hall'], [-8.98, 9.19, -11.48, 0.88, 'hall'], [-16.92, 5.6, -9.6, 0.82, 'hall'], [-4.58, 10.45, -18.42, 1.21, 'first'], [-12.79, 4.19, -5.4, 1.33, 'hall'], [-3.17, 6.63, 18.96, 1.31, 'hall'], [-24.05, 12.64, 11.85, 1.62, 'hall'], [-16.21, 5.19, -7.28, 1.96, 'hall'], [8.05, 8.96, -23.48, 2.04, 'first'], [-7.2, 15.8, 8.62, 0.95, 'hall'], [-23.8, 5.64, 31.2, 0.87, 'deep'], [-29.57, 5.81, 19.36, 1.08, 'deep'], [0.6, 4.66, 22.4, 1.58, 'bells'], [-24.39, 4.62, 27.6, 1.92, 'deep'], [-10.64, 15.9, 3.24, 1.79, 'hall'], [-11.4, 6.4, -5.99, 1.65, 'hall'], [-28.2, 5.99, 23.2, 0.88, 'deep'], [-27.56, 4.28, 2.4, 0.78, 'hall'], [-9.56, 6.72, 26.67, 1.23, 'bells'], [-26.6, 5.78, 33.78, 0.81, 'deep'], [-5.4, 8, -17.1, 1.51, 'first'], [-28.91, 6.4, -4.93, 1.62, 'hall'], [-24.51, 3.58, 35.57, 2.08, 'deep'], [-39.39, 6.84, -8.4, 0.6, 'nook'], [-40.43, 5.02, 20.56, 1.51, 'deep'], [-23.83, 5.24, -7.27, 0.85, 'hall'], [-28.47, 6.39, -1.16, 1.26, 'hall'], [3, 10.52, -12.69, 1.91, 'first'], [-37.8, 5.07, 19.3, 1.11, 'deep'], [-3.8, 7.52, 38.31, 1.02, 'bells'], [-1.24, 7.04, -2.55, 0.83, 'hall'], [-5.4, 8.29, 20.08, 0.84, 'bells'], [-32.83, 9.36, -6.23, 0.71, 'nook'], [-28.94, 4.4, 32.49, 0.94, 'deep'], [8.03, 8.16, -18.25, 1.44, 'first'], [-16.86, 7.2, 20.66, 1.84, 'hall'], [-9.55, 8.49, -14.14, 1.25, 'hall'], [7, 10.95, -20.4, 1.84, 'first'], [-29.82, 8.27, -9.19, 1.47, 'nook'], [-25.99, 6.24, 12.97, 1.05, 'hall'], [4.37, 7.86, 31.38, 1.48, 'bells'], [-10.72, 4.3, 13.38, 0.79, 'hall'], [-35.4, 8.96, -4.97, 1.1, 'nook'], [-28.73, 6.76, 3.22, 1.74, 'hall'], [2.21, 9.19, -28.32, 1.12, 'first'], [-35.73, 4.09, 37.08, 2.15, 'deep'], [-8.43, 4.98, 31.43, 1.09, 'bells'], [-0.8, 11, 27.8, 1.85, 'bells'], [-7.78, 5.2, 22, 0.97, 'bells'], [4.59, 7.2, 27.6, 2.13, 'bells'], [-33.67, 3.53, 17.47, 1.15, 'deep'], [-35.23, 9.39, -14.59, 1.42, 'nook'], [-2.6, 4.9, 37.54, 0.77, 'bells'], [1.27, 7.76, -28.27, 0.76, 'first'], [-3, 11.05, 33.58, 0.95, 'bells'], [-40.44, 7.93, -8.8, 0.61, 'nook'], [-31.8, 5.38, 38.19, 1.45, 'deep'], [-34.6, 10.02, -6.36, 1.06, 'nook'], [-37.31, 10.68, -7.73, 0.99, 'nook'], [-37.08, 9.35, -14.17, 0.81, 'nook'], [-39.52, 9.23, -9.63, 0.61, 'nook'], [-31.22, 9.35, -8.27, 0.79, 'nook'],
  [-38.2, 10.0, 1.3, 1.5, 'silent'], [-38.2, 10.4, 3.7, 1.7, 'silent'], [-44.0, 10.2, 3.2, 1.8, 'silent'], [-44.4, 9.9, 0.9, 1.3, 'silent'], [-42.9, 10.3, 5.2, 1.6, 'silent'], [-41.3, 12.1, 3.2, 1.9, 'silent'], [-41.7, 12.0, 0.8, 1.4, 'silent'], [-39.3, 11.5, 5.6, 1.4, 'silent']];

/** Large ones that somebody seems to have set there one by one: x, z, how tall, and which shape. Whoever looks up from the hall sees only them. */
export const SCREEN = [[-26.95, 3.7, 1.75, 2], [-26.4, 1.2, 1.7, 1], [-27.8, 4.0, 1.3, 0]];

const rooms = [...Object.values(ROOMS), SILENT].map((r) => ({ ...r, c: Math.cos(r.w), s: Math.sin(r.w), big: Math.min(1, Math.min(r.a, r.b) / 7) })), pools = Object.values(POOLS).map((p) => ({ ...p, c: Math.cos(p.w), s: Math.sin(p.w) }));
const ways = Object.values(WAYS).flatMap((L) => L.slice(1).map((b, i) => [L[i], b])), ramps = RAMPS.flatMap((L) => L.slice(1).map((b, i) => [L[i], b]));
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }, smax = (a, b, k) => -smin(-a, -b, k);
/** Where on a piece of a path the point is closest: how far along (0 to 1), and how far to the side. */
const seg = { k: 0, d: 0 }, along = (a, b, x, z) => { const ex = b[0] - a[0], ez = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez))); seg.k = k; seg.d = Math.hypot(x - a[0] - ex * k, z - a[1] - ez * k); return seg; };
/** Is this inside a pool? 0 in the middle, 1 at the edge. */
export const inPool = (p, x, z) => { const X = x - p.x, Z = z - p.z, c = Math.cos(p.w), s = Math.sin(p.w); return Math.hypot((X * c - Z * s) / p.a, (X * s + Z * c) / p.b); };

/** How high the floor lies here. It goes on under the walls, so that whoever asks about a place inside the rock gets a sensible answer. */
export function floorAt(x, z) {
  let sum = 0, f = 0; const add = (d, y) => { const w = Math.exp(-1.25 * d); sum += w; f += w * y; }; for (const r of rooms) { const X = x - r.x, Z = z - r.z, k = Math.hypot((X * r.c - Z * r.s) / r.a, (X * r.s + Z * r.c) / r.b); add((k - 1) * Math.min(r.a, r.b), r.y); } for (const [a, b] of ways) { const { k, d } = along(a, b, x, z); add(d - lerp(a[3], b[3], k), lerp(a[2], b[2], k)); }
  /* right at the way in it is even, or the ground outside would have holes */ const q = smooth(27, 21, x); f /= sum; f += q * 0.2 * noise3(x * 0.33, 3.5, z * 0.33) + q * 0.06 * noise3(x * 1.3, 9.5, z * 1.3); for (const p of pools) { const X = x - p.x, Z = z - p.z, k = Math.hypot((X * p.c - Z * p.s) / p.a, (X * p.s + Z * p.c) / p.b) + 0.14 * noise3(x * 0.3, 21.5, z * 0.3); if (k < 1.5) f = lerp(p.y - p.deep, Math.max(f, p.y + 0.12), smooth(0.45, 1.12, k)); } return f;
}
/** And with the ledge and the path down from it. */
export function groundAt(x, z) { let f = floorAt(x, z); for (const [a, b] of ramps) { const { k, d } = along(a, b, x, z), e = d - lerp(a[3], b[3], k) - 0.7 * noise3(x * 0.4, 1.5, z * 0.4); f = Math.max(f, lerp(a[2], b[2], k) + 0.08 * noise3(x * 0.9, 4.5, z * 0.9) - 2.1 * Math.max(0, e)); } return f; }

/** How far a point is from the walls without their roughness, and `size`, how large the place is that it belongs to. */
const size = { v: 1 };
function plain(x, y, z) {
  let D = 99, sum = 0, big = 0; const add = (d, s) => { D = smin(D, d, 1.3); const w = Math.exp(-1.5 * Math.max(d, -2)); sum += w; big += w * s; };
  for (const r of rooms) { const X = x - r.x, Z = z - r.z, x1 = X * r.c - Z * r.s, z1 = X * r.s + Z * r.c, y1 = y - r.y - r.h * 0.3, e = y1 > 0 ? r.h * 0.7 : r.h * 0.62, k = Math.sqrt((x1 / r.a) ** 2 + (y1 / e) ** 2 + (z1 / r.b) ** 2), g = Math.sqrt((x1 / r.a / r.a) ** 2 + (y1 / e / e) ** 2 + (z1 / r.b / r.b) ** 2); if (k < 0.3) add(-0.7 * Math.min(r.a, r.b, e), r.big); else add((k * (k - 1)) / Math.max(g, 1e-6), r.big); }
  for (const [a, b] of ways) { const { k, d } = along(a, b, x, z), w = lerp(a[3], b[3], k), h = lerp(a[4], b[4], k), y1 = y - lerp(a[2], b[2], k) - h * 0.4, e = y1 > 0 ? h * 0.6 : h * 0.7, q = Math.hypot(d / w, y1 / e), g = Math.hypot(d / w / w, y1 / e / e); add(q < 0.3 ? -0.7 * Math.min(w, e) : (q * (q - 1)) / Math.max(g, 1e-6), 0.24 + 0.05 * w); }
  size.v = big / Math.max(sum, 1e-30); return D;
}
/** How far it is from here to the rock: less than nothing in the open, more inside the rock. Slow; `Rock` keeps it on a grid. */
export function hollow(x, y, z, f = groundAt(x, z)) {
  let d = plain(x, y, z); if (d > 3.4) return d - 1.4; const s = Math.min(1, size.v), w = y * 0.62 + 1.3 * noise3(x * 0.09, y * 0.05, z * 0.09), ledge = Math.abs(w - Math.floor(w) - 0.5) * 2;
  d += s * (1.45 * noise3(x * 0.17 + 3, y * 0.21, z * 0.17) + 0.75 * noise3(x * 0.43, y * 0.36 + 5, z * 0.43)) + (0.12 + 0.2 * s) * noise3(x * 1.15, y * 0.9, z * 1.15) + (0.1 + 0.28 * s) * (smooth(0.25, 0.85, ledge) - 0.5) * smooth(0.6, 2.4, y - 2.5);
  for (const [px, pz, r] of PILLARS) { const l = Math.hypot(x - px - 0.5 * noise3(px, y * 0.3, 0), z - pz - 0.5 * noise3(pz, y * 0.3, 4)); d = smax(d, r + 0.35 * noise3(x * 0.7, y * 0.5, z * 0.7) + 0.035 * (y - 6.5) ** 2 * 0.6 - l, 1.1); }
  return smax(d, (f - y) * 0.86, 0.35);
}

// ---- The grid ----
const LO = [-48, 0.6, -35], CELL = 0.4, NX = 224, NY = 47, NZ = 198;
export const GRID = { lo: LO, cell: CELL, n: [NX, NY, NZ] };
/** The same, worked out once for points forty centimeters apart, and asked in between them. What is outside of the grid is rock. */
export class Rock {
  constructor(data) { this.data = data || new Int16Array(NX * NY * NZ); }
  /** One layer of it after the other, so that whoever has no worker can rest in between. */
  fill(i) {
    const D = this.data, x = LO[0] + i * CELL, B = 4, put = (k, j, v) => { D[(i * NZ + k) * NY + j] = Math.max(-32000, Math.min(32000, Math.round(v * 2048))); }, F = Float32Array.from({ length: NZ }, (_, k) => groundAt(x, LO[2] + k * CELL));
    /* where it is all rock, one look is enough for a whole block */ for (let K = 0; K < NZ; K += B) for (let J = 0; J < NY; J += B) { const d = plain(x, LO[1] + (J + 1.5) * CELL, LO[2] + (K + 1.5) * CELL), rock = d > 4.4; for (let k = K; k < Math.min(K + B, NZ); k++) for (let j = J; j < Math.min(J + B, NY); j++) put(k, j, rock ? d - 2.3 : hollow(x, LO[1] + j * CELL, LO[2] + k * CELL, F[k])); }
  }
  at(x, y, z) {
    const a = (x - LO[0]) / CELL, b = (y - LO[1]) / CELL, c = (z - LO[2]) / CELL; if (!(a >= 0 && b >= 0 && c >= 0 && a < NX - 1 && b < NY - 1 && c < NZ - 1)) return 4; const i = a | 0, j = b | 0, k = c | 0, p = a - i, q = b - j, r = c - k, D = this.data, o = (i * NZ + k) * NY + j, o2 = o + NY, u = o + NZ * NY, u2 = u + NY, P = 1 - p, Q = 1 - q;
    return ((D[o] * Q + D[o + 1] * q) * P * (1 - r) + (D[o2] * Q + D[o2 + 1] * q) * P * r + (D[u] * Q + D[u + 1] * q) * p * (1 - r) + (D[u2] * Q + D[u2 + 1] * q) * p * r) / 2048;
  }
  /** Which way it gets closer to the rock, not made to length 1. */
  slope(x, y, z, out, e = 0.2) { return out.set(this.at(x + e, y, z) - this.at(x - e, y, z), this.at(x, y + e, z) - this.at(x, y - e, z), this.at(x, y, z + e) - this.at(x, y, z - e)).multiplyScalar(0.5 / e); }
}
/** The height of the ground outside over a place on the map. */
const b0 = new V(); export const landAt = (x, z) => { DEN.from(x, 0, z, b0); return heightTo(b0.x, b0.y, b0.z); };
/** The same noise, for whoever puts something into it. */
export { noise3 as noise } from './ball.js';
/** The openings in the ground outside: around where. */
export const MOUTHS = [{ x: 26.6, z: 1 }];
/** The pictures of them (see `hole` in cavebake.js): how many points wide, and how far apart those are. */
export const HOLE = { size: 192, step: 0.045 };
