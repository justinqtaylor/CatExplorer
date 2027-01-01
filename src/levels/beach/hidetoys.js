import * as THREE from 'three';
import { makeHen } from '../../entities/animals.js';
import { makeRooster } from '../../entities/island.js';
import { clamp, damp, dampAngle, rng, smooth, TAU, wrapAngle } from '../../core/util.js';
import { Knock } from '../knock.js';
import { Toy } from '../toy.js';
import { YARD_ACTIVITIES, yardToys } from './hideyard.js';
import { Mirror } from './mirror.js';
import { cockcrow } from './roamers.js';
import { D, F, HOLES, MID, STAIR, T, X } from './town/hideaway.js';
import { FAN } from './town/hideroom.js';

// What there is to do upstairs in Pirates Hideaway: the shelf over the stove, the carved things on the one in the corner, the chain of the ceiling fan, the mirror (see mirror.js), and the birds on the other side of the screen door.
// All places are in the frame of the house, see town/hideaway.js.

const V = THREE.Vector3, tmp = new V(), tmp2 = new V(), rnd = (a, b) => a + (b - a) * Math.random();

export const HIDE_ACTIVITIES = [
  { id: 'spices', name: 'The spice shelf', hint: 'Upstairs in Pirates Hideaway, over the stove', cap: 12, again: true },
  { id: 'fan', name: 'The ceiling fan', hint: 'Upstairs in Pirates Hideaway, with a chain hanging from it', cap: 8, again: true },
  { id: 'mirror', name: 'The mirror', hint: 'Upstairs in Pirates Hideaway, in a frame of woven cane', cap: 8, again: true },
  { id: 'carvings', name: 'The carved shelf', hint: 'Upstairs in Pirates Hideaway, in the corner at the back. The table is a good place to start from', cap: 8, again: true },
  { id: 'screen', name: 'The screen door', hint: 'Pirates Hideaway, at the top of the green stair. Sit inside, look out and keep still', cap: 10, again: true }, ...YARD_ACTIVITIES,
];

/** The cat as seen from the house: x to the right, y over the upper floor, z toward the road. */
const inside = (k, p, out = tmp) => { const dx = p.x - k.o.x, dz = p.z - k.o.z, c = Math.cos(k.yaw), s = Math.sin(k.yaw); return out.set(dx * c - dz * s, p.y - k.o.y - F, dx * s + dz * c); };

// ---------------------------------------------------------------- the shelf over the stove

const tint = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const lathe = (pts, n = 18, u = 0, l = TAU) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), n, u, l);
/** Glass with something in it, and a lid. `full`: how far up it is filled. */
function jar(h, r, hex, lid, { neck = 0, full = 0.8, label } = {}) {
  const body = neck ? [[0.0001, 0], [r * 0.94, 0], [r, 0.006], [r, h * 0.56], [neck, h * 0.74], [neck, h * 0.94]] : [[0.0001, 0], [r * 0.92, 0], [r, 0.006], [r, h * 0.82], [r * 0.86, h * 0.88]], cut = h * full, glass = 0xaebcb8, parts = []; const low = body.filter((p) => p[1] < cut - 1e-4), high = body.filter((p) => p[1] > cut + 1e-4), i = low.length, [a, b] = [body[i - 1], body[i]], m = [a[0] + ((b[0] - a[0]) * (cut - a[1])) / (b[1] - a[1]), cut];
  parts.push(tint(lathe([...low, m]), hex), tint(lathe([m, ...high]), glass)); const e = body.at(-1); parts.push(tint(lathe([[e[0] + 0.0015, e[1] - 0.002], [e[0] + 0.003, h - 0.004], [e[0], h], [0.0001, h]]), lid)); if (label) parts.push(tint(lathe([[r + 0.0012, h * 0.2], [r + 0.0012, h * 0.5]], 9, -1.1, 2.2), label));
  const whole = new THREE.BufferGeometry(), all = parts.map((g) => g.toNonIndexed()); for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) whole.setAttribute(k, new THREE.Float32BufferAttribute(all.flatMap((g) => [...g.attributes[k].array]), s)); whole.translate(0, -h / 2, 0);
  const R = rng(Math.round(h * 1e4 + hex)), shards = [], piece = (g, c, y) => { tint(g, c); g.computeBoundingBox(); const q = g.boundingBox.getCenter(new V()); g.translate(-q.x, -q.y, -q.z); g.userData = { c: q.setY(q.y + y - h / 2) }; shards.push(g); }; for (const [y0, y1] of [[0, h * 0.4], [h * 0.4, h * 0.8]]) for (let j = 0, w = TAU / 5, u = R() * TAU; j < 5; j++) piece(lathe([[r, y0], [r, y1 - R() * 0.012]], 3, u + j * w, w * 0.94), j % 2 && y0 === 0 ? hex : glass, 0); piece(new THREE.CylinderGeometry(e[0] + 0.003, e[0] + 0.003, h - e[1], 12), lid, h - (h - e[1]) / 2 - (h - (h - e[1]) / 2)); shards.at(-1).userData.c.y = h / 2 - 0.01; return { whole, shards };
}

export class Spices extends Knock {
  constructor(level, o, k) {
    // Seen from the wall behind the shelf: what falls, falls to +z of this frame
    const cx = (X.flat + X.end) / 2, w = k.world(cx, F, MID); super(level, 'spices', { o: w, yaw: k.yaw + Math.PI }, { ix: (X.end - X.flat) / 2 - T, iz: -D / 2 - T });
    const S = ([a, b, c, d], y, out, full) => ({ y, x0: cx - b, x1: cx - a, z0: MID - d, z1: MID - c, out, full }), rows = o.shelf.map((s) => S([s.x0, s.x1, s.z0, s.z1], s.y, [[0, 1]], [2.87, 3.61].map((x) => [cx - x, MID - (s.z0 + s.z1) / 2, 0.018]))), wood = 0x8a6136, black = 0x1d1c1a, tin = 0xa9a9a2, red = 0x9c2f22, cream = 0xe8e0c8, R = rng(26);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, envMap: level.env, envMapIntensity: 0.7 }), geos = {}, add = (row, x, h, r, hex, lid, name, o2 = {}) => { const G = (geos[[h, r, hex, lid]] ||= jar(h, r, hex, lid, o2)), g = new THREE.Group(); g.add(new THREE.Mesh(G.whole, mat)); const s = rows[row]; return this.put(s, cx - x, (s.z0 + s.z1) / 2 + 0.012 + R.range(-0.014, 0.014), { g, h, r, yaw: R.range(-0.6, 0.6), shards: G.shards, mat, size: clamp(h * 3), name, puff: hex }); };
    add(0, 2.73, 0.225, 0.034, 0x7b2217, 0x2f5a35, 'bottle', { neck: 0.013, full: 0.7, label: cream }); add(0, 2.96, 0.105, 0.03, 0xa8431c, wood, 'jar'); add(0, 3.05, 0.105, 0.03, 0xd09a2a, wood, 'jar'); add(0, 3.14, 0.105, 0.03, 0x59622c, wood, 'jar'); add(0, 3.26, 0.135, 0.04, 0xe6e0d2, tin, 'jar'); add(0, 3.38, 0.105, 0.03, 0x3a241a, wood, 'jar'); add(0, 3.48, 0.105, 0.03, 0x8c5a2c, wood, 'jar'); add(0, 3.7, 0.2, 0.036, 0x9a7a1e, black, 'bottle', { neck: 0.014, full: 0.72, label: 0xd8c58e }); add(0, 3.785, 0.165, 0.028, red, black, 'bottle', { neck: 0.012, full: 0.74, label: cream });
    add(1, 2.95, 0.12, 0.034, 0xb8762c, tin, 'jar'); add(1, 3.06, 0.09, 0.028, 0x6d7a3a, wood, 'jar'); add(1, 3.2, 0.18, 0.031, 0x4a2a14, black, 'bottle', { neck: 0.012, full: 0.72, label: 0xcfd6c4 }); add(1, 3.33, 0.09, 0.028, 0xb23a22, wood, 'jar'); add(1, 3.42, 0.09, 0.028, 0xd8b04a, wood, 'jar'); add(1, 3.53, 0.12, 0.034, 0xcfc4a8, tin, 'jar');
    // The green kettle, over one of the rings at the back
    { const g = new THREE.Group(), enamel = new THREE.MeshStandardMaterial({ color: 0x427d28, roughness: 0.16, envMap: level.env, envMapIntensity: 0.7 }), dark = new THREE.MeshStandardMaterial({ color: 0x1b1a18, roughness: 0.4 }), h = 0.19, tube = (pts, r0, r1) => { const c = new THREE.CatmullRomCurve3(pts.map((p) => new V(...p))), t = new THREE.TubeGeometry(c, 18, r0, 10), a = t.attributes.position, q = new V(); if (r1 != null) for (let i = 0; i < a.count; i++) { const u = Math.floor(i / 11) / 18, m = c.getPointAt(u), f = 1 + (r1 / r0 - 1) * u; q.fromBufferAttribute(a, i).sub(m).multiplyScalar(f).add(m); a.setXYZ(i, q.x, q.y, q.z); } return t; }; const body = lathe(new THREE.SplineCurve([[0.0001, 0], [0.088, 0.002], [0.1, 0.025], [0.092, 0.075], [0.062, 0.118], [0.045, 0.126]].map((p) => new THREE.Vector2(...p))).getPoints(26).map((p) => [p.x, p.y]), 34), lid = lathe([[0.048, 0.125], [0.044, 0.133], [0.02, 0.142], [0.0001, 0.143]], 26);
      for (const [q, m] of [[body, enamel], [lid, enamel], [tube([[0.08, 0.055, 0], [0.12, 0.08, 0], [0.14, 0.118, 0], [0.155, 0.132, 0]], 0.02, 0.0105), enamel], [new THREE.SphereGeometry(0.0125, 14, 10).translate(0, 0.152, 0), dark], [tube([[-0.066, 0.118, 0], [-0.072, 0.17, 0], [-0.04, 0.208, 0], [0.03, 0.21, 0], [0.066, 0.172, 0], [0.062, 0.12, 0]], 0.0062), dark]]) g.add(new THREE.Mesh(q.translate(0, -h / 2, 0), m)); this.put(S([2.96, 3.7, -0.8, -0.26], o.stove, [[0, 1], [1, 0]]), cx - 3.14, MID + 0.41, { g, h, r: 0.1, yaw: 0.5, metal: true, name: 'kettle' }); }
    this.shade(); level.fades.push({ m: this.root, x: w.x, z: w.z, r: 0, from: 0, to: 24 });
  }
  /** What was in it hangs in the air for a moment. */
  smashed(o, at) { const c = new THREE.Color(o.puff), w = this.root.localToWorld(tmp2.copy(at)).clone(); this.game.particles.dust(w, 14, [c.r * 1.3, c.g * 1.3, c.b * 1.3]); return ['One less', 'That was the good one', 'Seasoned'][this.count % 3]; }
}

// ---------------------------------------------------------------- the carved things in the corner

/** Several pieces as one, each in its own color. */
const join = (parts) => { const all = parts.map((g) => (g.index ? g.toNonIndexed() : g)), out = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) out.setAttribute(k, new THREE.Float32BufferAttribute(all.flatMap((g) => [...g.attributes[k].array]), s)); return out; };
const ball = (hex, r, at, n = 16) => tint(new THREE.SphereGeometry(1, n, n * 0.7).scale(...r).translate(...at), hex);

export class Carvings extends Knock {
  constructor(level, o, k) {
    const cx = (X.flat + X.end) / 2, w = k.world(cx, F, MID); super(level, 'carvings', { o: w, yaw: k.yaw }, { ix: (X.end - X.flat) / 2 - T, iz: -D / 2 - T }); const b = o.carvings, S = { y: b.y, x0: b.x0 - cx, x1: b.x1 - cx, z0: b.z0 - MID, z1: b.z1 - MID, out: [[0, 1]] }, mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, envMap: level.env, envMapIntensity: 0.6 }), dark = 0x241510, red = 0x5a2a1a, brown = 0x4a2c1a, pale = 0xb08a58;
    const add = (x, h, r, parts, o2) => { const g = new THREE.Group(); g.add(new THREE.Mesh(join(parts).translate(0, -h / 2, 0), mat)); this.put(S, x - cx, S.z0 + 0.12, { g, h, r, wood: true, size: clamp(h * 1.6), yaw: 0, ...o2 }); };
    // A tall thin person with folded arms
    add(5.24, 0.44, 0.036, [tint(lathe([[0.0001, 0], [0.036, 0], [0.036, 0.02], [0.024, 0.03], [0.024, 0.13], [0.03, 0.2], [0.026, 0.25], [0.033, 0.315], [0.013, 0.335], [0.012, 0.36], [0.0001, 0.36]], 18), dark), ball(dark, [0.022, 0.034, 0.024], [0, 0.388, 0.002]), ball(dark, [0.004, 0.01, 0.006], [0, 0.388, 0.026], 8), ball(dark, [0.016, 0.02, 0.018], [0, 0.42, -0.006]), ...[-1, 1].flatMap((a) => [ball(dark, [0.009, 0.045, 0.011], [a * 0.034, 0.275, 0.002], 10), ball(dark, [0.026, 0.0085, 0.01], [a * 0.016, 0.238 + a * 0.007, 0.028], 10)])], { name: 'carved figure', say: 'Not as light as it looks' });
    // A vessel with a lid like an onion
    add(5.45, 0.36, 0.092, [tint(lathe(new THREE.SplineCurve([[0.0001, 0], [0.05, 0], [0.047, 0.014], [0.034, 0.03], [0.05, 0.055], [0.088, 0.115], [0.09, 0.16], [0.064, 0.215], [0.038, 0.235], [0.036, 0.25]].map((p) => new THREE.Vector2(...p))).getPoints(36).map((p) => [Math.max(p.x, 0.0001), p.y]), 28), red), tint(lathe([[0.043, 0.25], [0.045, 0.258], [0.034, 0.272], [0.012, 0.29], [0.008, 0.31], [0.013, 0.32], [0.011, 0.334], [0.004, 0.345], [0.0001, 0.36]], 22), dark), ...[0.105, 0.17].map((y, i) => tint(new THREE.TorusGeometry(i ? 0.0875 : 0.083, 0.0028, 5, 34).rotateX(Math.PI / 2).translate(0, y, 0), pale))], { name: 'carved urn', say: 'The lid was only resting there' });
    add(5.63, 0.135, 0.05, [tint(lathe([[0.0001, 0], [0.026, 0], [0.024, 0.012], [0.015, 0.03], [0.014, 0.085], [0.0001, 0.085]], 16), brown), tint(lathe([[0.012, 0.078], [0.046, 0.074], [0.05, 0.084], [0.043, 0.108], [0.024, 0.128], [0.0001, 0.135]], 22), red)], { name: 'wooden mushroom', say: 'Not edible' });
    // A cat, sitting very straight
    add(5.8, 0.36, 0.046, [tint(lathe([[0.0001, 0], [0.044, 0], [0.046, 0.02], [0.042, 0.07], [0.03, 0.15], [0.021, 0.22], [0.018, 0.255], [0.0001, 0.262]], 18), dark), ball(dark, [0.03, 0.028, 0.032], [0, 0.285, 0.004]), ball(dark, [0.013, 0.01, 0.014], [0, 0.277, 0.032], 10), ...[-1, 1].flatMap((a) => [tint(new THREE.ConeGeometry(0.0125, 0.052, 8).rotateZ(-a * 0.16).translate(a * 0.018, 0.325, -0.002), dark), ball(pale, [0.0055, 0.004, 0.003], [a * 0.0125, 0.291, 0.032], 8), ball(dark, [0.012, 0.075, 0.014], [a * 0.015, 0.078, 0.034], 10)]), ...[0, 1, 2, 3].map((i) => tint(new THREE.TorusGeometry(0.0425 - i * 0.0055, 0.0016, 4, 24).rotateX(Math.PI / 2).translate(0, 0.066 + i * 0.045, 0), pale))], { name: 'wooden cat', say: 'It never blinked' });
    this.shade(); level.fades.push({ m: this.root, x: w.x, z: w.z, r: 0, from: 0, to: 24 });
  }
}

// ---------------------------------------------------------------- the chain of the fan

/** How fast the fan goes and whether its lamp is lit. Each pull goes on to the next. */
const SETTINGS = [[5.5, 1], [16, 1], [0, 1], [0, 0], [5.5, 0], [16, 0]];

export class FanChain extends Toy {
  constructor(level, o, k) { super(level, 'fan'); this.k = k; this.o = o.fan; this.i = 0; this.v = SETTINGS[0][0]; this.a = 0; this.lit = 1; this.rest = 0; this.end = k.world(FAN.x + 0.05, F + FAN.chain, FAN.z); this.sx = this.sz = this.wx = this.wz = 0; this.glow = this.o.bowl.material.emissiveIntensity; this.pale = this.o.bowl.material.color.clone(); this.pool = this.o.pool.material.opacity; }
  markers() { return [{ pos: this.end, label: 'Chain' }]; }
  target(p) { const c = inside(this.k, p.pos), d = Math.hypot(c.x - FAN.x - 0.05, c.z - FAN.z); return p.grounded && d < 1.25 && c.y > -0.2 && c.y < 1.2 ? { pos: this.end, label: 'Jump for the chain', range: 2.6, weight: -0.6, pounce: true } : null; }
  #pull(p, c) {
    this.rest = 0.7; this.i = (this.i + 1) % SETTINGS.length; if (!p.lunging) p.swat(); this.wx += clamp(p.vel.x * 0.9, -4, 4) + rnd(-0.8, 0.8); this.wz += clamp(p.vel.z * 0.9, -4, 4) + rnd(-0.8, 0.8); this.dip = 1; const A = this.game.audio; for (const [f, d] of [[2300, 0], [1500, 0.07]]) { A.hiss({ f0: f, t: 0.018, g: 0.12, q: 4, delay: d }); A.tone({ f: f * 0.5, f1: f * 0.4, t: 0.02, g: 0.05, type: 'square', delay: d }); } A.jingle(0.5);
    const [v, lamp] = SETTINGS[this.i]; this.earn(2, `${v > 10 ? 'Fast' : v ? 'Slow' : 'Off'}${lamp ? '' : ', lamp out'}`, this.end);
  }
  update(dt) {
    const p = this.cat, o = this.o, near = Math.hypot(p.pos.x - this.end.x, p.pos.z - this.end.z) < 24; if (!near) return; const [v, lamp] = SETTINGS[this.i], c = inside(this.k, p.pos), d = Math.hypot(c.x - FAN.x - 0.05, c.z - FAN.z); this.rest -= dt;
    if (!p.grounded && !p.host && this.rest < 0 && d < 0.36 && c.y > 1.42 && c.y < 2.4) this.#pull(p, c);
    this.v = damp(this.v, v, v > this.v ? 0.9 : 0.55, dt); if (!v && this.v < 0.12) this.v = 0; this.a = (this.a + this.v * dt) % TAU; o.blades.rotation.y = -this.a; o.shadow.rotation.z = this.a * (o.shadow.rotation.x > 0 ? 1 : -1);
    this.lit = damp(this.lit, lamp, 22, dt); const m = o.bowl.material; m.emissiveIntensity = this.glow * this.lit; m.color.copy(this.pale).multiplyScalar(0.6 + 0.4 * this.lit); o.pool.material.opacity = this.pool * this.lit; o.shadow.material.opacity = 0.32 * this.lit * (1 - 0.55 * smooth(6, 16, this.v)); o.pool.visible = o.shadow.visible = this.lit > 0.02;
    this.dip = damp(this.dip || 0, 0, 9, dt); const push = this.v * 0.012; this.wx += (-this.sx * 22 - this.wx * 0.9 + Math.sin(this.level.time * 5.1) * push) * dt; this.wz += (-this.sz * 22 - this.wz * 0.9 + Math.cos(this.level.time * 4.3) * push) * dt; this.sx = clamp(this.sx + this.wx * dt, -0.7, 0.7); this.sz = clamp(this.sz + this.wz * dt, -0.7, 0.7); const cs = Math.cos(this.k.yaw), sn = Math.sin(this.k.yaw); o.chain.rotation.set(-(this.sx * sn + this.sz * cs), 0, this.sx * cs - this.sz * sn); o.chain.scale.y = 1 + this.dip * 0.06;
  }
}

// ---------------------------------------------------------------- the screen door and the birds outside

const [DA, DB] = HOLES.screen, DX = (DA + DB) / 2, SEAT = [DX + 0.2, -0.52];
/** The way of the birds, from the balcony over the landing, down the stair and round its corner, and through the yard: x, z, how far up. */
const TURN = (STAIR.z1 + STAIR.z2) / 2;
const WAY = [[-1.0, 0.9, 1], [0.2, 0.75, 1], [1.3, 0.42, 1], [DX, 0.4, 1], [DX + 0.03, 0.75, 1], [DX + 0.03, STAIR.z1 + 0.15, STAIR.y / F], [DX - 0.1, TURN, STAIR.y / F], [STAIR.x0, TURN, STAIR.y / F], [STAIR.foot - 0.2, TURN, 0], [-0.7, 3.1, 0], [-1.5, 3.7, 0], [-3.6, 2.9, 0], [-6.0, 3.8, 0]];

export class ScreenDoor extends Toy {
  exit = 'Stop';
  constructor(level, o, k) {
    super(level, 'screen'); this.k = k; this.o = o; this.g = o.screen; this.a = this.w = this.want = 0; this.press = 0; this.t = 0; this.still = 0; this.spook = 0; this.seat = k.world(SEAT[0], F, SEAT[1]); this.net = k.world(DX, F + 0.5, -0.05); this.mid = k.world(DX, F, 0.4);
    const c = new THREE.CatmullRomCurve3(WAY.map(([x, z, up]) => new V(x, up * F, z)), false, 'centripetal'); this.n = 240; this.way = c.getSpacedPoints(this.n); this.len = c.getLength(); const at = (x, z) => { let b = 0, d = 9e9; this.way.forEach((q, i) => { const e = Math.hypot(q.x - x, q.z - z); if (e < d) { d = e; b = i; } }); return (b / this.n) * this.len; }; this.door = at(DX, 0.4); this.foot = at(STAIR.foot - 0.2, TURN); this.yard = [at(-0.7, 3.1), at(-1.5, 3.7), at(-3.6, 2.9), at(-6, 3.8) - 0.2];
    this.birds = [0, 1].map((i) => { const b = i ? makeHen(2) : makeRooster(); Object.assign(b, { crow: 0, next: rnd(8, 20), i, s: this.yard[i] + 0.4 * i, off: 0, v: 0, yaw: i * 2, ph: i * 2, goal: this.yard[i + 1], t: 2 + i * 3, step: 0, peck: 0, neck: 0, fly: null, pos: new V(), slot: this.door + (i ? 0.36 : -0.34) }); this.#place(b); level.scene.add(b.group); return b; });
  }
  #at(s, out) { const u = clamp(s / this.len, 0, 1) * this.n, i = Math.min(this.n - 1, Math.floor(u)); return out.lerpVectors(this.way[i], this.way[i + 1], u - i); }
  /** Puts a bird on its way, on whatever is under it there. */
  #place(b) { const q = this.#at(b.s, tmp), e = this.#at(b.s + 0.05, tmp2), dx = e.x - q.x, dz = e.z - q.z, m = Math.hypot(dx, dz) || 1, y = q.y; b.dir = Math.atan2(dx, dz) + this.k.yaw; const w = this.k.world(q.x - (dz / m) * b.off, y, q.z + (dx / m) * b.off); b.pos.set(w.x, this.level.physics.ground(w.x, w.z, w.y + 0.45).y, w.z); }
  markers() { return [{ pos: this.net, label: 'Screen door' }]; }
  target(p) { const c = inside(this.k, p.pos); return !p.host && p.grounded && Math.abs(c.y) < 0.3 && Math.abs(c.x - DX) < 0.75 && c.z < -0.15 && c.z > -1.5 && this.o.shut.on ? { pos: this.net, label: 'Look out', range: 1.7, act: () => { this.from = p.pos.clone(); this.t = this.still = 0; this.talk = 2.6; this.told = {}; this.jump = 0; p.attach(this); this.game.hud.hint('Keep still. Click to jump at the screen, move to get up', 4.5); } } : null; }
  control(dt, p, input, mv) {
    const A = this.game.audio, t = (this.t += dt), u = smooth(0, 0.45, t), yaw = this.k.yaw; p.hostSpeed = 0; p.grounded = true;
    if (this.jump) {
      this.jump += dt; const q = this.jump, k = q < 0.16 ? smooth(0, 0.16, q) : 1 - smooth(0.2, 0.52, q); p.pos.lerpVectors(this.seat, tmp.copy(this.net).setY(this.seat.y), k * 0.6); p.pos.y = this.seat.y + 0.34 * Math.sin(Math.PI * clamp(q / 0.52)); p.yaw = yaw; p.pose = q < 0.3 ? 'pounce' : 'fall';
      if (q > 0.15 && !this.hit) { this.hit = true; this.shake = 1; A.thud(); A.hiss({ f0: 3200, f1: 1200, t: 0.22, g: 0.16, q: 1.5 }); const near = this.birds.some((b) => this.#gap(b) < 2.4); this.#scatter(14); if (near) this.earn(4, 'Off they go', this.net); } if (q > 0.55) { p.vel.set(0, 0, 0); return false; } return true;
    }
    this.still += dt; p.pos.lerpVectors(this.from, this.seat, u); p.yaw = dampAngle(p.yaw, yaw - 0.22, 8, dt); p.pose = t < 0.4 ? 'stand' : 'sit'; const b = this.birds.reduce((a, c) => (this.#gap(a) < this.#gap(c) ? a : c)), gap = this.#gap(b); p.gaze = this.look = tmp2.copy(b.pos).setY(b.pos.y + 0.3).clone();
    if (gap < 1.3 && !this.told.one) { this.told.one = true; this.earn(2, 'Someone came up', b.pos); } if (this.birds.every((c) => this.#gap(c) < 1.3) && !this.told.two) { this.told.two = true; this.earn(2, 'Both of them', b.pos); }
    this.talk -= dt; if (this.talk < 0 && gap < 5) { this.talk = rnd(4, 6.5); this.#chatter(); if (gap < 3 && !this.told.chat) { this.told.chat = true; this.earn(2, 'Chatter', p.pos); } for (const c of this.birds) { c.stop = rnd(0.8, 1.5); c.up = 1.6; } }
    if (t > 0.7 && input.hit('act')) { this.jump = 0.001; this.hit = false; A.jump(); return true; } if (t > 0.6 && (mv.mag > 0.3 || input.hit('jump'))) { p.vel.set(mv.x * 2, 0, mv.z * 2); return false; } return true;
  }
  released(p) { p.gaze = null; }
  /** What cats do at a window with a bird behind it. */
  #chatter() { const n = 6 + ((Math.random() * 4) | 0); for (let i = 0; i < n; i++) { const f = rnd(0.92, 1.08); this.game.audio.voice({ pitch: [640 * f, 520 * f], form1: [950, 700], form2: [2500, 2100], t: 0.045, g: 0.16, delay: i * rnd(0.085, 0.1) }); } }
  /** What chickens say: a row of short notes, and when they are upset a long one at the end of it. */
  #cackle(b, n = 8) { const d = this.cat.pos.distanceTo(b.pos), g = 0.11 / (1 + (d * d) / 60); if (d > 34) return; for (let i = 0; i < n; i++) { const f = rnd(0.94, 1.06) * (b.i ? 1.12 : 0.85); this.game.audio.voice({ pitch: [450 * f, 350 * f], form1: [820, 620], form2: [2100, 1800], t: 0.075, g: g * (0.7 + 0.3 * Math.random()), delay: i * rnd(0.12, 0.15) }); } if (n > 4) { const f = b.i ? 1.12 : 0.85; this.game.audio.voice({ pitch: [560 * f, 860 * f, 700 * f], form1: [900, 1450, 1100], form2: [2300, 2900, 2400], t: 0.36, g: g * 1.3, delay: n * 0.137 }); } }
  #gap(b) { return Math.hypot(b.pos.x - this.mid.x, b.pos.z - this.mid.z) + Math.abs(b.pos.y - this.mid.y); }
  #scatter(secs) { this.spook = secs; for (const b of this.birds) { this.#cackle(b); if (b.fly) continue; if (b.s < this.foot - 1.2) this.#fly(b, this.yard[2 + b.i]); else { b.goal = this.yard[2 + b.i]; b.run = 2.4; b.stop = 0; } } }
  /** Over the rail or past the cat, half a jump and half a flight. */
  #fly(b, to) { const from = b.pos.clone(), s = b.s, off = b.off; b.s = to; b.off = 0; this.#place(b); b.fly = { t: 0, from, to: b.pos.clone(), secs: clamp(from.distanceTo(b.pos) / 5.2, 0.7, 1.5) }; b.pos.copy(from); b.goal = to; b.stop = 0; b.yaw = Math.atan2(b.fly.to.x - from.x, b.fly.to.z - from.z); this.game.audio.rustle(0.3); this.game.particles.dust(from, 6, [0.7, 0.7, 0.72]); }

  update(dt) {
    const p = this.cat, far = Math.hypot(p.pos.x - this.mid.x, p.pos.z - this.mid.z); for (const b of this.birds) b.group.visible = far < 75; if (far > 75) return; const c = inside(this.k, p.pos, new V()), up = Math.abs(c.y) < 0.6; this.#swing(dt, p, c, up); this.spook -= dt; const watch = p.host === this && !this.jump, home = c.z < 0 && c.x > X.flat && c.x < X.end && c.y > -0.3 && c.y < 2.6 && this.o.shut.on;
    for (const b of this.birds) {
      b.ph += dt * (3 + b.v * 9); const n = b.bones; if (b.fly) { const f = b.fly, q = clamp((f.t += dt) / f.secs); b.pos.lerpVectors(f.from, f.to, q); b.pos.y += Math.sin(q * Math.PI) * (0.75 + f.secs * 0.35) * (1 - q * 0.25); if (b.pose) b.pose(dt, { v: 0, flap: 1 }); n.body.rotation.x = -0.35 + q * 0.5; n.body.rotation.z = Math.sin(b.ph * 9 + f.t * 60) * (b.pose ? 0.05 : 0.16); if (!b.pose) { n.neck.rotation.x = 0.5; n.l.rotation.x = n.r.rotation.x = 0.9; } if (q >= 1) { b.fly = null; b.run = 1.4; b.goal = b.s + (b.i ? -0.6 : 0.6); n.body.rotation.z = 0; this.game.particles.dust(b.pos, 4); } this.#show(b, dt); continue; }
      const d = Math.hypot(p.pos.x - b.pos.x, p.pos.z - b.pos.z), level = Math.abs(p.pos.y - b.pos.y) < 1.3; b.run = Math.max(0, (b.run || 0) - dt); b.stop = Math.max(0, (b.stop || 0) - dt); b.up = Math.max(0, (b.up || 0) - dt); b.t -= dt;
      // A cat on their side of the door: they keep their distance, and if there is no way left they fly
      if (!p.host && b.run && d < 0.62 && Math.abs(p.pos.y - b.pos.y) < 0.5) { const to = this.yard.map((s) => { const q = this.#at(s, tmp), w = this.k.world(q.x, q.y, q.z); return [s, Math.hypot(w.x - p.pos.x, w.z - p.pos.z)]; }).sort((q, r) => r[1] - q[1])[0][0]; this.#cackle(b); this.#fly(b, to); continue; } /* she has caught up with one that was running */
      if (!home && level && !b.run && d < (p.speed > 4 ? 3.4 : p.stalking ? 1.3 : 2)) { const run = [2.2, -2.2].map((e) => { const s = clamp(b.s + e, 0.15, this.len - 0.15), q = this.#at(s, tmp), w = this.k.world(q.x, q.y, q.z); return [s, Math.hypot(w.x - p.pos.x, w.z - p.pos.z)]; }).sort((q, r) => r[1] - q[1])[0]; if (run[1] < d + 0.5 && d < 1.5) { const to = this.yard.map((s) => { const q = this.#at(s, tmp), w = this.k.world(q.x, q.y, q.z); return [s, Math.hypot(w.x - p.pos.x, w.z - p.pos.z)]; }).sort((q, r) => r[1] - q[1])[0][0]; this.#cackle(b); this.#fly(b, to); continue; } if (Math.random() < 0.5) this.#cackle(b, 5); b.goal = run[0]; b.run = 1.2; b.stop = 0; this.spook = Math.max(this.spook, 4); }
      if (!b.run) { if (watch && this.spook < 0 && this.still > 1.5) b.goal = b.slot; else if (b.t < 0) { b.t = rnd(3, 8); b.goal = home && this.spook < 0 && Math.random() < 0.3 ? rnd(0.3, this.foot) : rnd(this.yard[0], this.yard[3]); } }
      const to = b.goal - b.s, go = Math.abs(to) > 0.06 && !b.stop, top = b.run ? 3.1 : watch ? 0.95 : 0.5; if (go && !b.run && (b.step -= dt) < 0) { b.step = rnd(1.4, 3); b.stop = watch ? rnd(0.3, 0.8) : rnd(0.8, 2.4); } b.v = damp(b.v, go ? Math.min(top, Math.abs(to) * 3 + 0.12) : 0, 8, dt); b.s = clamp(b.s + Math.sign(to) * b.v * dt, 0.1, this.len - 0.1); b.off = damp(b.off, (b.i ? 0.17 : -0.17) * (Math.abs(b.s - b.slot) < 0.6 ? 0.4 : 1), 1.5, dt); this.#place(b);
      const face = b.v > 0.08 ? b.dir + (to < 0 ? Math.PI : 0) : watch && this.#gap(b) < 1.3 ? Math.atan2(p.pos.x - b.pos.x, p.pos.z - b.pos.z) + (b.i ? 0.5 : -0.4) : b.yaw; b.yaw = dampAngle(b.yaw, face, b.run ? 11 : 5, dt);
      const w = Math.min(1, b.v), pecks = b.v < 0.08 && !b.up && !(b.crow > 0) && Math.sin(b.ph * 0.37 + b.i * 2) > 0.1; if (b.pose) { this.#cock(b, dt, pecks, far); continue; } b.peck = damp(b.peck, pecks ? 1 : 0, 6, dt); const jab = b.peck * (0.75 + 0.55 * Math.max(0, Math.sin(b.ph * 2.6))); n.l.rotation.x = Math.sin(b.ph * 2) * 0.6 * w; n.r.rotation.x = -n.l.rotation.x; n.body.rotation.x = jab * 0.42; n.neck.rotation.x = jab * 0.9 + Math.sin(b.ph * 4) * 0.1 * w + (b.run ? 0.35 : 0); n.neck.rotation.y = b.v < 0.08 && !pecks ? Math.sin(b.ph * 0.5) * 0.7 : 0; if (Math.random() < dt * 0.02 && far < 25) this.#cackle(b, 3); this.#show(b, dt);
    }
  }
  /** The rooster. Every now and then he has to say that this is his yard, at the door most of all. */
  #cock(b, dt, pecks, far) {
    b.crow = Math.max(0, b.crow - dt); if ((b.next -= dt) < 0 && !b.run && b.v < 0.1 && this.game.state === 'play') { b.next = rnd(26, 55); b.crow = 2.1; b.stop = Math.max(b.stop, 2.2); cockcrow(this.game.audio, clamp(14 / (far + 5.6)) * 0.8); } b.bones.body.rotation.z = 0; b.pose(dt, { v: b.v, crow: b.crow > 0 && b.crow < 1.95 ? 1 : 0, peck: pecks ? 1 : 0, flap: b.run > 0.6 ? 0.4 : 0 }); if (Math.random() < dt * 0.02 && far < 25) this.#cackle(b, 3); this.#show(b);
  }
  #show(b) { b.group.position.copy(b.pos); b.group.rotation.y = b.yaw; }

  /** It has springs: leaning on it for a moment opens it, to either side, and it falls shut again. */
  #swing(dt, p, c, up) {
    const s = this.o.shut, off = c.z + 0.05, at = up && Math.abs(c.x - DX) < 0.5; if (s.on) { const f = Math.cos(wrapAngle(p.yaw - this.k.yaw)), leans = at && !p.host && p.grounded && Math.abs(off) < 0.36 && Math.abs(f) > 0.6 && Math.sign(f) === -Math.sign(off) && Math.hypot(this.game.input.move.x, this.game.input.move.y) > 0.3; this.press = leans ? this.press + dt : 0; if (this.press > 0.3) { this.press = 0; s.on = false; this.want = off < 0 ? -1.25 : 1.25; this.open = 0; this.game.audio.creak(); if (this.birds.some((b) => this.#gap(b) < 2.6)) this.#scatter(8); } }
    else { this.open += dt; if (this.open > 0.9 && !(up && Math.abs(c.x - DX) < 0.75 && Math.abs(off) < 0.62)) this.want = 0; }
    this.shake = damp(this.shake || 0, 0, 5, dt); const from = this.a; this.w += ((this.want - this.a) * (this.want ? 60 : 26) - this.w * (this.want ? 11 : 5.5)) * dt; this.a += this.w * dt;
    if (!s.on && !this.want && Math.abs(from) > 0.001 && (Math.sign(from) !== Math.sign(this.a) || Math.abs(this.a) < 0.012)) { this.a = 0; this.w *= -0.22; if (Math.abs(this.w) < 0.5) this.w = 0; s.on = true; const A = this.game.audio; A.thud(); A.hiss({ f0: 1400, f1: 600, t: 0.07, g: 0.12, q: 1.2 }); } else if (s.on) { this.a = 0; this.w = 0; }
    this.g.rotation.y = this.a + this.shake * Math.sin(this.level.time * 60) * 0.03;
  }
}

/** All of it, for the list in index.js. */
export function hideToys(level, hide) { if (!hide) return []; const door = new ScreenDoor(level, hide.in, hide.k); level.mirror = new Mirror(level, hide.in, hide.k); return [new Spices(level, hide.in, hide.k), new Carvings(level, hide.in, hide.k), new FanChain(level, hide.in, hide.k), level.mirror, door, ...yardToys(level, hide, door.birds)]; }
