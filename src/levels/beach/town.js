import * as THREE from 'three';
import { PLACES, ROAD, SEA, roadZ, siteAt } from './layout.js';
import { site } from './sites.js';
import { POWER_TAPS } from './power.js';
import { Doors } from './doors.js';
import { buildRoamers } from './roamers.js';
import { buildHideaway } from './town/hideaway.js';
import { buildHideroom } from './town/hideroom.js';
import { buildShop } from './town/shop.js';
import { buildStore } from './town/store.js';
import { townMaterials } from './town/parts.js';
import { buildChurch } from './town/church.js';
import { buildDocks } from './town/docks.js';
import { buildHomes } from './town/homes.js';
import { buildBrownHouse } from './town/brownhouse.js';
import { buildShed, buildSociety } from './town/houses.js';
import { RAKER_ACTIVITIES, buildRaker } from './town/raker.js';
import { buildOpen } from './town/open/shell.js';
import { buildReef } from './town/reef.js';
import { DIVERS_ACTIVITY, diverToys } from './diverstoys.js';
import { buildDivers } from './town/divers.js';
import { WILLY_ACTIVITY, willyToys } from './willytoys.js';
import { buildWilly } from './town/willy.js';
import { POOL_ACTIVITY, poolToys } from './pooltoys.js';
import { buildPool } from './town/pool.js';
import { buildSchool } from './town/school.js';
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
  ...RAKER_ACTIVITIES, POOL_ACTIVITY, DIVERS_ACTIVITY, WILLY_ACTIVITY,
];

export function buildTown(level) {
  const V = THREE.Vector3, n0 = level.physics.colliders.length, c0 = level.scene.children.length, mats = townMaterials(level.M, level.env), at = (id, dz = 0) => { const s = site(id); return { x: s.x, y: SEA + s.y, z: s.z + dz, yaw: s.yaw }; };
  const house = buildWhiteHouse(level, mats, at('whitehouse', 4.8)); buildWarehouse(level, mats, at('warehouse'));
  const docks = buildDocks(level, mats, SEA);
  const church = buildChurch(level, mats, at('church'));
  const brown = buildBrownHouse(level, mats, at('brown')); buildSeaWall(level, mats, SEA); buildSociety(level, mats, at('society')); buildShed(level, mats, at('shed')); buildCottages(level, mats, at, SEA); const reef = buildReef(level, mats, { x: 92, y: SEA + 2.2, z: -14, yaw: 0 }); const divers = buildDivers(level, mats), willy = buildWilly(level, mats); const main = buildStreet(level, mats, { SEA, ROAD, roadZ, PLACES }).poles; buildBluff(level, mats, at);
  const homes = buildHomes(level, mats), hide = buildHideaway(level, mats, at('hideaway')); hide.in = buildHideroom(level, hide.k, mats); const pool = (level.pool = buildPool(level, mats)); const store = buildStore(level, mats, at('store')); store.in = buildShop(level, store, mats); buildLines(level, mats, { SEA, main, homes: { ...homes.roofs, hideaway: hide.roof, store: store.roof, airport: (({ x, y, z, yaw }) => ({ x, y: y + 3.1, z, yaw }))(at('airport', 0)) }, taps: POWER_TAPS }); buildShells(level); const mill = buildMill(level, mats, at('mill')); level.cart = buildCart(level, mats, at('cart')); const raker = buildRaker(level, mats, at('raker')), school = buildSchool(level, mats, at('school')), open = buildOpen(level, mats);
  // What stands outside the levelled places, such as poles and the wall along the street: nothing should grow through it
  const loose = new Map(), G = 16, spot = (x, z) => Math.floor(x / G) * 4096 + Math.floor(z / G); for (const c of level.physics.colliders.slice(n0)) { const d = siteAt(c.x, c.z, true).d; if (d < -0.3) continue; const r = c.reach ?? c.r, e = r + 1.2; for (let i = Math.floor((c.x - e) / G); i <= Math.floor((c.x + e) / G); i++) for (let j = Math.floor((c.z - e) / G); j <= Math.floor((c.z + e) / G); j++) { const k = i * 4096 + j; loose.has(k) ? loose.get(k).push(c) : loose.set(k, [c]); } }
  const near = (x0, z0, l) => { for (let x = x0; x < x0 + l; x += G) for (let z = z0; z < z0 + l; z += G) if (loose.has(spot(x + 1, z + 1))) return true; return false; }, clear = (x, z, r) => { for (const c of loose.get(spot(x, z)) || []) { const dx = x - c.x, dz = z - c.z; if (Math.abs(dx) > c.reach + r || Math.abs(dz) > c.reach + r) continue; if (c.type !== 'box') { if (Math.hypot(dx, dz) < c.r + r) return false; } else if (Math.abs(dx * c.cos - dz * c.sin) < c.hx + r && Math.abs(dx * c.sin + dz * c.cos) < c.hz + r) return false; } return true; };

  const folk = buildRoamers(level), up = house.up, heard = (from) => { folk.donkeys.hark(5, from); if (!folk.answer) { folk.answer = true; level.later(3.4, () => { folk.donkeys.bray(folk.donkeys.nearest); }); level.later(25, () => { folk.answer = false; }); } };
  const bell = new BellRope(level, church, heard), salt = new SaltHeap(level, house), high = new Lookout(level, [
    { pos: new V((up.x0 + up.x1) / 2, up.y, up.z0 + 0.7), r: 5, text: 'Nothing but sea' }, { pos: docks.loft, r: 2.4, text: 'Up in the boat loft' }, { pos: new V(PLACES.tower.x, SEA + 7.5, PLACES.tower.z), r: 3.2, text: 'Top of Little Bluff' },
  ]);
  const rooms = [house.room, ...brown.rooms, ...hide.in.rooms, ...store.in.rooms, ...reef.rooms, ...school.rooms, ...divers.rooms], inside = (p) => { let k = open.indoors(p); for (const r of rooms) { const q = Math.min(p.x - r.x0, r.x1 - p.x, p.z - r.z0, r.z1 - p.z); if (q > -0.3 && p.y > r.y0 - 0.2 && p.y < r.y1) k = Math.max(k, Math.min(1, q / 0.9 + 0.35)); } return k; };
  const doors = new Doors(level, homes.doors); for (const [id, x, z, yaw] of [['cottageA', 0.6, 3.1, 0], ['cottageB', -1.35, -3.0, Math.PI], ['cottageC', -0.2, -2.6, Math.PI]]) { const s = site(id); doors.add({ id, x: s.x + x, y: SEA + s.y + 0.02, z: s.z + z, yaw }); }
  return { mats, doors, toys: [...folk.toys, homes.wash, doors, bell, salt, high, raker.toy, ...poolToys(level, pool), ...diverToys(level, divers), ...willyToys(level, willy)], homes, brown, raker, hide, store, reef, divers, willy, school, open, parts: level.scene.children.slice(c0), house, docks, church, folk, clear, near, indoors: inside, footing: (p) => (p.surface?.foot === 'salt' ? 'sand' : 'hard'), update(dt) { mill.update(dt, level.time); folk.update(dt); homes.village.update(level.game.camera); school.inside.update(); divers.inside.update(); open.update(); pool.update(dt); } };
}
