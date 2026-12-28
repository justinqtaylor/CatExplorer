// The thing in the brush: where it stands, and what grows round it. No three.js in here, the workers that make the ground read it too. Nothing in the game may say or show this place.

/** The middle of the ring, the way she looks when she comes out of it on the near side, and the small clearing it stands in: half as wide, half as long. */
export const SPOT = { x: -736, z: 1300, yaw: 0.62 };
/** For the list in sites.js. bush: [x, z, which bush (0 to 5), size, turn], counted from the middle and turned with it. They stand along the edge and are low: whoever has followed the sound and comes to the edge of the clearing sees it from every side. */
export const GLADE = { id: 'glade', ...SPOT, hw: 8, hd: 9.5, flat: false, bush: [[1.75, 0.10, 0, 0.42, 0.4], [-1.85, -0.15, 3, 0.44, 2.0], [6.4, 4.3, 2, 0.55, 1.2], [-6.7, 3.4, 0, 0.55, 3.3], [6.2, -4.6, 1, 0.55, 4.4], [-5.9, -5.6, 0, 0.55, 5.2], [-4.4, 7.6, 1, 0.65, 2.6], [4.1, 8.0, 0, 0.65, 5.6]] };
/** The bushes of a place in the measures of the island: x, z, which, size, turn. */
export const bushes = (s) => (s.bush || []).map(([x, z, k, size, ry]) => { const c = Math.cos(s.yaw), n = Math.sin(s.yaw); return [s.x + x * c + z * n, s.z - x * n + z * c, k, size, ry + s.yaw]; });
