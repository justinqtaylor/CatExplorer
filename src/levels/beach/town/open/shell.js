import * as THREE from 'three';
import { clamp } from '../../../../core/util.js';
import { PLANS } from '../../homes.js';
import { SEA } from '../../layout.js';
import { HOMES } from '../../sites.js';
import { Inside, daylight } from '../inside.js';
import { TownKit, boxGeo, leaf } from '../parts.js';
import { gaps } from '../store.js';
import { windowGlass } from '../whiterooms.js';
import * as fisher from './fisher.js';
import * as kitchen from './kitchen.js';
import * as sewing from './sewing.js';

// The few houses whose door stands ajar. From outside each one is like all the others of its plan, see `plan` in ../homes.js, only hollow. What is inside is in a file of its own and is made when somebody comes near, see ../inside.js.
// A house has `inner(k, mats, s)`: the walls between its rooms, `ROOMS`: where they are, `paints(mats)`, `rooms(S, o)`: all that is in them, a little at a time, and `sheet`: the picture that everything on paper is cut from.

const V = THREE.Vector3, HALF = Math.PI / 2, HOUSES = { fisher, sewing, kitchen };
/** How thick the walls are, the floor, the ceiling, and how far the door is open. */
export const WALL = 0.25, F = 0.25, LID = 2.64, AJAR = 0.95;
/** Where the windows and the door are in the list of a wall that is turned by ry, from the middle of the house: [x, z] of a place u along it and o out of it. */
const along = (x, z, ry) => { const c = Math.cos(ry), s = Math.sin(ry); return (u, o) => [x + c * u + s * o, z - s * u + c * o]; };

/** Takes the place of the one big box that stops the cat in the houses that are shut: walls with holes, a floor, a ceiling, glass, and the door. */
export const hollow = (kind) => (k, mats, s) => {
  const { w, d, h, base, t, front, back, ends, shut } = s, { c } = mats, panes = []; k.solid(2 * w, 2 * d, 0, 0, base, -0.5); k.solid(2 * w - 0.02, 2 * d - 0.02, 0, 0, h, LID);
  for (const [l, list, x, z, ry] of [[w, front, 0, d, 0], [w, back, 0, -d, Math.PI], [d - t, ends, -w, 0, -HALF], [d - t, ends, w, 0, HALF]]) {
    const at = along(x, z, ry), wall = (p, q, y0, y1, thick = t) => k.solid(q - p, thick, ...at((p + q) / 2, -t / 2), y1, y0, ry); for (const [p, q] of gaps(-l, l, list.map(([u, , ww = 0.95]) => [u - ww / 2, u + ww / 2]))) wall(p, q, base, h);
    for (const [u, q, ww = 0.95, hh = 1.2] of list) { const a = u - ww / 2, b = u + ww / 2; if (q === 'door') { wall(a, b, base + 2.06, h); if (list !== front) wall(a, b, base, base + 2.06); } else { const y = base + 0.85; wall(a, b, base, y); wall(a, b, y + hh, h); wall(a, b, y, y + hh, 0.06); const [px, pz] = at(u, -0.13); panes.push([px, y, pz, ry, ww, hh]); } }
  }
  windowGlass(k, panes, 1, 1); k.eye = [{ geometry: k.group.children.at(-1).geometry, material: new THREE.MeshStandardMaterial() }]; // for the camera the panes are as good as a wall
  // The door is hung on the right and opens into the house. There is room for a cat, and nobody gets caught behind it
  const [u] = front.find((q) => q[1] === 'door'), e = 0.475; leaf(k, shut, 0.92, 2.02, u + e - 0.03, base + 0.015, d - t - 0.02, Math.PI - AJAR); for (const q of [-1, 1]) k.add(c.trim, boxGeo(0.04, 2.06, t + 0.03), u + q * (e - 0.018), base + 1.03, d - t / 2); k.add(c.trim, boxGeo(2 * e, 0.04, t + 0.03), u, base + 2.045, d - t / 2);
  HOUSES[kind].inner(k, mats, s);
};

/** All of them, with what stands at the door and what is inside. */
export function buildOpen(level, mats) {
  const v = new V(), list = HOMES.filter((h) => h.open).map((h) => {
    const H = HOUSES[h.open], p = PLANS[h.plan], k = new TownKit(level.physics, { x: h.x, y: SEA + h.y, z: h.z, yaw: h.yaw }), o = { id: h.open, h, k, F }, env = level.env; H.outside?.(k, mats, p); k.finish(level.scene); level.fades.push({ m: k.group, x: h.x, z: h.z, r: 0, from: 0, to: 90 });
    // From further off it is just dark behind the door: a sheet from the frame on the left to the edge of the door, which stands there in its color
    const ax = -0.47, az = p.d - WALL - 0.01, bx = 0.445 - 0.92 * Math.cos(AJAR), bz = p.d - WALL - 0.02 - 0.92 * Math.sin(AJAR), at = k.world((ax + bx) / 2, F + 1.03, (az + bz) / 2), far = new THREE.Mesh(new THREE.PlaneGeometry(Math.hypot(bx - ax, bz - az), 2.06), new THREE.MeshBasicMaterial({ color: 0x12100e, side: THREE.DoubleSide })); far.position.copy(at); far.rotation.y = h.yaw + Math.atan2(az - bz, bx - ax); far.userData.noWall = true; level.scene.add(far); far.visible = false; level.fades.push({ m: far, x: at.x, z: at.z, r: 0, from: 47, to: 190 });
    const [w, hi, draw] = H.sheet, cv = document.createElement('canvas'); cv.width = w; cv.height = hi; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; const std = (more) => new THREE.MeshStandardMaterial({ roughness: 0.92, envMap: env, envMapIntensity: 0.45, ...more }), prints = std({ map: tex, vertexColors: true }), shells = std({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide });
    const make = function* (S) { yield* H.rooms(S, o); yield; yield* draw(cv.getContext('2d')); tex.needsUpdate = true; yield; }; o.sheet = tex; o.x = p.w - WALL; o.z = p.d - WALL; o.inside = new Inside(level, k, { near: 6, reach: 8, mid: [0, 0], paint: H.paints(mats), light: daylight(H.ROOMS, F, () => LID), prints: () => prints, shells, looks: () => [prints, shells], make }); o.mid = k.world(0, F, 0);
    /** From outside to a place in the house: x to the right as seen from the road, z toward the road, y from the floor. And back. */
    const cs = Math.cos(h.yaw), sn = Math.sin(h.yaw), y0 = SEA + h.y + F; o.local = (q, out) => { const dx = q.x - h.x, dz = q.z - h.z; return out.set(dx * cs - dz * sn, q.y - y0, dx * sn + dz * cs); }; o.world = (x, y, z, out = new V()) => out.set(h.x + x * cs + z * sn, y0 + y, h.z - x * sn + z * cs);
    /** How far in somebody is, from 0 to 1. */
    o.indoors = (p) => { if (Math.abs(p.x - h.x) > 12 || Math.abs(p.z - h.z) > 12) return 0; const q = o.local(p, v), e = Math.min(o.x - Math.abs(q.x), o.z - Math.abs(q.z)); return e > -0.3 && q.y > -0.3 && q.y < LID ? clamp(e / 0.9 + 0.35) : 0; }; return o;
  });
  return { list, of: (id) => list.find((o) => o.id === id), update() { for (const o of list) o.inside.update(); }, indoors: (p) => list.reduce((k, o) => Math.max(k, o.indoors(p)), 0) };
}
