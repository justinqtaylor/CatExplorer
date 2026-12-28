import * as THREE from 'three';
import { GLASS } from './toys.js';

// Whatever is only met far out on the island is made here, still behind the loading screen, and the first picture shows it to the graphics card once. A material that it does not know yet costs it a tenth of a second or more,
// and at a gallop that is seen: everything stands still for a moment just when the first leaf tree comes into view.

/** Called once, when all the toys are there. */
export function ahead(level) {
  for (const t of level.toys) t.ahead?.();
  // Of what comes and goes, only a speck of its material: it is never seen, the first picture shows everything that is in the scene, see #whole() in index.js
  const g = new THREE.PlaneGeometry(0.01, 0.01), all = new THREE.Group(), speck = (m, o = new THREE.Mesh(g, m)) => { o.castShadow = o.receiveShadow = true; o.userData.noWall = true; all.add(o); return o; }; g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(12).fill(1), 3)); all.visible = false;
  speck(GLASS[0].mat); // sea glass
  speck(null, new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), 1)); // the yellow butterflies of open/company.js
  level.scene.add(all); level.later(1, () => all.removeFromParent());
}
