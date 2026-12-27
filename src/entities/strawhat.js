import * as THREE from 'three';
import { hatGeo, strawMat } from './islander.js';

/** The shape: a wide straw hat, only small. The crown is tall enough to sit on fur. */
const shape = () => hatGeo({ brim: 0.196, crown: 0.108, r: 0.099, dip: 0.012 });
/** The hat by itself, about 15 cm wide, plaited, with a strip of blue cloth round it. */
export function strawHat(env) {
  const g = new THREE.Group(), add = (q, m) => { const o = new THREE.Mesh(q, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; }, mat = strawMat(env, 0xf0d6a0); mat.map = mat.map.clone(); mat.map.repeat.set(0.5, 0.42); mat.bumpMap = mat.map; add(shape(), mat); /* wider strips than on a big hat: it is the same straw */
  const cloth = new THREE.MeshStandardMaterial({ color: 0x2f6c8a, roughness: 0.95, side: THREE.DoubleSide, envMap: env || null, envMapIntensity: 0.35 }), b = new THREE.CylinderGeometry(0.1015, 0.1045, 0.026, 48, 1, true); b.translate(0, 0.02, 0); add(b, cloth); for (const [a, l, t] of [[0.10, 0.062, 0.35], [-0.16, 0.05, -0.3]]) { const e = new THREE.PlaneGeometry(0.02, l, 1, 6), P = e.attributes.position; for (let i = 0; i < P.count; i++) { const v = 0.5 - P.getY(i) / l; P.setXYZ(i, P.getX(i) * (1 - v * 0.2) + v * t * 0.03, 0.014 - v * 0.006 - 0.012 * v * v, -0.106 - v * l * 0.92); } e.computeVertexNormals(); const m = add(e, cloth); m.rotation.y = a; }
  g.scale.setScalar(0.385); return g;
}
/** The same hat on a cat, a little to the back, between the ears. For the list of clothes in core/outfit.js. */
export function makeStraw(model, env) {
  const g = strawHat(env), big = model.real?.L.snow > 0.006; g.scale.multiplyScalar(big ? 1.1 : 1); g.position.set(0, big ? 0.083 : 0.077, 0.002); g.rotation.set(-0.2, 0, 0.06); return { parts: [[model.bones.head, g]] };
}
