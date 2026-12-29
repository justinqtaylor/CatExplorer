import * as THREE from 'three';
import { rng, TAU } from '../../../core/util.js';
import { photo } from '../../../photo/state.js';
import { canvasTexture } from '../../../world/textures.js';
import { TownKit, boxGeo, faces, railing, rect, shutter } from './parts.js';
import { plastered } from './seawall.js';

// Pirates Hideaway, a holiday house on the land side of the main road: a low wing, a porch with a balcony on top of it, and a part with two floors. An outside stair with a quarter turn goes up to the apartment, see hideroom.js: one room, and a small bedroom behind the balcony. Another stair comes down from its back door.
// Local +z looks at the road, z = 0 is the front of the house, x runs to the right as seen from the road. Only the porch, the balcony, the apartment and its back landing are open.
// Everything here is counted from the place of the house in ../homes.js. Move that, and all of it moves.

const V = THREE.Vector3, HALF = Math.PI / 2;
/** Floor upstairs, the ends of the three parts along x, how deep the house is, how far back the porch goes and how far out, the walls. */
export const F = 2.8, X = { wing: -7.3, porch: -1.9, flat: 1.5, end: 6.3 }, D = -6.4, BACK = -2.1, OUT = 1.72, T = 0.15;
/** The openings of the apartment: from, to, how far up from its floor, how high. */
export const HOLES = { screen: [1.7, 2.5, 0, 2.03], sink: [3.95, 4.95, 1.08, 0.98], plank: [-3.15, -2.4, 0, 2.0], back: [3.72, 4.52, 1.0, 0.95], rear: [1.85, 2.65, 0, 2.03], bed: [-0.75, 0.35, 0.95, 1.05], shut: [-1.02, 0.62, 0.72, 1.3] };
export const PITCH = 0.25, MID = D / 2;
/** The white panels under the roof of the apartment, over a place at z. */
export const ceiling = (z) => 5.08 + PITCH * (-MID - Math.abs(z - MID));
/** The stair at the front: the upper flight runs along z from z0 with `n` steps to a landing at height y, from z1 to z2, the other one from there along x with `low` steps to its foot. `g`: how deep a step is. */
export const STAIR = { x0: X.flat + 0.03, x1: 2.75, z0: 0.75, z1: 2.3, z2: 3.4, y: 1.2, g: 0.2214, n: 8, low: 6, foot: X.flat + 0.03 - 5 * 0.2214 };
const FRONT = 1.3, GX = (X.porch + X.flat) / 2, roofTop = (z) => ceiling(z) + 0.12, wingTop = (z) => 3.0 + 0.33 * (-MID - Math.abs(z - MID)), gableTop = (x) => 6.33 - 0.7 * Math.abs(x - GX), under = (x) => gableTop(x) - 0.06;
/** The bedroom: its walls from the inside, where its ceiling is highest, and how high that is over a place at x. */
export const BED = { x0: X.porch + T, x1: X.flat, z0: D + T, z1: BACK - T, mid: GX, top: (x) => gableTop(x) - 0.1 };
/** Behind the house: the landing at the back door, from x to x, how far it reaches out, and where its stair touches the ground. */
export const REAR = { x0: X.flat, x1: 2.95, z: D - 1.05, foot: X.flat - 3.1, n: 14 };

export const pieces = (a, b, cut) => { let r = [[a, b]]; for (const [p, q] of cut) r = r.flatMap(([s, e]) => (q <= s || p >= e ? [[s, e]] : [[s, p], [q, e]])); return r.filter(([s, e]) => e - s > 0.02); };
const arch = (x, y, w, h, n = 14) => { const r = w / 2, p = [[x - r, y], [x + r, y]]; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI; p.push([x + Math.cos(a) * r, y + h - r + Math.sin(a) * r]); } return p; };
/** How a wall lies: its turn, which way its own length runs, and the way it looks. */
const LIE = { front: [0, 1, 0, 1], back: [Math.PI, -1, 0, -1], right: [HALF, -1, 1, 0], left: [-HALF, 1, -1, 0] };

/** A wall from a to b with openings, its outside at `at`. `top` is its height, or gives the height at a place along it; `bend` is where that has a corner. Holes: [from, to, y, h, arched]. */
function wall(k, mat, lie, at, a, b, y0, top, holes = [], bend = []) {
  const [ry, s, nx, nz] = LIE[lie], h = typeof top === 'number' ? () => top : top, U = (list) => (s < 0 ? list.map(([u, y]) => [-u, y]).reverse() : list); k.wall(mat, U([[a, y0], [b, y0], ...[b, ...bend, a].map((q) => [q, h(q)])]), holes.map(([p, q, y, l, round]) => U(round ? arch((p + q) / 2, y, q - p, l) : rect((p + q) / 2, y, q - p, l))), T, nx ? at - (nx * T) / 2 : 0, 0, nz ? at - (nz * T) / 2 : 0, ry);
}
/** What stops the cat in the walls of the apartment. Only the doors are holes, the windows have glass in them. */
function stop(k, lie, at, a, b, holes) {
  const [, , nx, nz] = LIE[lie], top = nx ? roofTop : () => roofTop(0), cuts = nx ? [a, MID, b] : [a, b], put = (p, q, lo, hi) => (nx ? k.solid(T, q - p, at - (nx * T) / 2, (p + q) / 2, [hi(p), hi(q)], lo) : k.solid(q - p, T, (p + q) / 2, at - (nz * T) / 2, hi(0), lo));
  for (let i = 1; i < cuts.length; i++) { const p = cuts[i - 1], q = cuts[i]; for (const [s, e] of pieces(p, q, holes)) put(s, e, F, top); for (const [s, e, y, h] of holes) { const s1 = Math.max(p, s), e1 = Math.min(q, e); if (e1 - s1 > 0.02) put(s1, e1, F + y + h, top); } }
}
/** One side of a roof, corrugated iron on white boards, from its lower edge to its upper one. It rises along z, or along x when `turn` is set. */
function slope(k, c, a, b, [p, yp], [q, yq], { turn = false, edge = 0.16, ends = [-1, 1] } = {}) {
  const l = Math.hypot(q - p, yq - yp), ang = Math.atan2(yq - yp, q - p), m = (a + b) / 2, w = b - a, n = (p + q) / 2, y = (yp + yq) / 2, put = (mat, g, u, h) => { g.rotateX(-ang); turn ? k.add(mat, g.rotateY(HALF), n, h, m + u) : k.add(mat, g, m + u, h, n); };
  put(c.tinWhite, boxGeo(w, 0.02, l), 0, y); put(c.trim, boxGeo(w - 0.06, 0.05, l - 0.05), 0, y - 0.045); for (const e of ends) put(c.trim, boxGeo(0.035, edge, l), e * (w / 2 - 0.01), y - edge / 2 + 0.012);
  const up = [yp + 0.01, yq + 0.01]; if (p > q) up.reverse(); const low = up.map((v) => v - 0.13); turn ? k.solid(w, Math.abs(q - p), n, m, up, low, HALF) : k.solid(w, Math.abs(q - p), m, n, up, low);
}
/** The bent sheet over a ridge that is l long: a strip down each side of it, as steep as the roof. It runs along x, or along z with ry = 0. */
function cap(k, c, pitch, l, at, ry = HALF) { const a = Math.atan(pitch), w = 0.17; for (const s of [-1, 1]) k.add(c.tinWhite, boxGeo(w, 0.012, l).translate((s * w) / 2 - s * 0.004, 0, 0).rotateZ(-s * a).translate(0, 0.028, 0).rotateY(ry), ...at); }
/** A shutter of plain brown boards with two battens, hinged at x, z and turned by ry. */
function boards(k, mat, w, h, x, y, z, ry) {
  const cs = Math.cos(ry), sn = Math.sin(ry), n = Math.round(w / 0.13), put = (g, u, v, d) => k.add(mat, g, x + u * cs + d * sn, y + v, z - u * sn + d * cs, 0, ry); for (let i = 0; i < n; i++) put(boxGeo(w / n - 0.006, h, 0.026, 1, true), (w * (i + 0.5)) / n, h / 2, 0); for (const v of [0.14, h - 0.14]) for (const d of [-1, 1]) put(boxGeo(w - 0.03, 0.08, 0.018, 1, true), w / 2, v, d * 0.02);
}
/** The white bars of a window, `cols` by `rows` panes, with black glass unless there is a room behind it. */
function bars(k, c, lie, at, [p, q, y, h], cols, rows, dark = true) {
  const [ry, , nx, nz] = LIE[lie], w = q - p, m = (p + q) / 2, put = (mat, bw, bh, bd, u, v, d) => k.add(mat, boxGeo(bw, bh, bd, 0.5), nx ? at + nx * d : m + u, y + v, nz ? at + nz * d : m + u, 0, ry), f = 0.05, deep = -0.07; for (const e of [-1, 1]) put(c.trim, f, h, 0.06, (e * (w - f)) / 2, h / 2, deep); for (const v of [f / 2, h - f / 2]) put(c.trim, w, f, 0.06, 0, v, deep);
  for (let i = 1; i < cols; i++) put(c.trim, 0.02, h, 0.026, -w / 2 + (w * i) / cols, h / 2, deep); for (let i = 1; i < rows; i++) put(c.trim, w, i * 2 === rows ? 0.04 : 0.02, 0.028, 0, (h * i) / rows, deep); if (dark) put(c.glass, w, h, 0.02, 0, h / 2, deep - 0.03); put(c.trim, w + 0.14, 0.05, 0.16, 0, -0.025, 0.03);
}
/** The half circle over the two windows of the wing: a fan of panes. */
function fan(k, c, x, y, r, z) {
  const ring = (a, b, d) => { const s = new THREE.Shape(); s.absarc(0, 0, a, 0, Math.PI, false); s.absarc(0, 0, b, Math.PI, 0, true); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 18 }).translate(0, 0, -d / 2); }; k.add(c.trim, ring(r, r - 0.05, 0.06), x, y, z); k.add(c.trim, ring(r * 0.44, r * 0.44 - 0.022, 0.028), x, y, z); k.add(c.glass, new THREE.CircleGeometry(r, 20, 0, Math.PI), x, y, z - 0.02); k.add(c.trim, boxGeo(2 * r, 0.05, 0.062), x, y, z);
  for (let i = 1; i < 6; i++) { const a = (i / 6) * Math.PI; k.beam(c.trim, [x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42, z], [x + Math.cos(a) * (r - 0.02), y + Math.sin(a) * (r - 0.02), z], 0.02, 0.026); }
}
/** The rail of the balcony: thin posts, and on top of them two lines that climb toward the middle. */
function balusters(k, m, a, b) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), at = (t, y) => [a[0] + (b[0] - a[0]) * t, F + y, a[1] + (b[1] - a[1]) * t], top = 1.04; k.beam(m, at(0, top), at(1, top), 0.045, 0.08); k.beam(m, at(0, 0.1), at(1, 0.1), 0.05, 0.045); k.beam(m, at(0, 0.76), at(1, 0.76), 0.04, 0.04); for (const e of [0, 1]) { k.beam(m, at(e, 0.78), at(0.5, top - 0.03), 0.032, 0.036); k.beam(m, at(e, top - 0.03), at(e ? 0.72 : 0.28, 0.78), 0.026, 0.03); }
  const n = Math.round(l / 0.115); for (let i = 1; i < n; i++) k.beam(m, at(i / n, 0.1), at(i / n, 0.76), 0.03); k.solid(l, 0.08, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, F + top + 0.03, F, -Math.atan2(b[1] - a[1], b[0] - a[0]), 'nocam');
}

/** The name on the balcony and the painted bird by the door, on one sheet. */
const paintings = () => canvasTexture(1024, 512, (g) => {
  g.fillStyle = '#eceae3'; g.fillRect(0, 0, 1024, 512); g.fillStyle = '#3b2a20'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = 'small-caps 700 84px Georgia, serif'; g.fillText('Pirates  Hideaway', 512, 50, 980);
  // A parrot on a stick, with a hat that is too big for it
  const p = (c, f) => { g.fillStyle = c; g.beginPath(); f(); g.fill(); }; g.save(); g.translate(150, 325); p('#7a5a38', () => g.rect(-120, 92, 240, 15)); p('#1f6f8c', () => { g.moveTo(-8, 70); g.quadraticCurveTo(-48, 150, -66, 180); g.quadraticCurveTo(-24, 172, 34, 84); }); p('#c4372c', () => { g.moveTo(-6, 80); g.quadraticCurveTo(-24, 150, -34, 186); g.quadraticCurveTo(2, 160, 32, 84); }); p('#2f8a4c', () => { g.moveTo(-34, -70); g.bezierCurveTo(-78, 0, -62, 90, 4, 100); g.bezierCurveTo(66, 92, 70, 10, 40, -70); }); p('#e2b93b', () => g.ellipse(18, 34, 32, 52, 0.12, 0, TAU)); p('#1d6240', () => { g.moveTo(-44, -30); g.bezierCurveTo(-92, 30, -70, 90, -34, 118); g.bezierCurveTo(-10, 60, -10, 10, -44, -30); }); p('#2f8a4c', () => g.arc(4, -80, 46, 0, TAU));
  p('#f3efe2', () => g.ellipse(22, -80, 22, 19, 0, 0, TAU)); p('#17181a', () => g.arc(26, -82, 7, 0, TAU)); p('#d98a2b', () => { g.moveTo(42, -98); g.quadraticCurveTo(84, -92, 64, -48); g.quadraticCurveTo(58, -68, 38, -64); }); p('#1b1c20', () => { g.moveTo(-74, -108); g.quadraticCurveTo(0, -84, 78, -112); g.quadraticCurveTo(50, -186, 4, -178); g.quadraticCurveTo(-44, -186, -74, -108); }); g.strokeStyle = '#e2b93b'; g.lineWidth = 6; g.beginPath(); g.moveTo(-72, -108); g.quadraticCurveTo(0, -84, 76, -112); g.stroke(); p('#efeadb', () => { g.moveTo(4, -166); g.lineTo(24, -146); g.lineTo(4, -122); g.lineTo(-16, -146); }); p('#8a5a34', () => { g.rect(-12, 90, 9, 20); g.rect(12, 90, 9, 20); }); g.restore();
});
const cut = (w, h, [x, y, a, b]) => { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (x + 1 + u.getX(i) * (a - 2)) / 1024, 1 - (y + 1 + (1 - u.getY(i)) * (b - 2)) / 512); return g; };

/** A wall of stones laid without mortar, both sides, from x0 to x1. */
export function dry(k, mats, x0, x1, z, y0, y1, t) {
  if (photo.on) { const Q = rng(77), m = [0xe9dccb, 0xdfcdb9, 0xd0bda8, 0xefe6da, 0xd9c0ab].map((h) => mats.lime(h, 1)); k.box(mats.lime(0x8d8172, 1), x1 - x0, y1 - y0, t - 0.15, (x0 + x1) / 2, y0, z, { solid: false }); for (const s of [-1, 1]) for (const { g, k: c } of photo.rubbleFace(Q, x1 - x0, y1 - y0)) k.add(m[(c * 5) | 0], g, s > 0 ? x0 : x1, y0, z + s * (t / 2 - 0.075), 0, s > 0 ? 0 : Math.PI); return; }
  const R = rng(412), mat = [0xd3c8b8, 0xc6b9a7, 0xb8ab9b, 0xddd4c8, 0xc2b19e].map((h) => mats.lime(h, 0.05)), stones = [1, 2, 3, 4, 5].map((s) => { const g = new THREE.IcosahedronGeometry(0.5, 2), p = g.attributes.position, v = new V(), Q = rng(s * 31), flat = Array.from({ length: 12 }, () => [new V(Q() - 0.5, Q() - 0.5, Q() - 0.5).normalize(), Q.range(0.27, 0.42)]); flat.push([new V(0, 0, 1), 0.3], [new V(0, 0, -1), 0.3], [new V(0, 1, 0), 0.38], [new V(0, -1, 0), 0.38]); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const [n, d] of flat) { const h = v.dot(n) - d; if (h > 0) v.addScaledVector(n, -h); } p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i < N.count; i++) if (v.fromBufferAttribute(N, i).lengthSq() < 0.5) N.setXYZ(i, 0, 1, 0); return g; });
  k.box(mats.lime(0x7d7363, 0.05), x1 - x0, y1 - y0, t - 0.2, (x0 + x1) / 2, y0, z, { solid: false }); for (const s of [-1, 1]) for (let y = y0; y < y1 - 0.03;) { let h = R.range(0.13, 0.23); if (y1 - y - h < 0.1) h = y1 - y; for (let x = x0 - R() * 0.12; x < x1;) { const w = R.range(0.13, 0.4) * (h > 0.18 ? 1.15 : 0.95), g = stones[(R() * 5) | 0].clone(); g.scale(w * 1.27, h * R.range(1.22, 1.42), 0.32); k.add(mat[(R() * 5) | 0], g, Math.min(x1 - w / 2, x + w / 2), y + h / 2 + R.range(-0.012, 0.012), z + s * (t / 2 - 0.115 + R() * 0.03), 0, R.range(-0.09, 0.09), R.range(-0.1, 0.1)); x += w; } y += h; }
}
/** A chair of white boards, low and leaning back. */
function chair(k, c, x, y, z, ry) {
  const cs = Math.cos(ry), sn = Math.sin(ry), put = (w, h, d, u, v, e, rx = 0) => k.add(c.board, boxGeo(w, h, d, 1, true).applyMatrix4(new THREE.Matrix4().makeRotationX(rx)), x + u * cs + e * sn, y + v, z - u * sn + e * cs, 0, ry); for (let i = 0; i < 5; i++) put(0.52, 0.02, 0.088, 0, 0.36 - i * 0.017, 0.22 - i * 0.1, -0.17); for (let i = 0; i < 5; i++) put(0.098, 0.72, 0.02, -0.212 + i * 0.106, 0.62, -0.36, -0.32); for (const s of [-1, 1]) { put(0.1, 0.022, 0.62, s * 0.31, 0.55, -0.02); put(0.05, 0.55, 0.05, s * 0.3, 0.275, 0.24); put(0.05, 0.55, 0.05, s * 0.3, 0.275, -0.3); }
  k.solid(0.6, 0.5, x + 0.02 * sn, z + 0.02 * cs, y + 0.37, y, ry, 'nocam'); k.solid(0.56, 0.1, x - 0.36 * sn, z - 0.36 * cs, y + 0.85, y + 0.3, ry, 'nocam');
}

/** The low wing, shut: two windows with a fan of panes on top, a door between them, a slim post under the eaves. */
function wing(k, c, white) {
  const w1 = [-6.55, -5.6, 0.92, 1.43, 1], w2 = [-3.05, -2.1, 0.92, 1.43, 1], door = [-4.85, -3.99, 0.06, 2.02], rear = [-3.4, -2.55, 0.06, 2.0], side = [-3.75, -2.65, 0.95, 1.1], small = [-6.3, -5.35, 0.95, 1.1], m = (X.wing + X.porch) / 2, l = X.porch - X.wing;
  wall(k, white, 'front', 0, X.wing, X.porch, -0.4, 2.96, [w1, w2, door]); wall(k, white, 'left', X.wing, D, 0, -0.4, (z) => wingTop(z) - 0.05, [side], [MID]); wall(k, white, 'back', D, X.wing, X.porch, -0.4, 2.96, [small, rear]); k.solid(l, -D, m, MID, 2.94, -0.5);
  for (const [a, b, y, h] of [w1, w2]) { const r = (b - a) / 2; bars(k, c, 'front', 0, [a, b, y, h - r], 4, 4); fan(k, c, (a + b) / 2, y + h - r, r, -0.07); } bars(k, c, 'left', X.wing, side, 3, 4); bars(k, c, 'back', D, small, 3, 4);
  for (const [n, at, [a, b, y, h]] of [[1, 0, door], [-1, D, rear]]) { const q = (a + b) / 2, w = b - a, put = (mat, bw, bh, d, u, v, e) => k.add(mat, boxGeo(bw, bh, d), q + u, y + v, at + n * e); put(c.trim, w, h, 0.04, 0, h / 2, -0.07); for (const s of [-1, 1]) { put(c.board, 0.27, 0.62, 0.014, s * 0.18, 0.5, -0.048); put(c.board, 0.27, 0.86, 0.014, s * 0.18, 1.42, -0.048); put(c.trim, 0.07, h + 0.07, 0.03, s * (w / 2 + 0.035), h / 2, 0.012); } put(c.trim, w + 0.14, 0.07, 0.03, 0, h + 0.035, 0.012); k.add(c.chrome, new THREE.SphereGeometry(0.032, 12, 8), q + n * 0.33, y + 1.0, at - n * 0.01); }
  const x0 = X.wing - 0.3, w = X.porch - x0, q = (x0 + X.porch) / 2, e = 0.75; for (const z of [e, D - 0.45]) slope(k, c, x0, X.porch, [z, wingTop(z)], [MID, wingTop(MID)]); cap(k, c, 0.33, w, [q, wingTop(MID), MID]); k.box(c.trim, w, 0.13, 0.035, q, wingTop(e) - 0.12, e - 0.01, { solid: false }); k.box(c.trim, w - 0.05, 0.02, e - 0.02, q, wingTop(e) - 0.05, e / 2, { solid: false }); k.box(c.trim, 0.09, wingTop(e) + 0.38, 0.09, X.wing - 0.18, -0.45, 0.62, { tag: 'nocam' });
}
/** The middle: closed behind the porch. Its roof has its point to the road and covers the balcony too. */
function middle(k, c, white) {
  const up = ([a, b, y, h]) => [a, b, F + y, h], low = [-1.0, 0.6, 0.12, 2.08], high = up(HOLES.shut), b1 = up(HOLES.bed), w = X.flat - X.porch; wall(k, white, 'front', BACK, X.porch, X.flat, -0.4, under, [low, high], [GX]); wall(k, white, 'back', D, X.porch, X.flat, -0.4, under, [b1], [GX]); wall(k, white, 'left', X.porch, D, 0, -0.4, 5.09);
  k.solid(w, BACK - D, GX, (BACK + D) / 2, F, -0.5); k.solid(T, -D, X.porch + T / 2, D / 2, 5.0, -0.5); for (const z of [BACK - T / 2, D + T / 2]) for (const [a, b] of [[X.porch, GX], [GX, X.flat]]) k.solid(T, b - a, (a + b) / 2, z, [under(a), under(b)], F, HALF); for (const s of [-1, 1]) { shutter(k, c.brownDark, 0.8, 2.08, GX + s * 0.4, 0.12, BACK - 0.03); shutter(k, c.brownDark, 0.81, 1.3, GX + s * 0.41, F + 0.72, BACK - 0.03); } bars(k, c, 'back', D, b1, 4, 4, false);
  // On the side of the apartment the roof only reaches out in front of it, or its edge would stand in the room
  for (const [a, b, x, ends] of [[D - 0.3, OUT + 0.3, X.porch - 0.25, [-1, 1]], [0.01, OUT + 0.3, X.flat + 0.25, [1]], [D - 0.3, 0.01, X.flat, [-1]]]) slope(k, c, a, b, [x, gableTop(x)], [GX, gableTop(GX)], { turn: true, edge: 0.2, ends }); cap(k, c, 0.7, OUT + 0.6 - D, [GX, gableTop(GX), (OUT + D) / 2], 0);
  // Posts from the ground to the roof, beams, and the floor of the balcony
  const px = [X.porch + 0.06, GX + 0.02, X.flat - 0.06], pz = OUT - 0.08; for (const x of px) k.box(c.brownDark, 0.1, F + 2.6, 0.1, x, -0.45, pz, { tag: 'nocam' }); for (const x of [px[0], px[2]]) k.box(c.brownDark, 0.1, F + 2.6, 0.1, x, -0.45, 0.06, { tag: 'nocam' });
  k.box(c.trim, w + 0.16, 0.2, 0.11, GX, F + 2.13, pz, { solid: false }); for (const x of [px[0], px[2]]) k.box(c.trim, 0.09, 0.16, pz - BACK, x, F + 2.16, (pz + BACK) / 2, { solid: false }); for (let i = 0; i < 27; i++) k.box(c.weathered, w - T, 0.035, 0.136, GX + T / 2, F - 0.035, BACK + 0.07 + i * 0.1405, { solid: false }); for (let i = 0; i < 6; i++) k.box(c.brownDark, 0.06, 0.17, OUT - BACK - 0.1, X.porch + 0.25 + i * 0.58, F - 0.205, (OUT + BACK) / 2, { solid: false });
  k.solid(w, OUT - BACK, GX, (OUT + BACK) / 2, F, F - 0.2); k.box(c.board, w + 0.06, 0.25, 0.04, GX, F - 0.25, OUT + 0.01, { solid: false }); for (const [x, a] of [[X.porch - 0.01, 0], [X.flat + 0.01, STAIR.z0]]) k.box(c.board, 0.035, 0.22, OUT - a, x, F - 0.23, (OUT + a) / 2, { solid: false });
  const m = c.trim; balusters(k, m, [px[0] + 0.05, pz], [px[1] - 0.05, pz]); balusters(k, m, [px[1] + 0.05, pz], [px[2] - 0.05, pz]); balusters(k, m, [px[0], 0.11], [px[0], pz - 0.05]); balusters(k, m, [px[2], STAIR.z0 + 0.07], [px[2], pz - 0.05]); k.box(c.brownDark, 0.09, 1.1, 0.09, px[2], F, STAIR.z0 + 0.02, { tag: 'nocam' });
}
/** The part with two floors. Downstairs is shut. */
function flat(k, c, white) {
  const H = HOLES, up = ([a, b, y, h]) => [a, b, F + y, h], eave = roofTop(0) - 0.05, rim = (z) => roofTop(z) - 0.05, small = [4.97, 5.67, 0.9, 0.86], b0 = [2.4, 3.3, 0.95, 1.05], s0 = [-3.6, -2.6, 0.95, 1.05]; wall(k, white, 'front', 0, X.flat, X.end, -0.4, eave, [up(H.screen), up(H.sink), small]); wall(k, white, 'back', D, X.flat, X.end, -0.4, eave, [up(H.back), up(H.rear), b0]); wall(k, white, 'right', X.end, D, 0, -0.4, rim, [s0], [MID]); wall(k, white, 'left', X.flat, D, 0, -0.4, rim, [up(H.plank)], [MID]);
  k.solid(X.end - X.flat, -D, (X.flat + X.end) / 2, MID, F, -0.5); stop(k, 'front', 0, X.flat, X.end, [H.screen]); stop(k, 'back', D, X.flat, X.end, [H.rear]); stop(k, 'right', X.end, D, 0, []); stop(k, 'left', X.flat, D, 0, [H.plank]);
  bars(k, c, 'front', 0, small, 3, 4); bars(k, c, 'back', D, b0, 3, 4); bars(k, c, 'right', X.end, s0, 3, 4); bars(k, c, 'front', 0, up(H.sink), 3, 4, false); bars(k, c, 'back', D, up(H.back), 2, 5, false); for (const s of [-1, 1]) k.add(c.trim, boxGeo(0.56, 0.05, 0.24), 5.3 + s * 0.235, 1.98, 0.12, 0, 0, -s * 0.62); k.wall(white, [[-0.42, 0], [0.42, 0], [0, 0.29]], [], 0.1, 5.3, 1.82, 0.05); k.box(c.trim, 0.86, 0.05, 0.12, 5.3, 1.79, 0.05, { solid: false }); // a little roof over the small window
  const x0 = X.flat - 0.02, x1 = X.end + 0.28, w = x1 - x0, q = (x0 + x1) / 2; for (const z of [0.36, D - 0.36]) { const s = z > 0 ? 1 : -1; slope(k, c, x0, x1, [z, roofTop(z)], [MID, roofTop(MID)]); k.box(c.trim, w, 0.17, 0.035, q, roofTop(z) - 0.16, z - s * 0.01, { solid: false }); k.box(c.trim, w - 0.05, 0.02, 0.35, q, roofTop(z) - 0.075, z - s * 0.18, { solid: false }); } cap(k, c, PITCH, w, [q, roofTop(MID), MID]);
  const [a, b, y] = H.sink; boards(k, c.brownDark, 0.5, 1.04, a - 0.02, F + y - 0.03, 0.035, Math.PI); boards(k, c.brownDark, 0.5, 1.04, b + 0.03, F + y - 0.03, 0.05, -1.22); k.box(c.brownDark, 1.1, 0.06, 0.1, (a + b) / 2, F + y - 0.06, 0.03, { solid: false }); k.box(c.brownDark, 0.1, 2.0, 0.06, X.end - 0.08, F + 0.18, 0.03, { solid: false });
}
/** One board of the rails, sawn like lace: 14 cm wide and 76 cm high, its foot at zero. */
const lace = () => {
  const half = [[0.05, 0], [0.052, 0.022], [0.042, 0.032], [0.068, 0.046], [0.068, 0.2], [0.03, 0.206], [0.03, 0.232], [0.047, 0.246], [0.064, 0.272], [0.069, 0.305], [0.06, 0.34], [0.046, 0.366]], right = [...half, ...half.map(([u, v]) => [u, 0.76 - v]).reverse()], s = new THREE.Shape([...right, ...right.map(([u, v]) => [-u, v]).reverse()].map((p) => new THREE.Vector2(...p)));
  for (const up of [0, 1]) { const y = (v) => (up ? 0.76 - v : v); s.holes.push(new THREE.Path([[0, 0.278], [0.011, 0.29], [0, 0.302], [-0.011, 0.29]].map(([u, v]) => new THREE.Vector2(u, y(v))))); for (const e of [-1, 1]) s.holes.push(new THREE.Path([[0.046, 0.176], [0.03, 0.168], [0.021, 0.142], [0.024, 0.1], [0.033, 0.142], [0.044, 0.156]].map(([u, v]) => new THREE.Vector2(e * u, y(v))))); }
  return new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false }).translate(0, 0, -0.01);
};
/** A rail of such boards between two wine red bars, from [x, z] at height ya to [x, z] at height yb, level or down a flight. */
function sawn(k, c, board, a, b, ya, yb = ya) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), up = (yb - ya) / l, ry = -Math.atan2(dz, dx), n = Math.round(l / 0.152), bar = (v, wide, high) => { const g = boxGeo(l, high, wide, 1, true), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, P.getY(i) + P.getX(i) * up); g.computeVertexNormals(); k.add(c.wine, g, (a[0] + b[0]) / 2, (ya + yb) / 2 + v, (a[1] + b[1]) / 2, 0, ry); };
  bar(0.1, 0.075, 0.05); bar(0.14, 0.045, 0.03); bar(0.93, 0.095, 0.045); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, g = board.clone(), P = g.attributes.position; for (let j = 0; j < P.count; j++) P.setY(j, P.getY(j) + P.getX(j) * up); k.add(c.mint, g, a[0] + dx * t, ya + (yb - ya) * t + 0.152, a[1] + dz * t, 0, ry); }
  k.solid(l, 0.07, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, [ya + 0.97, yb + 0.97], [ya, yb], ry, 'nocam');
}
/** The stair: from the landing at the screen door towards the road, then over a second landing a quarter turn to the right, so that it ends in front of the porch and not in the hedge. */
function stair(k, c) {
  const { x0, x1, z0, z1, z2, y, g, n, low, foot } = STAIR, w = x1 - x0, m = (x0 + x1) / 2, d = z2 - z1, q = (z1 + z2) / 2, step = F / (n + low), a = x0 + 0.035, b = x1 - 0.035, e = z1 + 0.035, f = z2 - 0.035, plank = (pw, pd, x, top, z) => k.box(c.tread, pw, 0.045, pd, x, top - 0.045, z, { solid: false });
  for (let i = 0; i < 6; i++) plank(w, 0.121, m, F, 0.065 + i * 0.126); for (let i = 0; i < 8; i++) plank(w, 0.132, m, y, z1 + (d / 8) * (i + 0.5)); for (let i = 1; i < n; i++) for (const o of [-0.067, 0.067]) plank(w - 0.05, 0.13, m, F - step * i, z0 + g * (i - 0.5) + 0.02 + o); for (let i = 1; i < low; i++) for (const o of [-0.067, 0.067]) plank(0.13, d - 0.05, x0 - g * (i - 0.5) - 0.02 - o, y - step * i, q);
  for (const x of [x0 + 0.02, x1 - 0.02]) k.beam(c.brownDark, [x, F - 0.2, z0 - 0.05], [x, y + step - 0.2, z1 + 0.02], 0.05, 0.24); for (const z of [z1 + 0.02, z2 - 0.02]) { k.beam(c.brownDark, [x0 + 0.03, y - 0.17, z], [foot + 0.02, -0.08, z], 0.24, 0.05); k.box(c.brownDark, w, 0.16, 0.05, m, y - 0.205, z, { solid: false }); } for (const x of [x0 + 0.02, m, x1 - 0.02]) k.box(c.brownDark, 0.05, 0.16, d - 0.1, x, y - 0.205, q, { solid: false });
  /* the posts: under the upper landing, at the lower one down to the ground, and at the foot */
  for (const [x, z, from, to] of [[a, z0 - 0.02, -0.45, F + 1.02], [b, z0 - 0.02, -0.45, F + 1.02], [a, e, -0.45, y + step + 1.0], [b, e, -0.45, y + step + 1.0], [a, f, -0.45, y + 1.02], [b, f, -0.45, y + 1.02], [foot + 0.05, e, -0.45, 1.27], [foot + 0.05, f, -0.45, 1.27]]) k.box(c.wine, 0.09, to - from, 0.09, x, from, z, { tag: 'nocam' });
  /* boards close the low space under the last steps */
  for (const z of [z1 + 0.05, z2 - 0.05]) for (let i = 0; i < 9; i++) { const x = foot + 0.18 + i * 0.108, h = ((x - foot) / (x0 - foot)) * y - 0.3; if (h > -0.1) k.box(c.brownDark, 0.1, h + 0.35, 0.02, x, -0.3, z, { solid: false }); } for (let i = 0; i < 10; i++) k.box(c.brownDark, 0.02, y + 0.1, 0.1, x0 + 0.045, -0.3, z1 + 0.055 + i * 0.11, { solid: false });
  const l = n * g, s = low * g; k.solid(w, z0, m, z0 / 2, F, F - 0.18); k.solid(w, l, m, z0 + l / 2, [F, y], [F - 0.32, y - 0.2]); k.solid(w, d, m, q, y, y - 0.2); k.solid(d, s, x0 - s / 2, q, [0.02, y], -0.5, HALF); k.solid(d, 0.06, x0 + 0.03, q, y, -0.5, HALF, 'nocam');
  const board = lace(); sawn(k, c, board, [b, 0.06], [b, z0 - 0.06], F); for (const x of [a, b]) sawn(k, c, board, [x, z0 + 0.03], [x, z1], F - step * 0.12, y + step); sawn(k, c, board, [b, z1 + 0.08], [b, z2 - 0.08], y); sawn(k, c, board, [b - 0.045, f], [a + 0.045, f], y); for (const z of [e, f]) sawn(k, c, board, [a - 0.045, z], [foot + 0.09, z], y - 0.01, ((foot + 0.09 - x0 + s) / s) * y);
}
/** At the back door: a landing, a stair down along the wall of the house, and the same green rail. */
function rear(k, c) {
  const { x0, x1, z, foot, n } = REAR, G = c.green, w = D - z, m = (D + z) / 2, l = x0 - foot, rise = (x) => (F * (x - foot)) / l; for (let i = 0; i < 7; i++) k.box(c.brownDark, x1 - x0, 0.04, 0.138, (x0 + x1) / 2, F - 0.04, D - 0.075 - i * 0.15, { solid: false }); k.solid(x1 - x0, w, (x0 + x1) / 2, m, F, F - 0.18); for (let i = 1; i < n; i++) k.box(c.brownDark, 0.265, 0.045, w - 0.06, x0 - (l / n) * (i - 0.5) - 0.02, F - (F / n) * i - 0.045, m, { solid: false });
  for (const q of [D - 0.05, z + 0.03]) { k.beam(c.brownDark, [x0 + 0.05, F - 0.2, q], [foot + 0.02, -0.08, q], 0.24, 0.05); k.beam(c.brownDark, [x0, F - 0.12, q], [x1, F - 0.12, q], 0.16, 0.05); } for (const x of [x0 + 0.05, x1 - 0.05]) k.box(c.brownDark, 0.1, F + 0.3, 0.1, x, -0.45, z + 0.07, { tag: 'nocam' });
  k.solid(w, l, (x0 + foot) / 2, m, [0.02, F], [-0.4, F - 0.32], HALF); k.solid(w, 1.25, foot + 0.625, m, [-0.38, rise(foot + 1.25) - 0.34], -0.5, HALF, 'nocam');
  const o = z - 0.03; railing(k, G, [x1 - 0.04, D - 0.06], [x1 - 0.04, o], F, { h: 0.96, every: 0.13, post: 2 }); railing(k, G, [x1 - 0.04, o], [x0, o], F, { h: 0.96, every: 0.13, post: 2 }); for (const x of [(x0 + foot) / 2, foot]) k.box(G, 0.09, 1.1, 0.09, x, rise(x) - 0.08, o, { solid: false }); for (const v of [0.12, 0.96]) k.beam(G, [x0, F + v, o], [foot, v, o], 0.05, v > 0.5 ? 0.09 : 0.05); for (let i = 1; i < 24; i++) { const x = x0 - (l * i) / 24; k.beam(G, [x, rise(x) + 0.12, o], [x, rise(x) + 0.95, o], 0.03); } k.solid(0.07, l, (x0 + foot) / 2, o, [0.99, F + 0.99], [0, F], HALF, 'nocam');
  const [a, b, , h] = HOLES.rear; for (const e of [-1, 1]) k.box(c.trim, 0.08, h + 0.08, 0.03, (a + b) / 2 + e * ((b - a) / 2 + 0.04), F, D - 0.012, { solid: false }); k.box(c.trim, b - a + 0.16, 0.08, 0.03, (a + b) / 2, F + h, D - 0.012, { solid: false });
}
/** Along the road: loose stones under a thick white cap, and at the end of them a picket gate with one half pushed open. */
function front(k, mats, c) {
  const z = 5.25, a = -6.0, b = 6.9, cap = mats.lime(0xf8f6f0, 0.03); dry(k, mats, a, b, z, -0.2, 0.76, 0.46); plastered(k, cap, { x: a - 0.05, z, len: b - a + 0.1, foot: 0.72, seed: 21, r: 0.05, lump: 0.02, at: () => ({ lo: -0.28, hi: 0.28, top: 0.98 }) }); plastered(k, cap, { x: a - 0.62, z, len: 0.66, foot: -0.4, seed: 23, lump: 0.02, at: () => ({ lo: -0.3, hi: 0.3, top: 1.0 }) }); k.solid(b - a + 0.62, 0.56, (a + b) / 2 - 0.31, z, 0.98, -0.5);
  const x = a - 0.64, w = 0.61, m = c.board, gz = z - 0.05; for (const [hx, r] of [[x, 2.15], [x - 1.24, 0]]) { const cs = Math.cos(r), sn = Math.sin(r); for (let i = 0; i < 6; i++) k.add(m, boxGeo(0.075, 0.96, 0.022, 1, true), hx + cs * (0.06 + i * 0.1), 0.56, gz - sn * (0.06 + i * 0.1), 0, r); for (const v of [0.26, 0.82]) k.add(m, boxGeo(w, 0.075, 0.035, 1, true), hx + (cs * w) / 2, v, gz - (sn * w) / 2 - 0.025, 0, r); k.solid(w, 0.07, hx + (cs * w) / 2, gz - (sn * w) / 2, 1.02, 0, r, 'nocam'); } k.box(m, 0.13, 1.6, 0.13, x - 1.3, -0.45, gz);
}

/** `at`: the place of the house. Its front stands a little before the middle of it. */
export function buildHideaway(level, mats, at) {
  const k = new TownKit(level.physics, { ...at, x: at.x + Math.sin(at.yaw) * FRONT, z: at.z + Math.cos(at.yaw) * FRONT }), c = { ...mats.c, tinWhite: mats.tin(0xe9ecec), tread: mats.wood(0x6a7a77, 1), mint: mats.wood(0xaef0d2, 0.08), wine: mats.wood(0x6e3a3c, 0.12) }, white = c.kerb; k.box(c.concrete, X.end - X.wing + 0.14, 0.56, -D + 0.14, (X.wing + X.end) / 2, -0.5, D / 2); k.box(c.concrete, X.flat - X.porch, 0.62, OUT - BACK, GX, -0.5, (OUT + BACK) / 2); k.box(c.concrete, 1.3, 0.56, 0.7, -4.42, -0.5, 0.35);
  wing(k, c, white); middle(k, c, white); flat(k, c, white); stair(k, c); rear(k, c); front(k, mats, c);
  // On the porch a bench. On the balcony two chairs, a small table, a towel over the rail. Behind the house a tank for the rain
  k.box(c.brown, 1.5, 0.045, 0.38, -0.85, 0.5, -1.75); for (const e of [-1, 1]) k.box(c.brown, 0.06, 0.4, 0.34, -0.85 + e * 0.6, 0.1, -1.75, { solid: false }); for (const [x, z, r] of [[-1.15, -0.95, 0.35], [0.45, -1.4, -0.25]]) chair(k, c, x, F, z, r); { const x = -0.3, z = -1.35, y = F + 0.44; k.cylinder(x, z, 0.23, y + 0.02, F, 'nocam'); k.add(c.weathered, new THREE.CylinderGeometry(0.25, 0.25, 0.03, 20), x, y + 0.005, z); for (let i = 0; i < 3; i++) { const p = Math.sin(i * 2.1), q = Math.cos(i * 2.1); k.beam(c.weathered, [x + p * 0.05, y, z + q * 0.05], [x + p * 0.19, F, z + q * 0.19], 0.032); } }
  { const z = OUT - 0.08, P = [[0.52, -0.05], [0.68, -0.056], [0.84, -0.05], [1.0, -0.055], [1.075, -0.035], [1.085, 0.02], [1.04, 0.056], [0.88, 0.05], [0.74, 0.057], [0.6, 0.052]], q = []; for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [d, e] = P[i]; q.push([[-1.5, F + a, z + b], [-0.88, F + a, z + b], [-0.88, F + d, z + e], [-1.5, F + d, z + e]]); } k.add(mats.cloth(0x4f9aa6, 1), faces(q)); }
  { const x = 5.2, z = D - 0.95, r = 0.62, q = c.tank; k.box(c.concrete, 1.45, 0.6, 1.45, x, -0.5, z); k.add(q, new THREE.CylinderGeometry(r, r, 1.5, 28), x, 0.85, z); k.add(q, new THREE.SphereGeometry(r, 28, 8, 0, TAU, 0, HALF).scale(1, 0.32, 1), x, 1.6, z); k.cylinder(x, z, r, 1.75, -0.3); k.beam(c.trim, [6.2, roofTop(D) - 0.2, D - 0.33], [6.2, 1.9, D - 0.33], 0.07); k.beam(c.trim, [6.2, 1.93, D - 0.33], [5.4, 1.76, D - 0.8], 0.07); }
  const p = new THREE.MeshStandardMaterial({ map: paintings(), roughness: 0.8, envMapIntensity: 0.6 }); k.add(p, cut(2.5, 0.235, [0, 2, 1024, 96]), -0.42, F - 0.125, OUT + 0.032); k.box(c.board, 0.58, 0.9, 0.025, -3.52, 1.3, 0.012, { solid: false }); k.add(p, cut(0.54, 0.86, [20, 124, 246, 386]), -3.52, 1.75, 0.0265);
  k.finish(level.scene); return { k, roof: k.world(X.wing + 0.4, 2.95, -0.1) };
}
