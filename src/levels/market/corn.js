import * as THREE from 'three';
import { damp, dampAngle, rng, smooth, TAU, wrapAngle } from '../../core/util.js';
import { Guest } from '../corn/away.js';
import { Runner } from '../corn/run.js';
import { fringe, hollow, strew, thatch } from '../naps.js';
import { Toy } from '../toy.js';
import { patch } from './tries.js';
import { spot } from './stalls.js';
import { stuff } from './matter.js';

// The donkeycorn at the Christmas market. The lanes are too narrow and too full of people to ride it, so it does not go about here: it has a stable of its own, in the quiet snow behind the merry-go-round, with deep straw and a lantern.
// She can go up to it, nose to nose, and curl up at its side. The stable is only there if the donkeycorn is, see corn/has.js.

const V = THREE.Vector3, PI = Math.PI, q = new V(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Where the stable stands, and which way it is open. */
const HOME = { x: 81.1, y: 0, z: -1.7, yaw: -1.42 };
/** How wide, how deep, and how high the roof is in front and behind. */
const W = 3.1, D = 2.3, FRONT = 2.34, BACK = 1.78;
/** Where the donkeycorn is in there, and how it is turned: from the side, with its head a little toward the front. */
const AT = [-0.12, -0.12], TURN = 1.05;
/** Where she lies: beside it, and ahead of its middle. */
const SIDE = [-0.50, 0.03];
/** Its body from above, for those who walk by: circles along it. */
const ALONG = [0.52, 0.02, -0.46], STRAW = [0xc7ad72, 0xac9156, 0xd9c48c, 0x8f7a4c, 0xe4d3a4];

export default class Corn extends Guest {
  constructor(level) {
    super(level, new Runner(level), { lum: 0.3 }); this.glow.u.uLum.value = 2.2; this.glow.from = [12, 26]; this.glow.far = 16; // among so many lamps it has to be brighter
    this.body = ALONG.map(() => ({ pos: new V(), yaw: 0, v: 0, on: true, state: 'go' })); this.face = new V(); for (const c of this.solid) c.soft = true; level.toys.push((this.nest = new Nest(level, this)));
  }
  grazes = false;
  place() { const p = spot(HOME, AT[0], 0, AT[1], q); return [p.x, p.z, HOME.yaw + TURN]; }
  /** Nobody rides here. */
  target() { return null; }
  ride() {}
  get beds() { return this.nest.on || this.a.wait_ > 0; }
  get hidden() { return this.nest.on; }
  get dim() { return this.level.tomb.below ? 0 : 1; }
  update(dt) {
    if (!this.level.wide) { this.a.group.visible = false; return; } /* that part of the market comes a little later */ if (!this.lamp) { this.lamp = stable(this.level); this.level.lantern = this.lamp; }
    const a = this.a, s = Math.sin(a.yaw), c = Math.cos(a.yaw), far = flat(a.pos, this.cat.pos); if (far > 11) a.wait_ = 1; else if (far < 7) a.wait_ = 0; /* it gets up when she comes */
    super.update(dt); this.body.forEach((b, i) => { b.pos.set(a.pos.x + s * ALONG[i], a.pos.y, a.pos.z + c * ALONG[i]); b.yaw = a.yaw; }); if (a.b.head) a.b.head.getWorldPosition(this.face);
  }

  // ---- What the visitors know of it
  /** Whoever stands or walks close by looks at it for a while. */
  eyed(p, dt) { const d = flat(p.pos, this.a.pos); if (d > 12) p.awe = 0; if (d > 5.5 || !this.a.group.visible || (p.awe = (p.awe || 0) + dt) > 6 + (p.row % 5)) return null; return this.face; }
  /** Nobody walks through it. r: how much room somebody needs. */
  part(P, r) { if (!this.a.group.visible) return; for (const b of this.body) { const dx = P.x - b.pos.x, dz = P.z - b.pos.z, d = Math.hypot(dx, dz), w = r + 0.24; if (d < w && d > 1e-3) { P.x += (dx / d) * (w - d); P.z += (dz / d) * (w - d); } } }
  /** It stands in the way of the lamps too. */
  shade(b) { const a = this.a, C = this.game.camera.position; if (!a.group.visible || flat(C, a.pos) > 16) return; const s = Math.sin(a.yaw), c = Math.cos(a.yaw), y = this.nest.on ? 0.36 : 0.92; for (const [k, up, r] of [[0.24, 0, 0.23], [-0.26, -0.02, 0.24]]) b.add(a.pos.x + s * k, a.h + y + up, a.pos.z + c * k, r); }
}

/** In the straw, at its side. */
class Nest extends Toy {
  exit = 'Get up';
  constructor(level, corn) { super(level, 'cornbed'); this.corn = corn; this.rest = this.t = 0; this.on = false; this.view = { yaw: HOME.yaw - 0.25, pitch: 0.24, dist: 2.7, look: new V() }; }
  at(out) { const a = this.corn.a, s = Math.sin(a.yaw), c = Math.cos(a.yaw); return out.set(a.pos.x + c * SIDE[0] + s * SIDE[1], a.pos.y + 0.03, a.pos.z - s * SIDE[0] + c * SIDE[1]); }
  target(p) {
    const C = this.corn, a = C.a; if (p.host || p.model.held || this.rest > 0 || !p.grounded || !C.lamp || !a.group.visible || flat(p.pos, a.pos) > 1.9) return null;
    return { pos: q.copy(a.pos).setY(a.pos.y + 0.75).clone(), label: 'Curl up beside the donkeycorn', range: 2.4, weight: 0, act: () => this.#in(p) };
  }
  #in(p) { this.t = this.step = 0; this.told = false; this.on = true; this.from = p.pos.clone(); this.to = this.at(new V()); this.view.look.copy(this.to).y += 0.34; const a = p.yaw - this.corn.a.yaw; this.spin = Math.sin(a) > 0 ? -1 : 1; for (const c of this.corn.solid) c.on = false; p.attach(this); }
  /** It lies down first, then she comes to its side, turns round once and lies down too. */
  control(dt, p, input, mv) {
    const was = this.t, t = (this.t += dt), A = this.game.audio, C = this.corn, yaw = C.a.yaw + 0.25, u = smooth(1.2, 2.1, t); p.pos.lerpVectors(this.from, this.at(this.to), u); if (was < 0.3 && t >= 0.3) A.rustle(0.10);
    const tread = t > 2.1 && t < 4.4, face = Math.atan2(this.to.x - this.from.x, this.to.z - this.from.z); p.yaw = t < 1.2 ? dampAngle(p.yaw, Math.atan2(C.face.x - p.pos.x, C.face.z - p.pos.z), 5, dt) : t < 2.1 ? dampAngle(p.yaw, face, 9, dt) : t < 4.4 ? yaw + this.spin * TAU * 0.5 * (smooth(2.1, 4.2, t) - 1) + wrapAngle(this.turn - yaw + this.spin * PI) * (1 - smooth(2.1, 2.6, t)) : dampAngle(p.yaw, yaw, 8, dt); if (t < 2.1) this.turn = p.yaw;
    p.pose = t < 1.2 ? 'stand' : t < 2.1 ? 'walk' : t < 4.4 ? 'stand' : t < 6.2 ? 'loaf' : 'sleep'; p.hostSpeed = tread ? 0.42 : t > 1.2 && t < 2.1 ? 0.8 : 0; p.happy = Math.max(p.happy || 0, 1); p.model.purr = damp(p.model.purr || 0, t > 3.4 ? 1 : 0, 2, dt); if (tread && (this.step -= dt) < 0) { this.step = 0.42; A.rustle(0.04); }
    if (t > 6.4 && was <= 6.4 && !this.game.noted('corn_straw')) { this.game.note('corn_straw'); this.game.treat(4, 'A warm side', q.copy(p.pos).setY(p.pos.y + 0.6).clone()); this.game.particles.sparkle(q, 14, [1.4, 1.5, 2.2], 0.4); }
    if (t > 1.2 && (input.hit('jump') || input.hit('act') || (t > 2.4 && mv.mag > 0.5))) { const o = HOME.yaw; p.vel.set(Math.sin(o) * 2.2, 2.4, Math.cos(o) * 2.2); return false; } return true;
  }
  released(p) { p.model.purr = 0; this.rest = 1.2; this.on = false; }
  update(dt) { if (this.rest > 0) this.rest -= dt; if (this.on && this.cat.host !== this) this.on = false; }
}

/** The stable: posts, boards, a roof with snow on it, straw, hay in a rack, fir along the beam, and the lantern. Gives back where the lantern is. */
function stable(level) {
  const { scene, physics: ph, world } = level, R = rng(61), G = new THREE.Group(), y0 = world.snowAt(HOME.x, HOME.z) - 0.02; G.position.set(HOME.x, y0, HOME.z); G.rotation.y = HOME.yaw; scene.add(G);
  const add = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); G.add(o); return o; };
  /** A board w long, h high, d thick, whose grain has its true size and lies somewhere else on every one */
  const board = (w, h, d) => { const g = new THREE.BoxGeometry(w, h, d), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, a = R() * 5, b = R() * 5, long = w >= h; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), n = Math.abs(N.getY(i)) > 0.5, s = Math.abs(N.getX(i)) > 0.5, u = s ? z : x, v = n ? z : y; if (long) U.setXY(i, u * 0.9 + a, v * 0.9 + b); else U.setXY(i, v * 0.9 + a, u * 0.9 + b); } return g; };
  const wood = [0x8d8780, 0x7b756f, 0x9a938a, 0x6d6863].map((color) => stuff(5, { color, gloss: 0.08, scale: 1, relief: 0.9 })), beam = stuff(5, { color: 0x605a54, gloss: 0.08, scale: 1, relief: 1 }), one = () => R.pick(wood), hw = W / 2, hd = D / 2;
  const dark = patch(W + 1.3, D + 1.3, 0.62); dark.position.set(0, 0.027, 0); G.add(dark);
  // Posts, and the beams on them
  for (const x of [-1, 1]) { add(board(0.12, FRONT, 0.12), beam, x * (hw - 0.06), FRONT / 2, hd - 0.06); add(board(0.12, BACK, 0.12), beam, x * (hw - 0.06), BACK / 2, -hd + 0.06); add(board(0.5, 0.08, 0.07), beam, x * (hw - 0.30), FRONT - 0.30, hd - 0.06, 0, 0, -x * PI / 4); }
  add(board(W + 0.1, 0.13, 0.10), beam, 0, FRONT - 0.02, hd - 0.06); add(board(W + 0.1, 0.12, 0.10), beam, 0, BACK - 0.02, -hd + 0.06);
  // Boards behind, nearly up to the roof, and half as high at the sides, with a rail on top
  for (let y = 0.10; y < BACK - 0.1; y += 0.178) add(board(W - 0.04 + R.range(-0.02, 0.05), 0.165, 0.024), one(), R.range(-0.01, 0.01), y, -hd + 0.01, 0, 0, R.range(-0.004, 0.004));
  for (const x of [-1, 1]) { for (let y = 0.10; y < 1.0; y += 0.178) { const b = add(board(D - 0.06, 0.165, 0.024), one(), x * (hw - 0.005), y, 0, 0, PI / 2, 0); b.rotation.z = R.range(-0.004, 0.004); } add(board(D, 0.06, 0.11), beam, x * (hw - 0.02), 1.10, 0, 0, PI / 2); }
  // The roof slopes to the back. The snow on it is as thick as a hand and rounded at the edges
  const lean = Math.atan2(FRONT - BACK, D), long = Math.hypot(D, FRONT - BACK) + 0.66, mid = (FRONT + BACK) / 2 + 0.10; for (let i = 0; i < 11; i++) add(board(0.30, 0.026, long), one(), -hw - 0.13 + (i + 0.5) * ((W + 0.26) / 11), mid + (i % 2) * 0.012, 0.03, -lean, 0, 0);
  { const g = new THREE.BoxGeometry(W + 0.24, 1, long - 0.05, 56, 3, 44), P = g.attributes.position, w = W / 2 + 0.12, d = long / 2; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), up = P.getY(i) + 0.5, e = Math.min(w - Math.abs(x), d - 0.025 - Math.abs(z)), k = Math.sqrt(Math.max(0, 1 - Math.max(0, 1 - e / 0.13) ** 2)), h = 0.045 + 0.12 * k + 0.018 * Math.sin(x * 3.1 + z * 1.7) + 0.012 * Math.sin(x * 7.3 - z * 5.1); P.setXYZ(i, x + Math.sin(z * 9 + 1) * 0.012 * up, up * h, z + (z > d - 0.1 ? 0.03 * Math.sin(x * 5) + 0.02 * Math.sin(x * 13) : 0)); } g.computeVertexNormals(); add(g, new THREE.MeshStandardMaterial({ color: 0xdfe6f0, roughness: 0.86 }), 0, mid + 0.028, 0.03, -lean); }
  // Straw, deepest where they lie
  { const bed = add(hollow(1, 0.13, 8, 0.30), thatch(STRAW, { w: 6, l: 140, n: 3000, seed: 7 }), 0, 0.03, 0.02); bed.scale.set(hw + 0.06, 1, hd + 0.10); const p = bed.geometry.attributes.uv; for (let i = 0; i < p.count; i++) p.setXY(i, p.getX(i) * 1.9, p.getY(i) * 1.5); strew(bed, 1, 900, new THREE.PlaneGeometry(0.004, 0.17).scale(1 / hw, 1, 1 / hd), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), STRAW, 17, { from: 0.05, lie: [1.2, 1.85], size: [0.6, 1.2], up: 0.006 }); const f = fringe(1.12, STRAW, { w: 6, l: 140, n: 8000, seed: 5 }, 0, 0, () => 0); f.scale.set(hw - 0.05, 1, hd + 0.02); f.position.y = 0.035; f.renderOrder = 2; G.add(f); }
  // A rack with hay on the wall behind
  { const x0 = 0.62; for (let i = 0; i < 9; i++) add(board(0.026, 0.52, 0.026), beam, x0 - 0.44 + i * 0.11, 1.02, -hd + 0.20, 0.42); add(board(1.0, 0.05, 0.05), beam, x0, 1.26, -hd + 0.31); add(board(1.0, 0.05, 0.05), beam, x0, 0.79, -hd + 0.09); const hay = add(hollow(0.5, 0.5, 21, 0.3), thatch([0xa3a052, 0x8f8d45, 0xb8b06a, 0x77783a], { w: 4, l: 120, n: 2600, bend: 0.5, seed: 9 }), x0, 0.98, -hd + 0.17); hay.scale.set(0.92, 0.62, 0.30); strew(hay, 0.5, 260, new THREE.PlaneGeometry(0.004, 0.2), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), [0xa3a052, 0x8f8d45, 0xb8b06a], 27, { from: 0.1, lie: [0.2, 1.6], size: [0.5, 1], up: 0.0 }); }
  // Fir along the front beam, in three bows, with small lights in it
  { const n = 1500, geo = new THREE.PlaneGeometry(0.011, 0.105).translate(0, 0.045, 0), fir = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, side: THREE.DoubleSide }), n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), e = new THREE.Euler(), one_ = new V(1, 1, 1), c = new THREE.Color(), bow = (u) => { const k = (u * 3) % 1; return [(u - 0.5) * (W + 0.02), FRONT - 0.02 - 0.20 * 4 * k * (1 - k), hd + 0.03]; };
    for (let i = 0; i < n; i++) { const [x, y, z] = bow(R()); e.set(R() * TAU, R() * TAU, R() * TAU); M.compose(q.set(x + R.range(-0.02, 0.02), y + R.range(-0.025, 0.025), z + R.range(-0.02, 0.02)), Q.setFromEuler(e), one_); fir.setMatrixAt(i, M); fir.setColorAt(i, c.setRGB(0.035, 0.10, 0.04).multiplyScalar(R.range(0.6, 1.6))); } fir.frustumCulled = false; G.add(fir);
    const lights = new THREE.InstancedMesh(new THREE.SphereGeometry(0.013, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(5.2, 3.2, 1.3) }), 33); for (let i = 0; i < 33; i++) { const [x, y, z] = bow((i + 0.5) / 33); M.makeTranslation(x + R.range(-0.03, 0.03), y + R.range(-0.04, 0.04), z + 0.045); lights.setMatrixAt(i, M); } lights.frustumCulled = false; G.add(lights); }
  // The lantern on its hook
  const lx = -0.72, ly = FRONT - 0.50, lz = hd - 0.10; { const iron = new THREE.MeshStandardMaterial({ color: 0x1b1a19, roughness: 0.55, metalness: 0.6 }); add(new THREE.CylinderGeometry(0.006, 0.006, 0.30, 6), iron, lx, ly + 0.28, lz); add(new THREE.ConeGeometry(0.10, 0.08, 4), iron, lx, ly + 0.145, lz, 0, PI / 4); add(new THREE.BoxGeometry(0.135, 0.02, 0.135), iron, lx, ly - 0.10, lz); for (const a of [-1, 1]) for (const b of [-1, 1]) add(new THREE.BoxGeometry(0.010, 0.21, 0.010), iron, lx + a * 0.058, ly, lz + b * 0.058);
    add(new THREE.CylinderGeometry(0.022, 0.024, 0.09, 10), new THREE.MeshStandardMaterial({ color: 0xe9dcc0, roughness: 0.6, emissive: 0xd98a3a, emissiveIntensity: 0.6 }), lx, ly - 0.045, lz); add(new THREE.SphereGeometry(0.016, 10, 8).scale(1, 2.1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 5, 1.6) }), lx, ly + 0.035, lz); }
  // What stops a cat: the walls, the posts and the roof
  const box = (x, z, hx, hz, top, bottom = 0, o = {}) => { const p = spot(HOME, x, 0, z, q); ph.addBox({ x: p.x, z: p.z, hx, hz, yaw: HOME.yaw, top: Array.isArray(top) ? top.map((k) => k + y0) : top + y0, bottom: Array.isArray(bottom) ? bottom.map((k) => k + y0) : bottom + y0, ...o }).foot = 'hard'; };
  box(0, -hd + 0.01, hw, 0.05, BACK); for (const x of [-1, 1]) { box(x * (hw - 0.01), 0, 0.055, hd, 1.13); box(x * (hw - 0.06), hd - 0.06, 0.06, 0.06, FRONT, 0, { tag: 'nocam' }); } box(0, 0.03, hw + 0.13, D / 2 + 0.30, [BACK + 0.10, FRONT + 0.36], [BACK - 0.08, FRONT + 0.02]);
  G.traverse((o) => { o.matrixAutoUpdate = false; o.updateMatrix(); }); G.updateMatrixWorld(true); return new V(lx, ly + 0.02, lz).applyMatrix4(G.matrixWorld);
}
