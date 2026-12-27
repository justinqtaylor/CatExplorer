// The names of the real place, all in one spot, and where things are. Everything the game says about the town goes through here.
export const TOWN = { town: 'Sibiu', square: 'Piața Mare', inEnglish: 'the Great Square', tower: 'the Council Tower', small: 'Piața Mică', region: 'Transylvania', country: 'Romania' };
/** Where the cat can go: the lanes between the huts and the little places behind them, as a polygon of x and z */
export const EDGE = [[50.2, -8.9], [48.9, -10.5], [48.4, -14.5], [50.2, -18.5], [48.4, -24], [46.6, -29], [46.9, -36.5], [49.2, -40.5], [52.5, -43.6], [54, -44.8], [57.2, -45.6], [63.9, -50], [67, -51.8], [69.9, -53.2], [71.6, -52.2], [74.2, -47.6], [73.2, -45.5], [72.6, -42.5], [69.6, -38.5], [69, -33], [67.4, -28], [64.5, -23.6], [63.5, -19.5], [63.5, -16.8], [64.6, -14.6], [64.4, -11.2], [62.4, -7.6], [57, -7.4]];
/** The same once the wide part of the market is there (wide.js): also behind the huts to both sides, the square in the south as far as the houses, and the corner between the closed huts. A 1 behind a point: from here to the next one a house stands in the way */
export const WIDE = [[46, -34.4], [46.9, -36.5], [49.2, -40.5], [52.5, -43.6], [54, -44.8], [57.2, -45.6], [63.9, -50], [67, -51.8], [69.9, -53.2], [71.6, -52.2], [74.2, -47.6], [73.4, -45.5], [73, -42.5], [73.4, -38.5], [75, -33.5], [75, -19.5], [77.6, -13.5], [82.5, -5], [86.1, 6, 1], [81.2, 22.36, 1], [48.9, 12.62, 1], [48.2, 14.4], [44, 14.4], [41, 12.4], [39.6, 8], [39.4, 0], [39.6, -8], [40.4, -14], [40, -21], [40.2, -28.4], [41.6, -30.6], [44.4, -31.6]];
export const SPAWN = { x: 56.6, z: -14.4, yaw: Math.PI };
/** The middle of the market, where the picture for everything that shines is taken */
export const HEART = { x: 57, y: 1.6, z: -25.6 };
/** The arch under the tower */
export const ARCH = { x: 67.83, z: -52, yaw: 0.49, w: 2.5, h: 3.1 };
