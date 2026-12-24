import { clamp, fbm, lerp, noise2, smooth, distToPath } from '../../core/util.js';

// The mountain, in metres. North (-z) is uphill to the ridge, south drops away to a valley full of cloud.
export const SIZE = 300, BOUND = 124, HUT_Y = 120, LAKE_Y = 116.4, CLOUD_Y = 40;

export const PLACES = {
  spawn: { x: 5, z: 40, yaw: Math.PI + 0.12 },
  hut: { x: 0, z: -6, yaw: 0.12 },
  lake: { x: 58, z: 14, rx: 27, rz: 19 },
  portal: { x: 10, z: -98 },
  ball: { x: 14, z: 13 },
};

/** Hollows full of loose snow. A cat that jumps into one disappears. */
export const POWDER = [{ x: -27, z: -24, r: 8.5 }, { x: 25, z: -31, r: 7 }, { x: -34, z: 22, r: 7 }, { x: 19, z: 46, r: 6 }];
/** Boulders to jump from. The first of each pair stands beside a hollow. s is the size. */
export const BOULDERS = [
  { x: -31, z: -34, s: 3.3, ry: 0.4 }, { x: -28.2, z: -35.5, s: 1.9, ry: 2 }, { x: 31, z: -40, s: 3, ry: 1.2 }, { x: 28.4, z: -41.2, s: 1.7, ry: 0.2 }, { x: -42.5, z: 21, s: 2.9, ry: 3 }, { x: -42.9, z: 23.7, s: 1.6, ry: 5 },
  { x: 24.5, z: 50.5, s: 2.6, ry: 2.2 }, { x: 23.7, z: 52.9, s: 1.4, ry: 1 }, { x: 33, z: -4, s: 2.1, ry: 4 }, { x: -14, z: 38, s: 1.8, ry: 0.9 }, { x: 44, z: 42, s: 2.4, ry: 1.9 }, { x: -12, z: -58, s: 2.8, ry: 0.3 }, { x: -9.7, z: -59.3, s: 1.4, ry: 2.4 },
];

/** Trodden by one pair of boots, eleven winters running. */
export const PATHS = [
  [[5, 42], [3, 28], [1.4, 14], [1, 2]], [[1.4, 13], [16, 9], [30, 12]], [[-1, 6], [-13, 1], [-17, -14], [-10, -34], [2, -56], [9, -78], [10, -96]],
];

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
  const R = Math.hypot(x, z), band = smooth(420, 900, R) * (0.55 + 0.45 * noise2(Math.atan2(z, x) * 2.1 + 9, 3.3)), range = band * (60 + 520 * ridged(x * 0.0019 + 5, z * 0.0019 + 2, 6)) * smooth(2200, 1350, R);
  return Math.max(tooth, range * smooth(0, 0.35, 1 - cone)) + (tooth > 1 ? ((ridged(x * 0.0052 + 3, z * 0.0052, 5) - 0.4) * 210 * smooth(0, 0.3, cone) * smooth(1.0, 0.55, cone) + (ridged(x * 0.017, z * 0.017, 3) - 0.4) * 26 * smooth(0, 0.3, cone)) : 0);
}

const softMax = (a, b, k) => { const h = clamp(0.5 + (a - b) / (2 * k)); return lerp(b, a, h) + k * h * (1 - h); };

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
  // The ridge narrows to a small platform where the ring stands
  const q = Math.hypot(x - PLACES.portal.x, z - PLACES.portal.z); h = lerp(HUT_Y + 26.5, h, smooth(4, 13, q));
  if (R < 130) h -= 0.16 * PATHS.reduce((m, q) => Math.max(m, 1 - smooth(0.4, 1.7, distToPath(x, z, q))), 0) * flat;
  const k = blob(x, z, PLACES.lake); if (k < 1.9) h = lerp(LAKE_Y, h, smooth(1.0, 1.75, k + (noise2(x * 0.09 + 4, z * 0.09) - 0.5) * 0.2));
  if (R > 330) h = Math.max(h, HUT_Y - 150 + massif(x, z));
  return h;
}

/** Terrain data for the snow shader: how loose the snow is, how trodden, and ice. */
export function cover(x, z, h, slope, paths) {
  let p = 0; for (const q of paths) p = Math.max(p, 1 - smooth(0.35, 1.25, distToPath(x, z, q)));
  return [powderAt(x, z), p, lakeAt(x, z)];
}
