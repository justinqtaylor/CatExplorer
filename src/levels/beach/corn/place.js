// The thing in the brush: where it stands, and what grows round it. No three.js in here, the workers that make the ground read it too. Nothing in the game may say or show this place.

/** The middle of the ring, the way she looks when she comes out of it on the near side, and the clear strip it stands in: half as wide, half as long. */
export const SPOT = { x: -736, z: 1300, yaw: 0.62 };
/** For the list in sites.js. bush: [x, z, which bush (0 to 5), size, turn], counted from the middle and turned with it. The ones beside it are low, and in front of it and behind it a strip stays open: whoever has followed the sound sees it from some ten metres away. */
export const GLADE = { id: 'glade', ...SPOT, hw: 1.0, hd: 7.5, flat: false, bush: [[1.55, 0.10, 0, 0.52, 0.4], [-1.60, -0.15, 3, 0.55, 2.0], [2.15, 2.3, 2, 0.60, 1.2], [-2.2, 2.05, 0, 0.62, 3.3], [2.05, -2.1, 1, 0.62, 4.4], [-2.05, -2.3, 0, 0.60, 5.2], [-2.9, 4.6, 1, 0.8, 2.6], [2.8, 5.2, 0, 0.9, 5.6]] };
/** The bushes of a place in the measures of the island: x, z, which, size, turn. */
export const bushes = (s) => (s.bush || []).map(([x, z, k, size, ry]) => { const c = Math.cos(s.yaw), n = Math.sin(s.yaw); return [s.x + x * c + z * n, s.z - x * n + z * c, k, size, ry + s.yaw]; });
