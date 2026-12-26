import * as THREE from 'three';
import { PLACES, ROAD, SEA, roadZ } from './layout.js';
import { SITES, site } from './sites.js';
import { POWER_TAPS } from './power.js';
import { buildRoamers } from './roamers.js';
import { townMaterials } from './town/parts.js';
import { buildChurch } from './town/church.js';
import { buildDocks } from './town/docks.js';
import { buildHomes } from './town/homes.js';
import { buildBrownHouse } from './town/brownhouse.js';
import { buildShed, buildSociety } from './town/houses.js';
import { buildSeaWall } from './town/seawall.js';
import { buildBluff, buildCart, buildCottages, buildLines, buildMill, buildShells, buildStreet } from './town/street.js';
import { BellRope, Lookout, SaltHeap } from './town/toys.js';
import { buildWarehouse, buildWhiteHouse } from './town/whitehouse.js';

// Balfour Town: the buildings along Victoria Street and the animals that own the place.

export const TOWN_ACTIVITIES = [
  { id: 'donkey', name: 'Ride a baby donkey', hint: 'They stay with their mothers along the road', cap: 24, again: true },
  { id: 'strays', name: 'The island cats', hint: 'Come up slowly, then sit still', cap: 20, again: true },
  { id: 'high', name: 'High places', hint: 'The White House has a stair at the sea end', cap: 15 },
  { id: 'salt', name: 'The salt store', hint: 'One of the green doors is open', cap: 12, again: true },
  { id: 'bell', name: 'The church bell', hint: 'A rope hangs down inside the tower', cap: 10, again: true },
  { id: 'wash', name: 'Washing day', hint: 'Behind the houses, in the South District and on North Side', cap: 15, again: true },
  { id: 'rooster', name: 'The rooster', hint: 'See who looks away first', cap: 10, again: true },
];

export function buildTown(level) {
  const V = THREE.Vector3, n0 = level.physics.colliders.length, c0 = level.scene.children.length, mats = townMaterials(level.M, level.env), at = (id, dz = 0) => { const s = site(id); return { x: s.x, y: SEA + s.y, z: s.z + dz, yaw: s.yaw }; };
  const house = buildWhiteHouse(level, mats, at('whitehouse', 4.8)); buildWarehouse(level, mats, at('warehouse'));
  const docks = buildDocks(level, mats, SEA);
  const church = buildChurch(level, mats, at('church'));
  const brown = buildBrownHouse(level, mats, at('brown')); buildSeaWall(level, mats, SEA); buildSociety(level, mats, at('society')); buildShed(level, mats, at('shed')); buildCottages(level, mats, at, SEA); const main = buildStreet(level, mats, { SEA, ROAD, roadZ, PLACES }).poles; buildBluff(level, mats, at);
  const homes = buildHomes(level, mats); buildLines(level, mats, { SEA, main, homes: { ...homes.roofs, airport: { x: 117.28, y: SEA + 5.35, z: 206 } }, taps: POWER_TAPS }); buildShells(level); const mill = buildMill(level, mats, at('mill')); level.cart = buildCart(level, mats, at('cart'));
  // What stands outside the levelled places, such as poles and the wall along the street: nothing should grow through it
  const loose = level.physics.colliders.slice(n0).filter((c) => !SITES.some((s) => Math.abs(c.x - s.x) < s.hw + 0.5 && Math.abs(c.z - s.z) < s.hd + 0.5)), clear = (x, z, r) => { for (const c of loose) { const dx = x - c.x, dz = z - c.z; if (Math.abs(dx) > c.reach + r || Math.abs(dz) > c.reach + r) continue; if (c.type !== 'box') { if (Math.hypot(dx, dz) < c.r + r) return false; } else if (Math.abs(dx * c.cos - dz * c.sin) < c.hx + r && Math.abs(dx * c.sin + dz * c.cos) < c.hz + r) return false; } return true; };

  const folk = buildRoamers(level), up = house.up, heard = (from) => { folk.donkeys.hark(5, from); if (!folk.answer) { folk.answer = true; level.later(3.4, () => { folk.donkeys.bray(folk.donkeys.list[2]); }); level.later(25, () => { folk.answer = false; }); } };
  const bell = new BellRope(level, church, heard), salt = new SaltHeap(level, house), high = new Lookout(level, [
    { pos: new V((up.x0 + up.x1) / 2, up.y, up.z0 + 0.7), r: 5, text: 'Nothing but sea' }, { pos: docks.loft, r: 2.4, text: 'Up in the boat loft' }, { pos: new V(86, SEA + 7.5, -8), r: 3.2, text: 'Top of Little Bluff' },
  ]);
  const rooms = [house.room, ...brown.rooms], inside = (p) => { let k = 0; for (const r of rooms) { const q = Math.min(p.x - r.x0, r.x1 - p.x, p.z - r.z0, r.z1 - p.z); if (q > -0.3 && p.y > r.y0 - 0.2 && p.y < r.y1) k = Math.max(k, Math.min(1, q / 0.9 + 0.35)); } return k; };
  return { mats, toys: [...folk.toys, homes.wash, bell, salt, high], homes, brown, parts: level.scene.children.slice(c0), house, docks, church, folk, clear, indoors: inside, footing: (p) => (p.surface?.foot === 'salt' ? 'sand' : 'hard'), update(dt) { mill.update(dt, level.time); folk.update(dt); } };
}
