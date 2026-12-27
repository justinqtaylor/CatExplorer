import * as THREE from 'three';
import { TownKit, boxGeo, rubble } from './parts.js';
import { lerp, noise2, rng, smooth } from '../../../core/util.js';
import { AT } from '../at.js';

// The sea wall in front of the Brown House: a white wall that stands in the water, a wet concrete terrace behind it, and at its north end an old stone wall that runs from the house out into the sea.
// Heights count from the middle water level, z from the wall itself (AT.yard). The sea is toward -z.

/** x0..x1: the whole wall, a..b: its high part, where people sit. front, back: its two faces. low, high: its tops. */
export const SEAWALL = { x0: 20.5, x1: 37.2, a: 26.2, b: 33.4, front: -1.0, back: -0.1, low: 2.70, high: 3.12, yard: 2.24, foot: -2.5 };

/**
 * A wall with rounded edges and an uneven, hand-made surface. It runs from s = 0 to len; at(s) gives { lo, hi, top }: where its two faces are across it, and how high it is.
 * `turn` false: along +x, across is z. true: along +z, across is x. `lump`: how rough, in metres.
 */
export function plastered(k, mat, { x = 0, z = 0, len, foot, at, turn = false, lump = 0.012, r = 0.055, step = 0.22, seed = 1 }) {
  const n = Math.max(2, Math.round(len / step)), rows = [], P = [], N = [], U = [], v = (s, o, y) => (turn ? [x + o, y, z + s] : [x + s, y, z + o]);
  const wob = (s, y, q) => (noise2(s * 1.1 + seed * 7 + q * 31, y * 1.3 + q * 5) - 0.5) * lump * 2 + (noise2(s * 3.7 + q * 11, y * 3.9 + seed) - 0.5) * lump;
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * len, { lo, hi, top } = at(s), row = [], up = Math.max(2, Math.round((top - foot) / 0.45)), put = (o, y, no, ny) => row.push([s, o, y, no, ny]);
    for (let j = 0; j <= 11; j++) { const y = lerp(foot, top - r, j / 11); put(lo + wob(s, y, 0), y, -1, 0); } for (const a of [0.35, 0.8, 1.25]) put(lo + r - Math.cos(a) * r + wob(s, top, 0), top - r + Math.sin(a) * r + wob(s, 1, 2) * 0.7, -Math.cos(a), Math.sin(a));
    for (let j = 1; j < 5; j++) { const o = lerp(lo + r, hi - r, j / 5); put(o, top + wob(s, o * 2, 2) * 0.7 + 0.006 * Math.sin((j / 5) * Math.PI), 0, 1); }
    for (const a of [1.25, 0.8, 0.35]) put(hi - r + Math.cos(a) * r + wob(s, top, 1), top - r + Math.sin(a) * r + wob(s, 1, 2) * 0.7, Math.cos(a), Math.sin(a)); for (let j = 11; j >= 0; j--) { const y = lerp(foot, top - r, j / 11); put(hi + wob(s, y, 1), y, 1, 0); } rows.push(row);
  }
  const flip = turn ? -1 : 1, tri = (a, b, c) => { for (const q of flip > 0 ? [a, b, c] : [a, c, b]) { P.push(...q.p); N.push(...q.n); U.push(...q.u); } }, pt = (q, L) => ({ p: v(q[0], q[1], q[2]), n: turn ? [q[3], q[4], 0] : [0, q[4], q[3]], u: [q[0] * 0.5, L * 0.5] });
  for (let i = 0; i < n; i++) { let L = 0; for (let j = 0; j < rows[0].length - 1; j++) { const a = rows[i][j], b = rows[i + 1][j], c = rows[i + 1][j + 1], d = rows[i][j + 1], l = Math.hypot(d[1] - a[1], d[2] - a[2]), A = pt(a, L), B = pt(b, L), C = pt(c, L + l), D = pt(d, L + l); L += l; tri(A, C, B); tri(A, D, C); } }
  // The two ends
  for (const [row, e] of [[rows[0], -1], [rows[n], 1]]) { const m = [row[0][0], (row[0][1] + row[row.length - 1][1]) / 2, (foot + row[14][2]) / 2], q = (r2) => ({ p: v(r2[0], r2[1], r2[2]), n: turn ? [0, 0, e] : [e, 0, 0], u: [r2[1] * 0.5, r2[2] * 0.5] }), M = q(m); for (let j = 0; j < row.length; j++) { const a = q(row[j]), b = q(row[(j + 1) % row.length]); e < 0 ? tri(M, b, a) : tri(M, a, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); k.add(mat, g); return k;
}

export function buildSeaWall(level, mats, SEA) {
  const k = new TownKit(level.physics, { x: AT.yard[0], y: SEA, z: AT.yard[1] }), ground = (x, z) => level.heightAt(x + AT.yard[0], z + AT.yard[1]) - SEA, c = mats.c, T = mats, W = SEAWALL, R = rng(91), white = T.lime(0xf8f6f0, 0.028), worn = T.lime(0xe9e6dc, 0.13), top = T.quay(0xa9a294, 0.05), slab = T.quay(0x8f897d, 0.06), old = c.quayStone;
  const run = (x0, x1, o0, o1, y, mat = white, foot = W.foot, seed = 1) => { plastered(k, mat, { x: x0, len: x1 - x0, foot, seed, at: () => ({ lo: o0, hi: o1, top: y }) }); k.solid(x1 - x0, o1 - o0, (x0 + x1) / 2, (o0 + o1) / 2, y, foot); };
  // Low and wide on both sides, with a flat concrete top that never quite dries. High and white in the middle
  run(W.x0, W.a + 0.1, W.front, W.back, W.low, white, W.foot, 2); run(W.b - 0.1, W.x1, W.front, W.back, W.low, white, W.foot, 3); run(W.a, W.b, W.front - 0.03, W.back - 0.14, W.high, white, W.foot, 4);
  for (const [a, b, s] of [[W.x0 + 0.6, W.a - 0.02, 5], [W.b + 0.02, W.x1 - 0.7, 6]]) { const n = Math.round((b - a) / 1.9); for (let i = 0; i < n; i++) plastered(k, top, { x: lerp(a, b, i / n) + 0.006, len: (b - a) / n - 0.012, foot: W.low - 0.04, seed: s + i * 3, lump: 0.007, r: 0.016, step: 0.3, at: () => ({ lo: W.front - 0.035, hi: W.back + 0.035, top: W.low + 0.022 }) }); k.solid(b - a, W.back - W.front, (a + b) / 2, (W.front + W.back) / 2, W.low + 0.022, W.low - 0.1); }
  // A block at each end, then the walls that lead back to the land
  run(W.x0 - 0.25, W.x0 + 0.62, W.front - 0.16, W.back + 0.12, 3.34, white, W.foot, 7); run(W.x1 - 0.72, W.x1 + 0.1, W.front - 0.14, W.back + 0.10, 3.30, white, W.foot, 8);
  plastered(k, worn, { x: W.x0, z: 0, len: 5.4, foot: 0.2, turn: true, seed: 9, lump: 0.02, at: (s) => ({ lo: -0.18, hi: 0.26, top: 2.92 + 0.03 * Math.sin(s * 1.3) }) }); k.solid(0.44, 5.4, W.x0 + 0.04, 2.7, 2.92, 0.2);
  const X = W.x1 + 0.32, Z0 = -4.6, Z1 = 9.2, rim = (s) => 2.96 + (noise2(s * 0.9 + 4, 2) - 0.5) * 0.34 + (noise2(s * 3.1, 7) - 0.5) * 0.12 - 0.5 * smooth(1.9, 0.6, s); plastered(k, old, { x: X, z: Z0, len: Z1 - Z0, foot: W.foot, turn: true, seed: 12, lump: 0.05, r: 0.09, step: 0.2, at: (s) => ({ lo: -0.27, hi: 0.27, top: rim(s) }) });
  for (let i = 0; i < 23; i++) { const l = (Z1 - Z0) / 23, s = l * (i + 0.5); k.solid(0.56, l, X, Z0 + s, [rim(s - l / 2), rim(s + l / 2)], W.foot); }
  plastered(k, old, { x: X - 0.46, z: Z0 - 0.42, len: 0.92, foot: W.foot, turn: true, seed: 15, lump: 0.045, r: 0.1, step: 0.15, at: () => ({ lo: 0, hi: 0.92, top: 3.46 }) }); k.solid(0.92, 0.92, X, Z0 + 0.04, 3.46, W.foot);
  // What the sea has knocked off it
  rubble(k, old, R, 16, X + 0.2, Z0 - 0.8, 3.4, 2.6, ground, { min: 0.22, max: 0.75 }); rubble(k, old, R, 12, X + 0.75, 1.5, 0.9, 8, ground, { min: 0.1, max: 0.3 });

  // The terrace: slabs of dark concrete, not quite level any more
  const x0 = W.x0 + 0.3, x1 = W.x1 + 0.06, z0 = W.back - 0.2, z1 = 4.62, nx = 5, nz = 2; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const w = (x1 - x0) / nx, d = (z1 - z0) / nz; k.add(slab, boxGeo(w - 0.014, 0.4, d - 0.014), x0 + w * (i + 0.5), W.yard - 0.2 + (R() - 0.5) * 0.008, z0 + d * (j + 0.5), (R() - 0.5) * 0.003, 0, (R() - 0.5) * 0.002); } k.box(c.dark, x1 - x0 - 0.1, 0.1, z1 - z0 - 0.1, (x0 + x1) / 2, W.yard - 0.13, (z0 + z1) / 2, { solid: false }); k.solid(x1 - x0, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2, W.yard, W.yard - 0.4);
  // Two steps up to the high part, a lump of old coral, a plain bench under the trees
  plastered(k, worn, { x: 27.05, len: 0.95, foot: W.yard - 0.05, seed: 17, r: 0.035, step: 0.16, at: () => ({ lo: W.back - 0.2, hi: 0.34, top: 2.67 }) }); k.solid(0.95, 0.5, 27.52, 0.1, 2.67, W.yard);
  rubble(k, old, R, 1, 25.1, 0.9, 0.1, 0.1, W.yard - 0.02, { min: 0.52, max: 0.54 }); k.solid(0.6, 0.45, 25.1, 0.9, W.yard + 0.34, W.yard, 0.3); rubble(k, old, R, 7, 24.7, 0.7, 1.8, 1, W.yard - 0.01, { min: 0.04, max: 0.12 });
  const bx = 23.1, bz = 3.5; for (const o of [-0.09, 0.09]) k.add(c.pole, boxGeo(1.7, 0.045, 0.165, 1, true), bx, W.yard + 0.45, bz + o * 1.05); for (const s of [-0.62, 0.62]) { for (const o of [-0.12, 0.12]) k.add(c.pole, boxGeo(0.07, 0.43, 0.06, 1, true), bx + s, W.yard + 0.215, bz + o); k.add(c.pole, boxGeo(0.06, 0.06, 0.34, 1, true), bx + s, W.yard + 0.40, bz); } k.solid(1.7, 0.36, bx, bz, W.yard + 0.472, W.yard);
  k.finish(level.scene); return k;
}
