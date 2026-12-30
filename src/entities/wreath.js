import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lerp, rng, TAU } from '../core/util.js';

// A wreath of sea pinks, wound from their own stems. It lies round her ears, on the fur of her head.

const V = THREE.Vector3, HEAD = new V(0, 0.435, 0.255), PINK = [0xe08fb4, 0xd878a4, 0xeaa6c4, 0xf0bdd3], GREEN = [0x4f6f30, 0x6d8c42, 0x3f5b28];
const paint = (g, c, k = 1) => { const q = new THREE.Color(c).multiplyScalar(k), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = q.r; a[i + 1] = q.g; a[i + 2] = q.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };

/** `at(a)`: where it goes at this angle, 0 is forward. */
function wind(at, env) {
  const R = rng(19), parts = [], P = (a) => at(a), out = (a) => new V(Math.sin(a), 0, Math.cos(a));
  // Three stems wound round each other
  for (let k = 0; k < 3; k++) parts.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 60 }, (_, i) => { const a = (i / 60) * TAU, t = a * 9 + (k * TAU) / 3; return P(a).addScaledVector(out(a), 0.0022 * Math.cos(t)).add(new V(0, 0.0022 * Math.sin(t), 0)); }), true), 120, 0.0013, 5, true), GREEN[k]));
  // Thin leaves that stick out of it
  for (let i = 0; i < 70; i++) { const a = R() * TAU, g = new THREE.ConeGeometry(0.0011, R.range(0.012, 0.022), 3, 1, true); g.translate(0, 0.008, 0); g.rotateX(R.range(0.5, 1.5)); g.rotateY(a + R.range(-1.3, 1.3)); const p = P(a); g.translate(p.x, p.y, p.z); parts.push(paint(g, R.pick(GREEN), R.range(0.8, 1.4))); }
  // The flowers: a head is a ball of many small ones
  for (let i = 0; i < 17; i++) { const a = ((i + R.range(-0.25, 0.25)) / 17) * TAU, s = R.range(0.0062, 0.0088), p = P(a).addScaledVector(out(a), R.range(0.001, 0.005)).add(new V(0, R.range(0.002, 0.006), 0)), c = R.pick(PINK); for (let j = 0; j < 22; j++) { const y = 1 - (j / 21) * 1.35, r = Math.sqrt(Math.max(0, 1 - y * y)), b = j * 2.4, g = new THREE.IcosahedronGeometry(s * 0.36, 0); g.scale(1, 0.7, 1); g.translate(p.x + Math.cos(b) * r * s, p.y + y * s * 0.8, p.z + Math.sin(b) * r * s); parts.push(paint(g, c, lerp(0.72, 1.12, (y + 0.35) / 1.35) * R.range(0.9, 1.1))); } }
  for (const g of parts) g.deleteAttribute('uv'); const geo = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))); geo.computeVertexNormals();
  const o = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, envMap: env || null, envMapIntensity: 0.7 })); o.castShadow = o.receiveShadow = true; const g = new THREE.Group(); g.add(o); return g;
}
/** By itself, for finding it. */
export const wreath = (env) => wind((a) => new V(Math.sin(a) * 0.052, 0.004, Math.cos(a) * 0.050), env);
/** The same on a cat: it follows the shape of her head, lower at the back than in front of her ears. For the list of clothes in core/outfit.js */
export function makeWreath(model, env) {
  const F = model.real.field, g = wind((a) => { const s = Math.sin(a), c = Math.cos(a), y = 0.072 + 0.004 * c; let r = 0.012; while (r < 0.09 && F(HEAD.x + s * r, HEAD.y + y, HEAD.z + 0.002 + c * r) < 0) r += 0.0015; r = Math.max(r, 0.030) + 0.0015; return new V(s * r, y, 0.002 + c * r); }, env); return { parts: [[model.bones.head, g]] };
}
