import { basinAt, farWay, hillAt, outAt, roadZ } from './island.js';
import { HOUSES } from './truth.js';

// Where people live: every house on the map, where it really stands, about as large as it really is. There are a few plans, and each house takes the one that fits it best. The land reads this to make level ground, town/homes.js builds them.

const N = Math.PI, E = Math.PI / 2;
/** The plans. w and d: half the size, the front door is on the long side toward +z. wall (`paint`), roof and shutters by their names in town/parts.js. The rest says what is in the yard. `shed`: nobody lives in it. `ruin`: nobody has lived there for a long time, only the walls are left. */
export const PLANS = [
  { w: 1.7, d: 1.4, shed: 1, paint: 'kerb', roof: 'tinOld', shut: 'greenDoor' }, { w: 2.2, d: 1.8, shed: 1, paint: 'white', roof: 'tinWhite', shut: 'teal' }, { w: 2.5, d: 2.2, shed: 1, paint: 'kerb', roof: 'tinRust', shut: 'lilac', plank: 1 }, { w: 3.1, d: 2.0, shed: 1, paint: 'lilacWall', roof: 'tinWhite', shut: 'aqua' }, { w: 3.2, d: 2.7, shed: 1, paint: 'white', roof: 'tinOld', shut: 'greenDoor', plank: 1 },
  { w: 3.9, d: 2.9, paint: 'lilacWall', roof: 'tinOld', shut: 'greenDoor', gable: true, wall: 'stone', gas: 1 }, { w: 4.2, d: 2.9, paint: 'white', roof: 'tinWhite', shut: 'lilac', porch: 1, wall: 'plaster', line: 1, gas: 1 }, { w: 4.3, d: 3.4, paint: 'kerb', roof: 'roof', shut: 'teal', wall: 'picket', tank: 1 }, { w: 4.4, d: 3.0, paint: 'kerb', roof: 'tinWhite', shut: 'aqua', porch: 1, tank: 1 },
  { w: 5.0, d: 3.1, paint: 'white', roof: 'tinWhite', shut: 'teal', porch: 1, wall: 'plaster', tank: 1, line: 1 }, { w: 4.8, d: 3.9, paint: 'kerb', roof: 'tinOld', shut: 'aqua', gable: true, wall: 'stone', gas: 1 }, { w: 5.2, d: 4.3, paint: 'white', roof: 'roof', shut: 'lilac', porch: 1, tank: 1, gas: 1 }, { w: 6.0, d: 3.2, paint: 'kerb', roof: 'tinWhite', shut: 'greenDoor', porch: 1, wall: 'picket', line: 1 },
  { w: 6.1, d: 5.0, paint: 'white', roof: 'tinWhite', shut: 'aqua', porch: 1, wall: 'plaster', tank: 1 }, { w: 7.0, d: 3.9, paint: 'lilacWall', roof: 'roof', shut: 'teal', gable: true, wall: 'plaster', gas: 1 }, { w: 7.2, d: 4.9, paint: 'kerb', roof: 'tinWhite', shut: 'lilac', porch: 1, tank: 1, line: 1 }, { w: 7.3, d: 6.2, paint: 'white', roof: 'roof', shut: 'greenDoor', porch: 1, wall: 'plaster' },
  { w: 8.2, d: 5.0, paint: 'kerb', roof: 'tinWhite', shut: 'teal', porch: 1, tank: 1, gas: 1 }, { w: 8.4, d: 6.8, paint: 'white', roof: 'tinWhite', shut: 'lilac', porch: 1, wall: 'plaster', tank: 1 }, { w: 10.6, d: 6.0, paint: 'kerb', roof: 'roof', shut: 'aqua', gable: true, porch: 1 }, { w: 11.2, d: 8.6, paint: 'white', roof: 'tinWhite', shut: 'greenDoor', porch: 1, tank: 1 },
  { w: 4.0, d: 2.8, paint: 'white', roof: 'tinOld', shut: 'aqua', ruin: 1 }, { w: 5.0, d: 3.4, paint: 'kerb', roof: 'tinWhite', shut: 'teal', ruin: 2 },
];
/** The houses around the school have red tin on their roofs, and the one by the road white: as on the satellite picture. The same plans as before in other colours. */
for (const [id, plan, roof] of [['h120', 13, 'tinFaded'], ['h121', 11, 'tinFaded'], ['h123', 19, 'tinFaded'], ['h124', 4, 'tinWhite']]) PLANS.push({ ...PLANS[plan], roof, only: id });
/** The few whose door stands ajar, by their number on the map, and what is in them: see town/open/. */
export const OPEN = { h185: 'fisher', h33: 'sewing', h284: 'kitchen' };
const street = (x, z) => (x > -1866 && x < 351 ? Math.abs(z - roadZ(x)) - 3 : 99), way = (x, z) => Math.min(farWay(x, z).d, street(x, z));

/** The houses of the island, apart from those that stand in `made` and were built by hand. `beside`: a place that lies next to a house and does not take its room. */
export function homesOf(made) {
  const list = [], spot = new Map(), taken = (x, z, r) => made.some((s) => !s.beside && Math.hypot(Math.max(0, Math.abs(x - s.x) - s.hw), Math.max(0, Math.abs(z - s.z) - s.hd)) < r); let n = 0;
  for (const [x, z, turn, a, b] of HOUSES) {
    n++; const long = a >= b, A = long ? a : b, B = long ? b : a, t = long ? turn : turn + E; if (A < 1.3 || B < 0.9 || taken(x, z, A + 1.5) || outAt(x, z) > -6 || basinAt(x, z) > -2) continue;
    // The front looks to the nearest road
    const off = B + 6, f = (yaw) => way(x + Math.sin(yaw) * off, z + Math.cos(yaw) * off), yaw = f(t) <= f(t + N) ? t : t + N, old = n % 11 === 4 && A > 3 && A < 6; let best = 0, bd = 1e9; PLANS.forEach((p, k) => { if (p.only ? p.only !== 'h' + n : !!p.ruin !== old) return; const e = Math.hypot(p.w - A, (p.d - B) * 1.2) + ((n * 7 + k * 5) % 10) * 0.045; if (e < bd || p.only) { bd = p.only ? 0 : e; best = k; } }); const p = PLANS[best]; if (way(x, z) < p.d - 1) continue;
    const cs = Math.cos(yaw), sn = Math.sin(yaw), at = (u, v) => [x + u * cs + v * sn, z - u * sn + v * cs], front = [-p.w - 1.4, 0, p.w + 1.4].every((u) => way(...at(u, p.d + 2.9)) > 1.3), h = { id: 'h' + n, plan: best, x, z, yaw, w: p.w, d: p.d, hw: p.w + (p.shed ? 0.6 : 2), hd: p.d + (p.shed ? 0.7 : 2.4), yard: front && !p.shed, free: true, ruin: p.ruin, open: OPEN['h' + n] };
    // On a hill it stands as high as the hill
    Object.defineProperty(h, 'y', { configurable: true, get() { const y = 2.15 + hillAt(x, z, outAt(x, z), basinAt(x, z), farWay(x, z).road); Object.defineProperty(h, 'y', { value: y }); return y; } }); list.push(h); const k = Math.floor(x / 24) + ',' + Math.floor(z / 24); if (!spot.has(k)) spot.set(k, []); spot.get(k).push(h);
  }
  // No garden wall where the neighbour already stands
  for (const h of list) if (h.yard) { const x = h.x + Math.sin(h.yaw) * (h.d + 2), z = h.z + Math.cos(h.yaw) * (h.d + 2), i = Math.floor(x / 24), j = Math.floor(z / 24); for (let b = j - 1; b <= j + 1 && h.yard; b++) for (let a = i - 1; a <= i + 1; a++) if (spot.get(a + ',' + b)?.some((o) => o !== h && Math.hypot(o.x - x, o.z - z) < h.w * 0.7 + o.w + 0.5)) { h.yard = false; break; } }
  return list;
}
