import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp, damp, dampAngle, lerp, smooth, TAU, wrapAngle } from '../../core/util.js';
import { Islander } from '../../entities/islander.js';
import { Toy } from '../toy.js';
import { roadZ } from './layout.js';
import { TownKit, boxGeo, faces } from './town/parts.js';

const V = THREE.Vector3, HALF = Math.PI / 2, tmp = new V(), tmp2 = new V(), toward = (dx, dz) => Math.atan2(dx, dz), rnd = (a, b) => a + Math.random() * (b - a);
/** Half a cart: wide, long. Heights: floor, roof. Where a person's feet are (z), and where the wheels are. */
const WIDE = 0.63, LONG = 1.6, FLOOR = 0.4, ROOF = 2.07, SIT = -0.5, WHEEL = 0.235, FRONT = 0.88, REAR = -1.1, SPOKE = [0, 1.31, 0.0], TILT = 0.95;
/** Everybody drives on the left. The road is not wide, so the middle of a cart stays within EDGE of the middle of the road. */
const LANE = 1.2, EDGE = 1.85, ENDS = [-91, 65], BEND = 1.62, CRUISE = 4.8, FAST = 12;
/** Where they stop: the bay, the White House, the parked cart, the church, the Brown House, the cottages. */
const STOPS = [-84, -52, -23, 2, 40, 57], AT_STOP = 8;

const CREW = [
  [{ x: -0.27, look: { tone: 'brown', old: 0.45, stout: 0.8, hair: { tint: [0.03, 0.024, 0.02], cut: 0.06, side: 0.02 }, hat: 'cap', hatColor: 0x2f5f8a, top: { color: '#2f8a86', print: 'leaves' }, bottom: { color: '#c9b48c', print: '' }, cut: 0.42, size: 1.14 } }],
  [{ x: -0.27, look: { tone: 'deep', old: 0.25, stout: 1, hair: { tint: [0.03, 0.024, 0.02], cut: 0.09, side: 0.03 }, glasses: true, top: { color: '#e9e3d3', print: '' }, bottom: { color: '#3f5170', print: '' }, cut: 0.42, size: 1.12 } },
    { x: 0.27, look: { woman: true, tone: 'brown', old: 1, stout: 0.8, stoop: 0.1, hair: { tint: [0.5, 0.49, 0.47], cut: 0.1, bun: 0.034 }, brow: [0.36, 0.35, 0.34], hat: 'straw', hatColor: 0xefd6a2, band: 0xf4efe4, trim: '#fbf6ea', top: { color: '#d9962f', print: 'flowers' }, rings: true, size: 1.06 } }],
];

/** One wheel, standing along z. */
function wheelGeo(c) {
  const k = new TownKit(null), cyl = (m, r, w, n = 28) => k.add(m, new THREE.CylinderGeometry(r, r, w, n), 0, 0, 0, 0, 0, HALF); cyl(c.tyre, WHEEL, 0.15); k.add(c.tyre, new THREE.TorusGeometry(WHEEL - 0.03, 0.036, 8, 28), 0, 0, 0, 0, HALF); cyl(c.cart, WHEEL * 0.62, 0.162, 20); cyl(c.chrome, 0.05, 0.18, 12);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; k.add(c.tyre, new THREE.CylinderGeometry(0.02, 0.02, 0.17, 8), 0, Math.cos(a) * 0.095, Math.sin(a) * 0.095, 0, 0, HALF); } return k.finish().group.children[0];
}
/** A golf cart with a bench in front, a seat that looks backwards, and a roof. +z is the front. */
function model(c, paint, load) {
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
  k.beam(c.tyre, [-0.27, SPOKE[1] - 0.02, 0.03], [-0.27, 0.86, 0.5], 0.034); load(k, c); k.finish();
  // What turns: the steering wheel and four wheels
  const st = new TownKit(null); st.add(c.tyre, new THREE.TorusGeometry(0.17, 0.0145, 8, 34)); for (let i = 0; i < 3; i++) { const a = i * (TAU / 3) + Math.PI / 6; st.beam(c.tyre, [0, 0, -0.01], [Math.cos(a) * 0.165, -Math.sin(a) * 0.165, 0], 0.02, 0.01); } st.add(c.tyre, new THREE.CylinderGeometry(0.04, 0.045, 0.03, 16), 0, 0, 0, HALF); const steer = st.finish().group, hub = new THREE.Group(); hub.position.set(-0.27, SPOKE[1], SPOKE[2]); hub.rotation.x = -(HALF - TILT); hub.add(steer); g.add(hub);
  const one = wheelGeo(c), wheels = [[-1, FRONT], [1, FRONT], [-1, REAR], [1, REAR]].map(([s, z]) => { const m = one.clone(); m.position.set(s * 0.5, WHEEL, z); m.rotation.order = 'YXZ'; if (s < 0) m.scale.x = -1; g.add(m); return m; }); return { group: g, rim: steer, wheels };
}
/** On the seat at the back. */
const cooler = (k, c) => { k.add(c.boatTeal, boxGeo(0.46, 0.27, 0.32), 0.26, 0.99, -1.26); k.add(c.trim, boxGeo(0.49, 0.07, 0.35), 0.26, 1.16, -1.26); k.beam(c.trim, [0.0, 1.06, -1.09], [0.52, 1.06, -1.09], 0.018); };
const basket = (k, c) => { const q = new THREE.CylinderGeometry(0.21, 0.165, 0.25, 22, 1, true); k.add(c.wicker, q, 0.27, 0.975, -1.26); k.add(c.wicker, new THREE.TorusGeometry(0.21, 0.018, 6, 26), 0.27, 1.1, -1.26, HALF); k.add(c.wicker, new THREE.CylinderGeometry(0.17, 0.17, 0.02, 18), 0.27, 0.87, -1.26); k.add(c.wicker, new THREE.TorusGeometry(0.2, 0.013, 6, 20, Math.PI), 0.27, 1.1, -1.26); for (const [x, z, r, m] of [[0.2, -1.3, 0.07, c.yellow], [0.33, -1.3, 0.066, c.green], [0.28, -1.17, 0.068, c.yellow], [0.24, -1.23, 0.06, c.green]]) k.add(m, new THREE.SphereGeometry(r, 14, 10).scale(1, 0.9, 1.15), x, 1.07, z); };

/** One cart with the people in it. `pos` is the middle of it on the ground, `dir` 1 towards the cottages and -1 towards the bay, `lat` how far it is from the middle of the road. */
class Cart {
  constructor(level, n, x, dir) {
    const T = level.town.mats, c = { ...T.c, post2: T.paint(0xdedcd4, 0.3), lamp: T.paint(0xfbf8ec, 0.05) }, ph = level.physics; Object.assign(this, { level, n, dir, v: 0, r: 1.45, yaw: dir * HALF, pos: new V(x, 0, roadZ(x) - dir * LANE), wait: 0, waited: 0, tired: 0, stuck: 0, back: 0, steer: 0, roll: 0, hail: 0, hailed: 0, horn: 0, turn: 0, lean: 0, sway: 0, served: null, lane: -dir * LANE });
    const m = model(c, [T.paint(0x4d9c9e, 0.22), T.paint(0xe3b93e, 0.22)][n], [basket, cooler][n]); Object.assign(this, m); this.group.rotation.order = 'YXZ'; level.scene.add(this.group);
    this.crew = CREW[n].map(({ x: px, look }, i) => { const p = new Islander(level.env, look, i ? 'sit' : 'drive'); p.group.position.set(px, FLOOR + 0.012, SIT); this.group.add(p.group); return p; }); this.hold = { at: [0, (SPOKE[1] - FLOOR - 0.012) / CREW[n][0].look.size, (SPOKE[2] - SIT) / CREW[n][0].look.size], r: 0.17 / CREW[n][0].look.size, tilt: HALF - TILT, turn: 0 };
    // Solid: the body, the people, and the roof, which she can stand on
    this.box = [[WIDE, 1.55, 0, 0.86, 0], [0.55, 0.3, -0.62, 1.7, 0.8], [0.61, 0.85, -0.32, ROOF, ROOF - 0.08]].map(([hx, hz, z, top, low]) => Object.assign(ph.addBox({ x, z: this.pos.z, hx, hz, top: 1, bottom: 0, tag: 'nocam' }), { foot: 'hard', dz: z, up: top, low })); this.col = this.box[0]; this.place(1);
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

/** Golf carts on Victoria Street. They stop here and there, and for a cat that waits beside the road. She rides on the roof. */
export class Carts extends Toy {
  constructor(level) { super(level, 'cart'); this.list = [new Cart(level, 0, 14, 1), new Cart(level, 1, -30, -1)]; this.rider = null; this.things = []; this.still = 0; this.rest = 0; this.far = 0; this.from = new V(); this.seat = new V(); }
  /** The driver of the nearest cart, for somebody who wants to wave at it. */
  near(pos, r) { let best = null; for (const c of this.list) { const d = Math.hypot(c.pos.x - pos.x, c.pos.z - pos.z); if (d < r) { r = d; best = c; } } return best && best.crew[0].facing(this.face ||= new V()); }
  /** How far the cat is from the side of a cart. */
  #gap(c, p) { const q = c.local(p.pos.x, p.pos.z, tmp); return Math.hypot(Math.max(0, Math.abs(q.x) - WIDE), Math.max(0, Math.abs(q.z) - LONG)); }
  markers() { return this.list.map((c) => ({ pos: tmp2.copy(c.pos).setY(c.pos.y + 1).clone(), label: 'A golf cart' })); }
  target(p) {
    if (p.host || this.rest > 0) return null; let best = null, bd = 2.5; for (const c of this.list) { if (Math.abs(c.v) > 5.4 || p.pos.y > c.pos.y + 1.5) continue; const d = this.#gap(c, p); if (d < bd) { bd = d; best = c; } } if (!best) return null; const at = best.on(0, 1.05, -0.9, new V()); return { pos: at, label: 'Hop onto the golf cart', range: 4.2, weight: -0.3, act: () => this.board(best, p) };
  }

  // ---- With the cat on the roof ----
  board(c, p, landed) { this.rider = c; this.t = landed ? 0.62 : 0; this.landed = landed; this.d = 0; this.from.copy(p.pos); c.wait = c.back = 0; c.hail = 0; this.speed = 0; p.attach(this); if (!landed) this.game.audio.jump(); if (!this.paid) { this.paid = true; this.level.later(1, () => this.earn(4, 'Caught a ride', this.seat)); } }
  get chase() { return this.t > 0.9; }
  control(dt, p, input) {
    const c = this.rider, t = (this.t += dt); c.on(-0.24, 0.87, -1.28, tmp); c.on(0, ROOF, -0.42, this.seat);
    // First onto the seat at the back, then up
    if (this.landed) p.pos.lerpVectors(this.from, this.seat, smooth(0.62, 1, t)); else if (t < 0.36) { const u = t / 0.36; p.pos.lerpVectors(this.from, tmp, u); p.pos.y += Math.sin(u * Math.PI) * 0.34; } else if (t < 0.5) p.pos.copy(tmp); else { const u = clamp((t - 0.5) / 0.42); p.pos.lerpVectors(tmp, this.seat, u); p.pos.y += Math.sin(u * Math.PI) * 0.42; if (u >= 1 && !this.up) { this.up = true; this.game.audio.land(0.35); c.sway = 0.012; } }
    p.yaw = dampAngle(p.yaw, c.yaw, t < 0.9 ? 8 : 14, dt); p.pose = t < 0.36 || (t > 0.5 && t < 0.86 && !this.landed) ? 'rise' : t < 1.1 ? 'stand' : Math.abs(c.v) > 6 ? 'loaf' : 'sit'; p.hostSpeed = 0; p.speed = t > 0.9 ? Math.abs(c.v) : 0; p.happy = 1; this.d += Math.abs(c.v) * dt;
    if (t > 1.7 && !this.told) { this.told = true; this.game.hud.hint('Space or Click to hop off, wherever you like', 5); } if (t < 1.1 || !(input.hit('jump') || input.hit('act'))) return true;
    // Off to the side she steers to, otherwise to the edge of the road that is nearer
    const s = Math.sin(c.yaw), k = Math.cos(c.yaw), x = input.move.x, lat = c.pos.z - roadZ(c.pos.x), side = Math.abs(x) > 0.3 ? -Math.sign(x) : Math.sign(-s * lat) || 1, go = Math.min(Math.abs(c.v) * 0.6, 5.5) * Math.sign(c.v || 1); p.vel.set(s * go + k * side * 3.4, 3.6, k * go - s * side * 3.4); if (Math.abs(c.v) < 2) p.yaw = toward(p.vel.x, p.vel.z); this.game.audio.jump(); return false;
  }
  released(p) { const c = this.rider, d = Math.round(this.d); this.rider = null; this.up = false; this.rest = 0.9; if (!c) return; c.tired = 16; c.clear = 1.2; c.solid = false; c.stuck = 0; if (d >= 25) this.earn(clamp(Math.round(d / 45), 1, 5), `${d} m by golf cart`, p.pos); }

  // ---- On the road ----
  /** Everybody who might be in the way: [x, z, radius, speed in x, speed in z, who]. */
  #look(dt) {
    const L = this.things, F = this.level.town?.folk, p = this.cat; L.length = 0; const add = (a, r, spots, who = a) => { const s = Math.sin(a.yaw || 0), c = Math.cos(a.yaw || 0), v = a.v || 0; for (const k of spots) L.push({ x: a.pos.x + s * k, z: a.pos.z + c * k, r, vx: s * v, vz: c * v, who }); };
    if (F) { for (const a of F.donkeys.list) add(a, 0.36, [-0.5, 0.1, 0.75]); for (const a of F.foals?.list || []) add(a, 0.28, [-0.3, 0.4]); for (const a of F.cattle.list) add(a, a.calf ? 0.32 : 0.5, a.calf ? [-0.3, 0.45] : [-0.8, 0, 0.9]); for (const a of F.chickens.hens) add(a, 0.2, [0]); for (const a of F.chickens.chicks) add(a, 0.12, [0]); for (const a of F.strays.list) add(a, 0.24, [0]); }
    this.free = !p.host; if (p.host !== this && p.pos.y < this.level.heightAt(p.pos.x, p.pos.z) + 1.7) L.push({ x: p.pos.x, z: p.pos.z, r: 0.3, vx: p.host ? 0 : p.vel.x, vz: p.host ? 0 : p.vel.z, who: p }); this.still = !p.host && p.grounded && p.speed < 0.4 ? this.still + dt : 0;
  }
  /** One cart: where it wants to be on the road, how fast, and what is in the way. */
  #drive(c, dt) {
    const D = c.dir, P = c.pos, ridden = c === this.rider, seated = ridden && this.t > 1, s = P.x * D, z0 = roadZ(P.x), lat = P.z - z0, other = this.list[1 - c.n], p = this.cat, told = this.level.elder?.on, end = (D > 0 ? ENDS[1] : -ENDS[0]) - s, hold = ridden && !seated; let want = hold ? 0 : ridden ? FAST : CRUISE, lane = -D * LANE, halt = false;
    c.tired -= dt; c.horn -= dt; if (c.clear > 0 && ((c.clear -= dt) <= 0 || this.#gap(c, p) > 0.9)) { c.clear = 0; c.solid = true; }
    if (told && P.x > 30 && P.x < 46) lane = 1.3; if (end < 13) { lane = -D * BEND; want = Math.min(want, Math.sqrt(5 + 5 * Math.max(0, end))); }

    // Stops. Not in front of the old man by the road while the cat sits with him
    if (c.wait > 0) { halt = true; c.wait -= dt; c.waited += dt; const d = this.free ? this.#gap(c, p) : 99, near = d < 5 || (d < 15 && p.speed > 1 && c.local(p.pos.x + p.vel.x, p.pos.z + p.vel.z, tmp2).lengthSq() < c.local(p.pos.x, p.pos.z, tmp).lengthSq()); if (near && c.waited < 18) c.wait = Math.max(c.wait, 1.2); if (c.wait <= 0) { c.served = P.x; c.tired = Math.max(c.tired, d < 6 ? 14 : 0); } }
    else if (!ridden && !c.turn && c.back <= 0) {
      if (c.served !== null && Math.abs(P.x - c.served) > 5) c.served = null; let at = null; if (c.served === null) for (const x of STOPS) { const q = x * D - s; if (q > -0.4 && q < 12 && !(told && x > 32 && x < 45)) at = q; }
      // Somebody small is waiting beside the road
      const cs = p.pos.x * D - s, cl = p.pos.z - roadZ(p.pos.x); if (this.still > 0.5 && c.tired <= 0 && cs > -1 && cs < 15 && Math.abs(cl) < 4.8 && Math.abs(p.pos.y - P.y) < 1.3) { const q = cs + (Math.abs(cl) < 3.4 && end - cs < 7 ? -3.5 : Math.abs(cl - lat) < 1.3 ? -2.6 : 1); if (q > -0.6 && (at === null || q < at)) { at = q; if (Math.abs(cl) > 1.6 && Math.abs(lane - cl) > 2.1) lane = cl - Math.sign(cl) * 2.1; } }
      if (at !== null) { want = Math.min(want, Math.sqrt(Math.max(0, 4.4 * (at - 0.05)))); if (at < 0.3 && c.v < 0.7) { c.wait = AT_STOP; c.waited = 0; halt = true; } }
    }

    // Turning round, in one go
    if (!c.turn && end < 10 && c.wait <= 0 && c.back <= 0) { const open = (x) => this.things.every((o) => Math.hypot(o.x - x, o.z - z0) > 2.85 + o.r) && Math.hypot(other.pos.x - x, other.pos.z - z0) > 5; if ((end <= 0 || Math.abs(lat - lane) < 0.25 || ((c.far > 0 || c.tries > 1) && lat * -D > -0.3)) && open(P.x) && (end <= 0 || !open(P.x + D * end))) c.turn = 1; else if (end <= 0) { want = 0; halt = true; if ((c.held = (c.held || 0) + dt) > 2.5) { c.held = 0.5; this.#beep(c); for (const o of this.things) if (Math.hypot(o.x - P.x, o.z - z0) < 3 + o.r) this.#shoo(o.who, P); } } }
    if (c.turn) { want = Math.min(want, 2.6); c.held = 0; }

    // Which part of the road is free? The nearest one to its own lane will do
    let near = 1e9, why = null; const reach = 5 + Math.abs(c.v) * 1.7, room = (o) => WIDE + o.r + 0.26, list = (c.list ||= []); list.length = 0;
    if (!c.turn) {
      for (const o of this.things) { const a = o.x * D - s; if (a < -LONG - o.r - 0.2 || a > reach + o.r) continue; const w = clamp((a - LONG) / Math.max(1.5, c.v), 0, 1.4), l = o.z + o.vz * w - roadZ(o.x); if (Math.abs(l) > 4) continue; list.push({ l, r: room(o), a: a - o.r - LONG, who: o.who }); const m = o.z - roadZ(o.x); if (Math.abs(m - l) > 0.3) list.push({ l: m, r: room(o), a: a - o.r - LONG, who: o.who }); }
      const a = other.pos.x * D - s; if (a > -2 * LONG - 0.3 && a < reach + LONG) { const l = other.pos.z - roadZ(other.pos.x); if (other.turn || (a > 0 && Math.abs(other.pos.x - (D > 0 ? ENDS[1] : ENDS[0])) < 5)) { want = Math.min(want, Math.sqrt(Math.max(0, 5 * (a - 2 * LONG - 3.4)))); if (a < 9) halt ||= want < 0.3; } else if (other.dir === D && a > 0 && other.v > 1.5 && !ridden) want = Math.min(want, Math.max(0, other.v * 0.85 + (a - 2 * LONG - 4) * 0.4)); else list.push({ l, r: WIDE * 2 + 0.28, a: a - 2 * LONG, who: other }); }
      if (told && other.pos.x > 29 && other.pos.x < 47 && other.dir !== D) { const q = (D > 0 ? 28 : -48) - s; if (q > -1.5) { want = Math.min(want, Math.sqrt(Math.max(0, 5 * q))); if (q < 1) halt = true; } }
      const ok = (l) => list.every((o) => Math.abs(l - o.l) >= o.r); let best = null, bc = 1e9; for (let l = told && P.x > 27 && P.x < 49 ? 0.9 : -EDGE; l <= EDGE + 0.01; l += 0.1) { const cost = Math.abs(l - lane) + 0.3 * Math.abs(l - c.lane); if (cost < bc && ok(l)) { bc = cost; best = l; } }
      c.lane = best ?? lane; for (const o of list) { const need = o.r - 0.1 - Math.abs(lat - o.l); if (need <= 0 || o.a < -0.6) continue; const slack = o.a - (best === null ? 0.5 : need / 0.42 + 0.7); if (o.a < near) { near = o.a; why = o.who; } want = Math.min(want, Math.sqrt(Math.max(0, 7 * Math.max(best === null ? 0 : o.a > 1.2 ? 0.12 : 0, slack)))); }
    }
    // The last word: nothing gets touched, whichever way the cart is pointing
    let guard = 1e9; const f = c.back > 0 ? -1 : 1; for (const o of this.things) { for (const w of [0, 0.35]) { const q = c.local(o.x + o.vx * w, o.z + o.vz * w, tmp); if (Math.abs(q.x) > WIDE + o.r + 0.07) continue; const g = q.z * f - LONG - o.r; if (g > -0.9 && g < guard) { guard = g; if (g < near) { near = g; why = o.who; } } } } { const so = Math.sin(other.yaw), co = Math.cos(other.yaw); for (const k of [-1, -0.33, 0.33, 1]) for (const w of [0, 0.4]) { const m = k + other.v * w, q = c.local(other.pos.x + so * m, other.pos.z + co * m, tmp), g = q.z * f - LONG - 0.75; if (Math.abs(q.x) < WIDE + 0.75 && g > -1.6 && g < guard) guard = g; } }
    const most = Math.sqrt(Math.max(0, 14 * (guard - 0.22))); if (halt) want = 0;

    // Nothing moves for a while: a small horn, a little way back, and whoever is in the way gets going
    if (!halt && !hold && Math.min(want, most) < 0.25 && c.back <= 0) c.stuck += dt; else if (c.v > 1) c.stuck = 0; if (c.back > 0) { c.back = most < 0.3 || (D > 0 ? P.x < ENDS[0] : P.x > ENDS[1] + 2.5) ? 0 : c.back - dt; want = c.back > 0 ? -1.1 : 0; }
    if (c.stuck > 1.6 && c.horn <= 0) { c.horn = 5; this.#beep(c); if (why && why !== p && why !== other && this.level.town.folk.donkeys.list.includes(why)) { why.hark = 2; why.harkAt = P; } }
    if (c.stuck > 3 && c.back <= 0) { c.stuck = 1.7; c.tries = (c.tries || 0) + 1; c.back = Math.min(5, 0.7 + 0.8 * c.tries); if (c.tries % 2 === 0) this.#shoo(why, P); }
    if (c.v > 3) c.tries = 0;
    // Still nothing after a long while: everybody near goes away, and the cart goes back further each time
    if (c.turn) c.far = 0; if (c.v > 1 || c.back > 0 || c.wait > 0 || hold) c.idle = 0; else if ((c.idle = (c.idle || 0) + dt) > 8) { c.idle = 3; if (!other.turn) c.back = Math.min(6.5, 1.5 + 1.3 * (c.far = (c.far || 0) + 1)); for (const o of this.things) if (Math.hypot(o.x - P.x, o.z - P.z) < 5.5) this.#shoo(o.who, P); }

    const slow = ridden ? 7 : 3.4; if (c.back > 0) c.v = Math.max(damp(c.v, want, 4, dt), -most); else { c.v += clamp(want - c.v, -slow * dt, (ridden ? 4.2 : 1.7) * dt); c.v = Math.min(Math.max(0, c.v), most); }
    // Steering: towards a point some way ahead in the lane it wants
    let turn; if (c.turn) { turn = -c.v / BEND; if (Math.abs(wrapAngle(c.yaw - -D * HALF)) < 0.3) { c.turn = 0; c.dir = -D; c.lane = D * 1.5; c.served = null; } } else { const l = Math.max(3.2, Math.abs(c.v) * 0.75), ax = P.x + D * l, goal = toward(ax - P.x, roadZ(ax) + c.lane - P.z), e = wrapAngle(goal - c.yaw), top = Math.min(Math.abs(c.v) / 1.9, 5 / Math.max(1, Math.abs(c.v))); turn = c.back > 0 ? clamp(wrapAngle(D * HALF - c.yaw) * 1.5, -0.5, 0.5) : clamp(e * (1.2 + Math.abs(c.v) * 0.35), -top, top); }
    c.yaw = wrapAngle(c.yaw + turn * dt); P.x += Math.sin(c.yaw) * c.v * dt; P.z += Math.cos(c.yaw) * c.v * dt; const st = Math.abs(c.v) > 0.3 ? Math.atan((turn * (FRONT - REAR)) / Math.max(0.6, Math.abs(c.v))) * Math.sign(c.v) : c.steer; c.steer = damp(c.steer, clamp(st, -0.75, 0.75), 7, dt); c.roll += (c.v * dt) / WHEEL; c.sway = damp(c.sway, clamp(turn * c.v * 0.006, -0.04, 0.04), 5, dt) + (Math.abs(c.v) > 1 ? Math.sin(c.roll * 1.7) * 0.00035 : 0); c.place(dt);
  }
  /** Asks an animal to go somewhere else. */
  #shoo(a, from) {
    const F = this.level.town?.folk; if (!a?.zone || !a.state) return; a = a.mom || a; if (F.chickens.hens.includes(a)) { a.state = 'flee'; a.t = 1.4; a.want = toward(a.pos.x - from.x, a.pos.z - from.z); return; }
    const G = F.donkeys.folk, away = toward(a.pos.x - from.x, a.pos.z - from.z); let q = null; for (const k of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) { const x = a.pos.x + Math.sin(away + k) * 4.5, z = a.pos.z + Math.cos(away + k) * 4.5; if (G.line(a.pos, x, z, a.r)) { q = new V(x, 0, z); break; } }
    if ((q ||= G.somewhere(a, 7))) { a.to = q; a.state = 'walk'; a.t = 9; }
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
    const p = this.cat, G = this.game; this.rest = Math.max(0, this.rest - dt); if (dt <= 0) return; this.#look(dt); for (const c of this.list) { this.#heed(c, dt); this.#drive(c, dt); this.#sound(c, dt); this.#people(c, dt); }
    // Landing on one is as good as asking
    if (G.state === 'play' && !p.host && !this.rest) { const c = this.list.find((k) => k.box.includes(p.lastLanding?.col) || (p.grounded && k.box.includes(p.surface))); if (c) this.board(c, p, p.pos.y > c.pos.y + 1.6); }
  }
}
