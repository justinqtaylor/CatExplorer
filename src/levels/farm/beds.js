import * as THREE from 'three';
import { Kit, boxGeo } from '../../world/kit.js';
import { detail } from '../../world/materials.js';
import { scatter } from '../../world/plants.js';
import { lerp, rng, smooth, TAU } from '../../core/util.js';
import { blanket, hollow, Naps } from '../naps.js';
import { HOUSE } from './cottage.js';
import { TOWER } from './tower.js';
import { PLACES, YARD_Y } from './layout.js';

// The comfortable places of the farm, see naps.js. Four of them have been here for a long time and have toys of their own: her lap, the red cushion, the box and the round bed.

const V = THREE.Vector3;
/** Straws, or whatever grows on it, all over a ring made with hollow(). */
function strew(mesh, r, h, n, geo, mat, cols, seed, { from = 0.25, lie = [0.7, 2.2], size = [0.5, 1], up = 0.012 } = {}) {
  const R = rng(seed), p = mesh.geometry.attributes.position, list = [], top = (x, z) => { let y = 0, bd = 9; for (let i = 0; i < p.count; i += 2) { const d = (p.getX(i) - x) ** 2 + (p.getZ(i) - z) ** 2; if (d < bd) { bd = d; y = p.getY(i); } } return y; };
  for (let i = 0; i < n; i++) { const q = lerp(from, 1.02, Math.sqrt(R())), a = R() * TAU, x = Math.cos(a) * q * r, z = Math.sin(a) * q * r; list.push({ x, z, y: top(x, z) + up, s: R.range(...size), rx: R.range(...lie), ry: R() * TAU, rz: R.range(-0.6, 0.6), color: R.pick(cols) }); } const m = scatter(geo, mat, list, { cast: false }); mesh.add(m); return m;
}

export function farmNaps(level) {
  const { M, scene, physics, cottage, barn, tower, friend } = level, K = HOUSE, get = (id) => level.toys.find((t) => t.id === id), fl = K.floor, lap = get('lap'), box = get('box'), H = (x, z) => level.heightAt(x, z);
  const put = (geo, mat, at, yaw = 0) => { const m = new THREE.Mesh(geo, mat); m.position.copy(at); m.rotation.y = yaw; m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  const straw = new THREE.PlaneGeometry(0.011, 0.36, 1, 2); straw.attributes.position.setZ(2, 0.02); straw.attributes.position.setZ(3, 0.02); const HAY = [0xe6c878, 0xd1ac55, 0xf0dca0, 0xb99243], strawM = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9 }), dim = strawM.clone(); dim.envMap = M.hayIn.envMap; dim.envMapIntensity = 0.6;
  const spots = [
    { id: 'lap', name: 'The lap by the fire', hint: 'In the cottage, by the fire', own: true, behind: 'house', at: () => (lap.on ? lap.pos : cottage.world(K.chair.x, fl + 0.55, K.chair.z)) },
    { id: 'cush', name: 'The red cushion', hint: 'On the bench by the front door of the cottage', own: true, at: get('nap').pos },
    { id: 'box', name: 'The cardboard box', hint: 'In the middle of the yard', own: true, at: new V(box.x, box.y, box.z), inside: (p) => p.grounded && !p.host && Math.hypot(p.pos.x - box.x, p.pos.z - box.z) < 0.36 && p.pos.y < box.y + 0.2 && p.speed < 0.3 },
    { id: 'round', name: 'The round white bed', hint: 'Out in the sun, in front of the cottage', own: true, at: friend.at },
    { id: 'quilt', name: 'The bed with the patchwork quilt', hint: 'In the cottage, under the loft', behind: 'house', at: cottage.world(4.55, fl + 0.545, -1.0), yaw: cottage.yaw + 0.5, ask: 'Curl up on the quilt' },
    { id: 'settle', name: 'The long seat', hint: 'In the cottage, below the shelf with the crockery', behind: 'house', at: cottage.world(-0.86, fl + 0.505, -K.iz + 0.27), yaw: cottage.yaw + 1.25, ask: 'Curl up on the long seat' },
  ];

  // Up in the barn, where somebody has slept before
  { const at = barn.world(-5.15, 3.03, 1.35), r = 0.74, h = 0.23, m = put(hollow(r, h, 4), M.hayIn, at); strew(m, r, h, 360, straw, dim, HAY, 11, { lie: [1.15, 1.95] }); spots.push({ id: 'loft', name: 'The nest in the hay loft', hint: 'In the barn, up on the loft', at: at.clone().setY(at.y + h * 0.27), yaw: barn.yaw + 1.2, soft: 'straw', ask: 'Curl up in the hay' }); }

  // The top of a haystack: the hay itself, and a view over half the farm
  { const s = get('hay').heaps[1]; spots.push({ id: 'stack', name: 'The top of a haystack', hint: 'In the hay field to the west, high up', at: new V(s.x, s.y + s.h - 0.05, s.z), yaw: 1.9, soft: 'straw', reach: 1.2, ask: 'Curl up on the hay' }); }

  // A wheelbarrow with hay in it, and a blanket over the hay, beside the milk churns
  { const [bx, bz] = [3.75, 6.35], a = barn.world(bx, 0, bz), y = H(a.x, a.z), yaw = barn.yaw + 0.5, k = new Kit(physics, { x: a.x, y, z: a.z, yaw, woodUv: 1 }), w = 0.62, l = 0.86, y0 = 0.3, wall = 0.2;
    k.box(M.wood, w, 0.03, l, 0, y0, 0, { solid: false }); for (const s of [-1, 1]) { k.add(M.wood, boxGeo(0.025, wall + 0.03, l + 0.06, 1, true), s * (w / 2 + 0.04), y0 + wall / 2, 0, 0, 0, -s * 0.36); k.beam(M.wood, [s * 0.2, y0 - 0.05, -0.62], [s * 0.3, y0 + 0.12, 1.12], 0.045); k.beam(M.wood, [s * 0.28, y0, 0.34], [s * 0.31, 0, 0.42], 0.05); } k.add(M.wood, boxGeo(w + 0.05, wall + 0.05, 0.025, 1, true), 0, y0 + wall / 2, -l / 2 - 0.05, -0.42, 0, 0); k.add(M.wood, boxGeo(w + 0.02, wall * 0.7, 0.025, 1, true), 0, y0 + wall * 0.35, l / 2 + 0.01, 0.12, 0, 0);
    k.add(M.wood, new THREE.TorusGeometry(0.19, 0.028, 8, 30), 0, 0.215, -0.68, 0, Math.PI / 2); for (let i = 0; i < 5; i++) { const q = (i / 5) * Math.PI; k.beam(M.wood, [0, 0.215 + Math.sin(q) * 0.18, -0.68 + Math.cos(q) * 0.18], [0, 0.215 - Math.sin(q) * 0.18, -0.68 - Math.cos(q) * 0.18], 0.026); } k.beam(M.metal, [-0.22, 0.215, -0.68], [0.22, 0.215, -0.68], 0.022); k.solid(w + 0.1, l + 0.1, 0, 0, y0 + 0.13, 0, 0, 'nocam'); k.finish(scene);
    const c = k.world(0, y0 + 0.03, 0), hay = put(hollow(0.44, 0.15, 9, 0.1), M.hay, c, yaw); hay.scale.set(0.76, 1, 1.05); strew(hay, 0.44, 0.15, 110, straw, strawM, HAY, 5, { from: 0.72, lie: [1.2, 1.9], size: [0.4, 0.7] }); const wool = detail(new THREE.MeshStandardMaterial({ color: 0x6f7f8c, roughness: 1, side: THREE.DoubleSide }), { tex: M.weaveMaps.map, scale: 1.4, amount: 0.3, relief: 2 }); const hang = (x, z) => smooth(0.33, 0.52, Math.abs(x)) * 0.1; put(blanket(0.98, 0.66, 8, { high: 0.09, drop: hang }), wool, k.world(0.02, y0 + 0.185, 0.05), yaw + 0.1);
    spots.push({ id: 'barrow', name: 'The wheelbarrow', hint: 'Outside the barn, beside the milk churns', at: k.world(0, y0 + 0.2, 0.04), yaw: yaw + 0.3, ask: 'Curl up in the wheelbarrow' }); }

  // Moss between the roots of the fairy tree, with the ribbons above it
  const moss = detail(new THREE.MeshStandardMaterial({ color: 0x3f5a1e, roughness: 1 }), { scale: 4, amount: 0.7, relief: 6 }), blade = new THREE.PlaneGeometry(0.007, 0.09, 1, 2).translate(0, 0.035, 0), green = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.95 }), GREEN = [0x4d6d25, 0x5f8230, 0x3c571d, 0x7d9440];
  { const f = PLACES.fairyTree, a = 2.55, x = f.x + Math.sin(a) * 1.25, z = f.z + Math.cos(a) * 1.25, at = new V(x, H(x, z) - 0.03, z), m = put(hollow(0.6, 0.19, 6), moss, at); strew(m, 0.6, 0.19, 520, blade, green, GREEN, 21, { from: 0.35, lie: [-0.5, 0.5], size: [0.5, 1.1], up: 0 }); spots.push({ id: 'moss', name: 'The moss under the fairy tree', hint: 'Under the tree with the ribbons, north-east of the cottage', at: at.clone().setY(at.y + 0.055), yaw: a, soft: 'none', steep: 0.5, ask: 'Curl up in the moss' }); }

  // Sea pinks at the edge of the cliff: they grow in cushions, as if they were meant for it
  { const x = PLACES.puffins.x + 4.4, z = PLACES.puffins.z + 10.5, at = new V(x, H(x, z) - 0.03, z), m = put(hollow(0.72, 0.24, 8), moss, at), head = new THREE.IcosahedronGeometry(0.02, 1).scale(1, 0.75, 1).translate(0, 0.105, 0), stalk = new THREE.CylinderGeometry(0.0022, 0.0022, 0.1, 4).translate(0, 0.05, 0), pink = new THREE.MeshStandardMaterial({ roughness: 0.9 }), R = { from: 0.62, lie: [-0.3, 0.3], size: [0.7, 1.25], up: 0 };
    strew(m, 0.72, 0.24, 620, blade, green, GREEN, 31, { from: 0.35, lie: [-0.5, 0.5], size: [0.5, 1.1], up: 0 }); strew(m, 0.72, 0.24, 120, stalk, green, [0x7d8a3c], 33, R); strew(m, 0.72, 0.24, 120, head, pink, [0xe58fb4, 0xf0a8c6, 0xd9779f, 0xf6c3d7], 33, R);
    spots.push({ id: 'pinks', name: 'The sea pinks on the cliff', hint: 'On the cliff by the sea, a few steps from the puffins', at: at.clone().setY(at.y + 0.07), yaw: -Math.PI / 2 - 0.2, soft: 'none', ask: 'Curl up among the flowers' }); }

  // An old blanket on the floor of the top room, where the sun comes in
  { const a = 0.18, r = 1.55, at = tower.world(Math.cos(a) * r, TOWER.floor + 0.004, Math.sin(a) * r), m = blanket(1.12, 1.0, 12, { high: 0.2 }); put(m, M.sleeve, at, 0.6); put(blanket(0.5, 0.36, 3, { high: 0.13 }), M.sleeve, tower.world(Math.cos(a + 0.2) * (r + 0.42), TOWER.floor + 0.02, Math.sin(a + 0.2) * (r + 0.42)), 1.7); spots.push({ id: 'tower', name: 'The blanket in the tower', hint: 'At the very top of the stair in the round tower', behind: 'tower', at: at.clone().setY(at.y + 0.03), yaw: Math.PI + 0.9, ask: 'Curl up on the blanket' }); }

  for (const s of spots) s.yaw ??= 0; return new Naps(level, spots, { about: 'There are twelve good places to sleep on this farm, some soft, some warm, and one that is only just big enough. Lie down in each of them until you purr.' });
}
export const FARM_NAPS = 12;
