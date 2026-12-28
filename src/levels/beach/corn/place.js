// The thing in the brush: where it stands, and what grows round it. No three.js in here, the workers that make the ground read it too. Nothing in the game may say or show this place.

/** The middle of the ring, the way she looks when she comes out of it on the near side, and the clear strip it stands in: half as wide, half as long. */
export const SPOT = { x: -736, z: 1300, yaw: 0.62 };
/** For the list in sites.js. bush: [x, z, which bush (0 to 5), size, turn], counted from the middle and turned with it. They stand close to both sides, and one of them half across the far end. */
export const GLADE = { id: 'glade', ...SPOT, hw: 0.30, hd: 1.9, flat: false, bush: [[1.62, 0.10, 0, 0.88, 0.4], [-1.68, -0.15, 3, 0.92, 2.0], [2.05, 2.1, 2, 0.80, 1.2], [-2.1, 1.95, 0, 0.84, 3.3], [1.95, -1.9, 1, 0.86, 4.4], [-1.9, -2.1, 0, 0.92, 5.2], [0.55, -3.9, 3, 1.0, 0.9], [-2.7, 3.9, 1, 0.8, 2.6], [2.5, 4.1, 0, 0.9, 5.6], [-1.3, -4.4, 2, 0.95, 1.7]] };
/** The bushes of a place in the measures of the island: x, z, which, size, turn. */
export const bushes = (s) => (s.bush || []).map(([x, z, k, size, ry]) => { const c = Math.cos(s.yaw), n = Math.sin(s.yaw); return [s.x + x * c + z * n, s.z - x * n + z * c, k, size, ry + s.yaw]; });
