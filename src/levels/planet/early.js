import * as THREE from 'three';
import { waterMaterial, groundMaterial } from './ground.js';
import { cushionMaterial, leafMaterial } from './leaves.js';
import { bedMaterial, rockMaterial, shapeMaterial } from './stone.js';
import { plantMaterial } from './meadow.js';
import { fluffMaterial, greenMaterial } from './seedlook.js';
import { dress, eyeMaterial, gardenMaterial, lidMaterial } from './coat.js';

// To translate all shaders takes the graphics driver several seconds, but it does that beside the page. So it gets them at the very beginning, long before there is anything to draw: one small triangle for each kind of material.
// The real things find their shaders ready. That only works if a stand-in is the same kind of mesh as the real one (plain, many at once, with bones) and throws a shadow if that does. If one is missing here nothing breaks, it only takes longer.

export function standIns(fine) {
  const g = new THREE.BufferGeometry(), all = new THREE.Group(), one = [1, 1, 1], look = { ink: one, pale: one, moss: one }; for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(new Float32Array(3 * n), n));
  const put = (m, cast) => { m.castShadow = cast; m.receiveShadow = true; all.add(m); }, plain = (m, cast = true) => put(new THREE.Mesh(g, m), cast), many = (m) => put(new THREE.InstancedMesh(g, m, 1), true), bones = (m, cast = true) => put(new THREE.SkinnedMesh(g, m), cast);
  const wear = dress({ col: new THREE.Texture(), nor: new THREE.Texture() }, look); plain(groundMaterial()); many(shapeMaterial({ a: one, b: one, l: 0 })); plain(plantMaterial({}), false); many(bedMaterial(0)); many(rockMaterial(0)); if (fine) bones(wear.hair, false); many(cushionMaterial()); many(leafMaterial('sunleaf')); bones(wear.skin); const cat = { at: { value: null }, way: { value: null } }; many(greenMaterial(one, cat)); put(new THREE.InstancedMesh(g, greenMaterial(one, cat, true), 1), false); many(fluffMaterial(one, cat)); plain(waterMaterial({}), false); bones(wear.long); bones(gardenMaterial()); plain(eyeMaterial(), false); plain(lidMaterial(look), false); return all;
}
