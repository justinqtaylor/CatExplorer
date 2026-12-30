import * as THREE from 'three';
import { shared } from '../../world/materials.js';
import { DEN, N, R, SIDES, TAN, W, heightTo, heights } from './ball.js';
import { world } from './air.js';
import { cover } from './cover.js';
import { groundMaterial, waterMaterial } from './ground.js';
import { HOLE, MOUTHS } from './cave.js';

// The ground and the water, in squares of 32 by 32 meters. A square is drawn when it can be seen over the curve of the ball, and further away with a quarter of its triangles, and then a sixteenth.
// Every square hangs down a little at its edges, so that no gap opens between a fine one and a plain one.

const C = 32, M = N / C, Q = C + 3, V = THREE.Vector3, tmp = new V(), up = new V(), seen = new THREE.Frustum(), spot = new THREE.Sphere(new V(), 3), m4 = new THREE.Matrix4();

export class Land {
  constructor(level) { this.level = level; this.group = new THREE.Group(); this.seas = []; this.list = []; }
  /** All six sides, one after the other, from what survey.js has worked out. `rest` gives the browser a moment in between. */
  async build(rest, mirror) {
    const mat = (this.mat = groundMaterial()), full = [], id = (i, j) => j * Q + i; for (let j = 0; j < Q - 1; j++) for (let i = 0; i < Q - 1; i++) { const a = id(i, j); full.push(a, a + 1, a + Q, a + 1, a + Q + 1, a + Q); } const every = (n) => { const st = [0, ...Array.from({ length: C / n + 1 }, (_, i) => 1 + i * n), Q - 1], ix = []; for (let j = 0; j < st.length - 1; j++) for (let i = 0; i < st.length - 1; i++) { const a = id(st[i], st[j]), b = id(st[i + 1], st[j]), c = id(st[i], st[j + 1]), d = id(st[i + 1], st[j + 1]); ix.push(a, b, c, b, d, c); } return new THREE.BufferAttribute(new Uint16Array(ix), 1); };
    this.full = new THREE.BufferAttribute(new Uint16Array(full), 1); this.half = every(2); this.thin = every(4); this.wet = waterMaterial(mirror); this.ripples = 0;
    for (let s = 0; s < 6; s++) {
      const H = heights.subarray(s * W * W, (s + 1) * W * W), O = cover.subarray(s * W * W * 4, (s + 1) * W * W * 4), [n, u, v] = SIDES[s], P = new Float32Array(W * W * 3), G = new Float32Array(W * W * 3); for (let j = 0, k = 0; j < W; j++) for (let i = 0; i < W; i++, k++) { const a = TAN[i], b = TAN[j], l = (R + H[k]) / Math.sqrt(1 + a * a + b * b); for (let c = 0; c < 3; c++) P[k * 3 + c] = (n[c] + u[c] * a + v[c] * b) * l; }
      for (let j = 1; j < W - 1; j++) for (let i = 1; i < W - 1; i++) { const k = (j * W + i) * 3, e = k + 3, o = k - 3, f = k + W * 3, g = k - W * 3, ax = P[e] - P[o], ay = P[e + 1] - P[o + 1], az = P[e + 2] - P[o + 2], bx = P[f] - P[g], by = P[f + 1] - P[g + 1], bz = P[f + 2] - P[g + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = 1 / Math.hypot(x, y, z); G[k] = x * l; G[k + 1] = y * l; G[k + 2] = z * l; }
      for (let cj = 0; cj < M; cj++) for (let ci = 0; ci < M; ci++) this.#square(s, ci, cj, H, P, G, O, mat); if (s % 2) await rest((s + 1) / 6);
    }
  }
  #square(s, ci, cj, H, P, G, O, mat) {
    const pos = new Float32Array(Q * Q * 3), nor = new Float32Array(Q * Q * 3), sea = new Float32Array(Q * Q * 3), dep = new Float32Array(Q * Q), cov = new Uint8Array(Q * Q * 4), g = new THREE.BufferGeometry(), at = (i) => Math.max(0, Math.min(C, i - 1)); let lo = 1e9, hi = -1e9;
    for (let j = 0, k = 0; j < Q; j++) for (let i = 0; i < Q; i++, k++) { const edge = !i || !j || i === Q - 1 || j === Q - 1, o = (cj * C + at(j) + 1) * W + ci * C + at(i) + 1, h = H[o], w = edge ? 1 - 1.6 / R : 1, t = R / (R + h); if (h < lo) lo = h; if (h > hi) hi = h; dep[k] = -h; for (let c = 0; c < 4; c++) cov[k * 4 + c] = O[o * 4 + c]; for (let c = 0; c < 3; c++) { pos[k * 3 + c] = P[o * 3 + c] * w; nor[k * 3 + c] = G[o * 3 + c]; sea[k * 3 + c] = P[o * 3 + c] * t; } }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('cov', new THREE.BufferAttribute(cov, 4, true)); g.setIndex(this.full); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.receiveShadow = m.castShadow = true; m.matrixAutoUpdate = false; this.group.add(m); const mid = g.boundingSphere.center.clone().normalize(), o = { m, mid, wide: g.boundingSphere.radius / R, hi: Math.max(hi, 0), lo, n: this.list.length };
    if (lo < 0.15) { const w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.BufferAttribute(sea, 3)); w.setAttribute('aD', new THREE.BufferAttribute(dep, 1)); w.setIndex(this.full); w.computeBoundingSphere(); o.sea = new THREE.Mesh(w, this.wet); o.sea.matrixAutoUpdate = false; o.sea.renderOrder = 2; this.group.add(o.sea); this.seas.push(o.sea); const L = (o.wet = []); for (let j = 1; j <= C + 1; j += 4) for (let i = 1; i <= C + 1; i += 4) { const k = j * Q + i; if (dep[k] > 0.04) L.push(sea[k * 3], sea[k * 3 + 1], sea[k * 3 + 2]); } }
    this.list.push(o);
  }
  /** Where the way into the mountain is, the ground has a hole. `holes`: pictures of them, made by cavebake.js. Gives back what those squares are drawn with; `gate` puts it on. */
  open(holes) { const S = HOLE.size, t = new THREE.DataTexture(holes[0], S, S, THREE.RedFormat), m = MOUTHS[0]; t.unpackAlignment = 1; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; DEN.from(m.x, 5, m.z, tmp); this.torn = this.list.filter((o) => o.m.geometry.boundingSphere.distanceToPoint(tmp) < S * HOLE.step * 0.75); return (this.holed = groundMaterial({ uHole: { value: t }, uHoleX: { value: DEN.ex }, uHoleZ: { value: DEN.ez }, uHoleAt: { value: new THREE.Vector4(m.x, m.z, 1 / (S * HOLE.step), 0) } })); }
  gate(on) { for (const o of this.torn) o.m.material = on ? this.holed : this.mat; }
  /** Rings on the water where something fell in. Called with her own x and z, as the game does everywhere. */
  ripple(x, z, k = 1) { const n = this.ripples++ % 6; this.wet.uniforms.uForce.value[n] = k; const r = this.wet.uniforms.uRipple.value[n], b = this.level.frame.ball(x, 0, z, tmp); r.set(b.x, b.y, b.z, shared.uTime.value); }

  /** `eye`: where the camera is, on the ball. What lies behind the curve is left out, for the shadows too. `sea`: there is water in the picture, and near. */
  update(eye, camera) {
    camera.updateMatrixWorld(); seen.setFromProjectionMatrix(m4.copy(world.uToBall.value).invert().premultiply(camera.matrixWorldInverse).premultiply(camera.projectionMatrix)); const near = (this.close ||= []); near.length = 0; const r = eye.length(), a = Math.acos(Math.min(1, (R - 1.1) / r)), d = up.copy(eye).divideScalar(r); for (const o of this.list) { const w = Math.acos(Math.max(-1, Math.min(1, d.dot(o.mid)))), on = w < a + Math.acos((R - 1.1) / (R + o.hi)) + o.wide; o.m.visible = on; if (o.sea) { o.sea.visible = on; if (on && w < o.wide + 0.16 && seen.intersectsSphere(o.sea.geometry.boundingSphere)) near.push(o); } if (on) { const far = (w - o.wide) * R + (r - R - o.hi), was = o.m.geometry.index, ix = far > (was === this.thin ? 118 : 126) ? this.thin : far > (was === this.full ? 58 : 50) ? this.half : this.full; if (was !== ix) { o.m.geometry.setIndex(ix); o.sea?.geometry.setIndex(ix); } } o.w = w; }
    this.wait = (this.wait ?? 0) - 1; if (!near.length) this.sea = false; else if (this.wait <= 0) { this.sea = this.glimpse(eye, near); this.wait = this.sea ? 40 : 6; }
  }
  /** Is there a line from the eye to any water that no hill crosses? What it mirrors is only drawn then, see mirror.js. */
  glimpse({ x, y, z }, list) { for (const { wet: L } of list) for (let i = 0; i < L.length; i += 3) { spot.center.set(L[i], L[i + 1], L[i + 2]); if (!seen.intersectsSphere(spot)) continue; /* in the picture, or almost */ let free = true; for (let t = 0.12; t < 0.99 && free; t += 0.12) { const X = x + (L[i] - x) * t, Y = y + (L[i + 1] - y) * t, Z = z + (L[i + 2] - z) * t; free = Math.sqrt(X * X + Y * Y + Z * Z) - R > heightTo(X, Y, Z) - 0.12; } if (free) return true; } return false; }
}
