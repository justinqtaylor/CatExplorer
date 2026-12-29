import * as THREE from 'three';
import { clamp, distToSegment, noise2, rng, TAU } from '../../../core/util.js';
import { addShafts } from '../../farm/build.js';
import { pillow } from '../../farm/cottage.js';
import { TownKit, boxGeo, carpet, faces, hipRoof, leaf, railing, rect, rubble, ruinWall, sash, shutter } from './parts.js';
import { DOOR, buildRooms, isRoom, windowGlass } from './whiterooms.js';

// The White House, 1835: salt below, the family above. Island stone and a stepped Bermuda roof. Its east end (+z) stands at the road, the other end looks at the sea.
const W = 5.4, D = 10.25, F = 0.45, LOFT = 3.62, LEDGE = 3.85, UP = 4.0, EAVE = 6.95, T = 0.5, BACK = -3.5, SEAWARD = -13.24, S = -Math.PI / 2, N = Math.PI / 2;
const DW = 1.5, DH = 2.55, t = T + 0.08; // doors; the lower walls are a hand thicker than the upper ones
/** Doors: [z, kind]. 1 stands ajar, 2 is louvred, 3 is boarded and shut. */
const SOUTH = [[8.75, 1], [3.81, 2], [-1.13, 2], [-6.07, 3]], NORTH = [[5.0, 1], [-1.2, 3], [-6.6, 3]];
/** The salt: metres above the floor of the store, at local x, z. */
const heap = (x, z) => { const d = distToSegment(x, z, -1.3, -2.75, 2.4, -2.6), l = noise2(x * 0.9 + 4, z * 0.9 + 2) - 0.5; return clamp(2.36 - Math.max(0, d - 0.25) * (0.60 + l * 0.12) + l * 0.22 - Math.exp(-d * d * 3) * 0.1, 0, 2.28); };
/** What is left of the line from a to b when pieces are taken out. */
const gaps = (a, b, cut) => { let r = [[a, b]]; for (const [p, q] of cut) r = r.flatMap(([s, e]) => (q <= s || p >= e ? [[s, e]] : [[s, p], [q, e]])); return r.filter(([s, e]) => e - s > 0.02); };
const M4 = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);

export function buildWhiteHouse(level, mats, at) {
  const k = new TownKit(level.physics, at), { c } = mats, o = {}, low = LEDGE + 0.45, b = -0.45;
  // Walls below, with the doors cut out
  const body = (l, holes, x, z, ry) => k.wall(c.white, [[-l, 0], [l, 0], [l, low], [-l, low]], holes, t, x, b, z, ry), door = (u) => rect(u, F - b, DW, DH), mid = (D + SEAWARD) / 2;
  body((D - SEAWARD) / 2, SOUTH.map(([z]) => door(z - mid)).concat([rect(-11.7 - mid, F - b, 1.05, 2.3)]), -W + t / 2 - 0.08, mid, S); body(D, NORTH.map(([z]) => door(-z)), W - t / 2 + 0.08, 0, N); body(W - 0.4, [rect(-2.1, 1.65, 0.8, 1.45), rect(2.1, 1.65, 0.8, 1.45)], 0, D - t / 2 + 0.08, 0);
  // Plinth, and the ledge between the floors
  for (const [s, list] of [[-1, SOUTH], [1, NORTH]]) { for (const [p, q] of gaps(-D - 0.2, D + 0.2, list.map(([u]) => [u - DW / 2 - 0.02, u + DW / 2 + 0.02]))) { k.add(c.white, boxGeo(0.12, 0.87, q - p), s * (W + 0.13), b + 0.435, (p + q) / 2); k.solid(0.12, q - p, s * (W + 0.13), (p + q) / 2, 0.42, b); } k.add(c.white, boxGeo(0.16, 0.10, 2 * D + 0.3), s * (W + 0.06), LEDGE - 0.02, 0); }
  k.box(c.white, 2 * W + 0.2, 0.87, 0.12, 0, b, D + 0.13); k.add(c.white, boxGeo(2 * W + 0.3, 0.10, 0.16), 0, LEDGE - 0.02, D + 0.06);
  // Upstairs: eight windows a side. The fourth and the sixth from the road have their shutters closed
  const uh = EAVE - LEDGE, win = Array.from({ length: 8 }, (_, i) => 8.75 - i * 2.47), wy = 4.42, wh = 1.55, ww = 0.98, wall = (l, holes, x, z, ry) => k.wall(c.white, [[-l, 0], [l, 0], [l, uh], [-l, uh]], holes, T, x, LEDGE, z, ry);
  wall(D, win.map((z) => rect(z, wy - LEDGE, ww, wh)), -W + T / 2, 0, S); wall(D, win.map((z) => rect(-z, wy - LEDGE, ww, wh)), W - T / 2, 0, N); wall(W - 0.01, [], 0, D - T / 2, 0); wall(W - 0.01, [rect(-DOOR.x, UP - LEDGE, DOOR.w, DOOR.h)], 0, -D + T / 2, Math.PI);
  // Behind the four nearest the sea there are rooms: those have glass to look out through. From outside it is as dark as the rest
  const panes = [], open = { add: (m, ...a) => m !== c.glass && k.add(m, ...a) };
  for (const [s, ry] of [[-1, S], [1, N]]) win.forEach((z, i) => { const room = isRoom(z), shut = i === 3 || i === 5; if (room) { panes.push([s * (W - (shut ? 0.19 : 0.15)), wy, z, ry]); if (shut) sash(open, mats, ww, wh, s * (W - 0.14), wy, z, ry, { sill: false }); } if (shut) for (const e of [-1, 1]) shutter(k, c.green, ww / 2, wh, s * (W - 0.03), wy, z + (e * ww) / 4, ry, room ? {} : { back: c.black }); else { sash(room ? open : k, mats, ww, wh, s * (W - 0.1), wy, z, ry); for (const e of [-1, 1]) shutter(k, c.green, 0.5, wh, s * (W + 0.045), wy, z + e * (ww / 2 + 0.27), ry); } });
  for (const e of [-1, 1]) { for (const x of [-4.1, -2.05, 0, 2.05, 4.1]) shutter(k, c.green, 0.43, 1.55, x + e * 0.215, wy, D + 0.03, 0, { back: c.black }); for (const x of [-2.1, 2.1]) shutter(k, c.green, 0.4, 1.45, x + e * 0.2, 1.2, D - 0.06, 0, { slats: 12 }); }
  // Cornice, and the white roof laid in steps
  k.add(c.white, boxGeo(2 * W + 0.36, 0.13, 2 * D + 0.36), 0, EAVE - 0.16, 0); hipRoof(k, c.roof, { w: W + 0.36, d: D + 0.36, y: EAVE, rise: 3.55, ridge: 5.3, courses: 13, step: 0.045, thick: 0.13 }); k.add(c.roof, boxGeo(0.34, 0.12, 10.8), 0, EAVE + 3.55, 0);
  // Doors. The ones that are open swing outward
  for (const [list, s, ry] of [[SOUTH, -1, S], [NORTH, 1, N]]) for (const [z, kind] of list) {
    const x = s * (W - 0.02), w = DW / 2 - 0.05, h = DH - 0.06; for (const e of [-1, 1]) k.add(c.green, boxGeo(0.14, DH, 0.09), x - s * 0.03, F + DH / 2, z + e * (DW / 2 - 0.045)); k.add(c.green, boxGeo(0.14, 0.09, DW), x - s * 0.03, F + DH - 0.045, z); k.add(c.concrete, boxGeo(0.62, 0.05, DW + 0.04), s * (W - 0.18), F - 0.02, z);
    for (let i = 0; i < 3; i++) if (kind === 1 || i < 1) k.box(c.white, 0.34 * (3 - i), 0.15 + (i ? 0 : 0.3), 2.1, s * (W + 0.08 + 0.17 * (3 - i)), i ? i * 0.15 : -0.3, z);
    // A leaf lies along +x turned by its angle: -90 degrees is +z, and the outside of this wall is at -s
    if (kind === 1) for (const [e, out] of [[-1, 1.95], [1, 2.6]]) leaf(k, c.greenDoor, w, h, x + s * 0.03, F + 0.01, z + e * (DW / 2 - 0.045), (e < 0 ? S : N) - s * e * out, { iron: c.iron });
    else { if (kind === 2) for (const e of [-1, 1]) shutter(k, c.green, w, h, x, F, z + (e * w) / 2, ry, { slats: 21, tilt: 0.55 }); else for (const e of [-1, 1]) leaf(k, c.greenDoor, w - 0.01, h, x, F, z + e * (DW / 2 - 0.045), e < 0 ? S : N, { solid: false, iron: c.iron }); k.solid(0.1, DW, x, z, F + DH, F); }
  }
  leaf(k, c.greenDoor, 0.98, 2.25, -W - 0.02, F, -12.19, S, { solid: false }); k.box(c.white, 0.5, 0.42, 1.5, -W - 0.3, -0.2, -11.7);
  // What stops a cat: walls around the store, solid matter above and behind it
  for (const [s, list] of [[-1, SOUTH], [1, NORTH]]) { const x = s * (W - t / 2 + 0.08); for (const [p, q] of gaps(BACK - 0.3, D, list.map(([u]) => [u - DW / 2, u + DW / 2]))) k.solid(t, q - p, x, (p + q) / 2, LOFT + 0.2, b); for (const [u] of list) if (u > BACK) { k.solid(t, DW, x, u, LOFT + 0.2, F + DH); k.solid(t + 0.1, DW, x, u, F, b); } }
  k.solid(2 * W, t, 0, D - t / 2 + 0.08, LOFT + 0.2, b); k.solid(2 * W + 0.16, BACK - SEAWARD, 0, (BACK + SEAWARD) / 2, UP, b); buildRooms(level, k, mats, o, { W, D, T, UP, LOFT, EAVE, ww, wh, wy, win: win.filter(isRoom), panes });
  store(level, k, mats, o); veranda(k, mats, o); kitchen(k, mats); decks(k, mats);
  // The low white wall that goes on along the road
  k.box(c.white, 5.6, 1.45, 0.4, W + 2.9, b, D - 0.3); k.box(c.white, 5.7, 0.09, 0.5, W + 2.9, 1.0, D - 0.3); k.box(c.white, 0.55, 1.7, 0.55, W + 5.8, b, D - 0.3);
  k.finish(level.scene); windowGlass(k, panes, ww, wh); o.kit = k; return o;
}

/** The ground floor: one cool dim room, and in it a mountain of salt. */
function store(level, k, { i: I }, o) {
  const R = rng(35), X = W - t + 0.08, Z1 = D - t + 0.08, h = LOFT - F, n = 0.012, zc = (BACK + Z1) / 2, hl = (Z1 - BACK) / 2, holes = (list, s) => list.filter(([u]) => u > BACK).map(([u]) => rect(s * (u - zc), 0, DW, DH)), lin = (l, hs, x, z, ry) => k.wall(I.white, rect(0, 0, 2 * l, h), hs, 0.02, x, F, z, ry);
  lin(hl, holes(SOUTH, 1), -X + n, zc, S); lin(hl, holes(NORTH, -1), X - n, zc, N); lin(X, [rect(-2.1, 1.2 - F, 0.8, 1.45), rect(2.1, 1.2 - F, 0.8, 1.45)], 0, Z1 - n, 0); lin(X, [], 0, BACK + n, 0);
  // Stone floor, boards and joists overhead
  k.add(I.floor, boxGeo(2 * X, 0.1, 2 * hl), 0, F - 0.05, zc); k.solid(2 * X, 2 * hl, 0, zc, F, -0.45); k.add(I.dark, boxGeo(2 * X, 0.04, 2 * hl, 1, true), 0, LOFT, zc); for (let z = BACK + 0.35; z < Z1; z += 0.78) k.add(I.dark, boxGeo(2 * X, 0.17, 0.09, 1, true), 0, LOFT - 0.1, z);
  for (const x of [-1.75, 1.75]) { k.box(I.wood, 0.2, 0.24, 2 * hl, x, LOFT - 0.43, zc, { solid: false }); for (const z of [2.6, 6.6]) { k.box(I.wood, 0.2, LOFT - 0.43 - F, 0.2, x, F, z); k.box(I.stone, 0.42, 0.16, 0.42, x, F, z); for (const s of [-1, 1]) k.beam(I.wood, [x, LOFT - 1.0, z], [x, LOFT - 0.42, z + s * 0.55], 0.11); } }
  // The salt, drawn and felt alike. Past the foot of the heap it lies about in thin drifts
  const nx = 88, nz = 120, dx = (2 * X) / nx, dz = (2 * hl) / nz, P = [], U = [], ix = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = -X + i * dx, z = BACK + j * dz, v = heap(x, z), l = (noise2(x * 0.7 + 9, z * 0.7) * 0.65 + noise2(x * 2.1, z * 2.1 + 5) * 0.35 - 0.52) * 0.16; P.push(x, F + Math.max(v < 0.02 ? -0.05 : v + (noise2(x * 5, z * 5) - 0.5) * 0.035, Math.min(l, 0.022)), z); U.push(x, z); if (i < nx && j < nz) { const a = j * (nx + 1) + i, q = a + nx + 1; ix.push(a, q, a + 1, a + 1, q, q + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(ix); g.computeVertexNormals(); k.add(I.salt, g);
  carpet(k, (x, z) => (heap(x, z) > 0.03 ? F + heap(x, z) : null), -X, X, BACK, 3.9, { dw: 0.4, dz: 0.3, low: F - 0.2, tag: 'nocam', foot: 'salt' });
  // Lumps that rolled off, and thin drifts on the floor
  rubble(k, I.salt, R, 70, 0.3, 2.9, 8.4, 3.2, (x, z) => F + Math.max(0, heap(x, z)), { min: 0.03, max: 0.13 });
  // Sacks in a stack to climb, baskets, rakes against the wall, a shovel standing in the salt
  for (const [x, z, m] of [[3.95, 8.9, 4], [3.1, 9.0, 2], [4.05, 8.25, 2], [3.2, 8.35, 1], [2.3, 9.0, 1]]) { for (let i = 0; i < m; i++) k.add(I.sack, pillow(0.78, 0.30, 0.5), x + R.range(-0.04, 0.04), F + 0.13 + i * 0.25, z + R.range(-0.04, 0.04), R.range(-0.05, 0.05), R.range(-0.2, 0.2), R.range(-0.05, 0.05)); k.solid(0.8, 0.52, x, z, F + m * 0.25 + 0.02, F); }
  const basket = (x, y, z, r, full, rx = 0) => { const q = new THREE.LatheGeometry([[0, 0.01], [r * 0.72, 0], [r * 0.92, r * 0.5], [r, r * 0.95], [r * 1.04, r * 0.98], [r * 0.98, r * 1.02], [r * 0.9, r * 0.5], [r * 0.7, 0.03]].map((p) => new THREE.Vector2(...p)), 18), u = q.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i) * r * 2, u.getX(i) * r * 4); k.add(I.wicker, q, x, y, z, rx); if (full) k.add(I.salt, new THREE.SphereGeometry(r * 0.95, 16, 6, 0, TAU, 0, 1.2).scale(1, 0.55, 1), x, y + r * 0.72, z); if (!rx) { for (const s of [-1, 1]) k.add(I.rope, new THREE.TorusGeometry(r * 0.24, 0.014, 5, 10, Math.PI), x + s * r, y + r * 0.95, z); k.cylinder(x, z, r * 0.95, y + r * (full ? 1.1 : 0.9), y); } };
  basket(-4.2, F, 6.1, 0.34, true); basket(-4.25, F, 6.95, 0.3, false); basket(-3.5, F, 6.55, 0.32, true); basket(-3.4, F + 0.3, 7.4, 0.3, false, 1.45);
  for (const [x, lean, w] of [[-3.0, 0.18, 0.75], [-0.4, 0.2, 0.7], [0.5, -0.12, 0.8]]) { const cx = x + lean, cz = Z1 - 0.1; k.beam(I.wood, [x, F, Z1 - 0.6], [cx, F + 2.1, cz], 0.04); k.add(I.wood, boxGeo(w, 0.09, 0.05, 1, true), cx, F + 2.1, cz); for (let i = 0; i < 9; i++) k.add(I.wood, boxGeo(0.02, 0.14, 0.02), cx - w / 2 + (w * (i + 0.5)) / 9, F + 2.2, cz); }
  const sy = F + heap(1, 0.9); k.beam(I.wood, [1.0, sy, 0.9], [1.25, sy + 1.2, 1.3], 0.036); k.add(I.iron, boxGeo(0.24, 0.32, 0.02), 0.99, sy - 0.08, 0.88, 0.3, 0.4);
  // The handcart, half loaded
  const H = M4(-0.7, F, 5.0, 0, 0.5), ca = (m, q, ...a) => k.add(m, q.applyMatrix4(M4(...a)).applyMatrix4(H)), wood = (...s) => boxGeo(...s, 1, true); ca(I.wood, wood(0.95, 0.05, 1.5), 0, 0.62, 0); ca(I.wood, wood(0.95, 0.34, 0.04), 0, 0.8, -0.74); ca(I.wood, wood(0.07, 0.56, 0.07), 0, 0.28, 1.0); ca(I.iron, new THREE.CylinderGeometry(0.022, 0.022, 1.2, 8), 0, 0.47, 0, 0, 0, N); ca(I.salt, new THREE.SphereGeometry(0.6, 20, 8, 0, TAU, 0, 1.35).scale(0.74, 0.42, 1.08), 0, 0.72, -0.1);
  for (const s of [-1, 1]) { ca(I.wood, wood(0.04, 0.34, 1.5), s * 0.46, 0.8, 0); ca(I.wood, wood(0.05, 0.07, 2.7), s * 0.36, 0.56, 0.6); ca(I.wood, new THREE.TorusGeometry(0.46, 0.035, 6, 26), s * 0.56, 0.47, 0, 0, N); ca(I.iron, new THREE.TorusGeometry(0.495, 0.012, 4, 26), s * 0.56, 0.47, 0, 0, N); ca(I.wood, new THREE.CylinderGeometry(0.075, 0.075, 0.14, 10), s * 0.56, 0.47, 0, 0, 0, N); for (let i = 0; i < 5; i++) ca(I.wood, wood(0.03, 0.88, 0.045), s * 0.56, 0.47, 0, (i * Math.PI) / 5); const p = new THREE.Vector3(s * 0.56, 0, 0).applyMatrix4(H); k.solid(0.1, 0.8, p.x, p.z, F + 0.9, F, 0.5); }
  k.solid(1.0, 1.55, -0.7, 5.0, F + 0.95, F + 0.55, 0.5);
  const A = k.o, V = (x, y, z) => k.world(x, y, z); o.floor = A.y + F; o.top = V(0.6, F + heap(0.6, -2.4), -2.4); o.heap = (x, z) => { const lx = x - A.x, lz = z - A.z; return Math.abs(lx) < X && lz > BACK && lz < 3.9 ? heap(lx, lz) : 0; }; o.room = { x0: A.x - X, x1: A.x + X, z0: A.z + BACK, z1: A.z + Z1, y0: A.y + F - 0.3, y1: A.y + LOFT };
  // Sun through the open door and between the slats
  const pairs = []; for (let i = 0; i < 3; i++) pairs.push([V(-X, F + 0.5 + i * 0.7, 8.35 + i * 0.1), V(-X, F + 0.9 + i * 0.7, 9.37)]); for (let i = 0; i < 9; i++) pairs.push([V(-X, F + 0.35 + i * 0.25, 3.15), V(-X, F + 0.41 + i * 0.25, 4.47)]); o.shafts = addShafts(level, pairs, A.y + F + 0.02, 6, 0.05);
}

/** Upstairs at the sea end: a long veranda behind green louvres. */
function veranda(k, { c }, o) {
  const x0 = -W, x1 = 4.3, z0 = SEAWARD, z1 = -D, xm = (x0 + x1) / 2, zm = (z0 + z1) / 2, sill = UP + 0.92, top = 6.32, n = 11, w = (x1 - x0 - 0.1) / n; k.add(c.grey, boxGeo(x1 - x0, 0.05, z1 - z0, 1, true), xm, UP, zm); k.solid(x1 - x0, z1 - z0, xm, zm, UP + 0.025, UP - 0.1);
  // The ground floor goes on under it, plain and white
  k.wall(c.white, [[-W - 0.07, -0.45], [W + 0.07, -0.45], [W + 0.07, UP - 0.03], [-W - 0.07, UP - 0.03]], [], 0.4, 0, 0, z0 + 0.2, Math.PI); k.add(c.white, boxGeo(0.4, UP + 0.4, z1 - z0), W - 0.12, (UP - 0.5) / 2, zm); k.add(c.concrete, boxGeo(W - x1 + 0.08, 0.06, z1 - z0), (x1 + W + 0.08) / 2, UP - 0.005, zm);
  // White boarding, then louvres. Two of them are pushed up on a stick
  const boards = (l, x, z, ry) => { k.add(c.board, boxGeo(l, sill - UP, 0.05, 1, true), x, (sill + UP) / 2, z, 0, ry); k.add(c.trim, boxGeo(l, 0.05, 0.24), x, sill, z + (ry ? 0 : 0.05), 0, ry); k.add(c.trim, boxGeo(l, top + 0.12 - sill - 1.32, 0.07), x, (top + 0.12 + sill + 1.32) / 2, z, 0, ry); };
  boards(x1 - x0, xm, z0 + 0.05, 0); boards(z1 - z0, x0 + 0.05, zm, S); k.solid(x1 - x0, 0.24, xm, z0 + 0.1, sill + 0.025, UP); k.solid(0.12, z1 - z0, x0 + 0.05, zm, 6.9, UP); for (let i = 0; i <= n; i++) k.add(c.trim, boxGeo(0.07, 1.34, 0.09), x0 + 0.05 + i * w, sill + 0.67, z0 + 0.05);
  for (let i = 0; i < n; i++) { const x = x0 + 0.05 + (i + 0.5) * w; if (i !== 2 && i !== 7) { shutter(k, c.green, w - 0.07, 1.3, x, sill + 0.01, z0 + 0.05, Math.PI, { slats: 15 }); k.solid(w, 0.08, x, z0 + 0.05, 6.9, sill, 0, 'nocam'); continue; }
    const up = M4(x, sill + 1.32, z0 + 0.02, 1.12); shutter({ add: (m, g, ...a) => k.add(m, g.applyMatrix4(M4(...a)).applyMatrix4(up)) }, c.green, w - 0.08, 1.28, 0, -1.28, 0, Math.PI, { slats: 15 }); k.beam(c.grey, [x + w * 0.4, sill, z0], [x + w * 0.4, sill + 0.78, z0 - 1.05], 0.025); k.solid(w, 0.12, x, z0 + 0.05, 6.9, sill + 1.25, 0, 'nocam'); }
  for (let i = 0; i < 3; i++) shutter(k, c.green, 0.92, 1.3, x0 + 0.05, sill + 0.01, z0 + 0.5 + i * 0.98, S, { slats: 15 });
  // The end by the stair: boards and a doorway, its door standing open
  const dz = -12.35; k.wall(c.board, [[-1.49, 0], [1.49, 0], [1.49, 2.42], [-1.49, 2.42]], [rect(-(dz - zm), 0.01, 0.95, 2.05)], 0.07, x1, UP, zm, N); for (const [p, q] of [[z0, dz - 0.475], [dz + 0.475, z1]]) k.solid(0.1, q - p, x1, (p + q) / 2, 6.9, UP); k.solid(0.1, 0.95, x1, dz, 6.9, UP + 2.05); leaf(k, c.greenDoor, 0.93, 2.02, x1 + 0.03, UP + 0.03, dz + 0.5, 0.18);
  // Its roof, tucked under the big one
  const a = Math.atan2(0.44, 3.4), l = Math.hypot(0.44, 3.4), rx = (x0 + W + 0.25) / 2 - 0.1, rw = W - x0 + 0.55; k.add(c.board, boxGeo(rw - 0.1, 0.03, l, 1, true), rx, 6.55, zm - 0.12, -a); k.add(c.tinWhite, boxGeo(rw, 0.035, l + 0.1), rx, 6.59, zm - 0.12, -a); k.solid(rw, 3.4, rx, zm - 0.12, [6.38, 6.82], [6.28, 6.72]); k.box(c.board, 0.12, 2.4, 0.12, W - 0.02, UP, z0 + 0.12);
  // The storm doors of the rooms, laid back against the wall, a bench, a coil of rope
  for (const s of [-1, 1]) leaf(k, c.greenDoor, 0.58, 2.15, DOOR.x + s * (DOOR.w / 2 + 0.01), UP + 0.03, z1 - 0.06, Math.PI + s * 0.07, { side: -s, iron: c.iron }); k.add(c.grey, boxGeo(1.7, 0.05, 0.42, 1, true), -2.6, UP + 0.445, z1 - 0.36); for (const s of [-1, 1]) k.add(c.grey, boxGeo(0.07, 0.42, 0.36, 1, true), -2.6 + s * 0.72, UP + 0.21, z1 - 0.36); k.solid(1.7, 0.42, -2.6, z1 - 0.36, UP + 0.47, UP); for (let i = 0; i < 4; i++) k.add(c.rope, new THREE.TorusGeometry(0.2 - i * 0.012, 0.028, 6, 20), -4.6, UP + 0.06 + i * 0.05, -11.0, N);
  o.sill = [2, 7].map((i) => k.world(x0 + 0.05 + (i + 0.5) * w, sill + 0.03, z0 + 0.1)); o.up = { x0: k.o.x + x0, x1: k.o.x + x1, z0: k.o.z + z0, z1: k.o.z + z1, y: k.o.y + UP };
}

/** The kitchen, and the chimney that spreads out over its roof like the foot of a tree. Beside it the stair. */
function kitchen(k, { c }) {
  const x0 = -4.9, x1 = 4.3, z0 = -19.9, z1 = SEAWARD, y0 = 2.2, y1 = 3.9, b = -0.45; k.wall(c.white, [[z0, b], [z1, b], [z1, y1], [z0, y0]], [], 0.4, x0 + 0.2, 0, 0, S); k.wall(c.white, [[-z1, b], [-z0, b], [-z0, y0], [-z1, y1]], [rect(18.85, 1.0, 0.42, 0.85)], 0.4, x1 - 0.2, 0, 0, N); k.wall(c.white, [[-x1, b], [-x0, b], [-x0, y0], [-x1, y0]], [rect(1.9, 0.95, 0.6, 0.9)], 0.4, 0, 0, z0 + 0.2, Math.PI);
  shutter(k, c.green, 0.42, 0.85, x1 - 0.08, 1.0, -18.85, N, { back: c.black }); shutter(k, c.green, 0.6, 0.9, -1.9, 0.95, z0 + 0.06, Math.PI, { back: c.black }); const l = Math.hypot(y1 - y0, z1 - z0), a = Math.atan2(y1 - y0, z1 - z0); k.add(c.roof, boxGeo(x1 - x0 + 0.3, 0.12, l + 0.25), (x0 + x1) / 2, (y0 + y1) / 2 + 0.03, (z0 + z1) / 2 - 0.1, -a); k.solid(x1 - x0 + 0.3, z1 - z0 + 0.25, (x0 + x1) / 2, (z0 + z1) / 2 - 0.12, [y0 + 0.06, y1 + 0.1], b);
  // Chimney: [y, south, north, seaward, landward], one ring over the other
  const C = [[1.9, 0.7, 4.32, -19.92, -14.6], [2.35, 1.05, 4.32, -19.7, -14.7], [2.75, 1.4, 4.3, -19.3, -14.8], [3.25, 1.78, 4.28, -18.75, -14.95], [3.85, 2.12, 4.25, -18.2, -15.1], [4.5, 2.4, 4.2, -17.75, -15.3], [5.1, 2.57, 4.12, -17.45, -15.45], [5.6, 2.66, 4.05, -17.25, -15.55], [5.62, 2.72, 3.98, -17.15, -15.62], [7.75, 2.78, 3.94, -17.05, -15.7]], Q = [];
  for (let i = 1; i < C.length; i++) { const [y, p, q, s, e] = C[i - 1], [Y, P, R, E, G] = C[i]; Q.push([[p, y, e], [q, y, e], [R, Y, G], [P, Y, G]], [[q, y, s], [p, y, s], [P, Y, E], [R, Y, E]], [[q, y, e], [q, y, s], [R, Y, E], [R, Y, G]], [[p, y, s], [p, y, e], [P, Y, G], [P, Y, E]]); if (i > 1 && y < 5.6) k.solid(q - p, e - s, (p + q) / 2, (s + e) / 2, y + 0.1, y0); }
  k.add(c.white, faces(Q)); k.solid(1.2, 1.4, 3.36, -16.38, 8.05, 5); k.add(c.white, boxGeo(1.42, 0.16, 1.6), 3.36, 7.78, -16.38); k.add(c.white, boxGeo(1.26, 0.12, 1.44), 3.36, 7.92, -16.38); k.box(c.white, 0.72, 0.5, 0.95, 3.36, 7.98, -16.38); for (const s of [-1, 1]) k.add(c.black, boxGeo(0.02, 0.26, 0.55), 3.36 + s * 0.355, 8.2, -16.38); k.add(c.black, boxGeo(0.4, 0.26, 0.02), 3.36, 8.2, -16.86);
  // The stair: twenty worn steps against the wall, up to the veranda
  const n = 20, r = UP / n, g = 0.262, sx = 4.95, sw = 1.18, len = n * g, e = sx + sw / 2 - 0.05; for (let i = 0; i < n; i++) { const y = (i + 1) * r, z = z1 - (n - i - 0.5) * g; k.add(c.concrete, boxGeo(sw, r + 0.02, g), sx, y - r / 2 - 0.04, z + 0.02); k.add(c.tread, boxGeo(sw + 0.02, 0.05, g + 0.05), sx, y - 0.025, z - 0.015); k.solid(sw, g, sx, z, y, Math.min(b, y - 0.5)); }
  k.wall(c.white, [[z1 - len, b], [z1, b], [z1, UP - 0.15], [z1 - len, -0.1]], [], 0.14, e, 0, 0, S); k.box(c.concrete, 1.9, 0.42, 1.0, sx + 0.1, -0.3, z1 - len - 0.45); for (let i = 0; i < 6; i++) k.add(c.grey, boxGeo(0.07, 1.0, 0.07, 1), e, UP * (i / 5) + 0.5, z1 - len + (len * i) / 5 + 0.05); for (const v of [0.5, 0.96]) k.beam(c.grey, [e, v, z1 - len], [e, UP + v, z1], 0.05, 0.08); k.solid(0.08, len, e, z1 - len / 2, [0.95, UP + 0.95], [0, UP], 0, 'nocam');
}

/** The grey wooden decks beside the stair, one over the other. */
function decks(k, { c }) {
  const x0 = 5.55, x1 = 9.7, z0 = -14.7, z1 = -9.7, X = 6.45, Y = UP + 2.35, g = c.grey, add = (w, h, d, x, y, z) => k.add(g, boxGeo(w, h, d, 1, true), x, y, z);
  const planks = (a, q, y) => { const n = Math.round((q - z0) / 0.17), xm = (a + x1) / 2; for (let i = 0; i < n; i++) add(x1 - a + ((i * 37) % 5) * 0.012, 0.045, (q - z0) / n - 0.012, xm, y - 0.0225 + ((i * 13) % 3) * 0.003, z0 + ((i + 0.5) * (q - z0)) / n); for (const x of [a + 0.1, xm, x1 - 0.1]) add(0.07, 0.2, q - z0, x, y - 0.15, (z0 + q) / 2); for (const z of [z0 + 0.06, q - 0.06]) add(x1 - a, 0.2, 0.07, xm, y - 0.15, z); k.solid(x1 - a, q - z0, xm, (z0 + q) / 2, y, y - 0.26); };
  planks(x0, z1, UP); planks(X, -10.6, Y); for (const [x, z, h] of [[x0 + 0.15, z0 + 0.1, Y], [X + 0.1, z0 + 0.1, Y], [x1 - 0.1, z0 + 0.1, Y], [X + 0.1, -10.7, Y], [x1 - 0.1, -10.7, Y], [x0 + 0.15, z1 - 0.1, UP], [x1 - 0.1, z1 - 0.1, UP]]) k.box(g, 0.15, h + 0.3, 0.15, x, -0.5, z);
  k.beam(g, [x1 - 0.1, 1.9, z0 + 0.1], [X + 1.0, UP - 0.2, z0 + 0.1], 0.1); k.beam(g, [x1 - 0.1, 1.9, z0 + 0.1], [x1 - 0.1, UP - 0.2, z0 + 1.9], 0.1); k.beam(g, [x1 - 0.1, 1.9, z1 - 0.1], [x1 - 0.1, UP - 0.2, z1 - 1.9], 0.1); k.beam(g, [x0 + 0.15, 2.2, z1 - 0.1], [x0 + 1.6, UP - 0.2, z1 - 0.1], 0.1);
  for (const [p, q, y] of [[[x0 + 0.02, z0 + 0.05], [x1 - 0.05, z0 + 0.05], UP], [[x1 - 0.05, z0 + 0.05], [x1 - 0.05, z1 - 0.05], UP], [[x1 - 0.05, z1 - 0.05], [x0 + 0.02, z1 - 0.05], UP], [[x0 + 0.02, z0 + 0.05], [x1 - 0.05, z0 + 0.05], Y], [[x1 - 0.05, z0 + 0.05], [x1 - 0.05, -10.65], Y], [[x1 - 0.05, -10.65], [X + 0.05, -10.65], Y], [[X + 0.05, -10.65], [X + 0.05, -13.68], Y]]) railing(k, g, p, q, y);
  // Steps from the lower one to the upper one: they begin where one comes out of the house, and end on a landing at the corner toward the sea
  for (let i = 0; i < 9; i++) { const y = UP + ((i + 1) * 2.35) / 9 - 0.01, z = -11.385 - i * 0.27; add(0.74, 0.045, 0.3, 6.03, y - 0.022, z); k.solid(0.78, 0.29, 6.03, z, y, y - 0.2); } for (const x of [5.66, 6.4]) k.beam(g, [x, UP + 0.02, -11.12], [x, Y, -13.68], 0.05, 0.2); for (let i = 0; i < 6; i++) add(0.93, 0.045, 0.156, 5.985, Y - 0.0225, z0 + 0.09 + i * 0.168); k.solid(0.95, 1.04, 5.98, -14.18, Y, Y - 0.2); for (const z of [z0 + 0.06, -13.72]) add(0.95, 0.18, 0.06, 5.98, Y - 0.135, z);
  railing(k, g, [5.56, -13.72], [5.56, z0 + 0.05], Y, { post: 1.2 }); k.box(g, 0.08, 1.02, 0.08, 6.4, UP, -11.18, { solid: false }); k.beam(g, [6.4, UP + 0.98, -11.18], [6.4, Y + 0.3, -13.0], 0.05, 0.07);
}

/** Next door: a long warehouse that lost its roof a hundred years ago. */
export function buildWarehouse(level, { c }, at) {
  const k = new TownKit(level.physics, at), R = rng(12), wall = (a, b, lo, hi, seed, ...l) => ruinWall(k, c.ruin, a, b, { lo, hi, seed, t: 0.46, open: l.map(([p, w = 1.1, s = 0.7, h = 2.05]) => [p, p + w, s, h]) }), x0 = -3.4, x1 = 4.5, z0 = -1.6, z1 = 9.4;
  // Toward the road the big room with a cross wall, toward the sea a smaller one that has mostly fallen down
  wall([x0, z0], [x0, z1], 2.1, 3.0, 3, [1.0, 1.0, 0], [3.9], [8.7, 1.0, 0.8, 2.0]); wall([x1, z1], [x1, z0], 1.8, 2.95, 4, [1.4], [4.2, 1.5, 0, 2.2], [7.6]); wall([x0, z1], [x1, z1], 2.2, 3.1, 5, [1.6, 1.2, 0.8, 2.1], [5.0, 1.2, 0.8, 2.1]); wall([x1, z0], [x0, z0], 1.6, 2.9, 6, [3.0, 1.6, 0, 2.2]); wall([x0, 4.6], [x1, 4.6], 1.0, 2.7, 7, [2.6, 1.5, 0, 2.1]);
  wall([-3.8, -8.6], [-3.8, -4.4], 0.9, 2.5, 8, [1.3, 1.3, 0.75, 2.0]); wall([-3.8, -8.6], [1.6, -8.6], 0.6, 2.4, 9, [2.4, 1.3, 0, 2.0]); wall([1.6, -8.6], [1.6, -3.4], 0.3, 1.9, 14); wall([1.6, -3.4], [4.5, -1.6], 0.2, 1.2, 17);
  // Fallen stone along the walls, and roof timbers nobody has picked up
  rubble(k, c.coral, R, 110, 0.4, -5, 8, 7, 0, { max: 0.42 }); rubble(k, c.coral, R, 80, 0.4, 4.0, 7, 10, 0, { max: 0.3 }); for (const [a, b, w] of [[[-1.6, 0.06, -7.2], [1.3, 1.3, -5.2], 0.12], [[-2.2, 0.08, -5.6], [0.8, 0.12, -6.6], 0.14], [[-2.6, 0.05, 6.4], [0.4, 0.9, 9.1], 0.13], [[0.6, 0.07, 1.0], [3.4, 0.09, 2.2], 0.14], [[2.6, 0.05, 0.4], [4.2, 1.9, 0.8], 0.11]]) k.beam(c.grey, a, b, w, w * 0.8);
  k.finish(level.scene); return k;
}
