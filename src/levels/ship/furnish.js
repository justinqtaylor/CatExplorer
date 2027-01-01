import ROOMS from './rooms.json';
import { DECK, LIVE, STEP } from './plan.js';

// The furniture. rooms.json says what stands where: `on` is [side, how far from the middle, how far along the wall], `size` is [width, height, depth], and `turn` is in degrees.
// The tools that model it read the same list. Here it becomes what she can stand on, walk under and bump into.

export { ROOMS };
/** From [side, depth, along] on a deck to a place in the ship */
export const place = ([i, d, x = 0], deck, y = 0) => { const a = i * STEP, s = Math.sin(a), c = Math.cos(a); return { x: s * d + c * x, y: DECK[deck].y + y, z: c * d - s * x, yaw: a }; };

// What each kind is made of: boxes as [x, z, half width, half depth, from, to] in its own frame, with w, h, d as its measures. The back is at +z, toward the hull
const SHAPE = {
  table: (w, h, d) => [[0, 0, w / 2, d / 2, h - 0.05, h], ...[-1, 1].map((s) => [s * (w / 2 - 0.55), 0, 0.06, 0.06, 0, h - 0.05, 'nocam'])],
  form: (w, h, d) => [[0, 0, w / 2, d / 2, h - 0.06, h, 'nocam'], ...[-1, 1].map((s) => [s * (w / 2 - 0.4), 0, 0.04, 0.05, 0, h - 0.06, 'nocam'])],
  small: (w, h, d) => [[0, 0, w / 2, d / 2, h - 0.04, h, 'nocam'], [0, 0, 0.21, 0.21, h, h + 0.06, 'nocam'], [0, 0, 0.06, 0.06, 0, h - 0.04, 'nocam']],
  low: (w, h, d) => [[0, 0, w / 2, d / 2, 0, h, 'nocam']],
  model: (w, h, d) => [[0, 0, w / 2, d / 2, h - 0.04, h, 'nocam'], ...[-1, 1].map((s) => [s * (w / 2 - 0.12), 0, 0.03, d / 2 - 0.07, 0, h - 0.04, 'nocam']), [0.03, 0.02, 0.41, 0.12, h, h + 0.25, 'nocam'], [0.05, 0.02, 0.3, 0.03, h + 0.25, h + 0.85, 'nocam']],
  stool: (w, h, d) => [[0, 0, w / 2, d / 2, h - 0.06, h, 'nocam'], [0, 0, 0.04, 0.04, 0, h - 0.06, 'nocam']],
  sofa: (w, h, d, n) => [[0, -0.1, w / 2, d / 2 - 0.1, 0, 0.42], [0, d / 2 - 0.11, w / 2, 0.11, 0, h], ...[-1, 1].map((s) => [s * (w / 2 - 0.09), 0, 0.09, d / 2, 0, 0.58]), [(n % 2 ? 1 : -1) * (w / 2 - 0.4), 0.1, 0.17, 0.09, 0.42, 0.72, 'nocam']],
  seat: (w, h, d) => [[0, 0, w / 2, d / 2, 0, h, 'sofa'], ...[-w / 2 + 0.24, -w / 2 + 0.56, w / 2 - 0.26].map((x) => [x, 0.14, 0.15, 0.09, h, h + 0.3, 'nocam'])],
  // The sink is a hole in the counter, big enough for a cat
  counter: (w, h, d) => [[-w / 4 - 0.675, 0, w / 4 - 0.675, d / 2, 0, h], [w / 4 - 0.375, 0, w / 4 + 0.375, d / 2, 0, h], [-1.05, -d / 2 + 0.05, 0.3, 0.05, 0, h], [-1.05, d / 2 - 0.07, 0.3, 0.07, 0, h], [-1.05, 0, 0.3, d / 2, 0, h - 0.24], [-1.05, 0.2, 0.03, 0.1, h, h + 0.52, 'nocam'], [0.42, 0, 0.42, 0.28, h, h + 0.27, 'nocam'], [-2.02, -0.02, 0.14, 0.07, h, h + 0.15, 'nocam'], [w / 2 - 0.62, 0.03, 0.18, 0.11, h, h + 0.24, 'nocam']],
  cupboard: (w, h, d) => [[0, 0, w / 2, d / 2, 0, h], [0.425, 0.05, 0.15, 0.14, h, h + 1.2], [0.425, -0.31, 0.5, 0.11, 0, 0.09, 'nocam']],
  island: (w, h, d) => [[0, 0, w / 2, d / 2, 0, h], [0.98, 0.1, 0.2, 0.12, h, h + 0.08, 'nocam']],
  // Boxes and drawers all along below the top
  bench: (w, h, d) => [[0, 0, w / 2, d / 2, 0, h], [0, d / 2 - 0.02, w / 2, 0.03, h, h + 0.9], [w / 2 - 0.28, -0.19, 0.09, 0.17, h, h + 0.15, 'nocam'], [w / 2 - 0.8, d / 2 - 0.11, 0.56, 0.04, h + 0.25, h + 0.47, 'nocam']],
  // Full of bags on every shelf; only the top is free
  rack: (w, h, d) => [[0, 0, w / 2, d / 2, 0, h - 0.04]],
  shelf: (w, h, d) => [[0, 0, w / 2, d / 2, 0, h], ...(h < 1 ? [-1.95, -1.55, -1.2, 1.35, 1.72, 2.1].map((x) => [x, 0.04, 0.11, 0.11, h, h + 0.32, 'nocam']) : [])],
  pendant: (w, h, d) => [[0, 0, w / 2, d / 2, 0, h, 'nocam']],
  stow: (w, h, d) => [[0, 0, w / 2, d / 2, 0, h + 0.05, 'nocam']],
  // The bridge. A desk has the keys in front, wide enough to lie on, and a hood with screens behind them
  desk: (w, h, d) => [[0, 0.03, w / 2, d / 2 - 0.05, 0, 0.74], [0, 0, w / 2, d / 2 - 0.02, 0.74, 0.805], [0, d / 2 - 0.15, w / 2, 0.12, 0.805, h, 'desk']],
  // The captain's chair turns, so it is the same from every side, and she sits in it
  chair: (w, h, d) => (w > 0.6 ? [[0, 0, 0.27, 0.27, 0.39, 0.53, 'nocam'], [0, 0, 0.05, 0.05, 0, 0.39, 'nocam'], [0, 0, 0.22, 0.22, 0.53, h, 'nocam']] : [[0, 0.02, w * 0.43, d * 0.42, 0.37, 0.51, 'nocam'], [0, -d / 2 + 0.06, w * 0.4, 0.06, 0.51, h, 'back'], [0, 0, 0.05, 0.05, 0, 0.37, 'nocam']]),
  plot: (w, h, d) => [[0, 0.02, w / 2 - 0.07, d / 2 - 0.08, 0, h - 0.04], [0, 0, w / 2, d / 2, h - 0.04, h - 0.005, 'desk'], [-w / 2 - 0.28, 0.82, 0.07, 0.34, 0, 2.5, 'nocam']],
  rackb: (w, h, d) => [[0, 0, w / 2, d / 2, 0, h + 0.01], [0.52, -0.02, 0.36, 0.22, h, h + 0.095, 'sofa']],
  box: (w, h, d) => [[0, 0, w / 2, d / 2, 0, h + 0.012], ...(h < 1 ? [[0, 0, w / 2 - 0.02, d / 2 - 0.02, h, h + 0.062, 'sofa']] : [])],
  files: (w, h, d) => [[0, 0, w / 2, d / 2, 0, h], [0, d / 2 - 0.13, w / 2, 0.13, 1.3, 2.12], [0.62, 0, 0.12, 0.11, h, h + 0.17, 'nocam'], [-0.7, 0, 0.08, 0.08, h, h + 0.2, 'nocam']],
  ledge: (w, h, d, n, o) => [[0, 0, w / 2, d / 2, 0, h], [0, 0.27, w / 2, d / 2 - 0.27, h, h + 0.13], [0, 0.21, w / 2, d / 2 - 0.21, h + 0.13, h + 2, 'nocam'], ...{ 0: [[0, 0.27 - d / 2, 1.03, 0.25, h, h + 0.08, 'sofa'], [2.35, 0.28 - d / 2, 0.1, 0.1, h, h + 0.5, 'nocam']], 1: [[-2.2, 0.28 - d / 2, 0.08, 0.08, h, h + 0.25, 'nocam']], [-1]: [[1.9, 0.27 - d / 2, 0.23, 0.15, h, h + 0.2, 'nocam']] }[o.on[0]]],
  shuttle: (w, h, d) => [[-0.25, 0, 2.2, 1.05, 0.45, h - 0.35], [-0.25, 0, 2.15, 0.9, h - 0.35, h - 0.17], [-0.52, 0, 1.58, 0.62, h - 0.17, h - 0.03], [2.12, 0, 0.17, 0.85, 0.6, h - 0.45], [2.42, 0, 0.13, 0.5, 0.7, h - 0.8], ...[-1, 1].map((s) => [s * 1.5, 0, 0.14, d / 2, 0, 0.45, 'nocam'])],
};

/** One piece of furniture as boxes for physics.js */
export function boxes(o, deck) {
  const q = place(o.on, deck, o.y || 0), a = q.yaw + ((o.turn || 0) * Math.PI) / 180, s = Math.sin(a), c = Math.cos(a), [w, h, d] = o.size; return (SHAPE[o.k]?.(w, h, d, ROOMS.commons.indexOf(o), o) || [[0, 0, w / 2, d / 2, 0, h]]).map(([x, z, hx, hz, y0, y1, tag = o.k]) => ({ x: q.x + c * x + s * z, z: q.z - s * x + c * z, hx, hz, yaw: a, bottom: q.y + y0, top: q.y + y1, tag }));
}
/** An open box she can sit in: four thin walls and a bottom */
export function carton(o) { const [w, h, d] = o.size, t = 0.012; return boxes({ ...o, k: 'carton' }, 'hold').map((b) => { const s = Math.sin(b.yaw), c = Math.cos(b.yaw), at = (x, z, hx, hz, y0, y1) => ({ x: b.x + c * x + s * z, z: b.z - s * x + c * z, hx, hz, yaw: b.yaw, bottom: b.bottom + y0, top: b.bottom + y1, tag: 'nocam' }); return [at(0, 0, w / 2, d / 2, 0, 0.02), at(-w / 2, 0, t, d / 2, 0, h), at(w / 2, 0, t, d / 2, 0, h), at(0, -d / 2, w / 2, t, 0, h), at(0, d / 2, w / 2, t, 0, h)]; })[0]; }
export function furnish(add) { for (const deck of LIVE) for (const o of ROOMS[deck] || []) for (const b of boxes(o, deck)) add(b); for (const o of ROOMS.boxes) for (const b of carton(o)) add(b); }
