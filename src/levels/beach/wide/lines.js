// Where the three walls of the whalers stand, the white post and the red beacon in front of each, and the box where the three lines cross. Only numbers: the land reads them too, see sites.js. All of it is in marks.js.

export const BOX = { x: 993, z: 2152 };
/** x, z: the right spot on the wall. yaw: the way to the box from there, `to` metres. post, far: how far off the post and the beacon stand. mid: how far the middle of the wall is from the right spot, to the left if it is more than 0. */
const wall = (id, x, z, post, far, mid) => { const dx = BOX.x - x, dz = BOX.z - z; return { id, x, z, yaw: Math.atan2(dx, dz), to: Math.hypot(dx, dz), post, far, mid }; };
export const WALLS = [wall('a', 669, 2156, 27, 190, 1.9), wall('b', 481, 1899, 27, 230, -1.5), wall('c', 838, 2310, 24, 130, 2.2)];
/** So many metres ahead of the right spot and to the left of it. */
export const from = (w, ahead, left = 0) => { const s = Math.sin(w.yaw), c = Math.cos(w.yaw); return [w.x + s * ahead + c * left, w.z + c * ahead - s * left]; };
/** Between a wall and its beacon no tree may stand. Bushes are low enough. */
export const sighted = (x, z) => WALLS.some((w) => { const dx = x - w.x, dz = z - w.z, s = Math.sin(w.yaw), c = Math.cos(w.yaw), f = dx * s + dz * c; return f > -6 && f < w.far + 7 && Math.abs(dx * c - dz * s) < 7.5 - (2 * f) / w.far; });
/** The painted board, on the way from the iron pots to the first wall. Whoever reads it looks north. */
export const BOARD = { x: 655, z: 2156.6, yaw: -Math.PI / 2 };

const open = (id, [x, z], yaw, hw, hd) => ({ id, x, z, yaw, hw, hd, flat: false });
export const OPEN = [
  ...WALLS.flatMap((w) => [open('wall_' + w.id, from(w, w.post / 2 - 1.5, w.mid), w.yaw, 5.6, w.post / 2 + 4.5), open('beacon_' + w.id, from(w, w.far), w.yaw, 3, 3)]), // behind the wall there is room for her, in front of it nothing stands between her and the post
  open('wallboard', [657, 2156], 0, 9, 3.4), open('wallbox', [BOX.x, BOX.z], 0, 2.6, 2.6),
];
