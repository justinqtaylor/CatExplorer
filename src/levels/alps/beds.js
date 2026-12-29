import * as THREE from 'three';
import { Kit } from '../../world/kit.js';
import { detail } from '../../world/materials.js';
import { scatter } from '../../world/plants.js';
import { rng, smooth, TAU } from '../../core/util.js';
import { blanket, hollow, Naps, strew } from '../naps.js';
import { HUT } from './hut.js';
import { CRECHE } from './grotto.js';
import { PLACES, ROOFS } from './layout.js';

// The comfortable places on the mountain, see naps.js. Three of them have been here for a long time and have toys of their own: the lap, the round bed by the stove and the hollow tree.

const V = THREE.Vector3;
export function alpsNaps(level) {
  const { M, scene, physics, hut, friend, urs, terrain } = level, yaw = PLACES.hut.yaw, fl = HUT.floor, S = HUT.stove, B = HUT.bench, K = HUT.bunk, P = HUT.pile, tree = level.wood.hollow;
  const put = (geo, mat, at, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.copy(at); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  const woven = (color) => detail(new THREE.MeshStandardMaterial({ color, roughness: 1, side: THREE.DoubleSide }), { tex: M.weaveMaps.map, scale: 1.4, amount: 0.3, relief: 2 });
  const blade = new THREE.PlaneGeometry(0.011, 0.36, 1, 2); blade.attributes.position.setZ(2, 0.02); blade.attributes.position.setZ(3, 0.02); const dry = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9 }), HAY = [0xd8bd76, 0xc2a052, 0xe6d39a, 0xa88a45];
  const spots = [
    { id: 'lap', name: 'The lap by the stove', hint: 'In the hut. He needs a little time first', own: true, behind: 'hut', at: () => (urs.on ? urs.pos : hut.world(HUT.seat.x, fl + 0.55, HUT.seat.z)) },
    { id: 'round', name: 'The round white bed', hint: 'In the hut, on the floor by the stove', own: true, behind: 'hut', at: friend.at },
    { id: 'tree', name: 'The hollow tree', hint: 'In the old wood, south-west of the hut. A squirrel lives over the door', own: true, at: tree.at, inside: (p) => p.host === tree && tree.t > 1.5 },
    { id: 'fleece', name: 'The sheepskin on the bench', hint: 'In the hut, on the bench along the stove. It is always warm', behind: 'hut', at: hut.world(-2.42, B.y + 0.035, S.z1 + B.d / 2), yaw: yaw + 0.7, ask: 'Curl up on the sheepskin' },
    { id: 'bunk', name: 'His bed', hint: 'In the hut, in the corner under the shelf', behind: 'hut', at: hut.world(2.05, K.y + 0.075, -1.93), yaw: yaw - 0.6, ask: 'Curl up on the quilt' },
  ];

  // On top of the firewood, over the snow that has blown in there: an old blanket that he takes along when he sits outside
  { const x = (P.x0 + P.x1) / 2 - 0.08, z = -1.75; put(blanket(0.86, 0.98, 14, { high: 0.15 }), woven(0x7d3b35), hut.world(x, P.y + SNOW, z), yaw + 0.08); spots.push({ id: 'pile', name: 'The top of the wood pile', hint: 'Beside the hut, under the edge of the roof', at: hut.world(x, P.y + SNOW + 0.02, z), yaw: yaw + 1.1, up: 1.7, ask: 'Curl up on the wood pile' }); }

  // The laundry is frozen stiff, but the basket for it is lined with something dry
  { const W = PLACES.washing, a = W.yaw, x = W.x + Math.cos(a) * 0.95 + Math.sin(a) * 1.15, z = W.z - Math.sin(a) * 0.95 + Math.cos(a) * 1.15, y = terrain.heightAt(x, z) - 0.05, k = new Kit(physics, { x, y, z, yaw: a + 0.4 }), oval = (pts) => new THREE.LatheGeometry(pts.map((q) => new THREE.Vector2(...q)), 40).scale(1.22, 1, 0.92);
    k.add(M.wicker, oval([[0, 0.02], [0.33, 0], [0.385, 0.2], [0.41, 0.215], [0.385, 0.235], [0.365, 0.2], [0.32, 0.04], [0, 0.04]]), 0, 0, 0); for (const s of [-1, 1]) k.add(M.wicker, new THREE.TorusGeometry(0.075, 0.014, 8, 20, Math.PI), s * 0.475, 0.21, 0, 0, Math.PI / 2, 0); k.solid(0.72, 0.54, 0, 0, 0.12, -0.1, 0, 'nocam'); k.finish(scene);
    const cloth = put(hollow(0.36, 0.17, 12, 0.22), woven(0xb9b2a2), k.world(0, 0.045, 0), a + 0.4); cloth.scale.set(1.18, 1, 0.9); const fold = put(blanket(0.5, 0.34, 6, { high: 0.1, drop: (u, v) => 0.15 * smooth(0.05, 0.17, v) + 0.05 * smooth(-0.05, -0.17, v) }), woven(0x4d6076), k.world(0.13, 0.232, 0.29), a + 0.45);
    spots.push({ id: 'basket', name: 'The laundry basket', hint: 'Beside the hut, next to the frozen washing', at: k.world(0, 0.105, 0), yaw: a + 0.9, ask: 'Curl up in the basket' }); }

  // Hay in the shelter at the foot of the Tooth, for whoever is caught by the weather up there
  { const T = PLACES.shelter, y = terrain.heightAt(T.x, T.z), c = Math.cos(T.yaw), s = Math.sin(T.yaw), at = (u, h, v) => new V(T.x + u * c + v * s, y + h, T.z - u * s + v * c), hay = put(hollow(0.6, 0.24, 5, 0.12), M.hayIn || M.hay, at(-0.25, 0.09, -0.2), T.yaw); strew(hay, 0.6, 260, blade, dry, HAY, 41, { up: 0.006 });
    spots.push({ id: 'shelter', name: 'The hay in the shelter', hint: 'North-east of the hut, in the small wooden shelter with the lamp, at the foot of the Tooth', at: at(-0.25, 0.09 + 0.072, -0.2), yaw: T.yaw + 0.4, soft: 'straw', ask: 'Curl up in the hay' }); }

  // Under the flat rock south of the lake the grass has stayed dry all winter, and something with hooves has slept there before
  { const c = ROOFS[3], x = c.x + 0.80, z = c.z + 0.24, y = physics.ground(x, z, terrain.heightAt(x, z) + 0.5).y, grass = put(hollow(0.62, 0.2, 15, 0.16), detail(new THREE.MeshStandardMaterial({ color: 0x8a744a, roughness: 1 }), { scale: 4, amount: 0.6, relief: 5 }), new V(x, y + 0.03, z), c.ry); strew(grass, 0.62, 420, blade, dry, [0xa8904f, 0x8d7a45, 0xc2ab6c, 0x77683c], 43, { from: 0.35, size: [0.35, 0.8], up: 0 });
    spots.push({ id: 'rock', name: 'The grass under the flat rock', hint: 'South-east of the hut, on the way to the lake: a flat rock that lies on three others', at: new V(x, y + 0.085, z), yaw: 0.45, soft: 'straw', ask: 'Curl up in the dry grass', view: { yaw: 0.85, pitch: 0.17, dist: 2.6, dip: 0, look: new V(x, y + 0.36, z) } }); /* the stone above her leaves no room for a camera, so it looks in from outside, with the hut behind her */ }

  // Down with the penguins, beside the corner of the little ones: pebbles all round, and down in the middle
  { const x = CRECHE.x - 1.9, z = CRECHE.z - 1.5, y = physics.ground(x, z, CAVE + 1.2).y, down = put(hollow(0.5, 0.17, 18, 0.14), detail(new THREE.MeshStandardMaterial({ color: 0xe4e6ea, roughness: 1 }), { scale: 3, amount: 0.35, relief: 4 }), new V(x, y - 0.02, z)), plume = new THREE.PlaneGeometry(0.018, 0.075, 2, 3); { const p = plume.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -((p.getX(i) / 0.009) ** 2) * 0.003 + (p.getY(i) / 0.0375) ** 2 * 0.008); plume.computeVertexNormals(); }
    strew(down, 0.5, 520, plume, dry, [0xffffff, 0xe3e6ec, 0xbfc6d2, 0xfffdf5], 45, { from: 0.1, lie: [1.0, 2.1], size: [0.7, 1.4], up: 0.004 }); const R = rng(46), stones = []; for (let i = 0; i < 46; i++) { const a = (i / 46) * TAU + R.range(-0.05, 0.05), r = 0.52 + R.range(-0.035, 0.05); stones.push({ x: x + Math.cos(a) * r, y: y + 0.012, z: z + Math.sin(a) * r, s: R.range(0.7, 1.35), ry: R() * TAU, rx: R.range(-0.3, 0.3), color: R.pick([0x5d6672, 0x7b8490, 0x474e59, 0x98a0a8]) }); } scene.add(scatter(new THREE.SphereGeometry(0.042, 12, 9).scale(1.15, 0.62, 0.9), new THREE.MeshStandardMaterial({ roughness: 0.55 }), stones));
    spots.push({ id: 'nest', name: 'The nest of down', hint: 'With the penguins, near the corner where the little ones are', behind: 'cave', secret: 'Somewhere that only shows from one side', at: new V(x, y + 0.032, z), yaw: 2.4, soft: 'none', ask: 'Curl up in the down' }); }

  for (const s of spots) s.yaw ??= 0; return new Naps(level, spots, { about: 'It is cold up here, and that is what makes a warm place warm. There are ten good ones on this mountain. Lie down in each of them until you purr.' });
}
/** How deep the snow is on the wood pile. */
const SNOW = 0.115;
/** Roughly the floor of the penguins' hall. */
const CAVE = 125.4;
export const ALPS_NAPS = 10;
