import * as THREE from 'three';
import { clamp, lerp, smooth } from '../core/util.js';

// A smoked ham hock, as it hangs at the market (market/scale.js) and later over the stove on board (ship/ham.js). Everything is made here, so both places show the same one.

const V = THREE.Vector3, TAU = Math.PI * 2, n3 = (x, y, z) => Math.sin(x * 1.7 + y * 2.3) * Math.sin(y * 1.9 - z * 2.1 + 1) * Math.sin(z * 1.3 + x * 0.7 + 2);
/** How tall it is from cut to cut, in meters. Its middle is at 0, the thick end below */
export const TALL = 0.165;
/** How far it is around at a height k from 0 (thick, below) to 1 (the shin), to the side and to the front */
const wide = (k) => { const r = lerp(0.060, 0.030, smooth(0.15, 0.8, k)) * (1 - 0.16 * smooth(0.12, 0, k)) * (1 + 0.10 * smooth(0.72, 1, k)); return [r * 1.06, r * 0.9]; };
const at = (k, a, out) => { const [x, z] = wide(k), y = (k - 0.5) * TALL, b = 1 + 0.10 * n3(Math.cos(a) * 1.6, k * 5, Math.sin(a) * 1.6) + 0.018 * n3(Math.cos(a) * 9, k * 30, Math.sin(a) * 9); return out.set(Math.cos(a) * x * b + 0.008 * Math.sin(k * 2.6), y + 0.006 * Math.sin(a * 2 + 1) * (k < 0.5 ? 1 - k * 2 : 0), Math.sin(a) * z * b); };
const paint = (g, C) => { g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g; };

/** The rind: dark and shiny from the smoke, lighter where the string has been */
function rind() {
  const N = 40, M = 26, P = [], C = [], I = [], p = new V(); for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const k = j / M, a = (i / N) * TAU; at(k, a, p); P.push(p.x, p.y, p.z); const s = 0.78 + 0.34 * n3(Math.cos(a) * 3, k * 9, Math.sin(a) * 3) + 0.22 * n3(Math.cos(a) * 12, k * 44, Math.sin(a) * 12), gold = smooth(-0.1, 0.5, n3(Math.cos(a) * 2 + 4, k * 4, Math.sin(a) * 2)); C.push(lerp(0.21, 0.36, gold) * s, lerp(0.066, 0.135, gold) * s, lerp(0.022, 0.034, gold) * s); if (j < M && i < N) { const q = j * (N + 1) + i; I.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return paint(g, C);
}
/** Where it has been sawn through: rind, fat, meat, and the bone in the middle */
function cut(k, up) {
  const N = 40, M = 12, P = [], C = [], I = [], p = new V(), m = new V(); for (let i = 0; i < N; i++) m.add(at(k, (i / N) * TAU, p)); m.divideScalar(N); const bone = up ? 0.42 : 0.24;
  for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const r = 1 - j / M, a = (i / N) * TAU; at(k, a, p).lerp(m, 1 - r); const swell = 0.006 * (1 - r * r) * (up ? 1 : -1); P.push(p.x, p.y + swell, p.z); const f = n3(p.x * 210, p.z * 210, 1) * 0.5 + n3(p.x * 520, p.z * 520, 3) * 0.3, edge = r + 0.03 * n3(Math.cos(a) * 4, 0, Math.sin(a) * 4), c = edge > 0.95 ? [0.15, 0.055, 0.02] : edge > 0.80 - 0.10 * Math.sin(a + 1) ? [0.62, 0.46, 0.29] : r < bone ? (r < bone * 0.55 ? [0.36, 0.17, 0.09] : [0.70, 0.62, 0.47]) : [0.37 + f * 0.1, 0.085 + f * 0.04, 0.06 + f * 0.03]; C.push(...c); if (j < M && i < N) { const q = j * (N + 1) + i; I.push(...(up ? [q, q + 1, q + N + 1, q + 1, q + N + 2, q + N + 1] : [q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2]).reverse()); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return paint(g, C);
}
const tube = (pts, r, closed) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), closed ? 40 : 24, r, 6, closed);
let kit = null;
function parts() {
  if (kit) return kit; const p = new V(), ring = (k, tilt = 0) => tube(Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * TAU; at(clamp(k + tilt * Math.sin(a)), a, p); return p.clone().multiply(new V(1.035, 1, 1.035)); }), 0.0019, true), loop = []; for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI; loop.push(new V(Math.cos(a) * 0.016 + 0.007, TALL * 0.32 + Math.sin(a) * 0.105, Math.sin(a * 2) * 0.003)); } loop[0].x = 0.036; loop[16].x = -0.022;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, envMapIntensity: 0.8 }), meat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, envMapIntensity: 0.6 }), cord = new THREE.MeshStandardMaterial({ color: 0xb59a6a, roughness: 0.95 });
  return (kit = [[rind(), m], [cut(0, false), meat], [cut(1, true), meat], [ring(0.82), cord], [ring(0.42, 0.05), cord], [ring(0.22, -0.04), cord], [tube(loop, 0.0019, false), cord]]);
}
/** A hook goes through the loop at this height above its middle */
export const HOOK = TALL * 0.32 + 0.103;
export function makeHock() { const g = new THREE.Group(); for (const [q, m] of parts()) { const o = new THREE.Mesh(q, m); o.castShadow = true; o.receiveShadow = true; o.userData.noWall = true; g.add(o); } return g; }
