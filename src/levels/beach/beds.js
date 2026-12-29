import * as THREE from 'three';
import { detail } from '../../world/materials.js';
import { rng, smooth, TAU } from '../../core/util.js';
import { blanket, drape, fringe, hollow, Naps, strew, thatch } from '../naps.js';
import { Suitcase } from './airport.js';
import { Nap as Towel } from './diverstoys.js';
import { Chest, Sill } from './indoors.js';
import { WarmLid } from './power.js';
import { site } from './sites.js';
import { Place } from './storetoys.js';
import { Hammock } from './toys.js';
import { SeaLap } from './willytoys.js';
import { TownKit } from './town/parts.js';
import { POOL } from './town/pool.js';

// The comfortable places on the island, see naps.js. Eight of them have been here for a long time and have toys of their own: they only count what she does there.

const V = THREE.Vector3, PI = Math.PI;
export const BEACH_NAPS = 16;
/** In the armchair of the school: where she lies, and which way round she fits between the arms. */
const ARM = { x: 11.17, z: -0.76, yaw: 0 };
/** Pictures of a net: thin twine with a knot at every corner. Two meshes of it, once with nothing between the lines and once lying on more of the same. */
function netting() {
  const pic = (base) => {
    const c = document.createElement('canvas'), n = 128, g = c.getContext('2d'); c.width = c.height = n; if (base) { g.fillStyle = '#17332f'; g.fillRect(0, 0, n, n); for (const [k, col] of [[0.31, '#1f463f'], [0.67, '#2a5a50']]) { g.strokeStyle = col; g.lineWidth = 7; g.beginPath(); for (let i = -2; i < 4; i++) { g.moveTo((i + k) * 64 - 9, 0); g.lineTo((i + k + 2) * 64 - 9, n); g.moveTo((i + k + 2) * 64 + 5, 0); g.lineTo((i + k) * 64 + 5, n); } g.stroke(); } }
    g.strokeStyle = '#5f9a86'; g.lineWidth = 9; g.beginPath(); for (let i = -2; i < 4; i++) { g.moveTo(i * 64, 0); g.lineTo((i + 2) * 64, n); g.moveTo((i + 2) * 64, 0); g.lineTo(i * 64, n); } g.stroke(); g.fillStyle = '#7db39d'; for (const [x, y] of [[0, 0], [64, 64], [128, 0], [0, 128], [128, 128], [64, 0], [64, 128], [0, 64], [128, 64]]) { g.beginPath(); g.arc(x, y, 9.5, 0, TAU); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(11, 11); t.anisotropy = 8; return t;
  };
  return [new THREE.MeshStandardMaterial({ map: pic(true), roughness: 0.95 }), new THREE.MeshStandardMaterial({ map: pic(false), alphaTest: 0.4, roughness: 0.9, side: THREE.DoubleSide })];
}

export function beachNaps(level) {
  const { M, scene, physics, town } = level, H = level.heightAt, T = town.mats, tmp = new V(), toy = (kind, more = () => true) => level.toys.find((t) => t instanceof kind && more(t)); // not by the name of the class: the finished website has other names
  const put = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; }, far = (g, to) => { g.updateWorldMatrix(true, true); level.fade(g, 0, to); return g; };
  const plain = (color, o = {}) => detail(new THREE.MeshStandardMaterial({ color, roughness: 1 }), { scale: 4, amount: 0.6, relief: 4, ...o }), dry = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.92 });
  /** A blade, l long, that bends over toward its end. */
  const blade = (w, l, bend, n = 4) => { const g = new THREE.PlaneGeometry(w, l, 1, n).translate(0, l / 2, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getY(i) / l; p.setX(i, p.getX(i) * (1 - 0.85 * u * u)); p.setZ(i, bend * l * u * u); } g.computeVertexNormals(); return g; };
  const at = (t, f) => ({ own: true, at: () => f(t) });

  const spots = [
    { id: 'sill', name: 'The sunny window', hint: 'Upstairs in the White House, on the board under the bedroom window', ...at(toy(Sill), (t) => t.pos) },
    { id: 'hammock', name: 'The hammock', hint: 'Between the two trees beside Willy\u2019s Place', ...at(toy(Hammock), (t) => t.seat) },
    { id: 'towel', name: 'The towel on the bench', hint: 'At Salt Cay Divers, at the end of the bench in front of the shop', ...at(toy(Towel), (t) => t.spot) },
    { id: 'lap', name: 'A lap with a view of the sea', hint: 'At Willy\u2019s Place, in the chairs toward the water', ...at(toy(SeaLap), (t) => t.at) },
    { id: 'chest', name: 'The sea chest', hint: 'Upstairs in the White House. The lid is heavy, but it opens', ...at(toy(Chest), (t) => t.bed) },
    { id: 'bag', name: 'An open suitcase', hint: 'At the airport, on the bench', ...at(toy(Suitcase), (t) => t.place(0, 0.1, 0, tmp)) },
    { id: 'shelf', name: 'The top shelf', hint: 'In the little store south of Pirate\u2019s Hideaway, above the cans', ...at(toy(Place, (t) => t.o?.mark === 'The top shelf'), (t) => t.seat) },
    { id: 'warm', name: 'The warm lid', hint: 'At the power station, inside the fence', ...at(toy(WarmLid), (t) => t.at) },
  ];

  // The boat on the sand beside the Brown House. Its sail lies between the two benches, thrown in and slid to the lower side
  { const { x, z } = level.hauled, y = H(x, z) + 0.27, lean = Math.tan(0.30), boat = new THREE.Matrix4().compose(new V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.02, 1.47, 0.30, 'YXZ')), new V(1, 1, 1)), k = new TownKit(physics, {}), cloth = T.cloth(0xa58a62), floor = 0.18, mid = -0.31;
    const g = blanket(1.12, 0.74, 21, { high: 0.10, drop: (u, v) => -Math.max(0, 0.075 - u * lean) * (1 - smooth(0.80, 1, Math.max(Math.abs(u) / 0.56, Math.abs(v) / 0.37))) }); k.add(cloth, g.applyMatrix4(new THREE.Matrix4().makeTranslation(-0.03, floor, mid)).applyMatrix4(boat));
    const roll = new THREE.CapsuleGeometry(0.075, 0.52, 8, 22).rotateX(PI / 2), p = roll.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getY(i), p.getX(i)), q = 1 + 0.10 * Math.sin(a * 5 + p.getZ(i) * 9) + 0.05 * Math.sin(p.getZ(i) * 31); p.setX(i, p.getX(i) * q); p.setY(i, p.getY(i) * q); } roll.computeVertexNormals(); k.add(cloth, roll.applyMatrix4(new THREE.Matrix4().makeTranslation(-0.53, floor + 0.13, mid)).applyMatrix4(boat));
    k.finish(scene); const bed = new V(-0.06, floor + 0.115, mid).applyMatrix4(boat), side = new V(1, 0, 0).transformDirection(boat); spots.push({ id: 'skiff', name: 'The sail in the blue boat', hint: 'Beside the Brown House, in the blue boat that lies on the sand', at: bed, yaw: 1.47 + 1.25, ask: 'Curl up on the sail', view: { yaw: Math.atan2(side.x, side.z) + 0.35, pitch: 0.72, dist: 2.7, look: bed.clone().setY(bed.y + 0.1) } /* from high enough to see her over the side */ }); }

  // A net on the dock, thrown down to dry, with its line and its corks
  { const q = level.quay, x = q.x - 4.35, z = q.z1 + 5.35, y = q.y, [under, over] = netting(), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = 0.5; scene.add(g); const heap = (r, h, seed, up, mat) => { const m = new THREE.Mesh(hollow(r, h, seed, 0.3), mat); m.scale.set(1.2, 1, 0.95); m.position.y = up; m.castShadow = m.receiveShadow = true; g.add(m); return m; }; heap(0.60, 0.20, 8, 0.012, under); heap(0.625, 0.212, 8, 0.026, over);
    const R = rng(61), pts = Array.from({ length: 15 }, (_, i) => { const a = (i / 15) * TAU, r = 0.60 + R.range(-0.09, 0.10); return new V(Math.cos(a) * r * 1.2, 0.03 + (r < 0.6 ? 0.09 : 0.0), Math.sin(a) * r * 0.95); }), line = new THREE.CatmullRomCurve3(pts, true), rope = new THREE.Mesh(new THREE.TubeGeometry(line, 120, 0.009, 7, true), M.rope); rope.castShadow = true; g.add(rope);
    const cork = new THREE.CylinderGeometry(0.036, 0.036, 0.075, 16), b = plain(0xb98a55, { scale: 9, amount: 0.5, relief: 2 }), c = plain(0xe8e2d4, { scale: 9, amount: 0.35, relief: 1 }), e = new V(), up = new V(0, 1, 0); for (let i = 0; i < 13; i++) { const u = (i + R.range(-0.2, 0.2)) / 13, m = new THREE.Mesh(cork, i % 4 === 1 ? c : b); line.getPointAt((u + 1) % 1, m.position); m.position.y += 0.012; line.getTangentAt((u + 1) % 1, e); m.quaternion.setFromUnitVectors(up, e); m.castShadow = true; g.add(m); }
    physics.addCylinder?.({ x, z, r: 0.42, top: y + 0.06, bottom: y - 0.1, tag: 'nocam' }); far(g, 90); spots.push({ id: 'net', name: 'The nets on the dock', hint: 'At the end of the dock, next to the wire traps', at: new V(x, y + 0.08, z), yaw: 2.3, ask: 'Curl up on the nets' }); }

  // One of the chairs beside the pool behind Pirate's Hideaway. Somebody has left a towel on it
  { const k = new TownKit(physics, { x: POOL.x, y: 20 + site('hidepool').y, z: POOL.z }), x = -1.35, z = 6.62 - 0.30, y = 0.155 + 0.392; k.add(T.cloth(0xc9563f), blanket(0.54, 0.80, 33, { high: 0.045 }), x, y, z, 0, -0.06 + 0.13); k.finish(scene); spots.push({ id: 'chair', name: 'The chair by the pool', hint: 'Behind Pirate\u2019s Hideaway, next to the umbrella', at: k.world(x, y + 0.02, z), yaw: PI + 0.5, ask: 'Curl up on the towel' }); }

  { const k = town.hide.k; spots.push({ id: 'sofa', name: 'The red sofa', hint: 'Upstairs at Pirate\u2019s Hideaway, under the painted house', at: k.world(5.63, 2.8 + 0.455, -2.80), yaw: k.yaw - PI / 2 + 0.35, ask: 'Curl up on the sofa' }); }
  { const k = town.school.k; spots.push({ id: 'arms', name: 'The yellow cushion', hint: 'In the school, in the armchair by the window at the far end', at: k.world(ARM.x, 0.775, ARM.z), yaw: ARM.yaw, ask: 'Curl up in the armchair' }); }

  // Under the big casuarina at the south wells its needles lie so deep that they are softer than sand
  { const S = site('napneedles'), { x, z } = S, y = H(x, z), needle = new THREE.PlaneGeometry(0.0045, 0.17), cols = [0x8a5f3a, 0x74492a, 0xa77b4d, 0x5d3b24, 0xb98f5e], look = { w: 4, l: 130, n: 3600, seed: 7 }, bed = put(drape(hollow(0.86, 0.10, 12, 0.35), x, z, H), thatch(cols, look), x, y + 0.004, z); strew(bed, 0.86, 900, needle, dry, cols, 71, { from: 0.05, lie: [1.35, 1.75], size: [0.6, 1.2], up: 0.005 }); strew(bed, 1.0, 900, needle, dry, cols, 74, { from: 0.8, lie: [1.5, 1.63], size: [0.6, 1.2], up: 0.012 }); bed.add(fringe(0.86, cols, look, x, z, H));
    /* loose ones all round, on the sand itself */ const sand = new THREE.Mesh(drape(new THREE.RingGeometry(0.01, 2.1, 40, 8).rotateX(-PI / 2), x, z, H), dry), loose = new THREE.Group(); loose.position.set(x, y, z); strew(sand, 2.1, 1500, needle, dry, cols, 73, { from: 0.3, lie: [1.45, 1.7], size: [0.6, 1.1], up: 0.004 }); loose.add(...sand.children); scene.add(loose); far(bed, 80); far(loose, 50);
    spots.push({ id: 'needles', name: 'The needles under the tree', hint: 'At the south wells, under the big tree', at: new V(x, y + 0.036, z), yaw: 0.8, soft: 'straw', ask: 'Curl up in the needles' }); }

  // Above the line of the waves on Long Bay: a bank of sea grass, dried by the sun
  { const S = site('napweed'), { x, z } = S, y = H(x, z), cols = [0x4c3a26, 0x6b5233, 0x33281c, 0x8a7048, 0x3e3020], look = { w: 9, l: 150, n: 2200, bend: 0.5, seed: 8, rough: 0.85 }, bed = put(drape(hollow(0.92, 0.15, 6, 0.5), x, z, H), thatch(cols, look), x, y + 0.004, z); strew(bed, 0.92, 700, blade(0.010, 0.26, 0.25), dry, cols, 81, { from: 0.08, lie: [1.45, 1.66], size: [0.45, 1], up: 0.002 }); strew(bed, 1.12, 700, blade(0.010, 0.24, 0.2), dry, cols, 82, { from: 0.76, lie: [1.5, 1.62], size: [0.4, 1], up: 0.012 }); bed.add(fringe(0.92, cols, look, x, z, H)); far(bed, 90);
    spots.push({ id: 'weed', name: 'The dry sea grass', hint: 'On Long Bay, next to the log that the kite is tied to', at: new V(x, y + 0.052, z), yaw: 0.5, soft: 'straw', ask: 'Curl up in the sea grass' }); }

  // At the north end a hollow in the dunes, with grass round it on the side that the wind comes from
  { const S = site('napgrass'), { x, z } = S, y = H(x, z), cols = [0xb9a765, 0x9a9353, 0xd0bd80, 0x86884a, 0xc7b06c], look = { w: 7, l: 170, n: 2400, bend: 0.3, seed: 9 }, bed = put(drape(hollow(0.72, 0.10, 16, 0.4), x, z, H), thatch(cols, look), x, y + 0.004, z); strew(bed, 0.72, 600, blade(0.009, 0.28, 0.25), dry, cols, 91, { from: 0.08, lie: [1.3, 1.72], size: [0.45, 0.95], up: 0.002 }); strew(bed, 0.92, 600, blade(0.009, 0.28, 0.2), dry, cols, 93, { from: 0.76, lie: [1.48, 1.63], size: [0.4, 1], up: 0.01 }); bed.add(fringe(0.72, cols, look, x, z, H));
    const R = rng(92), tall = blade(0.010, 0.62, 0.42, 6), stalks = new THREE.InstancedMesh(tall, dry, 420), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), c = new THREE.Color(); for (let i = 0; i < 420; i++) { const clump = (i % 14) / 14, a = -0.4 + clump * 4.1 + R.range(-0.12, 0.12), r = 0.74 + 0.16 * Math.sin(i * 1.7) + R.range(-0.05, 0.05), px = Math.cos(a) * r, pz = Math.sin(a) * r; e.set(R.range(0.02, 0.45), Math.atan2(px, pz) + R.range(-1.1, 1.1), 0); m.compose(new V(px, H(x + px, z + pz) - y - 0.015, pz), q.setFromEuler(e), new V(1, 1, 1).multiplyScalar(R.range(0.5, 1.05))); stalks.setMatrixAt(i, m); stalks.setColorAt(i, c.set(R.pick(cols))); } stalks.castShadow = level.game.settings.quality === 'high'; stalks.receiveShadow = true; bed.add(stalks); far(bed, 90);
    spots.push({ id: 'grass', name: 'The hollow in the dunes', hint: 'At North East Point, in the tall grass beside the path down to the shore', at: new V(x, y + 0.036, z), yaw: 0.3, soft: 'straw', ask: 'Curl up in the grass' }); }

  return new Naps(level, spots, { about: 'There is sun everywhere on this island, and nearly every place is good enough to lie down. Sixteen are better than that. Lie down in each of them until you purr.' });
}
