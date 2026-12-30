import { clamp, fbm, lerp, noise2, rng, smooth, distToPath, TAU } from '../../core/util.js';

// The mountain, in metres. North (-z) is uphill to the ridge, south drops away to a valley full of cloud.
export const SIZE = 300, BOUND = 124, HUT_Y = 120, LAKE_Y = 116.4, CLOUD_Y = 40;

export const PLACES = {
  spawn: { x: 5, z: 40, yaw: Math.PI + 0.12 },
  hut: { x: 0, z: -6, yaw: 0.12 },
  lake: { x: 58, z: 14, rx: 27, rz: 19 },
  portal: { x: 10, z: -98 },
  ball: { x: 14, z: 13 }, sledge: { x: 18.6, z: 9.1, yaw: 1.48 }, washing: { x: 11.6, z: -1.6, yaw: 0.3 }, horn: { x: -7.6, z: 8.4, yaw: 0.32 }, ermine: { x: -14, z: 38 },
  tooth: { x: 76, z: -78 }, shelter: { x: 60.5, z: -73.5, yaw: 0.5 }, bench: { x: 38, z: -63, yaw: 0.25 },
  wood: { x: -75, z: 62, rx: 36, rz: 26 }, glade: { x: -79, z: 65, r: 8.5 }, hollow: { x: -66.5, z: 74 }, den: { x: -101.5, z: 49.5, yaw: 0.55 },
};
/** A rock that stands by itself in the south, with walls all round. The ground is warm up there, see warm.js. r: how far its top is level. */
export const WARM = { x: 60, z: 97, r: 7, y: HUT_Y - 6.4 };
/** How far x, z is from the middle of it. */
export const warmAt = (x, z) => Math.hypot(x - WARM.x, z - WARM.z);
/** It is not round: how much farther out it reaches in the direction a, in metres. */
export const warmOut = (a) => 0.77 * Math.sin(a * 2 + 0.9) + 0.56 * Math.sin(a * 3 - 0.6) + 0.25 * Math.sin(a * 5 + 2);
/** The spring on it: x and z from the middle, and how far the edge of the water is from its own middle, in the direction a. */
export const POOL = [-1.75, -1.55], shore = (a) => 1.02 + 0.17 * Math.sin(a * 2 + 0.5) + 0.09 * Math.sin(a * 3 + 1.2);
/** Its level top, in one long soft wave. Round the spring it is flat. */
export const warmTop = (x, z) => { const a = x - WARM.x - POOL[0], b = z - WARM.z - POOL[1]; return lerp(warmWave(WARM.x + POOL[0], WARM.z + POOL[1]), warmWave(x, z), smooth(0.35, 1.7, Math.hypot(a, b) - shore(Math.atan2(b, a)))); };
const warmWave = (x, z) => WARM.y + 0.11 * Math.sin((x - WARM.x) * 0.45 + 0.6) + 0.09 * Math.sin((z - WARM.z) * 0.52 + 1.9);
/** How far above the hut the foot of the rock tower stands. */
export const TOOTH_UP = 23;

/** Hollows full of loose snow. A cat that jumps into one disappears. */
export const POWDER = [{ x: -27, z: -24, r: 8.5 }, { x: 25, z: -31, r: 7 }, { x: -34, z: 22, r: 7 }, { x: 19, z: 46, r: 6 }, { x: 76, z: -66.8, r: 5.2 }];
/** Boulders to jump from. The first of each pair stands beside a hollow. s is the size. */
export const BOULDERS = [
  { x: -31, z: -34, s: 3.3, ry: 0.4 }, { x: -28.2, z: -35.5, s: 1.9, ry: 2 }, { x: 31, z: -40, s: 3, ry: 1.2 }, { x: 28.4, z: -41.2, s: 1.7, ry: 0.2 }, { x: -42.5, z: 21, s: 2.9, ry: 3 }, { x: -42.9, z: 23.7, s: 1.6, ry: 5 },
  { x: 24.5, z: 50.5, s: 2.6, ry: 2.2 }, { x: 23.7, z: 52.9, s: 1.4, ry: 1 }, { x: 33, z: -4, s: 2.1, ry: 4 }, { x: -14, z: 38, s: 1.8, ry: 0.9 }, { x: 44, z: 42, s: 2.4, ry: 1.9 }, { x: -12, z: -58, s: 2.8, ry: 0.3 }, { x: -9.7, z: -59.3, s: 1.4, ry: 2.4 },
];

/** Crescents of snow scooped out by the wind, open to the west: a low hump from every side but one. The first has a way in (see cavern.js); the others are only snow. */
export const SCOOPS = [{ x: -60, z: -44, s: 1 }, { x: -78, z: -26, s: 0.86 }, { x: -41, z: -86, s: 0.92 }, { x: 47, z: -58, s: 1.05 }, { x: -72, z: 34, s: 0.9 }];
const ARMS = [[[1.1, -1.95, 1.62], [-1.5, -1.72, 1.4], [-3.1, -1.42, 0.95], [-4.9, -0.98, 0.1]], [[1.1, 1.95, 1.6], [-1.4, 1.72, 1.36], [-3, 1.5, 0.85], [-4.3, 1.3, 0.1]]];
/** Height of a crescent; u runs in from the open side, v across. */
export function scoop(u, v) {
  const far = Math.hypot(u - 0.6, v); if (far > 8) return 0; const q = ((u - 2.6) / 4.6) ** 2 + (v / 4.1) ** 2, a = q < 1 ? 1.78 * (1 - q) ** 1.35 * smooth(-0.35, 0.55, u + v * v * 0.05) : 0; let b = 0;
  for (const [i, arm] of ARMS.entries()) for (let k = 1; k < arm.length; k++) { const [u0, v0, h0] = arm[k - 1], [u1, v1, h1] = arm[k], du = u1 - u0, dv = v1 - v0, t = clamp(((u - u0) * du + (v - v0) * dv) / (du * du + dv * dv)), n = v - v0 - dv * t, d = Math.hypot(u - u0 - du * t, n), inner = i ? n < 0 : n > 0; b = Math.max(b, lerp(h0, h1, t) * Math.exp(-((d / (inner ? 0.66 : 2.15)) ** (inner ? 2.6 : 2)))); }
  return softMax(a, b, 0.22) * smooth(8, 5.2, far);
}

/** Trodden by one pair of boots, eleven winters running. */
export const PATHS = [
  [[5, 42], [3, 28], [1.4, 14], [1, 2]], [[1.4, 13], [16, 9], [30, 12]], [[-1, 6], [-13, 1], [-17, -14], [-10, -34], [2, -56], [9, -78], [10, -96]],
  // Not his: into the old wood, and up to the foot of the tower
  [[1.4, 20], [-14, 32], [-30, 40], [-41, 47], [-52, 54], [-60, 58], [-69, 61], [-76, 64]], [[2, -56], [16, -60], [37, -65.5], [55, -70], [66, -73]],
];

/** Where the fox waits, on the far side of the glade, and the way she knows from there. */
export const FOXWAY = [[-87.5, 69], [-92, 66], [-96.5, 61.5], [-98, 57], [-98.55, 51.5]];

/** The best way down on your belly: from the foot of the tower to the lake, in and out like a river. */
export const PISTE = [[75, -59], [70, -47], [79, -35], [68, -23], [73, -11], [63, 0]];

/** Two bumps on it that a cat takes off from. */
export const KICKS = [{ x: 74.6, z: -41, yaw: 0.6 }, { x: 70.2, z: -17, yaw: 0.28 }];

/** Outcrops of rock that the snow has not covered. s is the width in metres. */
export const CRAGS = [
  { x: 40, z: -88, s: 15, ry: 0.3 }, { x: -27, z: -95, s: 14, ry: -0.4 }, { x: -94, z: -58, s: 16, ry: 0.9 }, { x: -106, z: 6, s: 14, ry: 1.3 }, { x: 103, z: -42, s: 15, ry: -1.1 }, { x: 98, z: 34, s: 12, ry: -1.9 }, { x: -98, z: 34, s: 11, ry: 1.7 },
  { x: 27, z: -62, s: 8, ry: 0.5 }, { x: 50, z: -30, s: 8.5, ry: -0.3 }, { x: -52, z: -4, s: 8, ry: 0.8 }, { x: -24, z: 66, s: 9, ry: 2.9 }, { x: 46, z: 74, s: 12, ry: 3.4 }, { x: 101, z: -8, s: 9, ry: -1.4 }, { x: -72, z: -86, s: 13, ry: 0.4 }, { x: -58, z: 18, s: 7, ry: 1.2 },
  { x: 65, z: -88, s: 10, ry: 0.5 }, { x: 88, z: -90, s: 13, ry: -0.5 }, { x: 91, z: -73, s: 9, ry: -1.2 },
];

/** Rocks with room underneath, for sitting out a storm. They stand where there would be no other shelter for a long way. s is the width in metres, k the kind (see rocks.js). */
export const ROOFS = [
  { x: 4, z: -82, s: 4.6, ry: 2.2, k: 'table' }, { x: 16, z: -48, s: 6, ry: 4.2, k: 'lean' }, { x: -34, z: -10, s: 4.8, ry: 0.5, k: 'jam' }, { x: 30, z: 34, s: 5, ry: 4.1, k: 'table' }, { x: -42, z: 36, s: 4.4, ry: 0.6, k: 'table' },
  { x: -8, z: 62, s: 5, ry: 1.9, k: 'jam' }, { x: -82, z: 0, s: 6, ry: 2.6, k: 'lean' }, { x: -48, z: -76, s: 5.6, ry: 3.9, k: 'lean' }, { x: 94, z: 12, s: 5.4, ry: 2.9, k: 'jam' },
];

const softMax = (a, b, k) => { const h = clamp(0.5 + (a - b) / (2 * k)); return lerp(b, a, h) + k * h * (1 - h); };
const blob = (x, z, p) => Math.hypot((x - p.x) / p.rx, (z - p.z) / p.rz);
/** 1 on the ice, falling to 0 at the shore. */
export const lakeAt = (x, z) => 1 - smooth(0.93, 1.0, blob(x, z, PLACES.lake) + (noise2(x * 0.09 + 4, z * 0.09) - 0.5) * 0.2);
export const powderAt = (x, z) => POWDER.reduce((m, p) => Math.max(m, 1 - smooth(p.r * 0.62, p.r, Math.hypot(x - p.x, z - p.z))), 0);

/** Sharp crests with smooth flanks. Each layer is stronger where the one before was high, so crests stay craggy and valleys stay clean. */
const ridged = (x, z, o) => { let s = 0, a = 0.5, f = 1, w = 1; for (let i = 0; i < o; i++) { let n = 1 - Math.abs(noise2(x * f + i * 17 + 40, z * f + i * 9 + 70) * 2 - 1); n *= n * w; w = clamp(n * 1.8); s += n * a; a *= 0.5; f *= 2.07; } return s; };

/** The great peak and the ranges round the horizon. */
export const SUMMIT = { x: 190, z: -1050, h: 780 };
export function massif(x, z) {
  const dx = x - SUMMIT.x, dz = z - SUMMIT.z, d = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
  // Four faces and four ridges, like a tooth that has been leaned on
  const face = Math.abs(((a / (Math.PI / 2) + 0.36 + Math.sin(d * 0.004) * 0.12) % 1 + 1) % 1 - 0.5) * 2, cone = Math.max(0, 1 - (d * (1.06 - 0.3 * face ** 2)) / 640), tooth = SUMMIT.h * cone ** 1.32;
  const R = Math.hypot(x, z), band = smooth(420, 900, R) * (0.55 + 0.45 * noise2(Math.atan2(z, x) * 2.1 + 9, 3.3)), range = band * (60 + 520 * ridged(x * 0.0019 + 5, z * 0.0019 + 2, 4)) * smooth(2200, 1350, R);
  return Math.max(tooth, range * smooth(0, 0.35, 1 - cone)) + (tooth > 1 ? ((ridged(x * 0.0052 + 3, z * 0.0052, 3) - 0.4) * 225 * smooth(0, 0.3, cone) * smooth(1.0, 0.55, cone) + (ridged(x * 0.014, z * 0.014, 2) - 0.4) * 30 * smooth(0, 0.3, cone)) : 0);
}

/** May something as wide as `gap` stand here? Not on a path, on the ice, in a hollow, or in the way of the view. */
export function free(x, z, gap) {
  const L = PLACES.lake, far = (p, d) => Math.hypot(x - p.x, z - p.z) > d + gap;
  return far(PLACES.hut, 13) && !(Math.abs(x) < 11 && z > 0 && z < 62) && PATHS.every((p) => distToPath(x, z, p) > 2.6 + gap) && Math.hypot((x - L.x) / (L.rx + 5), (z - L.z) / (L.rz + 5)) > 1 && POWDER.every((p) => far(p, p.r + 1.5)) && BOULDERS.every((b) => far(b, b.s * 0.8 + 1.6))
    && Math.hypot(x - PLACES.portal.x, z - PLACES.portal.z) > 16 && distToPath(x, z, PISTE) > 5.5 + gap && far(PLACES.tooth, 11) && far(PLACES.glade, PLACES.glade.r) && far(PLACES.hollow, 3) && far(PLACES.shelter, 4) && far(PLACES.bench, 3) && CRAGS.every((c) => far(c, c.s * 0.5));
}
/** The way in under the snow must look like nothing at all, so nothing stands near it or in front of it. */
export const quiet = (x, z) => { const u = x - SCOOPS[0].x, v = z - SCOOPS[0].z; return Math.hypot(u - 1, v) < 9 || (u < 0 && u > -24 && Math.abs(v) < 2.2 - u * 0.12); };

/** Every loose rock on the mountain: those above, and more that are the same each time. */
export const ROCKS = (() => {
  const R = rng(2025), list = BOULDERS.filter((b) => !quiet(b.x, b.z)).map((b) => ({ ...b }));
  const beside = (x, z, s) => distToPath(x, z, PISTE) > 6 + s && PATHS.every((p) => distToPath(x, z, p) > 2 + s) && POWDER.every((p) => Math.hypot(x - p.x, z - p.z) > p.r + s + 1) && Math.hypot(x - PLACES.shelter.x, z - PLACES.shelter.z) > 5;
  // They lie together: under the outcrops, and in loose groups
  for (let i = 0; i < 2600 && list.length < 74; i++) { const c = R() < 0.5 ? CRAGS[Math.floor(R() * CRAGS.length)] : null, a = R() * TAU, r = c ? c.s * R.range(0.6, 1.25) : 0, x = c ? c.x + Math.cos(a) * r : R.range(-112, 112), z = c ? c.z + Math.sin(a) * r : R.range(-94, 94), s = R() < 0.25 ? R.range(1.2, 2.3) : R.range(0.35, 1.1); if (Math.hypot(x, z) > 119 || quiet(x, z) || !(c ? beside(x, z, s) : free(x, z, s))) continue; if (list.some((b) => Math.hypot(b.x - x, b.z - z) < (b.s + s) * 0.62)) continue; list.push({ x, z, s, ry: R() * TAU }); }
  return list.filter((b) => warmAt(b.x, b.z) > 14);
})();

/** Which way the wind blows here, nearly always. */
export const WIND = { x: 0.92, z: 0.392 };
/**
 * What the wind has done round every rock, in the ground itself: a hollow in front, a bank thrown up before that, and a long tail behind.
 * Worked out once on a grid of one metre.
 */
const BANKS = (() => {
  const H = 130, N = H * 2 + 1, a = new Float32Array(N * N), put = (o, s, tail, k) => {
    const reach = s * tail + 3; for (let j = Math.max(0, Math.floor(o.z - reach + H)); j <= Math.min(N - 1, o.z + reach + H); j++) for (let i = Math.max(0, Math.floor(o.x - reach + H)); i <= Math.min(N - 1, o.x + reach + H); i++) {
      const dx = i - H - o.x, dz = j - H - o.z, u = (dx * WIND.x + dz * WIND.z) / s, v = (dz * WIND.x - dx * WIND.z) / s, w = 0.46 * (1 - 0.32 * smooth(0, tail, u)), curl = v + 0.12 * Math.sin(u * 2.3 + o.x);
      const lee = 0.30 * Math.exp(-((curl / w) ** 2)) * smooth(-0.15, 0.55, u) * smooth(tail, 0.6, u) ** 1.4, d = Math.hypot(u, v), moat = -0.10 * Math.exp(-(((d - 0.62) / 0.16) ** 2)) * smooth(0.25, -0.35, u), lip = 0.13 * Math.exp(-(((d - 1.0) / 0.2) ** 2)) * smooth(0.1, -0.6, u); a[j * N + i] += (lee + moat + lip) * s * k;
    }
  };
  for (const b of ROCKS) if (b.s > 0.8) put(b, b.s, 2.5, 0.92); for (const c of CRAGS) put(c, c.s * 0.72, 2.0, 0.55);
  // The hollows stay hollow, paths stay flat, and the way in under the snow keeps its secret
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; if (!a[k]) continue; const x = i - H, z = j - H; let m = 1; for (const p of POWDER) m = Math.min(m, smooth(p.r * 0.9, p.r * 1.5, Math.hypot(x - p.x, z - p.z))); for (const p of PATHS) m = Math.min(m, smooth(1.2, 3.4, distToPath(x, z, p))); m = Math.min(m, smooth(4, 8, distToPath(x, z, PISTE)), smooth(10, 16, Math.hypot(x - SCOOPS[0].x, z - SCOOPS[0].z)), smooth(1.05, 1.5, blob(x, z, PLACES.lake)), smooth(10, 16, Math.hypot(x - PLACES.hut.x, z - PLACES.hut.z)), smooth(8, 13, Math.hypot(x - PLACES.portal.x, z - PLACES.portal.z)), smooth(9, 13, Math.hypot(x - PLACES.tooth.x, z - PLACES.tooth.z))); a[k] *= m; }
  return { a, H, N };
})();
function banks(x, z) { const { a, H, N } = BANKS, u = x + H, v = z + H; if (u < 0 || v < 0 || u >= N - 1 || v >= N - 1) return 0; const i = u | 0, j = v | 0, p = u - i, q = v - j, k = j * N + i; return lerp(lerp(a[k], a[k + 1], p), lerp(a[k + N], a[k + N + 1], p), q); }

/** Where the wind has taken nearly all the snow away: from 0 to 1. Dead grass and gravel show through. */
export function scour(x, z) {
  if (Math.hypot(x, z) > 128 || quiet(x, z)) return 0; let n = fbm(x * 0.042 + 31, z * 0.055 + 7, 3) + 0.12 * smooth(HUT_Y + 10, HUT_Y + 24, HUT_Y - Math.min(0, z + 14) * 0.3);
  for (const c of CRAGS) { const dx = x - c.x, dz = z - c.z, u = (dx * WIND.x + dz * WIND.z) / c.s, d = Math.hypot(dx, dz) / c.s; if (d < 1.2) n += 0.2 * smooth(1.2, 0.5, d) * smooth(0.5, -0.4, u); }
  const m = Math.min(smooth(15, 24, Math.hypot(x - PLACES.hut.x, z - PLACES.hut.z)), smooth(4, 7, distToPath(x, z, PISTE)), smooth(1.15, 1.5, blob(x, z, PLACES.lake)), smooth(0.95, 1.3, blob(x, z, PLACES.wood)), smooth(9, 14, Math.hypot(x - PLACES.shelter.x, z - PLACES.shelter.z)), ...POWDER.map((p) => smooth(p.r, p.r + 4, Math.hypot(x - p.x, z - p.z)))); return smooth(0.66, 0.80, n) * m;
}

export function height(x, z) {
  const R = Math.hypot(x, z);
  // Up behind the hut to a ridge, then over the back of it; down in front, gently at first
  const up = z < -14 ? (-z - 14) * 0.3 : 0, ridge = 26 + Math.sin(x * 0.021 + 1) * 5 + Math.abs(x) * 0.05, back = z < -104 ? (-z - 104) * 0.55 : 0, down = z > 30 ? (z - 30) * 0.1 + Math.max(0, z - 62) ** 1.5 * 0.085 : 0;
  let h = HUT_Y + (up > 0 ? -softMax(-up, -ridge, 5) : 0) - Math.min(back, 60) - Math.min(down, 175);
  h += Math.max(0, Math.abs(x) - 70) * (x < 0 ? 0.24 : 0.05) * smooth(130, 40, R);
  h -= Math.max(0, R - 150) * 0.42 * smooth(700, 200, R);
  // Drifts: long soft waves with the wind, and lumps where rock lies under the snow
  const flat = smooth(9, 21, Math.hypot(x - PLACES.hut.x, z - PLACES.hut.z)), lx = x * 0.8 + z * 0.6, lz = z * 0.8 - x * 0.6;
  h += flat * ((fbm(lx * 0.018 + 7, lz * 0.05 + 3, 3) - 0.5) * 5 + (fbm(x * 0.09 + 20, z * 0.09, 2) - 0.5) * 1.1);
  for (const p of POWDER) h -= 0.9 * (1 - smooth(0, p.r * 1.15, Math.hypot(x - p.x, z - p.z)));
  if (R < 130) h += banks(x, z);
  if (R < 130) for (const s of SCOOPS) h += s.s * scoop((x - s.x) / s.s, (z - s.z) / s.s);
  // The ridge narrows to a small platform where the ring stands
  const q = Math.hypot(x - PLACES.portal.x, z - PLACES.portal.z); h = lerp(HUT_Y + 26.5, h, smooth(4, 13, q));
  // A shoulder for the rock tower to stand on, a level place in the wood, and a run worn smooth between the two banks of the way down
  if (R < 140) { const t = Math.hypot(x - PLACES.tooth.x, z - PLACES.tooth.z), g = Math.hypot(x - PLACES.glade.x, z - PLACES.glade.z), d = distToPath(x, z, PISTE); if (t < 19) h = lerp(HUT_Y + TOOTH_UP, h, smooth(7.5, 19, t)); if (g < 14) h = lerp(HUT_Y - 3.4, h, smooth(5.5, 14, g)); const w = Math.hypot(x - PLACES.hollow.x, z - PLACES.hollow.z); if (w < 7) h = lerp(HUT_Y - 5.2, h, smooth(2.6, 7, w)); const f = Math.hypot(x - PLACES.den.x, z - PLACES.den.z); if (f < 14) h = lerp(HUT_Y - 2.7, h, smooth(4.2, 14, f)); if (d < 8) h += (0.34 * Math.exp(-(((d - 5) / 1.5) ** 2)) - 0.55 * smooth(4.4, 1, d)) * smooth(1.0, 1.35, blob(x, z, PLACES.lake)); }
  if (R < 130 && x > 60) for (const k of KICKS) { const s = Math.sin(k.yaw), c = Math.cos(k.yaw), u = (x - k.x) * s + (z - k.z) * c, v = Math.abs((x - k.x) * c - (z - k.z) * s); if (v < 4 && u > -6 && u < 3) h += 1.05 * smooth(-5.5, 0, u) * smooth(2.4, 0.2, u) * smooth(3.8, 1.8, v); }
  if (R < 130) h -= 0.16 * PATHS.reduce((m, q) => Math.max(m, 1 - smooth(0.4, 1.7, distToPath(x, z, q))), 0) * flat;
  const k = blob(x, z, PLACES.lake); if (k < 1.9) h = lerp(LAKE_Y, h, smooth(1.0, 1.75, k + (noise2(x * 0.09 + 4, z * 0.09) - 0.5) * 0.2));
  // The rock with the warm top. Its walls are the shape in nature.js, the ground only fills it
  const w = warmAt(x, z); if (w < 9.5) { const r = 5.9 + warmOut(Math.atan2(z - WARM.z, x - WARM.x)); h = Math.max(h, lerp(warmTop(x, z), h, smooth(r - 0.2, r + 0.8, w))); }
  if (R > 330) h = Math.max(h, HUT_Y - 150 + massif(x, z));
  return h;
}

/** Terrain data for the snow shader: how loose the snow is, how trodden, and ice. */
export function cover(x, z, h, slope, paths) {
  let p = 0; for (const q of paths) p = Math.max(p, 1 - smooth(0.35, 1.25, distToPath(x, z, q)));
  return [powderAt(x, z) - scour(x, z) * (1 - p), p, lakeAt(x, z)];
}
