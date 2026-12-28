import * as THREE from 'three';
import { rng, smooth, TAU } from '../../../core/util.js';
import { HEADS, heightAt, out, reefAt, solid } from './ground.js';

// The small growth on the rock: young corals, sponges and algae of a hand's size, only in the few meters round the eye. It is the same at every visit, but only what is near by is ever worked out, one cube of sea after the other, and it grows out of the rock before one can see it come.

const V3 = THREE.Vector3, UP = new V3(0, 1, 0), SIDE = 3, n = new V3(), p = new V3(), f = new V3(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion();
/** Out of 100: how many, from and to which size (times the size of the big one), how deep in the rock, how upright it stands, and its colors. */
const KINDS = {
  tuft: [27, .12, .32, .12, .3, [[.13, .12, .035], [.10, .16, .05], [.20, .12, .05], [.17, .15, .07]]], finger: [16, .22, .58, .06, .3, [[1, 1, 1], [1.3, .85, .6], [1.1, 1.05, .6], [.9, .75, 1.05]]], lettuce: [17, .12, .34, .12, .1, [[1.2, 1.2, 1.2], [1.6, 1.25, .8], [1.2, 1.4, .9]]], boulder: [14, .07, .20, 0, .1, [[1, 1, 1], [1.4, .8, .45], [1.25, 1.15, .6], [1.1, .75, .95]]],
  brain: [5, .11, .30, -.25, .1, [[1, 1, 1], [.9, 1.1, .8]]], tubes: [6, .16, .40, .05, .5, [[1, 1, 1], [1.2, .6, .4], [.8, .6, 1.2]]], plume: [6, .16, .42, .1, .6, [[.38, .30, .18], [.36, .21, .35]]], rod: [5, .16, .40, 0, .6, [[.20, .155, .07], [.26, .2, .1]]], fan: [4, .14, .38, .06, .6, [[.31, .11, .37], [.46, .34, .07]]],
};
/** Rock with something on it, and not sand. */
const rocky = (x, y, z, steep) => steep < 0.7 || y < heightAt(x, z) - 0.6 || reefAt(x, z) > 0.6 || (z > -12 && HEADS.some(([a, b, w]) => Math.hypot(x - a, z - b) < w * 0.92));

export class Undergrowth {
  /** crowds: the big ones, whose meshes and skins these take. clear: places { x, z, r } that stay free. */
  constructor(scene, crowds, Q, clear = []) {
    this.far = [6.5, 8, 9.5][Q]; this.tries = Math.round([9, 10, 13][Q] * SIDE ** 3 * 1.25); this.clear = clear; this.cells = new Map(); this.kinds = {}; this.sets = []; this.name = 'small'; this.all = [];
    let sum = 0; for (const [k, [share]] of Object.entries(KINDS)) { const c = crowds.find((o) => o.name === k); if (!c) continue; const big = c.sets.at(-1), max = Math.ceil([5, 8, 12][Q] * share) + 10, o = new THREE.InstancedMesh(big.geometry, big.material, max); o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); o.count = 0; o.frustumCulled = false; o.receiveShadow = Q > 0; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(o); this.kinds[k] = { o, max, n: 0 }; this.sets.push(o); sum += share; this.all.push([k, sum]); } this.sum = sum;
  }
  /** Works out one cube, a few tries at a time: each `next()` of it takes a fraction of a millisecond. */
  *#fill(i, j, k) {
    const l = [], R = rng(((i * 73856093) ^ (j * 19349663) ^ (k * 83492791)) >>> 0), x0 = i * SIDE, y0 = j * SIDE, z0 = k * SIDE; if (Math.abs(solid(x0 + SIDE / 2, y0 + SIDE / 2, z0 + SIDE / 2)) > SIDE * 1.6) return l;
    for (let t = 0; t < this.tries; t++) {
      if (t % 12 === 11) yield; p.set(x0 + R() * SIDE, y0 + R() * SIDE, z0 + R() * SIDE); const a = R(), b = R(), c = R(), e = R(), g = R(); if (Math.abs(solid(p.x, p.y, p.z)) > 0.4) continue;
      for (let s = 0; s < 2; s++) { const d = solid(p.x, p.y, p.z); out(p.x, p.y, p.z, n); p.addScaledVector(n, -d * 0.9); }
      if (p.x < x0 || p.y < y0 || p.z < z0 || p.x >= x0 + SIDE || p.y >= y0 + SIDE || p.z >= z0 + SIDE || n.y < -0.35 || !rocky(p.x, p.y, p.z, n.y) || this.clear.some((o) => Math.hypot(p.x - o.x, p.z - o.z) < o.r)) continue;
      const kind = this.all.find(([, s]) => a * this.sum < s)[0], [, from, to, sink, up, tints] = KINDS[kind], s = from + (to - from) * b * b, w = tints[Math.floor(c * tints.length)], light = 0.75 + e * 0.5; n.lerp(UP, up).normalize(); q.setFromUnitVectors(UP, n).multiply(q2.setFromAxisAngle(UP, g * TAU)); const at = p.clone().addScaledVector(n, -sink * s);
      l.push({ kind, x: at.x, y: at.y, z: at.z, m: M.compose(at, q, n.set(s, s, s)).toArray(), c: [w[0] * light, w[1] * light, w[2] * light], reach: this.far * (0.5 + 0.5 * R()) });
    } return l;
  }
  update(cam) {
    const c = cam.position, r = this.far, lo = [c.x, c.y, c.z].map((v) => Math.floor((v - r) / SIDE)), hi = [c.x, c.y, c.z].map((v) => Math.floor((v + r) / SIDE)); for (const s of Object.values(this.kinds)) s.n = 0; cam.getWorldDirection(f); const todo = [];
    for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) for (let k = lo[2]; k <= hi[2]; k++) {
      const key = ((i + 512) << 20) | ((j + 512) << 10) | (k + 512), l = this.cells.get(key); if (!l) { todo.push([Math.hypot((i + .5) * SIDE - c.x, (j + .5) * SIDE - c.y, (k + .5) * SIDE - c.z), i, j, k, key]); continue; } l.seen = this.tick;
      for (const t of l) {
        const x = t.x - c.x, y = t.y - c.y, z = t.z - c.z, d = Math.hypot(x, y, z); if (d > t.reach || (d > 1 && x * f.x + y * f.y + z * f.z < d * 0.4)) continue; const s = this.kinds[t.kind]; if (s.n >= s.max) continue; const g = smooth(t.reach, t.reach * 0.7, d), m = s.o.instanceMatrix.array, a = s.n * 16, u = t.m; for (let e = 0; e < 12; e++) m[a + e] = u[e] * g; m[a + 12] = t.x; m[a + 13] = t.y; m[a + 14] = t.z; m[a + 15] = 1; const o = s.o.instanceColor.array, w = s.n++ * 3; o[w] = t.c[0]; o[w + 1] = t.c[1]; o[w + 2] = t.c[2];
      }
    }
    for (const s of Object.values(this.kinds)) { s.o.count = s.n; s.o.visible = s.n > 0; if (s.n) { s.o.instanceMatrix.needsUpdate = true; s.o.instanceColor.needsUpdate = true; } }
    // What is close by at once, which happens when she comes down in the dark. The rest bit by bit, less than a millisecond of it in every frame
    todo.sort((a, b) => a[0] - b[0]); const t0 = performance.now(); for (const [d, i, j, k, key] of todo) {
      const w = this.work?.key === key ? this.work : (this.work = { key, run: this.#fill(i, j, k) }); let s = w.run.next(); while (!s.done && (d < 4 || performance.now() - t0 < 0.7)) s = w.run.next(); if (!s.done) break; s.value.seen = this.tick; this.cells.set(key, s.value); if (d > 4 && performance.now() - t0 > 0.7) break;
    }
    this.tick = (this.tick || 0) + 1; if (this.tick % 240 === 0) for (const [k, l] of this.cells) if (!(l.seen > this.tick - 600)) this.cells.delete(k);
  }
}
