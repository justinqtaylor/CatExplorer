import * as THREE from 'three';
import { photo } from '../../../../photo/state.js';
import { ground, plaster } from '../inside.js';
import { boxGeo } from '../parts.js';
import { gaps } from '../store.js';
import { cbox, cyl, drape, metric, spot, sweep, turn } from '../whiterooms.js';

// What the open houses after the first one have in common: the inside of the walls, the wood round windows and door, and plain furniture. Counted like in fisher.js: y from the floor, F is the floor.

const HALF = Math.PI / 2, F = 0.25, C = 2.64, E = 0.012, SILL = F + 0.85;
const hole = ([m, w, h]) => [m - w / 2, m + w / 2, SILL, h], DOOR = [-0.475, 0.475, F, 2.06];

/** White wood round a window, from inside. ry: which way the wall looks. */
export function casing(S, x, z, ry, w, h) { const s = spot(S, x, z, ry, SILL), { c } = S, f = 0.075; for (const e of [-1, 1]) s.wood(c.trim, cbox(f, h + f, 0.022, 0.004), e * (w / 2 + f / 2), h / 2 + f / 2, 0.011); s.wood(c.trim, cbox(w + 2 * f + 0.04, f + 0.01, 0.026, 0.004), 0, h + f / 2, 0.013); s.wood(c.trim, cbox(w + 2 * f + 0.06, 0.028, 0.2, 0.006), 0, -0.006, -0.03); s.wood(c.trim, cbox(w + 2 * f, 0.07, 0.018, 0.004), 0, -0.055, 0.009); }

/**
 * One room from wall to wall, x: half its length, z: half its depth. win: { road, yard, left, right }, each a list of [middle, width, height]. dado: from which height on the walls have their second color. beams: where they run under the ceiling.
 * Colors: c.low, c.wall, c.floor, c.ceil, c.trim.
 */
export function* lining(S, { x: X, z: Z, win, dado, beams = [] }) {
  const { q, c } = S, top = dado == null ? F : F + dado; ground(q, c.floor, -X, X, -Z, Z, F + 0.004); q.add(c.ceil, metric(new THREE.PlaneGeometry(2 * X, 2 * Z, Math.ceil((2 * X) / 0.45), 12).rotateX(HALF), false), 0, C, 0); yield;
  for (const [m, y0, y1] of dado == null ? [[c.wall, F, C]] : [[c.low, F, top], [c.wall, top, C]]) { plaster(q, m, 'back', Z - E, -X, X, y0, y1, [...win.road.map(hole), DOOR]); plaster(q, m, 'front', -Z + E, -X, X, y0, y1, win.yard.map(hole)); yield; plaster(q, m, 'right', -X + E, -Z, Z, y0, y1, win.left.map(hole)); plaster(q, m, 'left', X - E, -Z, Z, y0, y1, win.right.map(hole)); yield; }
  // A board along the floor, and a rail where the color changes
  const cut = (l) => l.map(([m, w]) => [m - w / 2 - 0.08, m + w / 2 + 0.08]); for (const [y, h, t] of [[F + 0.05, 0.1, 0.016], ...(dado == null ? [] : [[top, 0.035, 0.016]])]) for (const [l, at, turned, list] of [[X, Z - E - t / 2, 0, [[-0.56, 0.56], ...(y > F + 0.5 ? cut(win.road) : [])]], [X, -Z + E + t / 2, 0, y > F + 0.5 ? cut(win.yard) : []], [Z, -X + E + t / 2, 1, y > F + 0.5 ? cut(win.left) : []], [Z, X - E - t / 2, 1, y > F + 0.5 ? cut(win.right) : []]]) for (const [a, b] of gaps(-l, l, list)) turned ? q.add(c.trim, metric(cbox(t, h, b - a, 0.003), true), at, y, (a + b) / 2) : q.add(c.trim, metric(cbox(b - a, h, t, 0.003), true), (a + b) / 2, y, at); yield;
  for (const [x, w, h] of win.road) casing(S, x, Z - E, Math.PI, w, h); for (const [x, w, h] of win.yard) casing(S, x, -Z + E, 0, w, h); for (const [z, w, h] of win.left) casing(S, -X + E, z, HALF, w, h); for (const [z, w, h] of win.right) casing(S, X - E, z, -HALF, w, h); yield;
  { const s = spot(S, 0, Z - E, Math.PI, F); for (const e of [-1, 1]) s.wood(c.trim, cbox(0.08, 2.1, 0.022, 0.004), e * 0.52, 1.05, 0.011); s.wood(c.trim, cbox(1.16, 0.09, 0.026, 0.004), 0, 2.13, 0.013); } for (const x of beams) q.beam(c.ceil, [x, C - 0.045, -Z], [x, C - 0.045, Z], 0.07, 0.09); yield;
}
/** What was put into S.glass, as one thin sheet of glass. */
export function clear(S) { if (!S.glass.length) return; for (const g of S.glass) { const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xcfdcd8, roughness: 0.06, transparent: true, opacity: 0.16, depthWrite: false, envMap: S.level.env, envMapIntensity: photo.on ? 0.8 : 0.4 })); m.renderOrder = 3; S.add(m); m.receiveShadow = false; } }
/** Cuts pieces out of a picture that many things on paper share: cut(name, width) is upright and looks to +z. */
export const cutter = (SHEET, SW, SH) => (k, w) => { const [x, y, a, b] = SHEET[k], g = new THREE.PlaneGeometry(w, (w * b) / a), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (x + 1 + u.getX(i) * (a - 2)) / SW, 1 - (y + 1 + (1 - u.getY(i)) * (b - 2)) / SH); return g; };

/** A bulb under a shade of enamel. y: how high it hangs over the ground of the yard. */
export function lamp(S, x, z, y, m) { const { c } = S, s = spot(S, x, z, 0, 0); s.raw(c.black, cyl(0.004, C - y - 0.1, 6), 0, (C + y + 0.1) / 2, 0); s.raw(c.trim, turn([[0, 0.012], [0.04, 0.012], [0.045, 0], [0, 0]], 16), 0, C - 0.012, 0); s.soft(m, turn([[0.02, 0.12], [0.03, 0.1], [0.17, 0.02], [0.175, 0], [0.17, 0.004], [0.028, 0.09], [0.018, 0.112]], 30), 0, y, 0); s.raw(c.trim, new THREE.SphereGeometry(0.034, 14, 10), 0, y + 0.03, 0); }
/** A chair with a seat of boards and a back of upright rods, painted. Its front is +z. */
export function rodChair(S, x, z, ry, m) { const s = spot(S, x, z, ry, F), h = 0.44; s.wood(m, cbox(0.4, 0.028, 0.39, 0.01), 0, h - 0.014, 0); for (const a of [-1, 1]) { s.bar(m, [a * 0.18, 0, 0.18], [a * 0.15, h - 0.02, 0.14], 0.03); s.bar(m, [a * 0.18, 0, -0.2], [a * 0.15, h - 0.02, -0.15], 0.03); s.bar(m, [a * 0.17, 0.18, 0.165], [a * 0.17, 0.18, -0.18], 0.018); } s.bar(m, [-0.17, 0.18, 0], [0.17, 0.18, 0], 0.018); for (let i = -2; i <= 2; i++) s.bar(m, [i * 0.075, h, -0.165], [i * 0.088, 0.86, -0.25], 0.014); s.wood(m, cbox(0.44, 0.07, 0.022, 0.008), 0, 0.88, -0.252, -0.2); s.solid(0.4, 0.39, 0, 0, h); s.solid(0.4, 0.06, 0, -0.21, 0.9, h + 0.05, 'thin'); s.dot(0, 0, 0.75, 0.75); return s; }
/** A clothes rail on two brackets, with clothes on hangers: [cloth, how wide, how long]. The camera keeps out of them. */
export function rail(S, x, z, ry, l, y, list) { const { c } = S, s = spot(S, x, z, ry, F), step = l / list.length; s.raw(c.steel, cyl(0.011, l, 10), 0, y, 0.24, 0, 0, HALF); for (const e of [-1, 1]) { s.bar(c.trim, [e * (l / 2 - 0.05), y, 0], [e * (l / 2 - 0.05), y, 0.25], 0.026); s.bar(c.trim, [e * (l / 2 - 0.05), y - 0.2, 0.01], [e * (l / 2 - 0.05), y - 0.01, 0.2], 0.02); } list.forEach(([m, w, h], i) => { const u = -l / 2 + step * (i + 0.5); s.raw(c.steel, sweep([[u, y - 0.03, 0.24], [u, y + 0.016, 0.24], [u + 0.018, y + 0.012, 0.24]], () => [0.0025, 0.0025], { n: 8, m: 5 })); s.bar(c.oak, [u, y - 0.035, 0.24], [u, y - 0.055, 0.24 + 0.17], 0.018); s.bar(c.oak, [u, y - 0.035, 0.24], [u, y - 0.055, 0.24 - 0.17], 0.018); s.soft(m, drape(w, h), u, y - 0.03, 0.24, 0, HALF + 0.25 * Math.sin(i * 2.3)); }); s.solid(l, 0.42, 0, 0.25, y, y - Math.min(...list.map((e) => e[2]))); }
/** Boards that lie flat on brackets. */
export function shelf(S, x, z, ry, l, d, ys, m = S.c.trim) { const s = spot(S, x, z, ry, F); for (const y of ys) { s.wood(m, cbox(l, 0.022, d, 0.004), 0, y, d / 2); for (const e of [-1, 1]) s.wood(m, cbox(0.022, 0.1, d - 0.05, 0.004), e * (l / 2 - 0.1), y - 0.06, d / 2 - 0.025); s.solid(l, d, 0, d / 2, y + 0.011, y - 0.12, 'thin'); } return s; }
/** A cupboard to stand on the floor with doors in frames: from a to b along the wall. */
export function cupboard(S, a, b, z, h, body, door, top, n = Math.round((b - a) / 0.55)) { const { c } = S, l = b - a, s = spot(S, (a + b) / 2, z + 0.29, 0, F), w = l / n; s.soft(c.black, boxGeo(l - 0.06, 0.09, 0.46), 0, 0.045, -0.03); s.wood(body, cbox(l, h - 0.125, 0.54, 0.006), 0, 0.09 + (h - 0.125) / 2, -0.03); s.wood(top, cbox(l + 0.04, 0.035, 0.6, 0.006), 0, h - 0.0175, 0); for (let i = 0; i < n; i++) { const x = -l / 2 + w * (i + 0.5), q = w - 0.035; s.wood(body, cbox(q, h - 0.22, 0.016, 0.004), x, 0.12 + (h - 0.22) / 2, 0.248); s.soft(door, cbox(q - 0.12, h - 0.34, 0.006, 0.002), x, 0.12 + (h - 0.22) / 2, 0.257); s.raw(c.brass, new THREE.SphereGeometry(0.014, 10, 8), x + (i % 2 ? -1 : 1) * (q / 2 - 0.035), h * 0.7, 0.264); } s.solid(l + 0.04, 0.6, 0, 0, h); s.dot(0, 0.1, l + 0.4, 0.95); return s; }
