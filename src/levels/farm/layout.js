import { fbm, noise2, smooth, lerp, clamp, distToPath } from '../../core/util.js';

// Map of the farm. x is east, z is south, y is up. Sea level is y = 0.
export const SIZE = 400, YARD_Y = 6.5, BOUND = 172;

export const PLACES = {
  spawn: { x: 2, z: 13, yaw: Math.PI },
  barn: { x: -16, z: -15, yaw: 0.16 },
  cottage: { x: 15, z: -14, yaw: -0.14 },
  circle: { x: -5, z: -96 },
  fairyTree: { x: 40, z: -52 },
  tower: { x: -98, z: 48 },
  meadow: { x: 24, z: -62 },
  plough: { x: 26, z: 50, hx: 17, hz: 14 },
  haystacks: [[-52, -14], [-61, -24], [-49, -31]],
  sheep: { x: -48, z: 50 },
  /** Puffins live at the edge of the cliff. Each burrow: x, z, and which way its door looks. */
  puffins: { x: -116.5, z: 8.5, burrows: [[-118.6, 4.2, 1.35], [-116.2, 6.6, 1.9], [-119.6, 8.4, 1.1], [-116.9, 10.6, 1.6], [-119.2, 13.0, 1.75], [-114.4, 12.9, 1.3]] },
  cows: { x: -88, z: -34 }, calf: { x: -42, z: -4 },
  bridgeZ: 8, pondZ: 48,
};

export const riverX = (z) => 66 + 9 * Math.sin(z * 0.028) + 5 * Math.sin(z * 0.061 + 1);
export const riverW = (z) => 3.4 + 8.5 * Math.exp(-(((z - PLACES.pondZ) / 15) ** 2)) + smooth(170, 500, Math.abs(z)) * 20;
export const coastX = (z) => -128 + 11 * Math.sin(z * 0.021) + 6 * Math.sin(z * 0.053 + 2) + smooth(200, 900, Math.abs(z)) * 60;

export const PATHS = [
  { w: 1.5, pts: [[2, 70], [0, 40], [0, 18], [0, 2], [-6, -4], [-14.5, -8]] },
  { w: 1.2, pts: [[0, 2], [8, -6], [14.5, -10]] },
  { w: 1.2, pts: [[0, 6], [26, 3], [50, 7], [riverX(8) - 7, 8], [riverX(8) + 7, 8], [100, -4], [140, -30], [175, -30]] },
  { w: 1.0, pts: [[0, 2], [0.5, -14], [-1, -34], [6, -58], [-2, -80], [-5, -94]] },
  { w: 1.0, pts: [[0, 12], [-28, 4], [-62, 10], [-92, 30], [-97, 42]] },
];

// Dry stone walls. Gaps between runs are gateways.
export const WALLS = [
  [[-29, -26], [-31, -10], [-30, 1]], [[-30, 7], [-29, 16], [-14, 19], [-2.4, 19.5]], [[2.4, 19.5], [16, 19], [29, 16], [30.5, 5.5]], [[30, 0.5], [30, -12], [27, -24]],
  [[-2.4, 19.5], [-4.5, 34], [-3, 52], [-8, 82], [-6, 124]],
  [[-29, 16], [-52, 24], [-80, 25], [-88, 20]], [[-94, 24], [-106, 34]],
  [[2.4, 19.5], [6, 33], [8, 70], [30, 72], [54, 66]],
  [[27, -24], [44, -30], [57, -27]], [[27, -24], [9, -27], [3.5, -28]], [[-3.5, -28], [-29, -26]],
  [[-29, -26], [-40, -48], [-70, -52], [-104, -58]], [[-40, -48], [-38, -84]],
];

export function height(x, z) {
  const r = Math.hypot(x, z);
  let h = 7.5 + (fbm(x * 0.011 + 40, z * 0.011 + 40, 3) - 0.5) * 17 + (fbm(x * 0.05 + 9, z * 0.05 + 9, 2) - 0.5) * 2;
  h += 12 * Math.exp(-(((x + 5) ** 2 + (z + 96) ** 2) / (2 * 30 ** 2)));      // hill of the stone circle
  h += 7 * smooth(-62, -118, x) + 5 * Math.exp(-(((x + 98) ** 2 + (z - 48) ** 2) / (2 * 14 ** 2)));
  // Hills rise inland, far from the sea
  const inland = smooth(-90, 60, x) * smooth(150, 620, r);
  h += inland * (18 + 150 * fbm(x * 0.0026 + 7, z * 0.0026 + 3, 5) ** 1.7);
  h = Math.max(h, 1.6 + 0.3 * h);
  h = lerp(YARD_Y, h, smooth(36, 66, Math.hypot(x + 1, z + 5)));
  const flat = (px, pz, r0, r1, y) => { h = lerp(y, h, smooth(r0, r1, Math.hypot(x - px, z - pz))); };
  flat(-5, -96, 9, 40, 19.5); flat(-98, 48, 9, 26, 18);
  // River valley, then the channel itself
  const d = Math.abs(x - riverX(z)), w = riverW(z);
  h = lerp(Math.min(h, 0.85), h, smooth(w + 0.5, w + 34, d));
  h = lerp(-1.5, h, smooth(w * 0.35, w + 0.8, d));
  // Sea cliffs
  const c = coastX(z) + (noise2(x * 0.16 + 90, z * 0.16 + 90) - 0.5) * 6;
  h = lerp(h, -7 - (fbm(x * 0.1 + 50, z * 0.1 + 50, 2)) * 2, smooth(0, 8, c - x));
  return h;
}

/** [grass length, path, ploughed] for the terrain data texture. */
export function cover(x, z, h, slope, paths) {
  let path = 0;
  for (const p of paths) path = Math.max(path, smooth(p.w * 1.7, p.w * 0.6, distToPath(x, z, p.pts) + (noise2(x * 0.6 + 80, z * 0.6 + 80) - 0.5) * 1.6));
  const yard = Math.hypot((x + 1) / 1.25, z + 2);
  const trampled = smooth(17, 8, yard + (fbm(x * 0.2 + 70, z * 0.2 + 70, 2) - 0.5) * 12);
  const pl = PLACES.plough, plough = smooth(1, 0, Math.max(Math.abs(x - pl.x) - pl.hx, Math.abs(z - pl.z) - pl.hz) + 0.5);
  const len = 0.75 + (fbm(x * 0.03 + 20, z * 0.03 + 20, 3) - 0.4) * 1.5
    + 0.55 * smooth(24, 8, Math.hypot(x - PLACES.meadow.x, z - PLACES.meadow.z));
  let g = clamp(len, 0.5, 1.6) * lerp(1, 0.5, trampled);
  g *= 1 - smooth(0.05, 0.6, path); g *= 1 - plough;
  g *= smooth(0.35, 0.9, h) * smooth(1.3, 0.75, slope);
  g *= lerp(0.55, 1, smooth(6, 14, Math.hypot(x - PLACES.circle.x, z - PLACES.circle.z)));
  const pf = PLACES.puffins, far = Math.hypot(x - pf.x, (z - pf.z) * 0.8); if (far < 16) { let hole = 9; for (const b of pf.burrows) hole = Math.min(hole, Math.hypot(x - b[0], z - b[1])); g *= lerp(0.34, 1, smooth(7, 15, far)) * smooth(0.5, 1.3, hole); path = Math.max(path, 0.55 * smooth(1.5, 0.5, hole)); } // short turf, bare earth at the doors
  return [g, Math.max(path, trampled * 0.38), plough];
}
