import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { roofUnder } from './hut.js';

// Urs's whistle from his years with the railway. It hangs on a nail under the roof of the hut, and only the lizard walks around up there, see levels/climb.js. Nothing in the game says that it is there. Urs knows it again, see `whistle` in lines.js.

const X = -0.8, Z = 1.2;
/** The whistle itself: round where the pea is, a flat mouthpiece, and a ring with a bit of red cord. It hangs from y = 0 */
function make() {
  const g = new THREE.Group(), brass = new THREE.MeshStandardMaterial({ color: 0xc99a3e, roughness: 0.28, metalness: 0.9 }), cord = new THREE.MeshStandardMaterial({ color: 0xa32a24, roughness: 0.9 });
  const parts = [new THREE.CylinderGeometry(0.02, 0.02, 0.026, 20).rotateX(Math.PI / 2).translate(0, -0.075, 0), new THREE.BoxGeometry(0.045, 0.017, 0.022).translate(0.03, -0.0635, 0), new THREE.TorusGeometry(0.009, 0.0022, 6, 14).translate(-0.006, -0.048, 0)].map((q) => q.toNonIndexed()); parts.forEach((q) => q.deleteAttribute('uv'));
  const loop = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0.011, -0.018, 0], [0, -0.042, 0], [-0.013, -0.018, 0]].map((q) => new THREE.Vector3(...q)), true), 18, 0.0021, 5); g.add(new THREE.Mesh(mergeGeometries(parts), brass), new THREE.Mesh(loop, cord)); g.traverse((o) => { o.castShadow = o.isMesh; }); return g;
}
export function whistle(level) {
  const G = level.game, at = level.hut.world(X, roofUnder(Z) - 0.02, Z); return {
    id: 'whistle', at: at.toArray(), make, label: 'Take the whistle', gone: () => G.pockets.has('whistle'),
    got: (p) => G.found({ icon: 'whistle', title: 'You found a whistle!', text: 'It was hanging on a nail right under the roof. Somebody has polished it many times.', then: () => { G.keep('whistle'); G.treat(3, 'A brass whistle', p.pos); } }),
  };
}
