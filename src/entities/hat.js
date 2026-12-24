import * as THREE from 'three';
import { rng } from '../core/util.js';

/** A small red Santa hat, a little crooked, between the ears. */
export function wearHat(model, env) {
  if (model.hat) return; const g = (model.hat = new THREE.Group()), red = new THREE.MeshStandardMaterial({ color: 0xb0121f, roughness: 0.92, envMap: env || null, envMapIntensity: 0.35 }), white = new THREE.MeshStandardMaterial({ color: 0xf6f2ea, roughness: 1, envMap: env || null, envMapIntensity: 0.4 }), R = rng(4);
  // Felt: a cone that folds over to one side under the weight of its bobble
  const N = 26, M = 22, c = new THREE.CatmullRomCurve3([[0, -0.006, 0], [0.001, 0.02, -0.003], [0.009, 0.045, -0.009], [0.03, 0.061, -0.017], [0.052, 0.052, -0.026], [0.063, 0.032, -0.03]].map((p) => new THREE.Vector3(...p))), felt = new THREE.TubeGeometry(c, N, 1, M), p = felt.attributes.position, o = new THREE.Vector3();
  for (let i = 0; i <= N; i++) { const u = i / N, r = (0.0375 * (1 - u) ** 0.72 + 0.0075) * (1 + 0.05 * Math.sin(i * 1.9) * u); c.getPointAt(u, o); for (let j = 0; j <= M; j++) { const k = i * (M + 1) + j; p.setXYZ(k, o.x + (p.getX(k) - o.x) * r, o.y + (p.getY(k) - o.y) * r, o.z + (p.getZ(k) - o.z) * r); } } felt.computeVertexNormals();
  const fluff = (geo, h) => { const a = geo.attributes.position, n = geo.attributes.normal, seen = new Map(); for (let i = 0; i < a.count; i++) { const key = [a.getX(i), a.getY(i), a.getZ(i)].map((q) => q.toFixed(4)).join(), k = seen.get(key) ?? R() * h; seen.set(key, k); a.setXYZ(i, a.getX(i) + n.getX(i) * k, a.getY(i) + n.getY(i) * k, a.getZ(i) + n.getZ(i) * k); } geo.computeVertexNormals(); return geo; };
  const add = (geo, m, x, y, z) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; g.add(q); }; add(felt, red, 0, 0, 0); add(fluff(new THREE.TorusGeometry(0.0375, 0.0105, 12, 46).rotateX(Math.PI / 2), 0.0035), white, 0, 0, 0); add(fluff(new THREE.SphereGeometry(0.0145, 20, 14), 0.0035), white, 0.0655, 0.024, -0.031);
  const big = model.real?.L.snow > 0.006; g.scale.setScalar(big ? 1.14 : 1.04); g.position.set(0.004, big ? 0.09 : 0.083, 0.004); g.rotation.set(-0.16, 0, -0.1); model.bones.head.add(g);
}
