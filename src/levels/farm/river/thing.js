import * as THREE from 'three';
import { Toy } from '../../toy.js';

/** One of the small things across the river. They all pay into the same entry of the list, so each writes down under its `key` what it has given: otherwise one of them could fill the whole entry by itself, after a visit or two. */
export class Thing extends Toy {
  constructor(level, key, x, z) { super(level, 'river'); this.key = key; this.x = x; this.z = z; }
  /** How far the cat is from it. Beyond FAR nothing here moves. */
  get off() { const p = this.cat.pos; return Math.hypot(p.x - this.x, p.z - this.z); }
  /** `n`: the first or the second thing it is good for, two points each. */
  pay(n, label, pos) { const G = this.game, k = `rv_${this.key}${n}`; if (G.noted(k)) return; this.earn(2, label, pos); G.note(k); }
}
export const FAR = 60;

/** What the ground looks like within `r` of x, z. `f(x, z, was)` gets [length of the grass, path, soil] and changes it. It comes after everything has been planted, so nothing else moves. */
export function ground({ terrain: T }, x, z, r, f) {
  const { fromHalfFloat: from, toHalfFloat: to } = THREE.DataUtils, F = T.F; for (let j = Math.ceil(z - r - T.z0); j <= z + r - T.z0; j++) for (let i = Math.ceil(x - r - T.x0); i <= x + r - T.x0; i++) { if (i < 0 || j < 0 || i >= T.N || j >= T.D) continue; const k = (j * T.N + i) * 4, was = [1, 2, 3].map((c) => from(F[k + c])); f(i + T.x0, j + T.z0, was); was.forEach((v, c) => { F[k + 1 + c] = to(v); }); }
  T.tex.needsUpdate = true;
}
