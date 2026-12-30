// The long round: once through the empty middle of the island and back along the big salt pond. Only numbers: the land reads them too, see sites.js. All of it is in round.js.

/** Where it goes, x and z, round and round. It begins at the north corner of the pond, follows the track for a while, and goes through the scrub in the middle, where nobody lives. */
const WAY = [[234, 872], [249, 893], [271, 924], [297, 957], [305, 977], [281, 989], [240, 999], [195, 1002], [150, 1005], [115, 1022], [88, 1062], [84, 1118], [104, 1176], [128, 1236], [132, 1279], [104, 1362], [54, 1408], [-8, 1410], [-62, 1368], [-112, 1318], [-168, 1278], [-208, 1212], [-229, 1127], [-250, 1040], [-256, 970], [-230, 939], [-180, 938], [-140, 939], [-100, 941], [-60, 942], [-20, 940], [10, 929], [32, 919], [58, 911], [84, 913], [104, 912], [140, 902], [180, 889], [212, 877]];
/** The gates, by their number in WAY, the first one is the start and the end. rail: a log to jump over. */
const AT = [[0], [3], [6], [9], [11, true], [13], [15, true], [17], [19, true], [22], [24], [28, true], [32], [36]];

const N = WAY.length, STEP = 12, at = (i) => WAY[((i % N) + N) % N], cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
/** Points along it, STEP for each piece of WAY. */
export const ROUTE = Array.from({ length: N * STEP }, (_, k) => { const i = Math.floor(k / STEP), t = (k % STEP) / STEP, q = [at(i - 1), at(i), at(i + 1), at(i + 2)]; return [cr(q[0][0], q[1][0], q[2][0], q[3][0], t), cr(q[0][1], q[1][1], q[2][1], q[3][1], t)]; });
/** How far it is to each of these points, and all the way round. */
export const ALONG = [0]; for (let i = 1; i <= ROUTE.length; i++) { const [a, b] = ROUTE[i - 1], [x, z] = ROUTE[i % ROUTE.length]; ALONG.push(ALONG[i - 1] + Math.hypot(x - a, z - b)); }
export const LENGTH = ALONG.pop();
/** x, z: the middle between the two poles. yaw: the way to ride. */
export const GATES = AT.map(([i, rail]) => { const [a, b] = [at(i - 1), at(i + 1)]; return { x: at(i)[0], z: at(i)[1], yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), rail: !!rail, at: i * STEP }; });
/** Logs that lie across the way without a gate, by their number in WAY. */
export const LOGS = [14, 18, 21, 30, 37].map((i) => { const [a, b] = [at(i - 1), at(i + 1)]; return { x: at(i)[0], z: at(i)[1], yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), at: i * STEP }; });
/** Half the way between the poles. */
export const HALF = 3.3;
/** On a gate, `ahead` metres on and `left` to the left. */
export const beside = (g, ahead, left) => { const s = Math.sin(g.yaw), c = Math.cos(g.yaw); return [g.x + s * ahead + c * left, g.z + c * ahead - s * left]; };
const [bx, bz] = beside(GATES[0], -3.2, 5.4);
/** The board beside the start. It looks at whoever comes along the pond or down the track. */
export const BOARD = { x: bx, z: bz, yaw: GATES[0].yaw + Math.PI + 0.35 };
/** Three mothers with their foals live near the start: one carries the cat, and two run against her. As `herd` in stops.js. */
export const HERD = [[3, 221, 893, 2.2, [214, 228, 888, 897], 1], [1, 226, 898, -0.6, [219, 232, 892, 901], 4], [0, 217, 899, 0.9, [211, 224, 894, 903], 3]];

/** Nothing grows where it goes: three of them run side by side. */
const lane = []; for (let k = STEP; k < N * STEP; k += 6) { const [a, b] = ROUTE[k], [c, d] = ROUTE[(k + 6) % ROUTE.length], l = Math.hypot(c - a, d - b); lane.push({ id: 'lane' + k, x: (a + c) / 2, z: (b + d) / 2, yaw: Math.atan2(c - a, d - b), hw: 3.4, hd: l / 2 + 1.6, flat: false }); }
export const OPEN = [...lane, ...GATES.map((g, i) => ({ id: 'gate' + i, x: g.x, z: g.z, yaw: g.yaw, hw: HALF + 1.4, hd: 4, flat: false })), ...LOGS.map((g, i) => ({ id: 'log' + i, x: g.x, z: g.z, yaw: g.yaw, hw: HALF + 0.4, hd: 4, flat: false })), { id: 'roundboard', x: bx, z: bz, yaw: BOARD.yaw, hw: 1.6, hd: 2.4, flat: false }];
