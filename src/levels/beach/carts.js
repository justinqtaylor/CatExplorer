import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp, damp, dampAngle, lerp, smooth, TAU, wrapAngle } from '../../core/util.js';
import { Islander } from '../../entities/islander.js';
import { Toy } from '../toy.js';
import { ROAD, roadZ } from './layout.js';
import { WAYS } from './island.js';
import { TownKit, boxGeo, faces } from './town/parts.js';
import { photo } from '../../photo/state.js';

const V = THREE.Vector3, HALF = Math.PI / 2, tmp = new V(), tmp2 = new V(), toward = (dx, dz) => Math.atan2(dx, dz), rnd = (a, b) => a + Math.random() * (b - a);
/** Half a cart: wide, long. Heights: floor, roof. Where a person's feet are (z), and where the wheels are. */
const WIDE = 0.63, LONG = 1.6, FLOOR = 0.4, ROOF = 2.07, SIT = -0.5, WHEEL = 0.235, FRONT = 0.88, REAR = -1.1, SPOKE = [0, 1.31, 0.0], TILT = 0.95;
/** Everybody drives on the left. The roads are not wide, so the middle of a cart stays within EDGE of the middle of the road, and closer on the narrow ones. */
const LANE = 1.2, EDGE = 1.85, NARROW = 1.3, BEND = 1.62, CRUISE = 6, FAST = 12, AT_STOP = 8;

/** A road to drive on: a line of points one metre apart. Places on it are given by s, the metres from its beginning, and lat, the metres to the side (on the main street that is inland). */
export class Route {
  constructor(points, stops, names) {
    const L = []; for (let i = 1; i < points.length; i++) { const [ax, az] = points[i - 1], [bx, bz] = points[i], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) * 2)); for (let k = 0; k < n; k++) L.push([lerp(ax, bx, k / n), lerp(az, bz, k / n)]); } L.push(points[points.length - 1]);
    // Corners become curves
    for (let k = 0; k < 26; k++) for (let i = 1, p = L[0]; i < L.length - 1; i++) { const q = L[i]; L[i] = [(p[0] + q[0] * 2 + L[i + 1][0]) / 4, (p[1] + q[1] * 2 + L[i + 1][1]) / 4]; p = q; }
    const P = (this.p = [L[0]]); let last = L[0]; for (const q of L) { const d = Math.hypot(q[0] - last[0], q[1] - last[1]); if (d >= 1) { last = [last[0] + (q[0] - last[0]) / d, last[1] + (q[1] - last[1]) / d]; P.push(last); } } this.len = P.length - 1; this.names = names; this.o = { s: 0, lat: 0 }; this.a = { x: 0, z: 0, tx: 1, tz: 0 };
    // How fast each piece can be driven: slowly round the bends, and slower already on the way there. One list for each direction
    const turn = P.map((_, i) => { if (i < 2 || i > this.len - 2) return 0; const a = P[Math.max(0, i - 2)], b = P[i], c = P[Math.min(this.len, i + 2)]; return Math.abs(wrapAngle(toward(c[0] - b[0], c[1] - b[1]) - toward(b[0] - a[0], b[1] - a[1]))) / 2; }), top = turn.map((k) => Math.min(FAST, Math.sqrt(4.2 / Math.max(0.01, k)))); this.top = [1, -1].map((d) => { const v = [...top]; for (let k = 1; k <= this.len; k++) { const i = d > 0 ? this.len - k : k; v[i] = Math.min(v[i], Math.sqrt(v[i + d] ** 2 + 7)); } return v; });
    this.stops = stops.map(([x, z]) => this.find(x, z).s);
  }
  at(s) { const i = clamp(Math.floor(s), 0, this.len - 1), A = this.p[i], B = this.p[i + 1], t = s - i, o = this.a, dx = B[0] - A[0], dz = B[1] - A[1], l = Math.hypot(dx, dz) || 1; o.x = A[0] + dx * t; o.z = A[1] + dz * t; o.tx = dx / l; o.tz = dz / l; return o; }
  /** Where on the road a place is. With `near`, only this road within 45 m of that s is looked at. */
  find(x, z, near) { const P = this.p, i0 = near === undefined ? 0 : clamp(Math.floor(near) - 45, 0, this.len - 1), i1 = near === undefined ? this.len - 1 : clamp(Math.floor(near) + 45, 0, this.len - 1); let best = 1e9; const o = this.o; for (let i = i0; i <= i1; i++) { const ax = P[i][0], az = P[i][1], dx = P[i + 1][0] - ax, dz = P[i + 1][1] - az, l2 = dx * dx + dz * dz, t0 = ((x - ax) * dx + (z - az) * dz) / l2, t = clamp(t0, i === 0 ? -9 : 0, i === this.len - 1 ? 9 : 1), ex = x - ax - dx * t, ez = z - az - dz * t, d = ex * ex + ez * ez; if (d < best) { best = d; o.s = i + t; o.lat = (ez * dx - ex * dz) / Math.sqrt(l2); } } return o; }
  way(s, D) { const q = this.at(s); return toward(D * q.tx, D * q.tz); }
}
const street = (a, b) => { const out = []; for (let x = a; x !== b; x += Math.sign(b - x) * Math.min(3, Math.abs(b - x))) out.push([x, roadZ(x)]); out.push([b, roadZ(b)]); return out; }, onStreet = (P) => Math.abs(P.z - roadZ(P.x)) < 4, by = (...xs) => xs.map((x) => [x, roadZ(x)]);
/** The first pair goes along the main street, from the power station to the houses in the north. The second one goes between the White House and the airport. They stop where somebody might want to get on. */
const ROUTES = () => [
  new Route(street(ROAD.x0 + 8, ROAD.x1 - 8), by(-1846, -1660, -1466, -1290, -1080, -880, -828, -700, -560, -430, -250, -104, -3, 60, 131, 240, 330), ['the North District', 'the power station']),
  new Route([...street(-884, 1), ...WAYS.airportRoad.p.slice(0, -1).reverse(), ...WAYS.airport.p.slice(0, -1).reverse(), ...WAYS.w3085.p], [...by(-880, -828, -560, -250, -104, -4), [8, 130], [91, 215], [224, 406], [306, 642], [417, 844], [493, 980]], ['the airport', 'the White House']),
];

const CREW = [
  [{ x: -0.27, look: { who: 'cart0', tone: 'brown', old: 0.45, stout: 0.8, hair: { tint: [0.03, 0.024, 0.02], cut: 0.06, side: 0.02 }, hat: 'cap', hatColor: 0x2f5f8a, top: { color: '#2f8a86', print: 'leaves' }, bottom: { color: '#c9b48c', print: '' }, cut: 0.42, size: 1.14 } }],
  [{ x: -0.27, look: { who: 'cart1', tone: 'deep', old: 0.25, stout: 1, hair: { tint: [0.03, 0.024, 0.02], cut: 0.09, side: 0.03 }, glasses: true, top: { color: '#e9e3d3', print: '' }, bottom: { color: '#3f5170', print: '' }, cut: 0.42, size: 1.12 } },
    { x: 0.27, look: { who: 'cart1b', woman: true, tone: 'brown', old: 1, stout: 0.8, stoop: 0.1, hair: { tint: [0.5, 0.49, 0.47], cut: 0.1, bun: 0.034 }, brow: [0.36, 0.35, 0.34], hat: 'straw', hatColor: 0xefd6a2, band: 0xf4efe4, trim: '#fbf6ea', top: { color: '#d9962f', print: 'flowers' }, rings: true, size: 1.06 } }],
  [{ x: -0.27, look: { who: 'cart2', woman: true, tone: 'deep', old: 0.3, stout: 0.95, hair: { tint: [0.035, 0.026, 0.022], cut: 0.09, bun: 0.04 }, glasses: true, trim: '#e8f1f2', top: { color: '#3b7f95', print: 'flowers' }, rings: true, size: 1.08 } }],
  [{ x: -0.27, look: { who: 'cart3', tone: 'brown', old: 0.7, stout: 1.05, hair: { tint: [0.32, 0.31, 0.30], cut: 0.07, side: 0.025 }, beard: [0.42, 0.41, 0.40], hat: 'straw', hatColor: 0xe8cf9c, band: 0x7a2f2a, top: { color: '#b9543f', print: 'leaves' }, bottom: { color: '#6d6a5c', print: '' }, cut: 0.42, size: 1.13 } }],
];

/** One wheel, standing along z. */
function wheelGeo(c) {
  const k = new TownKit(null), cyl = (m, r, w, n = 28) => k.add(m, new THREE.CylinderGeometry(r, r, w, n), 0, 0, 0, 0, 0, HALF); cyl(c.tyre, WHEEL, 0.15); k.add(c.tyre, new THREE.TorusGeometry(WHEEL - 0.03, 0.036, 8, 28), 0, 0, 0, 0, HALF); cyl(c.cart, WHEEL * 0.62, 0.162, 20); cyl(c.chrome, 0.05, 0.18, 12);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; k.add(c.tyre, new THREE.CylinderGeometry(0.02, 0.02, 0.17, 8), 0, Math.cos(a) * 0.095, Math.sin(a) * 0.095, 0, 0, HALF); } return k.finish().group.children[0];
}
/** A golf cart with a bench in front, a seat that looks backwards, and a roof. +z is the front. */
function model(level, c, paint, load, hex) {
  const k = new TownKit(null), w = 0.58, g = k.group, post = c.post2, arch = (z) => Array.from({ length: 13 }, (_, i) => { const a = -0.18 + (i / 12) * (Math.PI + 0.36); return [z + Math.cos(a) * 0.3, WHEEL + Math.sin(a) * 0.3]; });
  // The body from the side, [z, y], with a round opening over each wheel
  const side = [[-1.52, 0.40], [-1.55, 0.70], [-1.45, 0.74], [-0.24, 0.74], [-0.17, 0.43], [0.40, 0.41], [0.50, 0.56], [0.57, 0.90], [0.74, 0.92], [1.06, 0.76], [1.21, 0.55], [1.22, 0.3], ...arch(FRONT), [0.5, 0.27], [-0.72, 0.27], ...arch(REAR), [-1.48, 0.3]], F = [], n = (v) => w * (v > 0.8 ? 0.94 : 1); for (let i = 0; i < side.length; i++) { const [z0, y0] = side[i], [z1, y1] = side[(i + 1) % side.length]; F.push([[-n(y0), y0, z0], [n(y0), y0, z0], [n(y1), y1, z1], [-n(y1), y1, z1]].reverse()); } k.add(paint, faces(F));
  for (const s of [-1, 1]) k.wall(paint, side.map(([z, v]) => [-z * s, v]), [], 0.03, s * (w - 0.01), 0, 0, s * HALF);
  const pad = (W, h, d, x, y, z, rx = 0) => k.add(c.seat, new RoundedBoxGeometry(W, h, d, 4, Math.min(h, d) * 0.42), x, y, z, rx);
  k.add(c.tyre, boxGeo(1.08, 0.02, 0.6), 0, 0.425, 0.12); pad(1.1, 0.12, 0.56, 0, 0.79, -0.52); pad(1.1, 0.44, 0.1, 0, 1.13, -0.83, -0.13); pad(1.1, 0.12, 0.44, 0, 0.79, -1.24); pad(1.1, 0.40, 0.09, 0, 1.10, -0.97, 0.1); k.add(c.tyre, boxGeo(1.0, 0.03, 0.16), 0, 0.36, -1.62);
  k.add(c.tyre, boxGeo(1.0, 0.02, 0.24), 0, 0.925, 0.64, 0.06); k.add(c.tyre, boxGeo(1.12, 0.11, 0.08), 0, 0.42, 1.24); k.add(c.tyre, boxGeo(1.04, 0.09, 0.06), 0, 0.4, -1.55);
  for (const s of [-1, 1]) {
    for (const z of [REAR, FRONT]) k.add(c.tyre, new THREE.TorusGeometry(0.3, 0.014, 6, 22, Math.PI + 0.3).rotateZ(-0.15), s * 0.585, WHEEL, z, 0, HALF); k.beam(post, [s * 0.53, 0.72, -0.905], [s * 0.53, ROOF - 0.08, -1.0], 0.03); k.beam(post, [s * 0.53, 0.88, 0.67], [s * 0.51, ROOF - 0.08, 0.42], 0.03); k.beam(c.tyre, [s * 0.555, 0.78, -0.3], [s * 0.555, 1.0, -0.36], 0.024); k.beam(c.tyre, [s * 0.555, 1.0, -0.36], [s * 0.555, 1.03, -0.8], 0.024);
    k.add(c.tyre, new THREE.CylinderGeometry(0.083, 0.083, 0.05, 22), s * 0.41, 0.655, 1.135, HALF - 0.62); k.add(c.lamp, new THREE.SphereGeometry(0.07, 18, 10).scale(1, 1, 0.42), s * 0.41, 0.668, 1.153, -0.62); k.add(c.red, boxGeo(0.09, 0.05, 0.02), s * 0.46, 0.62, -1.56); k.beam(c.tyre, [s * 0.52, 1.28, 0.56], [s * 0.66, 1.32, 0.58], 0.014); k.add(c.tyre, boxGeo(0.13, 0.085, 0.025), s * 0.7, 1.34, 0.58, 0, -s * 0.2);
  }
  // The roof: a thin lid with a rounded edge
  { const q = new THREE.BoxGeometry(1.24, 0.075, 1.72, 14, 3, 18), P = q.attributes.position; for (let i = 0; i < P.count; i++) { const X = P.getX(i) / 0.62, Z = P.getZ(i) / 0.86, e = Math.max(smooth(0.8, 1, Math.abs(X)), smooth(0.86, 1, Math.abs(Z))), r = Math.max(0, Math.abs(X) - 0.86) * Math.max(0, Math.abs(Z) - 0.9) * 26; P.setXYZ(i, P.getX(i) * (1 - r * 0.12), P.getY(i) * (1 - e * 0.45) + (1 - X * X) * 0.012, P.getZ(i) * (1 - r * 0.1)); } q.computeVertexNormals(); k.add(paint, q, 0, ROOF - 0.0445, -0.32); } k.add(c.tyre, boxGeo(1.12, 0.012, 1.56), 0, ROOF - 0.085, -0.32);
  k.beam(c.tyre, [-0.27, SPOKE[1] - 0.02, 0.03], [-0.27, 0.86, 0.5], 0.034); const own = photo.on ? new TownKit(null) : k, body = new THREE.Group(); load(own, c); k.finish();
  // What turns: the steering wheel and four wheels
  const st = new TownKit(null); st.add(c.tyre, new THREE.TorusGeometry(0.17, 0.0145, 8, 34)); for (let i = 0; i < 3; i++) { const a = i * (TAU / 3) + Math.PI / 6; st.beam(c.tyre, [0, 0, -0.01], [Math.cos(a) * 0.165, -Math.sin(a) * 0.165, 0], 0.02, 0.01); } st.add(c.tyre, new THREE.CylinderGeometry(0.04, 0.045, 0.03, 16), 0, 0, 0, HALF); const steer = st.finish().group, hub = new THREE.Group(); hub.position.set(-0.27, SPOKE[1], SPOKE[2]); hub.rotation.x = -(HALF - TILT); hub.add(steer); g.add(hub);
  const one = wheelGeo(c), wheels = [[-1, FRONT], [1, FRONT], [-1, REAR], [1, REAR]].map(([s, z]) => { const m = photo.on ? new THREE.Group() : one.clone(); if (photo.on) m.add(one.clone()); m.position.set(s * 0.5, WHEEL, z); m.rotation.order = 'YXZ'; if (s < 0) m.scale.x = -1; g.add(m); return m; });
  // In Photo a real cart takes its place, with the same measures; what lies on the back seat stays
  const made = { group: g, rim: steer, wheels, ride: WHEEL }; if (photo.on) { photo.things.pieces(level, 'cart', g, [body, body, wheels, steer], (T) => { made.ride = T.ride; for (const w of wheels) w.position.y = T.ride; }, [{ color: hex, dust: 0.62 }, { dust: 0.62 }, { dust: -0.5 }]); const back = own.finish().group; g.add(body, back); if (load === cooler) photo.things.put(level, 'cooler', [[0.26, 0.855, -1.26, Math.PI, 0.76]], [...back.children], { parent: g }); else photo.things.put(level, 'wicker', [[0.27, 0.85, -1.26, 0.1]], back.children.filter((m) => m.material.customProgramCacheKey().includes('town-wood')), { parent: g }); } return made;
}
/** On the seat at the back. */
const cooler = (k, c) => { k.add(c.boatTeal, boxGeo(0.46, 0.27, 0.32), 0.26, 0.99, -1.26); k.add(c.trim, boxGeo(0.49, 0.07, 0.35), 0.26, 1.16, -1.26); k.beam(c.trim, [0.0, 1.06, -1.09], [0.52, 1.06, -1.09], 0.018); };
const basket = (k, c) => { const q = new THREE.CylinderGeometry(0.21, 0.165, 0.25, 22, 1, true); k.add(c.wicker, q, 0.27, 0.975, -1.26); k.add(c.wicker, new THREE.TorusGeometry(0.21, 0.018, 6, 26), 0.27, 1.1, -1.26, HALF); k.add(c.wicker, new THREE.CylinderGeometry(0.17, 0.17, 0.02, 18), 0.27, 0.87, -1.26); k.add(c.wicker, new THREE.TorusGeometry(0.2, 0.013, 6, 20, Math.PI), 0.27, 1.1, -1.26); for (const [x, z, r, m] of [[0.2, -1.3, 0.07, c.yellow], [0.33, -1.3, 0.066, c.green], [0.28, -1.17, 0.068, c.yellow], [0.24, -1.23, 0.06, c.green]]) k.add(m, new THREE.SphereGeometry(r, 14, 10).scale(1, 0.9, 1.15), x, 1.07, z); };

/** One cart with the people in it. `pos` is the middle of it on the ground, `s` and `lat` say where on its route that is, `dir` is 1 when it goes towards the end of the route and -1 on the way back. */
class Cart {
  constructor(level, n, route, s, dir) {
    const T = level.town.mats, c = { ...T.c, post2: T.paint(0xdedcd4, 0.3), lamp: T.paint(0xfbf8ec, 0.05) }, ph = level.physics; { const q = route.at(s); this.pos = new V(q.x + q.tz * dir * LANE, 0, q.z - q.tx * dir * LANE); } Object.assign(this, { level, n, route, s, lat: -dir * LANE, dir, v: 0, r: 1.45, yaw: route.way(s, dir), wait: 0, waited: 0, tired: 0, stuck: 0, back: 0, steer: 0, roll: 0, hail: 0, hailed: 0, horn: 0, turn: 0, lean: 0, sway: 0, served: null, lane: -dir * LANE });
    const hex = [0x4d9c9e, 0xe3b93e, 0xeeece4, 0xb8493a][n], m = model(level, c, T.paint(hex, n === 3 ? 0.24 : 0.22), [basket, cooler, cooler, basket][n], hex); Object.assign(this, m); this.group.rotation.order = 'YXZ'; level.scene.add(this.group);
    this.crew = CREW[n].map(({ x: px, look }, i) => { const p = new Islander(level.env, look, i ? 'sit' : 'drive'); p.group.position.set(px, FLOOR + 0.012, SIT); this.group.add(p.group); return p; }); this.hold = { at: [0, (SPOKE[1] - FLOOR - 0.012) / CREW[n][0].look.size, (SPOKE[2] - SIT) / CREW[n][0].look.size], r: 0.17 / CREW[n][0].look.size, tilt: HALF - TILT, turn: 0 };
    // Solid: the body, the people, and the roof, which she can stand on
    this.box = [[WIDE, 1.55, 0, 0.86, 0], [0.55, 0.3, -0.62, 1.7, 0.8], [0.61, 0.85, -0.32, ROOF, ROOF - 0.08]].map(([hx, hz, z, top, low]) => Object.assign(ph.addBox({ x: this.pos.x, z: this.pos.z, hx, hz, top: 1, bottom: 0, tag: 'nocam' }), { foot: 'hard', dz: z, up: top, low })); this.col = this.box[0]; this.place(1);
  }
  /** A place on the cart, in the world. */
  on(x, y, z, out) { return this.group.localToWorld(out.set(x, y, z)); }
  /** Where something is, seen from the cart: x to its left, z ahead. */
  local(x, z, out) { const dx = x - this.pos.x, dz = z - this.pos.z, s = Math.sin(this.yaw), c = Math.cos(this.yaw); return out.set(dx * c - dz * s, 0, dx * s + dz * c); }
  /** Puts the wheels on the ground and the solid parts where the cart is. */
  place(dt) {
    const P = this.pos, H = this.level.heightAt, s = Math.sin(this.yaw), c = Math.cos(this.yaw), f = H(P.x + s * FRONT, P.z + c * FRONT), b = H(P.x + s * REAR, P.z + c * REAR), y = (f + b) / 2; P.y = dt >= 1 ? y : damp(P.y, y, 14, dt); this.lean = damp(this.lean, -Math.atan2(f - b, FRONT - REAR), 9, dt); this.group.position.copy(P); this.group.rotation.set(this.lean, this.yaw, this.sway); this.group.updateMatrixWorld();
    for (const q of this.box) { q.cos = c; q.sin = s; q.t0 = q.t1 = P.y + q.up; q.b0 = q.b1 = P.y + q.low; this.level.physics.move(q, P.x + s * q.dz, P.z + c * q.dz); }
  }
  set solid(on) { for (const q of this.box) q.on = on; }
}

/** Golf carts on Victoria Street and on the road to the airport. They stop here and there, and for a cat that waits beside the road. She rides on the roof. */
export class Carts extends Toy {
  exit = 'Hop off';
  constructor(level) { super(level, 'cart'); const [A, B] = ROUTES(), on = (q, x, z) => q.find(x, z).s; this.list = [new Cart(level, 0, A, on(A, 14, 37), 1), new Cart(level, 1, A, on(A, -930, 36), -1), new Cart(level, 2, B, on(B, -90, 36), 1), new Cart(level, 3, B, on(B, 224, 406), -1)]; this.rider = null; this.things = []; this.still = 0; this.rest = 0; this.far = 0; this.from = new V(); this.seat = new V(); }
  /** The driver of the nearest cart, for somebody who wants to wave at it. */
  near(pos, r) { let best = null; for (const c of this.list) { const d = Math.hypot(c.pos.x - pos.x, c.pos.z - pos.z); if (d < r) { r = d; best = c; } } return best && best.crew[0].facing(this.face ||= new V()); }
  /** How far the cat is from the side of a cart. */
  #gap(c, p) { const q = c.local(p.pos.x, p.pos.z, tmp); return Math.hypot(Math.max(0, Math.abs(q.x) - WIDE), Math.max(0, Math.abs(q.z) - LONG)); }
  markers() { return this.list.map((c) => ({ pos: tmp2.copy(c.pos).setY(c.pos.y + 1).clone(), label: 'A golf cart' })); }
  target(p) {
    if (p.host || this.rest > 0) return null; let best = null, bd = 2.5; for (const c of this.list) { if (Math.abs(c.v) > 5.4 || p.pos.y > c.pos.y + 1.5) continue; const d = this.#gap(c, p); if (d < bd) { bd = d; best = c; } } if (!best) return null; const at = best.on(0, 1.05, -0.9, new V()); return { pos: at, label: `Ride to ${this.goal(best)}`, range: 4.2, weight: -0.3, act: () => this.board(best, p) };
  }

  /** Where a cart is going, or where it will go when it has turned round. */
  goal(c) { const end = c.dir > 0 ? c.route.len - c.s : c.s; return c.route.names[(c.dir > 0) !== (end < 12 || !!c.turn) ? 0 : 1]; }

  // ---- With the cat on the roof ----
  board(c, p, landed) { this.rider = c; this.t = landed ? 0.62 : 0; this.landed = landed; this.d = 0; this.from.copy(p.pos); c.wait = c.back = 0; c.hail = 0; this.speed = 0; p.attach(this); if (!landed) this.game.audio.jump(); if (!this.paid) { this.paid = true; this.level.later(1, () => this.earn(4, 'Caught a ride', this.seat)); } }
  get chase() { return this.t > 0.9; }
  control(dt, p, input) {
    const c = this.rider, t = (this.t += dt); c.on(-0.24, 0.87, -1.28, tmp); c.on(0, ROOF, -0.42, this.seat);
    // First onto the seat at the back, then up
    if (this.landed) p.pos.lerpVectors(this.from, this.seat, smooth(0.62, 1, t)); else if (t < 0.36) { const u = t / 0.36; p.pos.lerpVectors(this.from, tmp, u); p.pos.y += Math.sin(u * Math.PI) * 0.34; } else if (t < 0.5) p.pos.copy(tmp); else { const u = clamp((t - 0.5) / 0.42); p.pos.lerpVectors(tmp, this.seat, u); p.pos.y += Math.sin(u * Math.PI) * 0.42; if (u >= 1 && !this.up) { this.up = true; this.game.audio.land(0.35); c.sway = 0.012; } }
    p.yaw = dampAngle(p.yaw, c.yaw, t < 0.9 ? 8 : 14, dt); p.pose = t < 0.36 || (t > 0.5 && t < 0.86 && !this.landed) ? 'rise' : t < 1.1 ? 'stand' : Math.abs(c.v) > 6 ? 'loaf' : 'sit'; p.hostSpeed = 0; p.speed = t > 0.9 ? Math.abs(c.v) : 0; p.happy = 1; this.d += Math.abs(c.v) * dt;
    if (t > 1.7 && !this.told) { this.told = true; this.game.hud.hint(`To ${this.goal(c)}. Space or Click to hop off, wherever you like`, 5); } if (t < 1.1 || !(input.hit('jump') || input.hit('act'))) return true;
    // Off to the side she steers to, otherwise to the edge of the road that is nearer
    const s = Math.sin(c.yaw), k = Math.cos(c.yaw), x = input.move.x, q = c.route.at(c.s), side = Math.abs(x) > 0.3 ? -Math.sign(x) : Math.sign(-(k * q.tz + s * q.tx) * c.lat) || 1, go = Math.min(Math.abs(c.v) * 0.6, 5.5) * Math.sign(c.v || 1); p.vel.set(s * go + k * side * 3.4, 3.6, k * go - s * side * 3.4); if (Math.abs(c.v) < 2) p.yaw = toward(p.vel.x, p.vel.z); this.game.audio.jump(); return false;
  }
  released(p) { const c = this.rider, d = Math.round(this.d); this.rider = null; this.up = false; this.rest = 0.9; if (!c) return; c.tired = 16; c.clear = 1.2; c.solid = false; c.stuck = 0; if (d >= 25) this.earn(clamp(Math.round(d / 45), 1, 5), `${d} m by golf cart`, p.pos); }

  // ---- On the road ----
  /** Everybody who might be in the way: [x, z, radius, speed in x, speed in z, who]. */
  #look(dt) {
    const L = this.things, F = this.level.town?.folk, p = this.cat; L.length = 0; const add = (a, r, spots, who = a) => { const s = Math.sin(a.yaw || 0), c = Math.cos(a.yaw || 0), v = a.v || 0; for (const k of spots) L.push({ x: a.pos.x + s * k, z: a.pos.z + c * k, r, vx: s * v, vz: c * v, who }); };
    if (F) { for (const a of F.donkeys.list) add(a, 0.36, [-0.5, 0.1, 0.75]); for (const a of F.foals?.list || []) add(a, 0.28, [-0.3, 0.4]); for (const a of F.cattle.all) add(a, a.calf ? 0.32 : 0.5, a.calf ? [-0.3, 0.45] : [-0.8, 0, 0.9]); for (const a of F.chickens.hens) add(a, 0.2, [0]); for (const a of F.chickens.chicks) add(a, 0.12, [0]); for (const a of F.strays.list) add(a, 0.24, [0]); }
    this.free = !p.host; if (p.host !== this && p.pos.y < this.level.heightAt(p.pos.x, p.pos.z) + 1.7) L.push({ x: p.pos.x, z: p.pos.z, r: 0.3, vx: p.host ? 0 : p.vel.x, vz: p.host ? 0 : p.vel.z, who: p }); this.still = !p.host && p.grounded && p.speed < 0.4 ? this.still + dt : 0;
  }
  /** The island is large and there are four carts. When she has been near the road for a while and none is about, the one that is furthest away turns up some way down the road, on its way to her, where she is not looking. */
  #sooner(dt) {
    const p = this.cat, at0 = (this.ask = (this.ask || 0) - dt) < 0; /* she stands by the road and waits: then it has to be soon */ if (at0) { this.ask = 0.5; this.asks = this.still > 1.5 && this.list.some((c) => Math.abs(c.route.find(p.pos.x, p.pos.z).lat) < 7); } const W = this.asks; if ((this.soon = (this.soon ?? 8) - dt * (W ? 2 : 1)) > 0) return; this.soon = 2; if (this.rider || p.host?.id === 'flight' || this.list.some((c) => { const x = p.pos.x - c.pos.x, z = p.pos.z - c.pos.z, d = Math.hypot(x, z); return d < 45 || (d < (W ? 85 : 190) && x * Math.sin(c.yaw) + z * Math.cos(c.yaw) > 0); })) { this.alone = 0; return; }
    const C = this.game.camera, look = C.getWorldDirection(tmp2), hidden = (x, z, far) => { const dx = x - C.position.x, dz = z - C.position.z, d = Math.hypot(dx, dz); return d > far || (dx * look.x + dz * look.z) / d < 0.25; };
    let best = null, at = 0, far = 0; for (const c of this.list) { const d = Math.hypot(c.pos.x - p.pos.x, c.pos.z - p.pos.z); if (d < far || c.turn || c.back > 0 || !hidden(c.pos.x, c.pos.z, 420)) continue; const q = c.route.find(p.pos.x, p.pos.z); if (Math.abs(q.lat) > 28 || q.s < 0 || q.s > c.route.len) continue; far = d; best = c; at = q.s; }
    if (!best || (this.alone = (this.alone || 0) + (W ? 5 : 2)) < 10) return; const R = best.route, S = Math.random() < 0.5 ? 1 : -1;
    for (const [side, l] of [...(W ? [[S, 62], [-S, 62], [S, 85], [-S, 85]] : []), [S, 125], [-S, 125], [S, 180], [-S, 180], [S, 250], [-S, 250]]) { const s = at + side * l; if (s < 16 || s > R.len - 16) continue; const q = R.at(s); if (!hidden(q.x, q.z, 230) || this.things.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 5) || this.list.some((o) => o !== best && Math.hypot(o.pos.x - q.x, o.pos.z - q.z) < 14)) continue;
      const D = -side, c = best; c.pos.set(q.x + q.tz * D * LANE, c.pos.y, q.z - q.tx * D * LANE); c.dir = D; c.s = s; c.yaw = R.way(s, D); Object.assign(c, { v: 4, wait: 0, waited: 0, tired: 0, stuck: 0, steer: 0, hailed: 0, served: null, lane: -D * LANE, lat: -D * LANE }); c.place(1); this.alone = 0; return; }
  }
  /** One cart: where it wants to be on the road, how fast, and what is in the way. */
  #drive(c, dt) {
    const D = c.dir, P = c.pos, road = c.route, ridden = c === this.rider, seated = ridden && this.t > 1, here = road.find(P.x, P.z, c.s), lat = (c.lat = here.lat), s = (c.s = here.s) * D, main = onStreet(P), p = this.cat, told = this.level.elder?.on, end = (D > 0 ? road.len : 0) - s, hold = ridden && !seated, others = this.list; let want = hold ? 0 : Math.min(ridden ? FAST : CRUISE, road.top[D > 0 ? 0 : 1][clamp(Math.round(c.s), 0, road.len)]), lane = -D * Math.min(LANE, main ? 9 : 1.05), halt = false;
    /** How far ahead a place is, and how far to the side of the road. Nothing for what is nowhere near. */
    const spot = (x, z) => (Math.abs(x - P.x) + Math.abs(z - P.z) > 44 ? null : road.find(x, z, c.s));
    c.tired -= dt; c.horn -= dt; if (c.clear > 0 && ((c.clear -= dt) <= 0 || this.#gap(c, p) > 0.9)) { c.clear = 0; c.solid = true; }
    if (c.yield > 0) { c.yield -= dt; lane = -D * (main ? EDGE : NARROW); want = Math.min(want, 1.4); } if (told && main && P.x > 30 && P.x < 46) lane = 1.3; if (end < 13) { lane = -D * BEND; want = Math.min(want, Math.sqrt(5 + 5 * Math.max(0, end))); }

    // Stops. Not in front of the old man by the road while the cat sits with him
    if (c.wait > 0) { halt = true; c.wait -= dt; c.waited += dt; const d = this.free ? this.#gap(c, p) : 99, near = d < 5 || (d < 15 && p.speed > 1 && c.local(p.pos.x + p.vel.x, p.pos.z + p.vel.z, tmp2).lengthSq() < c.local(p.pos.x, p.pos.z, tmp).lengthSq()); if (near && c.waited < 18) c.wait = Math.max(c.wait, 1.2); if (c.wait <= 0) { c.served = c.s; c.tired = Math.max(c.tired, d < 6 ? 14 : 0); } }
    else if (!ridden && !c.turn && c.back <= 0) {
      if (c.served !== null && Math.abs(c.s - c.served) > 5) c.served = null; let at = null; if (c.served === null) for (const x of road.stops) { const q = x * D - s; if (q > -0.4 && q < 12 && !(told && main && P.x + D * q > 32 && P.x + D * q < 45)) at = q; }
      // Somebody small is waiting beside the road
      const w = this.still > 0.5 && spot(p.pos.x, p.pos.z), cs = w ? w.s * D - s : 99, cl = w ? w.lat : 99; if (this.still > 0.5 && c.tired <= 0 && cs > -1 && cs < 15 && Math.abs(cl) < 4.8 && Math.abs(p.pos.y - P.y) < 1.3) { const q = cs + (Math.abs(cl) < 3.4 && end - cs < 7 ? -3.5 : Math.abs(cl - lat) < 1.3 ? -2.6 : 1); if (q > -0.6 && (at === null || q < at)) { at = q; if (Math.abs(cl) > 1.6 && Math.abs(lane - cl) > 2.1) lane = cl - Math.sign(cl) * 2.1; } }
      if (at !== null) { want = Math.min(want, Math.sqrt(Math.max(0, 4.4 * (at - 0.05)))); if (at < 0.3 && c.v < 0.7) { c.wait = AT_STOP; c.waited = 0; halt = true; } }
    }

    // Turning round, in one go
    if (!c.turn && end < 10 && c.wait <= 0 && c.back <= 0) { const open = (x) => { const m = road.at(x * D); return this.things.every((o) => Math.hypot(o.x - m.x, o.z - m.z) > 2.85 + o.r) && others.every((o) => o === c || Math.hypot(o.pos.x - m.x, o.pos.z - m.z) > 5); }; if ((end <= 0 || Math.abs(lat - lane) < 0.25 || ((c.far > 0 || c.tries > 1) && lat * -D > -0.3)) && open(s) && (end <= 0 || !open(s + end))) c.turn = 1; else if (end <= 0) { want = 0; halt = true; if ((c.held = (c.held || 0) + dt) > 2.5) { c.held = 0.5; c.fuss = (c.fuss || 0) + 1; this.#beep(c); for (const o of this.things) if (Math.hypot(o.x - P.x, o.z - P.z) < 3 + o.r) this.#shoo(o.who, P); }
      if (c.fuss > 1) for (const { who } of this.things) if (who.state && who !== p && who.pos) { const dx = who.pos.x - P.x, dz = who.pos.z - P.z, d = Math.hypot(dx, dz); if (d < 3.6 && d > 0.1) { who.pos.x += (dx / d) * 0.8 * dt; who.pos.z += (dz / d) * 0.8 * dt; } } } }
    if (c.turn) { want = Math.min(want, 2.6); c.held = c.fuss = 0; }

    // Which part of the road is free? The nearest one to its own lane will do
    let near = 1e9, why = null; const reach = 5 + Math.abs(c.v) * 1.7, room = (o) => WIDE + o.r + 0.26, list = (c.list ||= []); list.length = 0;
    if (!c.turn) {
      for (const o of this.things) { const q = spot(o.x, o.z); if (!q) continue; const a = q.s * D - s, m = q.lat; if (a < -LONG - o.r - 0.2 || a > reach + o.r) continue; const w = clamp((a - LONG) / Math.max(1.5, c.v), 0, 1.4), n = road.at(q.s), l = m + (o.vz * n.tx - o.vx * n.tz) * w; if (Math.abs(l) > 4) continue; list.push({ l, r: room(o), a: a - o.r - LONG, who: o.who }); if (Math.abs(m - l) > 0.3) list.push({ l: m, r: room(o), a: a - o.r - LONG, who: o.who }); }
      for (const other of others) {
        const q = other === c ? null : spot(other.pos.x, other.pos.z); if (!q || Math.abs(q.lat) > 5) continue; const a = q.s * D - s, l = q.lat, n = road.at(q.s), along = Math.sin(other.yaw) * n.tx + Math.cos(other.yaw) * n.tz, his = other.dir > 0 ? other.route.len - other.s : other.s;
        if (a > -2 * LONG - 0.3 && a < reach + LONG) { if (other.turn || (a > 0 && his < 5)) { want = Math.min(want, Math.sqrt(Math.max(0, 5 * (a - 2 * LONG - 3.4)))); if (a < 9 && a > 0) halt ||= want < 0.3; } else if (along * D > 0.5 && a > 0 && other.v > 1.5 && !ridden) want = Math.min(want, Math.max(0, other.v * 0.85 + (a - 2 * LONG - 4) * 0.4)); else list.push({ l, r: WIDE * 2 + 0.28, a: a - 2 * LONG, who: other }); }
        if (told && main && onStreet(other.pos) && other.pos.x > 29 && other.pos.x < 47 && along * D < 0) { const q2 = (D > 0 ? 28 - P.x : P.x - 48); if (q2 > -1.5) { want = Math.min(want, Math.sqrt(Math.max(0, 5 * q2))); if (q2 < 1) halt = true; } }
      }
      const ok = (l) => list.every((o) => Math.abs(l - o.l) >= o.r); const edge = main ? EDGE : NARROW; let best = null, bc = 1e9; for (let l = told && main && P.x > 27 && P.x < 49 ? 0.9 : -edge; l <= edge + 0.01; l += 0.1) { const cost = Math.abs(l - lane) + 0.3 * Math.abs(l - c.lane); if (cost < bc && ok(l)) { bc = cost; best = l; } }
      c.lane = best ?? lane; for (const o of list) { const need = o.r - 0.1 - Math.abs(lat - o.l); if (need <= 0 || o.a < -0.6) continue; const slack = o.a - (best === null ? 0.5 : need / 0.42 + 0.7); if (o.a < near) { near = o.a; why = o.who; } want = Math.min(want, Math.sqrt(Math.max(0, 7 * Math.max(best === null ? 0 : o.a > 1.2 ? 0.12 : 0, slack)))); }
    }
    // The last word: nothing gets touched, whichever way the cart is pointing
    let guard = 1e9; const f = c.back > 0 ? -1 : 1; for (const o of this.things) { for (const w of [0, 0.35]) { const q = c.local(o.x + o.vx * w, o.z + o.vz * w, tmp); if (Math.abs(q.x) > WIDE + o.r + 0.07) continue; const g = q.z * f - LONG - o.r; if (g > -0.9 && g < guard) { guard = g; if (g < near) { near = g; why = o.who; } } } } for (const other of others) { if (other === c || Math.abs(other.pos.x - P.x) + Math.abs(other.pos.z - P.z) > 40) continue; const so = Math.sin(other.yaw), co = Math.cos(other.yaw); for (const k of [-1, -0.33, 0.33, 1]) for (const w of [0, 0.4]) { const m = k + other.v * w, q = c.local(other.pos.x + so * m, other.pos.z + co * m, tmp), g = q.z * f - LONG - 0.75; if (Math.abs(q.x) < WIDE + 0.75 && g > -1.6 && g < guard) guard = g; } }
    const most = Math.sqrt(Math.max(0, 14 * (guard - 0.22))); if (halt) want = 0;

    // Nothing moves for a while: a small horn, a little way back, and whoever is in the way gets going
    if (!halt && !hold && Math.min(want, most) < 0.25 && c.back <= 0) c.stuck += dt; else if (c.v > 1) c.stuck = 0; if (c.back > 0) { c.back = most < 0.3 || (D > 0 ? c.s < 0 : c.s > road.len + 2.5) ? 0 : c.back - dt; want = c.back > 0 ? -1.1 : 0; }
    if (c.stuck > 1.6 && c.horn <= 0) { c.horn = 5; this.#beep(c); if (why && why !== p && !others.includes(why) && this.level.town.folk.donkeys.list.includes(why)) { why.hark = 2; why.harkAt = P; } }
    if (c.stuck > 3 && c.back <= 0) { c.stuck = 1.7; c.tries = (c.tries || 0) + 1; c.back = Math.min(5, 0.7 + 0.8 * c.tries); if (others.includes(why)) { if (c.n < why.n && c.tries < 5) c.back = 0; else { c.back = 3 + c.tries * 0.4; c.yield = 9; } } }
    // Held up for some seconds, also with short moves in between: whoever is on the road ahead gets up and walks off it
    if (halt || hold || c.turn) c.jam = Math.max(0, (c.jam || 0) - dt); else c.jam = clamp((c.jam || 0) + (Math.abs(c.v) < 1.3 || c.back > 0 ? dt : -0.8 * dt), 0, 30); c.ask = (c.ask || 0) - dt;
    if (c.jam > 4 && c.ask <= 0) { c.ask = 2.5; for (const o of this.things) { const q = spot(o.x, o.z), a = q && q.s * D - s; if (q && a > -1 && a < 9 && Math.abs(q.lat) < 2.5) this.#aside(o.who, road, q, P, D); } }
    // And if that does not help, some steps to the side of the road that is nearer to them
    if (c.jam > 13 && why?.state && why !== p && !others.includes(why)) { const q = spot(why.pos.x, why.pos.z); if (q && q.s * D - s < 7) { const n = road.at(q.s), k = (Math.abs(q.lat) < 0.2 ? -D : Math.sign(q.lat)) * 0.8 * dt; if (Math.abs(q.lat) < 3) { why.pos.x -= n.tz * k; why.pos.z += n.tx * k; } } }
    if (c.v > 3) c.tries = 0; if (!c.jam && c.v > 3) c.far = 0;
    // Still nothing after a long while: everybody near goes away, and the cart goes back further each time
    if (c.turn) c.far = 0; if (c.v > 1 || c.back > 0 || c.wait > 0 || hold) c.idle = 0; else if ((c.idle = (c.idle || 0) + dt) > 8) { c.idle = 3; if (!others.some((o) => o.turn && Math.hypot(o.pos.x - P.x, o.pos.z - P.z) < 12)) c.back = Math.min(6.5, 1.5 + 1.3 * (c.far = (c.far || 0) + 1)); for (const o of this.things) if (Math.hypot(o.x - P.x, o.z - P.z) < 5.5) this.#shoo(o.who, P); }

    const slow = ridden ? 7 : 3.4; if (c.back > 0) c.v = Math.max(damp(c.v, want, 4, dt), -most); else { c.v += clamp(want - c.v, -slow * dt, (ridden ? 4.2 : 1.7) * dt); c.v = Math.min(Math.max(0, c.v), most); }
    // Steering: towards a point some way ahead in the lane it wants
    let turn; if (c.turn) { turn = -c.v / BEND; if (Math.abs(wrapAngle(c.yaw - road.way(c.s, -D))) < 0.3) { c.turn = 0; c.dir = -D; c.lane = D * 1.5; c.served = null; } } else { const l = Math.max(3.2, Math.abs(c.v) * 0.75), m = road.at(c.s + D * l), goal = toward(m.x - m.tz * c.lane - P.x, m.z + m.tx * c.lane - P.z), e = wrapAngle(goal - c.yaw), top = Math.min(Math.abs(c.v) / 1.9, 5 / Math.max(1, Math.abs(c.v))); turn = c.back > 0 ? clamp(wrapAngle(road.way(c.s, D) - c.yaw) * 1.5, -0.5, 0.5) : clamp(e * (1.2 + Math.abs(c.v) * 0.35), -top, top); }
    c.yaw = wrapAngle(c.yaw + turn * dt); P.x += Math.sin(c.yaw) * c.v * dt; P.z += Math.cos(c.yaw) * c.v * dt; const st = Math.abs(c.v) > 0.3 ? Math.atan((turn * (FRONT - REAR)) / Math.max(0.6, Math.abs(c.v))) * Math.sign(c.v) : c.steer; c.steer = damp(c.steer, clamp(st, -0.75, 0.75), 7, dt); c.roll += (c.v * dt) / c.ride; c.sway = damp(c.sway, clamp(turn * c.v * 0.006, -0.04, 0.04), 5, dt) + (Math.abs(c.v) > 1 ? Math.sin(c.roll * 1.7) * 0.00035 : 0); c.place(dt);
  }
  /** Asks an animal to go somewhere else. */
  #shoo(a, from) {
    const F = this.level.town?.folk; if (!a?.zone || !a.state) return; a = a.mom || a; if (F.chickens.hens.includes(a)) { a.state = 'flee'; a.t = 1.4; a.want = toward(a.pos.x - from.x, a.pos.z - from.z); return; }
    const G = F.donkeys.folk, away = toward(a.pos.x - from.x, a.pos.z - from.z); let q = null; for (const k of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) { const x = a.pos.x + Math.sin(away + k) * 4.5, z = a.pos.z + Math.cos(away + k) * 4.5; if (G.line(a.pos, x, z, a.r)) { q = new V(x, 0, z); break; } }
    if ((q ||= G.somewhere(a, 7))) { a.to = q; a.state = 'walk'; a.t = 9; }
  }
  /** Gets an animal off the road, to the side that is nearer to it if there is room. */
  #aside(a, road, q, from, D) {
    const F = this.level.town?.folk; if (!a?.zone || !a.state || a === this.cat.host || this.cat.host?.rider === a) return; if (F.chickens.hens.includes(a)) { this.#shoo(a, from); return; } if (a.state === 'walk' && a.off > this.level.time) return;
    const n = road.at(q.s), k = Math.abs(q.lat) < 0.2 ? -D : Math.sign(q.lat); for (const l of [k * 4, k * 3.2, -k * 4, k * 5.5, -k * 3.2]) for (const f of [0, 2, -2, 4]) { const x = n.x - n.tz * l + n.tx * f, z = n.z + n.tx * l + n.tz * f; if (!F.donkeys.folk.line(a.pos, x, z, a.r || 0.34)) continue; a.to = new V(x, 0, z); a.state = 'walk'; a.t = 9; a.off = this.level.time + 7; a.bed = false; return; }
    this.#shoo(a, from);
  }
  /** Animals do not walk into a cart: they wait until it has gone. */
  #heed(c, dt) {
    for (const o of this.things) {
      const a = o.who; if (!a.zone || a === this.cat || Math.abs(o.x - c.pos.x) + Math.abs(o.z - c.pos.z) > 5) continue; const q = c.local(o.x + o.vx * 0.6, o.z + o.vz * 0.6, tmp), dx = Math.max(0, Math.abs(q.x) - WIDE), dz = Math.max(0, Math.abs(q.z) - LONG); if (Math.hypot(dx, dz) > o.r + 0.12) continue;
      if (a === this.cat.host || this.cat.host?.rider === a) continue; if (a.state === 'walk' && !a.mom) { a.state = 'look'; a.t = rnd(1.5, 3); } if (dz > 0 || Math.abs(q.x) > WIDE + o.r) continue; const k = Math.sign(q.x) * Math.min(0.7 * dt, WIDE + o.r - Math.abs(q.x)); a.pos.x += Math.cos(c.yaw) * k; a.pos.z -= Math.sin(c.yaw) * k;
    }
  }
  #beep(c) { const d = this.cat.pos.distanceTo(c.pos), g = d > 60 ? 0 : clamp(8 / (d + 4)), A = this.game.audio; if (g > 0.05) for (const t of [0, 0.2]) { A.tone({ f: 466, t: 0.13, g: 0.05 * g, type: 'square', delay: t }); A.tone({ f: 587, t: 0.13, g: 0.04 * g, type: 'square', delay: t }); } }
  /** A quiet motor, and tires on sand. */
  #sound(c, dt) {
    const d = this.cat.pos.distanceTo(c.pos), v = Math.abs(c.v), k = c === this.rider ? 0.55 : smooth(24, 2, d); if (v < 0.4 || k < 0.03 || this.game.state !== 'play' || (c.hum = (c.hum || 0) - dt) > 0) return; c.hum = 0.17; const A = this.game.audio, f = 88 + v * 13; A.tone({ f, f1: f * 1.01, t: 0.34, g: 0.02 * k, type: 'triangle', a: 0.1 }); A.tone({ f: f * 3.02, f1: f * 3.03, t: 0.32, g: 0.004 * k, a: 0.1 }); A.hiss({ f0: 620 + v * 40, f1: 540 + v * 40, t: 0.32, g: 0.022 * k * Math.min(1, v / 5), q: 0.6 });
  }
  /** The people: they look at the cat and wave when she comes near. */
  #people(c, dt) {
    const p = this.cat, d = p.pos.distanceTo(c.pos), up = c === this.rider; c.group.visible = d < 165; for (const w of c.wheels) w.rotation.set(c.roll, w.position.z > 0 ? c.steer : 0, 0); c.hold.turn = clamp(c.steer * 1.1, -0.5, 0.5); c.steer1 = damp(c.steer1 || 0, c.hold.turn, 12, dt); c.hold.turn = c.steer1; c.rim.rotation.z = -c.steer1;
    if (d > 9.5 && !up) c.met = false; if (d < 8.5 && !c.met && (Math.abs(c.v) < 3 || c.n) && p.host !== this) { c.met = true; c.hail = 2.6; c.hailed++; } c.hail -= dt; const far = d > 95; c.crew.forEach((o, i) => { o.group.visible = !far; }); if (far) return;
    c.late = (c.late || 0) + dt; if (c.late < (d < 16 ? 0 : d < 40 ? 0.05 : 0.25)) return; const look = d < 11 && !up ? tmp2.copy(p.pos).setY(p.pos.y + 0.35) : null, wave = c.hail > 0 && !up;
    c.crew.forEach((o, i) => { o.detail(d); const driver = !i; o.update(Math.min(c.late, 0.3), { mood: driver ? (wave && Math.abs(c.v) < 3 ? 'hail' : 'drive') : wave ? 'wave' : 'sit', cat: look && (Math.abs(c.v) < 3 || !driver) ? look : null, wheel: driver ? c.hold : null, ahead: driver ? clamp(c.steer * 0.8, -0.6, 0.6) || 0.001 : 0.001, sway: -c.sway }); }); c.late = 0;
  }
  update(dt) {
    const p = this.cat, G = this.game; this.rest = Math.max(0, this.rest - dt); if (dt <= 0) return; this.#look(dt); this.#sooner(dt); for (const c of this.list) { this.#heed(c, dt); this.#drive(c, dt); this.#sound(c, dt); this.#people(c, dt); }
    // Landing on one is as good as asking
    if (G.state === 'play' && !p.host && !this.rest) { const c = this.list.find((k) => k.box.includes(p.lastLanding?.col) || (p.grounded && k.box.includes(p.surface))); if (c) this.board(c, p, p.pos.y > c.pos.y + 1.6); }
  }
}
