import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, noise2, rng, smooth, TAU, wrapAngle } from '../../../core/util.js';
import { photo } from '../../../photo/state.js';
import { Route } from '../carts.js';
import { WAYS } from '../island.js';
import { TownKit, boxGeo } from '../town/parts.js';
import { Spot, V, WIND, flat, piece, plain, ropeGeo, rnd } from '../isle/base.js';
import { board, cloth } from './painted.js';

// A cart with a sail, built by the children of the school out of old planks and four odd wheels. It stands beside the power station, where the track along the shore begins, and there is a mile of track ahead of it with nobody on it.
// The wind never changes on this island, and it comes from the side here, so the cart sails both ways. She pulls the sail up, A and D steer. A gust can be seen coming: sand blows across the track, and the cart is pushed the way the wind goes.
// At the far end stands a board on which everybody who got there has left a hand. She turns the cart round, and brings it back.

export const CART_ACTIVITY = { id: 'sailcart', name: 'The sail cart', hint: 'Beside the power station, where the track along the shore begins. The wind does the work', cap: 16 };

const HALF = Math.PI / 2, tmp = new V(), tmp2 = new V(), HOME = 38, TRACK = 0.43, REAR = -0.62, FRONT = 0.62, R1 = 0.255, R0 = 0.165, DECK = 0.36, MAST = 0.30, BOOM = 0.70, LUFF = 1.50, FOOT = 1.16, SOFT = 1.12, EDGE = 1.62;
/** Cans on sticks: where the row begins, how far they are apart, on which side each of them hangs (1 is toward the sea), and the notes. */
const ROWS = [[74, 11, [1, 1, 1], [0, 4, 7]], [205, 11, [-1, -1, 1, 1], [7, 4, 2, 0]], [372, 14, [1, -1, 1, -1], [0, 2, 4, 7]], [548, 11, [-1, -1, 1, 1, 1], [12, 9, 7, 4, 7]], [812, 14, [1, -1, -1, 1], [4, 7, 9, 12]], [1004, 14, [-1, 1, -1, 1, -1], [12, 7, 9, 4, 0]], [1322, 12, [1, 1, -1, -1], [0, 4, 7, 12]]];
/** Planks laid over a log, and on which side of the track. */
const RAMPS = [[322, 0.52], [702, -0.52], [1168, 0.52]], LOG = 0.34, PLANK = 1.5, BROAD = 0.60;
/** Where the others sit: in the box at the back, and beside the mast. The first number is how far to windward, where the view comes from: so nobody hides her. */
const BOX = [-0.11, DECK + 0.002, -0.64], BOW = [0.20, DECK + 0.002, 0.17];
const GUSTS = [140, 285, 455, 625, 760, 915, 1090, 1245, 1410], LONG = 34;
const keep = (G) => (G.settings.best ||= {});

/** An old wheel with thin spokes. */
function wheel(c, r, spokes, w) {
  const k = new TownKit(null); k.add(c.tyre, new THREE.TorusGeometry(r - w, w, 12, 40).rotateY(HALF)); k.add(c.rust, new THREE.TorusGeometry(r - w * 2.1, w * 0.55, 8, 40).rotateY(HALF)); k.add(c.rust, new THREE.CylinderGeometry(0.022, 0.022, 0.075, 14).rotateZ(HALF));
  for (let i = 0; i < spokes; i++) { const a = (i / spokes) * TAU, s = i % 2 ? 0.026 : -0.026, b = a + (i % 4 < 2 ? 0.22 : -0.22); k.beam(c.chrome, [s, Math.cos(a) * 0.018, Math.sin(a) * 0.018], [0, Math.cos(b) * (r - w * 2.2), Math.sin(b) * (r - w * 2.2)], 0.0042); } return k.finish().group;
}
/** The sail, rows from the head to the foot. The corner points are moved every frame, see #cloth. */
function sail(n = 15) { const P = [], U = [], I = [], id = (i, j) => (i * (i + 1)) / 2 + j; for (let i = 0; i <= n; i++) for (let j = 0; j <= i; j++) { const u = i / n, v = i ? j / i : 0; P.push(0, LUFF * (1 - u), -FOOT * u * v); U.push(u * v, 1 - u); if (i < n) I.push(id(i, j), id(i + 1, j), id(i + 1, j + 1)); if (i < n && j < i) I.push(id(i, j), id(i + 1, j + 1), id(i, j + 1)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g; }
/** An empty can with its lid bent up, on a string. It hangs from the origin. */
function can(c, paint, i) {
  const k = new TownKit(null), r = 0.052, h = 0.125, top = -0.15, P = []; for (let j = 0; j <= 26; j++) { const u = j / 26; P.push(new THREE.Vector2(r * (1 + (u > 0.2 && u < 0.8 ? 0.022 * Math.sin((u - 0.2) * 52) : 0) + (u < 0.03 || u > 0.97 ? 0.035 : 0)), top - h + u * h)); } k.add([c.tinGrey, c.tinRust, c.tinOld][i % 3], new THREE.LatheGeometry(P, 30)); k.add(c.tinGrey, new THREE.CylinderGeometry(r, r, 0.003, 26), 0, top - h + 0.006, 0); if (i % 2) k.add(paint([0xd8b24a, 0x4f8f6a, 0xe6dfcf][(i >> 1) % 3], 0.5), new THREE.CylinderGeometry(r * 1.026, r * 1.026, h * 0.56, 30, 1, true), 0, top - h * 0.5, 0); k.add(c.tinGrey, new THREE.CylinderGeometry(r * 0.96, r * 0.96, 0.002, 24), 0.03, top + 0.035, 0, 0, 0, 1.0);
  k.add(c.rope, ropeGeo([[0, 0, 0], [0.001, -0.08, 0.001], [0, top - 0.01, 0]], 0.0034, { side: 6, step: 0.012 })); return k.finish().group;
}

export class SailCart extends Spot {
  exit = 'Hop off';
  constructor(level) {
    super(level, 'sailcart', WAYS.shore.p[1][0], WAYS.shore.p[1][1]); const P = WAYS.shore.p, i = P.findIndex(([x, z]) => Math.hypot(x - WAYS.point.p[0][0], z - WAYS.point.p[0][1]) < 1.5), T = (this.way = new Route([...P.slice(0, i), ...WAYS.point.p], [], [])); this.end = T.len - 15; const { c, paint } = level.town.mats; this.time = 0;
    // How the track turns, and which way the wind crosses it
    this.bend = T.p.map((_, k) => { const a = T.p[Math.max(0, k - 5)], b = T.p[k], d = T.p[Math.min(T.len, k + 5)]; return wrapAngle(Math.atan2(d[0] - b[0], d[1] - b[1]) - Math.atan2(b[0] - a[0], b[1] - a[1])) / 5; });
    this.#build(level, c, paint); this.#stand(level, c, paint); this.run = { v: 0, lat: 0, ang: 0, y: 0, vy: 0, s: this.away ? this.end : HOME, D: 1, up: 0, heel: 0, roll: 0, pitch: 0, swing: 0.4, steer: 0, turn: 0, air: 0, side: 0, gust: 0 }; this.phase = 'lie'; this.box = level.physics.addBox({ x: 0, z: 0, hx: 0.4, hz: 0.8, top: 1, bottom: 0, tag: 'nocam' }); this.box.foot = 'hard'; this.hit = 0; this.view = { yaw: 0, pitch: 0.36, dist: 4.4, look: new V() }; this.seat = new V(); this.from = new V(); this.#lie(); this.#quest();
  }
  /** She has been to the end with it, and it is not back yet. */
  get away() { return this.game.noted('sc_end') && !this.game.noted('sc_done'); }

  // ---- What it is made of ----
  #build(level, c, paint) {
    const g = (this.g = new THREE.Group()), B = (this.body = new THREE.Group()), Q = rng(12); g.rotation.order = 'YXZ'; g.add(B); level.scene.add(g); const k = new TownKit(null);
    for (const s of [-1, 1]) k.beam(c.weathered, [s * 0.215, 0.305, -0.86], [s * 0.215, 0.305, 0.74], 0.05, 0.065); k.beam(c.grey, [-0.36, 0.262, REAR], [0.36, 0.262, REAR], 0.06, 0.05); k.add(c.rust, new THREE.CylinderGeometry(0.0085, 0.0085, 0.95, 10).rotateZ(HALF), 0, R1, REAR);
    // Five planks for a floor, no two of them alike
    [c.weathered, c.yellow, c.grey, c.board, c.weathered].forEach((m, i) => { const w = 0.108, l = 1.52 + Q.range(-0.05, 0.05); k.add(m, boxGeo(w, 0.02, l), (i - 2) * 0.116, DECK - 0.01, -0.09 + Q.range(-0.02, 0.02), 0, Q.range(-0.008, 0.008)); for (const z of [-0.62, 0.42]) k.add(c.rust, new THREE.CylinderGeometry(0.006, 0.006, 0.004, 8), (i - 2) * 0.116 + Q.range(-0.02, 0.02), DECK + 0.001, z); });
    // The box at the back that keeps her from sliding off, a foot for the mast, and a rope to hold on to
    for (const [x, z, w, d] of [[0, -0.79, 0.56, 0.022], [-0.28, -0.66, 0.022, 0.26], [0.28, -0.66, 0.022, 0.26]]) for (const y of [0.05, 0.145]) k.add(y < 0.1 ? c.board : c.weathered, boxGeo(w, 0.08, d), x, DECK + y, z); k.add(c.weathered, boxGeo(0.17, 0.10, 0.15), 0, DECK + 0.04, MAST); for (const s of [-1, 1]) { k.beam(c.grey, [s * 0.215, DECK, 0.62], [0, DECK + 0.40, MAST + 0.02], 0.032, 0.032); k.add(c.rope, ropeGeo([[s * 0.29, DECK + 0.17, -0.55], [s * 0.30, DECK + 0.10, -0.25], [s * 0.27, DECK + 0.02, 0.08]], 0.0065, { side: 7 })); }
    k.add(c.pine, new THREE.CylinderGeometry(0.014, 0.024, 2.05, 16).translate(0, 1.025, 0), 0, DECK, MAST); k.add(c.rope, ropeGeo(Array.from({ length: 49 }, (_, i) => { const a = (i / 12) * TAU; return [Math.sin(a) * 0.029, 0.40 + i * 0.0011, Math.cos(a) * 0.029]; }), 0.005, { side: 6 }), 0, DECK, MAST); k.add(c.rust, new THREE.TorusGeometry(0.02, 0.0045, 8, 18), 0, DECK + 2.02, MAST - 0.022, 0, HALF); B.add(k.finish().group);
    // The front axle turns, and it is a plank on one big bolt
    const A = (this.axle = new THREE.Group()), a = new TownKit(null); A.position.set(0, 0, FRONT); a.beam(c.weathered, [-0.37, 0.262, 0], [0.37, 0.262, 0], 0.085, 0.03); a.add(c.rust, new THREE.CylinderGeometry(0.0085, 0.0085, 0.93, 10).rotateZ(HALF), 0, R0 + 0.012, 0); for (const s of [-1, 1]) a.beam(c.grey, [s * 0.33, 0.25, 0], [s * 0.33, R0 - 0.02, 0], 0.04, 0.05); a.add(c.rust, new THREE.CylinderGeometry(0.016, 0.016, 0.05, 6), 0, 0.30, 0); A.add(a.finish().group); B.add(A);
    this.wheels = [[-1, REAR, R1, 16], [1, REAR, R1, 16], [-1, 0, R0, 12], [1, 0, R0, 12]].map(([s, z, r, n]) => { const w = wheel(c, r, n, r > 0.2 ? 0.017 : 0.015); w.position.set(s * (TRACK + 0.02), r, z); (z ? B : A).add(w); w.userData.r = r; return w; });
    // Everything that swings hangs on the mast
    const S = (this.boom = new THREE.Group()); S.position.set(0, DECK + BOOM, MAST); B.add(S); const b = new TownKit(null); b.add(c.pine, new THREE.CylinderGeometry(0.011, 0.016, FOOT + 0.06, 12).rotateX(-HALF), 0, 0, -FOOT / 2 - 0.02); b.add(c.rope, new THREE.TorusGeometry(0.026, 0.006, 8, 20).rotateX(HALF), 0, 0, 0); b.add(c.rope, ropeGeo([[0, 0.014, -FOOT + 0.02], [0.018, 0, -FOOT + 0.024], [0, -0.016, -FOOT + 0.03], [-0.018, 0, -FOOT + 0.034], [0, 0.016, -FOOT + 0.04]], 0.005, { side: 6 })); S.add(b.finish().group);
    this.sail = piece(sail(), new THREE.MeshStandardMaterial({ map: cloth(), roughness: 0.92, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: cloth(), emissiveIntensity: 0.10 }), S, 0, 0.02, -0.02); this.sail.receiveShadow = false; this.own = this.sail.geometry.attributes.position.array.slice();
    const line = (r) => { const m = piece(new THREE.CylinderGeometry(r, r, 1, 7), plain(0xa99468, 0.95), B); m.castShadow = false; return m; }; this.lines = [line(0.0045), line(0.004)];
    // A flag, for whoever has been at the other end
    const F = new THREE.PlaneGeometry(0.34, 0.17, 12, 4).translate(0.17, 0, 0), f = F.attributes.position; for (let j = 0; j < f.count; j++) f.setY(j, f.getY(j) * (1 - f.getX(j) / 0.36)); this.flag = piece(F, plain(0xe0a92c, 0.9, { side: THREE.DoubleSide, emissive: 0x3a2604 }), B, 0, DECK + 1.98, MAST); this.flag.visible = this.game.noted('sc_mark');
    if (photo.on) for (const m of [this.sail.material, this.flag.material]) m.envMapIntensity = 0.8;
  }
  /** What stands beside the track: the sign, the planks, the cans, and the board at the end. */
  #stand(level, c, paint) {
    const T = this.way, H = level.heightAt, spot = (s, lat) => { const q = T.at(s); return { x: q.x - q.tz * lat, z: q.z + q.tx * lat, yaw: Math.atan2(q.tx, q.tz) }; }; this.spot = spot; const kit = (q, ry = 0) => new TownKit(level.physics, { x: q.x, y: H(q.x, q.z), z: q.z, yaw: q.yaw + ry }), done = (k, far) => { k.finish(level.scene); level.fade(k.group, 0, far); return k; };
    { const q = spot(HOME + 1.2, -1.9), k = kit(q, Math.PI + 0.35), Q = rng(5); for (const s of [-1, 1]) { k.beam(c.weathered, [s * 0.30, -0.35, 0], [s * 0.30, 0.86, 0], 0.055, 0.055); k.cylinder(s * 0.30, 0, 0.05, 0.86, -0.2, 'nocam'); } for (let i = 0; i < 3; i++) k.add(c.board, boxGeo(0.86 + Q.range(-0.03, 0.03), 0.145, 0.018), 0, 0.42 + i * 0.152, 0.037); done(k, 170); board(k.group, 'sign', 0.80, 0.42, 0, 0.572, 0.0485); this.sign = new V(q.x, H(q.x, q.z) + 0.6, q.z); }
    this.ramps = RAMPS.map(([s, lat], n) => { const q = spot(s, lat), k = kit(q), Q = rng(60 + n); k.add(c.weathered, new THREE.CylinderGeometry(0.15, 0.17, BROAD * 2 + 0.34, 18).rotateZ(HALF), 0, LOG - 0.17, 0, Q.range(0, 3), 0, 0); const a = Math.atan2(LOG, PLANK), l = Math.hypot(LOG, PLANK) + 0.05; for (const d of [-1, 1]) for (let i = 0; i < 4; i++) k.add([c.weathered, c.grey, c.board, c.weathered][(i + n + (d > 0)) % 4], boxGeo(0.27, 0.03, l + Q.range(-0.05, 0.05)), (i - 1.5) * 0.295, LOG / 2 - 0.004, d * PLANK / 2, d * a, Q.range(-0.012, 0.012)); for (const d of [-1, 1]) k.solid(BROAD * 2, PLANK, 0, d * PLANK / 2, d > 0 ? [LOG + 0.01, 0.01] : [0.01, LOG + 0.01], -0.1, 0, 'nocam'); done(k, 190); return { s, lat }; });
    // The cans. A stick beside the track, and one that leans over it
    this.cans = []; const hang = (row, s, side, f, high, i) => { const q = spot(s, side * 1.62), k = kit(q), Q = rng(s), top = high ? 1.98 : 1.28, x = side * (high ? 1.2 : 0.70); k.beam(i % 2 ? c.grey : c.weathered, [0, -0.35, 0], [x * 0.10, top - 0.10, Q.range(-0.04, 0.04)], 0.042, 0.038); k.beam(c.weathered, [-x * 0.10, top - 0.26, 0], [x * 1.04, top, 0], 0.028, 0.026); k.add(c.rope, ropeGeo(Array.from({ length: 25 }, (_, j) => { const a = (j / 8) * TAU; return [x * 0.09 + Math.sin(a) * 0.034, top - 0.225 + j * 0.0026, Math.cos(a) * 0.032]; }), 0.0055, { side: 6 })); k.cylinder(0, 0, 0.035, top - 0.2, -0.2, 'nocam'); done(k, 130); const g = can(c, paint, i), at = k.world(x, top - 0.012, 0); g.position.copy(at); level.scene.add(g); level.fade(g, 0, 90); this.cans.push({ row, s, lat: side * (high ? 0.42 : 0.92), at, g, high, f: 392 * 2 ** (f / 12), a: 0, w: 0, b: 0, u: 0, hush: 0, yaw: q.yaw, hit: false }); };
    ROWS.forEach(([s0, gap, sides, notes], r) => sides.forEach((side, i) => hang(r, s0 + i * gap, side, notes[i], false, this.cans.length))); for (const [s, lat] of RAMPS) for (const d of [-1, 1]) hang(-1, s + d * 3.3, Math.sign(lat), 16, true, this.cans.length);
    // Hands of everybody who came as far as this, and a pot of paint
    { const q = spot(this.end + 6, -1.1), k = kit(q, Math.PI + 0.12), Q = rng(8), n = 5; for (const s of [-1, 1]) { k.beam(c.weathered, [s * 0.74, -0.4, -0.04], [s * 0.74, 1.12, -0.04], 0.07, 0.06); k.cylinder(s * 0.74, -0.04, 0.06, 1.1, -0.2, 'nocam'); } for (let i = 0; i < n; i++) k.add(i % 2 ? c.board : c.boardUp, boxGeo(1.78 + Q.range(-0.05, 0.05), 0.172, 0.022), Q.range(-0.02, 0.02), 0.20 + i * 0.178, 0.004); k.solid(1.7, 0.10, 0, 0, 1.0, 0.1, 0, 'nocam'); k.add(c.tinGrey, new THREE.CylinderGeometry(0.075, 0.075, 0.11, 26, 1, true), 0.98, 0.055, 0.30); k.add(c.yellow, new THREE.CylinderGeometry(0.072, 0.072, 0.02, 26), 0.98, 0.075, 0.30); k.add(c.tinGrey, new THREE.TorusGeometry(0.075, 0.004, 6, 26), 0.98, 0.11, 0.30, HALF); done(k, 200); this.hands = board(k.group, 'hands', 1.70, 0.85, 0, 0.555, 0.0165); this.print = board(k.group, 'paw', 0.17, 0.17, 0.10, 0.30, 0.0185); this.print.visible = this.game.noted('sc_mark'); this.board = { at: k.world(0.10, 0.30, 0.02), stand: k.world(0.10, 0, 0.50), pot: k.world(0.98, 0.1, 0.30), yaw: k.yaw + Math.PI }; }
  }

  // ---- Where it is ----
  /** The planks under one wheel. */
  #plank(s, lat) { for (const r of this.ramps) { const d = Math.abs(s - r.s); if (d < PLANK && Math.abs(lat - r.lat) < BROAD) return LOG * (1 - d / PLANK) + 0.02; } return 0; }
  #place(dt) {
    const R = this.run, q = this.way.at(R.s), H = this.level.heightAt, x = q.x - q.tz * R.lat, z = q.z + q.tx * R.lat, yaw = Math.atan2(R.D * q.tx, R.D * q.tz) - R.ang + R.turn, s = Math.sin(yaw), c = Math.cos(yaw), P = this.g.position, W = [[TRACK, REAR], [-TRACK, REAR], [TRACK, FRONT], [-TRACK, FRONT]].map(([a, b]) => H(x + c * a + s * b, z - s * a + c * b) + (R.turn ? 0 : this.#plank(R.s + R.D * b, R.lat - R.D * a))), y = (W[0] + W[1] + W[2] + W[3]) / 4;
    this.yaw = yaw; if (!dt) { R.y = y; R.vy = 0; R.low = y; } else { const up = clamp((y - R.low) / dt, -8, 8); R.low = y; R.vy -= 11 * dt; R.y += R.vy * dt; if (R.y <= y) { const k = up - R.vy; if (R.air > 0.12) this.#land(k); R.y = y; R.vy = up; R.air = 0; } else if (R.y > y + 0.04) R.air += dt; }
    const down = R.air < 0.05, k = dt ? 1 - Math.exp(-(down ? 16 : 2.5) * dt) : 1; R.pitch += ((down ? -Math.atan2((W[2] + W[3] - W[0] - W[1]) / 2, FRONT - REAR) : 0.05) - R.pitch) * k; R.roll += ((down ? Math.atan2((W[0] + W[2] - W[1] - W[3]) / 2, TRACK * 2) : 0) - R.roll) * k; P.set(x, R.y, z); this.g.rotation.set(R.pitch, yaw, R.roll); this.body.rotation.z = R.heel; this.body.position.y = Math.abs(Math.sin(R.heel)) * TRACK * 0.92; this.g.updateMatrixWorld();
  }
  #lie() { this.#place(0); const b = this.box, P = this.g.position; b.on = true; b.cos = Math.cos(this.yaw); b.sin = Math.sin(this.yaw); b.t0 = b.t1 = P.y + DECK; b.b0 = b.b1 = P.y; this.level.physics.move(b, P.x, P.z); }
  #land(k) { const G = this.game, P = this.g.position, g = clamp(k / 5); if (g < 0.1) return; G.audio.land(0.5 + g); G.audio.hiss({ f0: 420, f1: 160, t: 0.18, g: 0.16 * g }); G.audio.tone({ f: 190, f1: 120, t: 0.09, g: 0.12 * g, type: 'triangle' }); G.particles.dust(P, 8, this.level.dust); this.dipT = 0.22; }
  get far() { return flat(this.cat.pos, this.g?.position || this.at); }

  // ---- The quest ----
  #quest() {
    const G = this.game, L = this.level, at = () => this.g.position, seat = () => ({ x: at().x, z: at().z, near: 4, label: 'The sail cart' }), stop = (s, label) => { const q = this.way.at(s); return { x: q.x, z: q.z, near: 6, label }; };
    L.log.add({ watch: true, id: 'b_cart', act: 'sailcart', title: 'Out and back with the sail cart', from: 'A sign beside the power station', about: 'The children of the school have built a cart with a sail. Anybody may take it to the south end of the track, as long as they bring it back.', begun: () => G.noted('sc_on'), done: () => G.noted('sc_done'),
      next: () => (!G.noted('sc_end') ? 'Sail to the south end of the track' : !G.noted('sc_mark') ? 'Leave your mark on the board where the track ends' : 'Sail the cart back to the power station'),
      marks: () => { const on = this.cat.host === this; if (!G.noted('sc_end')) return [on ? stop(this.end, 'The end of the track') : seat()]; if (!G.noted('sc_mark')) return [{ x: this.board.stand.x, z: this.board.stand.z, near: 3, label: 'The board' }]; return [on ? stop(HOME, 'The power station') : seat()]; } });
  }

  // ---- Taking hold ----
  markers() { return [{ pos: tmp.copy(this.g.position).setY(this.g.position.y + 1.2).clone(), label: 'The sail cart' }]; }
  target(p) {
    if (p.host || this.rest > 0 || !p.grounded) return null; const B = this.board, G = this.game; if (G.noted('sc_end') && !this.flag.visible && flat(p.pos, B.stand) < 2.2) return { pos: B.at, label: 'Leave your mark', range: 2.6, weight: -0.4, act: () => this.#mark(p) };
    const P = this.g.position; return flat(p.pos, P) > 2.1 || Math.abs(p.pos.y - P.y) > 1.2 ? null : { pos: tmp2.set(P.x, P.y + 0.6, P.z), label: this.#turned() ? 'Sail it' : 'Turn it round', range: 2.6, weight: -0.2, act: () => this.#on(p) };
  }
  /** Is it pointing somewhere it can go? */
  #turned() { const R = this.run; return R.D > 0 ? R.s < this.end - 8 : R.s > HOME + 8; }
  #on(p) { this.t = 0; this.pull = 0; this.from.copy(p.pos); this.phase = this.#turned() ? 'hop' : 'turn'; this.dir = this.yaw; this.box.on = false; this.ask = 0; this.gone = 0; p.attach(this); this.game.audio.jump(); this.game.hud.hush(); }
  /** Her paw into the paint, and onto the wood. */
  #mark(p) { this.phase = 'mark'; this.t = 0; this.from.copy(p.pos); this.done = false; p.attach(this); }

  control(dt, p, input) {
    const G = this.game, A = G.audio, R = this.run, t = (this.t += dt), v = this.view, P = this.g.position; p.pose = 'stand'; p.hostSpeed = 0; p.gaze = null; if (this.phase !== 'mark') { v.look.set(p.pos.x, p.pos.y + 0.62, p.pos.z); }
    if (this.phase === 'mark') return this.#paw(dt, p, t);
    if (input.hit('jump') && t > 0.3) return this.#off(p);
    if (this.phase === 'turn') {
      // She pushes the back of it round
      const u = smooth(0.45, 2.7, t), a = this.dir + Math.PI * u; R.turn = Math.PI * u; R.v = 0; this.#place(0); const s = Math.sin(a), c = Math.cos(a), w = smooth(0, 0.4, t), X = P.x - s * 1.02 + c * 0.30, Z = P.z - c * 1.02 - s * 0.30; p.pos.set(lerp(this.from.x, X, w), 0, lerp(this.from.z, Z, w)); p.pos.y = this.level.heightAt(p.pos.x, p.pos.z); p.yaw = dampAngle(p.yaw, a - 0.75, 9, dt); p.pose = 'walk'; p.hostSpeed = u > 0 && u < 1 ? 1.7 : 0.8; v.yaw = this.dir + Math.PI + 0.9; v.pitch = 0.34; v.dist = 4.2; if (u > 0.02 && u < 0.97 && (this.creak = (this.creak || 0) - dt) < 0) { this.creak = 0.34; A.creak(); A.hiss({ f0: 500, f1: 380, t: 0.3, g: 0.05 }); }
      if (u >= 1) { R.D = -R.D; R.turn = 0; R.lat = -0; R.ang = 0; R.swing = -R.swing; this.#place(0); this.from.copy(p.pos); this.phase = 'hop'; this.t = 0; } return true;
    }
    this.body.localToWorld(this.seat.set(0, DECK + 0.002, -0.24)); v.yaw = this.yaw + Math.PI; v.pitch = damp(v.pitch, this.phase === 'sail' ? 0.33 : 0.27, 1.2, dt); v.dist = damp(v.dist, this.phase === 'sail' ? 4.7 : 3.7, 1.0, dt);
    if (this.phase !== 'sail') this.#call();
    if (this.phase === 'hop') { const u = smooth(0, 0.42, t); p.pos.lerpVectors(this.from, this.seat, u); p.pos.y += Math.sin(u * Math.PI) * 0.22; p.yaw = dampAngle(p.yaw, this.yaw, 10, dt); p.pose = u < 1 ? 'rise' : 'stand'; if (t > 0.5) { this.phase = 'hoist'; this.t = 0; A.land(0.3); if (R.up < 0.9) G.hud.hint('Click to pull the sail up', 5); } return true; }
    if (this.phase === 'hoist') {
      p.pos.copy(this.seat); p.yaw = dampAngle(p.yaw, this.yaw, 10, dt); p.gaze = this.boom.getWorldPosition(tmp).setY(tmp.y + 0.7).clone(); this.pull = Math.max(0, this.pull - dt); if ((input.hit('act') || input.move.y > 0.6) && this.pull <= 0 && R.up < 1) { this.pull = 0.36; R.goal = Math.min(1, (R.goal || 0) + 0.34); p.model.startSwat(); A.hiss({ f0: 900, f1: 1500, t: 0.28, g: 0.09, q: 1.5 }); for (const d of [0, 0.12]) A.tone({ f: 1180 + rnd(-60, 60), f1: 1420, t: 0.07, g: 0.022, delay: d }); }
      R.up = damp(R.up, R.goal || 0.1, 9, dt); if ((R.goal || 0) >= 1 && R.up > 0.97) { this.phase = 'sail'; this.t = 0; this.leg = 0; this.n = 0; this.passed = 0; for (const q of this.cans) q.hit = false; this.whole = R.D > 0 ? R.s < HOME + 6 : R.s > this.end - 6; A.hiss({ f0: 300, f1: 700, t: 0.5, g: 0.16, q: 0.7 }); if (!G.noted('sc_on')) { G.note('sc_on'); this.earn(2, 'Under sail', tmp.copy(P).setY(P.y + 1.4)); } if (!this.told) { this.told = true; this.level.later(0.6, () => G.hud.hint('A and D steer. Bat the cans as you go by', 6)); } } return true;
    }
    return this.#sail(dt, p, input);
  }

  // ---- Whoever goes with her ----
  /** They come along: a big one sits in the box at the back, a small one beside the mast. */
  #call() { for (const b of this.game.buddies.pack) if (!b.riding && (!b.job || b.loose) && flat(b.pos, this.g.position) < 14) { const big = b.size > 0.8 || this.game.buddies.pack.some((o) => o !== b && o.riding === 'small'), seat = big ? 'big' : 'small'; if (!this.game.buddies.pack.some((o) => o.riding === seat)) this.#take(b, seat); } }
  #take(b, seat) {
    const at = new V(), from = new V(), how = { speed: 0 }, R = this.run, side = seat === 'big' ? -1 : 1, on = () => this.cat.host === this && this.phase !== 'turn' && this.phase !== 'mark', put = (x, y, z) => this.body.localToWorld(at.set(x, y, z)), seated = () => { const q = seat === 'big' ? BOX : BOW; return put(q[0] * (this.lee ??= 1), q[1], q[2]); }; let st = 'run', t = 0, lost = 0; b.riding = seat;
    b.send((dt) => {
      t += dt; how.pose = 'stand'; how.free = false; how.tilt = how.lean = 0; how.speed = 0;
      if (st === 'run') { if (!on() || lost > 0.8 || t > 6) { b.riding = null; return null; } put(side * 0.62, 0, -0.5); const d = flat(b.pos, at); if (d > 0.3) { how.speed = clamp(d * 3, 1.6, 9.5); lost = b.walk(at, how.speed, dt) ? 0 : lost + dt; return how; } st = 'up'; t = 0; from.copy(b.pos); }
      if (st === 'up' || st === 'down') { const u = smooth(0, 0.4, t); if (st === 'up') seated(); else { put(side * 0.95, 0, -0.3); at.y = this.level.heightAt(at.x, at.z); } b.pos.lerpVectors(from, at, u); b.pos.y += Math.sin(u * Math.PI) * 0.26; b.yaw = dampAngle(b.yaw, this.yaw, 9, dt); how.pose = b.air; how.free = true; if (u < 1) return how; if (st === 'down') { b.riding = null; return null; } st = 'sit'; t = 0; }
      if (!on()) { st = 'down'; t = 0; from.copy(b.pos); } else { seated(); b.pos.copy(at); b.yaw = this.yaw; how.tilt = R.pitch * 0.8; how.lean = (R.roll + R.heel) * 0.55; } how.pose = 'sit'; how.free = true; return how;
    });
  }

  // ---- On the way ----
  #sail(dt, p, input) {
    const G = this.game, A = G.audio, R = this.run, P = this.g.position, T = this.level.time, x = clamp(input.move.x, -1, 1), loose = input.move.y < -0.5, left = R.D > 0 ? this.end - R.s : R.s - HOME, q = this.way.at(R.s), i = clamp(Math.round(R.s), 0, this.way.len); this.leg += dt;
    // The wind: how much of it comes from the side (1: toward the sea), and the gusts
    const over = -q.tz * WIND.x + q.tx * WIND.z, along = (q.tx * WIND.x + q.tz * WIND.z) * R.D; let gust = 0; for (const s of GUSTS) { const d = R.s - s; if (d > 0 && d < LONG) gust = Math.max(gust, Math.sin((d / LONG) * Math.PI) ** 0.7); const e = R.D > 0 ? s - R.s : R.s - s - LONG; if (e > -LONG && e < 42) this.#blow(s, dt, e); } R.gust = damp(R.gust, gust, 6, dt);
    const soft = smooth(SOFT, EDGE, Math.abs(R.lat)), hill = (this.level.heightAt(P.x + Math.sin(this.yaw) * 2, P.z + Math.cos(this.yaw) * 2) - this.level.heightAt(P.x - Math.sin(this.yaw) * 2, P.z - Math.cos(this.yaw) * 2)) / 4, gap = this.#clear(dt), full = loose ? 0 : 1; let want = (8.7 + along * 0.9 + 0.5 * Math.sin(T * 0.7) + R.gust * 2.6) * full * (1 - 0.62 * soft) - clamp(hill, -0.2, 0.2) * 16; want = Math.max(want, loose ? 0 : 2.4); if (left < 16) want = Math.min(want, Math.max(0.5, left * 0.62)); if (gap < 14) want = Math.min(want, Math.max(0, (gap - 2.6) * 0.9));
    R.v += clamp(want - R.v, -(gap < 14 ? 7 : loose ? 3.4 : 2.6) * dt, 1.9 * dt * (0.5 + full)); if (R.v < 0.02) R.v = 0;
    // Steering: it goes back to straight ahead by itself. The gust pushes it, and so does a bend
    const air = R.air > 0.05; if (!air) { R.steer = damp(R.steer, x, 7, dt); R.ang = damp(R.ang, R.steer * 0.185 * smooth(0, 3, R.v), 4.5, dt); } const sea = R.D * R.ang, push = over * R.gust * 1.25 * smooth(2, 6, R.v) + this.bend[i] * R.v * R.v * 0.16; R.lat += (Math.sin(sea) * R.v + (air ? 0 : push)) * dt; const wide = Math.abs(R.lat); if (wide > SOFT) R.lat -= Math.sign(R.lat) * smooth(SOFT, EDGE, wide) * (0.35 + R.v * 0.10) * dt; R.lat = clamp(R.lat, -EDGE, EDGE); R.s = clamp(R.s + R.D * Math.cos(R.ang) * R.v * dt, HOME, this.end);
    // It leans away from the wind. She goes to the other side, and further out the more she steers against it
    const lee = Math.sign(over * R.D) || 1; this.lee = damp(this.lee ?? lee, lee, 2, dt); R.heel = damp(R.heel, lee * (0.025 + R.gust * (0.20 - 0.11 * clamp(-x * lee))) * full + R.steer * -0.02, 3.4, dt); R.side = damp(R.side, clamp(lee * 0.05 + lee * R.gust * 0.08 + (x * -lee > 0 ? lee * 0.07 : 0), -0.17, 0.17), 5, dt); R.up = damp(R.up, 1, 5, dt); R.swing = damp(R.swing, lee * (loose ? 1.25 : along > 0 ? 0.92 : 0.40), 2.2, dt); this.flap = damp(this.flap || 0, loose || gap < 5 ? 1 : 0, 5, dt); this.#place(dt);
    this.body.localToWorld(p.pos.set(R.side, DECK + 0.002, -0.24 + 0.05 * R.gust)); p.yaw = this.yaw - R.ang * 0.4; p.pose = 'stand'; const g = p.model.group; g.rotation.order = 'YXZ'; g.rotation.x = R.pitch * 0.8; g.rotation.z = (R.roll + R.heel) * 0.55 + R.side * -0.5; this.tilted = true; p.speed = 0; this.aside = damp(this.aside || 0, -lee * 0.85, 1.6, dt); /* the view from the windward side, so that the sail does not hide the track */ this.view.look.set(P.x - Math.cos(this.yaw) * this.aside, damp(this.view.look.y || P.y, P.y + 1.02, 7, dt), P.z + Math.sin(this.yaw) * this.aside); p.happy = R.v > 9 ? 1 : p.happy;
    this.#bat(p, dt); this.#noise(dt, soft, hill); if (soft > 0.55 && !this.sand) { this.sand = 9; if ((this.sands = (this.sands || 0) + 1) < 3) G.hud.hint('The sand beside the track is soft, so stay in the middle', 4); } this.sand = Math.max(0, (this.sand || 0) - dt);
    if (left < 0.6 || (left < 5 && R.v < 0.4)) { this.#arrive(p); return false; } return true;
  }
  /** Sand that the gust drives across the track, so that she sees it before she is in it. */
  #blow(s, dt, e) {
    this.gale = (this.gale || 0) + dt * (e < 0 ? 230 : 190); const F = this.game.particles, H = this.level.heightAt; while (this.gale > 1) { this.gale--; const q = this.way.at(s + Math.random() * LONG), side = rnd(-5, 3.5), x = q.x - WIND.x * -side, z = q.z - WIND.z * -side, w = rnd(7, 11), c = this.level.dust || [0.72, 0.64, 0.5]; F.emit({ x, y: H(x, z) + rnd(0.04, 0.8) ** 1.4, z, vx: WIND.x * w, vy: rnd(0, 0.35), vz: WIND.z * w, drag: 0.5, life: rnd(0.6, 1.1), size: rnd(0.14, 0.38), grow: 0.6, r: c[0] * 1.3, gr: c[1] * 1.3, b: c[2] * 1.3, a: rnd(0.16, 0.34) }); if (Math.random() < 0.10) F.emit({ x, y: H(x, z) + rnd(0.05, 0.9), z, vx: WIND.x * w * 0.9, vy: rnd(-0.2, 0.9), vz: WIND.z * w * 0.9, g: -1.2, drag: 0.3, life: rnd(0.8, 1.3), size: rnd(0.035, 0.07), r: 0.20, gr: 0.15, b: 0.06, a: 0.95, shape: 1, spin: rnd(-14, 14) }); } /* sand, and dry leaves in it */
    if ((this.howl = (this.howl || 0) - dt) < 0) { this.howl = 0.45; const g = smooth(42, 0, Math.max(0, e)); this.game.audio.hiss({ f0: 380 + g * 260, f1: 460 + g * 420, t: 0.9, g: 0.05 + 0.10 * g, q: 0.8 }); }
  }
  /** Whoever stands on the track is asked to step aside, and until then the cart waits. Returns how much room there is ahead. */
  #clear(dt) {
    const F = this.level.town.folk, R = this.run, T = this.way, P = this.g.position; let gap = 99; const all = [...F.donkeys.list, ...(F.foals?.list || []), ...(F.cattle?.all || []), ...F.strays.list, ...F.chickens.hens]; for (const a of all) {
      const dx = a.pos.x - P.x, dz = a.pos.z - P.z; if (dx * dx + dz * dz > 3600 || a === this.cat.host) continue; const o = T.find(a.pos.x, a.pos.z, R.s), s = o.s, lat = o.lat, d = (s - R.s) * R.D, r = (a.r || 0.4) + 0.55; if (d < -2 || d > 58) continue; const near = Math.abs(lat - R.lat * smooth(30, 8, d)) < r + 0.35; if (near && d > 0) gap = Math.min(gap, d - (a.r || 0.4)); if (Math.abs(lat) > 2.5 || !a.zone || (a.aside || 0) > this.level.time) continue;
      const D = F.donkeys.folk; for (const l of [3.6, 4.6, -3.6, -4.6, 6]) { const m = T.at(clamp(s + R.D * 1.2, 1, T.len - 1)), k = l * (Math.sign(lat) || 1), x = m.x - m.tz * k, z = m.z + m.tx * k; if (!D.line(a.pos, x, z, a.r || 0.34)) continue; a.to = new V(x, 0, z); a.state = 'walk'; a.t = 9; a.bed = false; a.aside = this.level.time + 5; if (d < 30 && this.hush2 !== a) { this.hush2 = a; } break; }
    } if (gap < 9 && (this.bell = (this.bell || 0) - dt) < 0) { this.bell = 3; this.game.audio.meow(0.6); } return gap;
  }
  /** Her paw is quicker than the cart. */
  #bat(p, dt) {
    const R = this.run, G = this.game; let next = null, nd = 9; for (const q of this.cans) { const d = (q.s - R.s) * R.D; if (d < -1 || d > 9) continue; const by = Math.abs(q.lat - R.lat), can = q.high ? R.air > 0.06 && by < 0.75 : by < 0.66; if (!q.hit && d < nd && by < 1.0) { nd = d; next = q; } if (q.hit || d > 0.55 || d < -0.55 || !can) continue; q.hit = true; this.n++; p.model.startSwat(); this.#ring(q, 1, R.v); }
    if (next) p.gaze = tmp2.copy(next.at).setY(next.at.y - 0.2).clone();
  }
  #ring(q, k, v = 4) { const a = this.yaw - q.yaw; q.w += Math.cos(a) * (3 + v * 0.45) * k; q.u += rnd(-2, 2) * k; const A = this.game.audio, f = q.f * (q.high ? 1 : 1), g = 0.11 * k * smooth(40, 2, this.cat.pos.distanceTo(q.at)); if (g < 0.004) return; for (const [m, e, t] of [[1, 1, 0.55], [2.01, 0.35, 0.3], [2.76, 0.45, 0.22], [5.4, 0.18, 0.1]]) A.tone({ f: f * m, f1: f * m * 0.996, t, g: g * e, a: 0.002, wet: 1 }); A.hiss({ f0: 3200, f1: 1800, t: 0.03, g: g * 0.8, q: 1.2 }); }
  #noise(dt, soft, hill) {
    const R = this.run, A = this.game.audio, P = this.g.position; if (R.air > 0.05) return; if ((this.hum = (this.hum || 0) - dt) < 0 && R.v > 0.4) { this.hum = 0.13; const k = clamp(R.v / 11); A.hiss({ f0: 380 + R.v * 45 - soft * 160, f1: 330 + R.v * 40, t: 0.27, g: 0.035 + 0.05 * k + soft * 0.06, q: 0.7 }); if (Math.random() < 0.35) A.tone({ f: 150 + rnd(0, 60), f1: 120, t: 0.05, g: 0.035 * k, type: 'triangle' }); if (Math.random() < 0.10) A.tone({ f: rnd(900, 1300), f1: rnd(900, 1300), t: 0.09, g: 0.006 }); }
    if ((this.puff = (this.puff || 0) - dt * R.v) < 0) { this.puff = soft > 0.3 ? 0.8 : 1.6; for (const s of [-1, 1]) { this.body.localToWorld(tmp.set(s * TRACK, 0.03, REAR - 0.1)); this.game.particles.dust(tmp, soft > 0.3 ? 2 : 1, this.level.dust); } }
    if (this.flap > 0.3 && (this.slap = (this.slap || 0) - dt) < 0) { this.slap = rnd(0.1, 0.2); A.hiss({ f0: rnd(500, 900), f1: 300, t: 0.07, g: 0.07 * this.flap, q: 0.8 }); }
  }
  #arrive(p) {
    const G = this.game, R = this.run, out = R.D > 0, time = this.leg, all = this.cans.length; R.v = 0; R.ang = 0; R.steer = 0; this.phase = 'lie'; const top = this.g.position.clone().setY(this.g.position.y + 1.5), first = out ? !G.noted('sc_end') : !G.noted('sc_done') && this.whole;
    const B = keep(G), k = out ? 'cartOut' : 'cartBack', best = B[k]; let line = `${this.n} of ${all} cans`; if (this.whole) { const T = `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}`; line += best && time < best ? `, ${T}, your best time` : `, ${T}`; if (!best || time < best) { B[k] = time; G.save(); } } this.level.later(1.3, () => G.hud.banner(out ? 'The south end' : 'The power station', out ? 'The end of the track' : 'Back again', line, 4.5)); G.audio.gain(out ? 2 : 4); if (this.n > all * 0.85 && !G.noted('sc_all')) { G.note('sc_all'); this.earn(2, 'Hardly a can left out', top); }
    if (out && first) { G.note('sc_end'); this.earn(4, 'As far as the track goes', top); } if (!out && G.noted('sc_end') && !G.noted('sc_done')) { G.note('sc_done'); this.earn(G.noted('sc_mark') ? 5 : 3, 'Back where it was', top); this.level.later(5, () => G.hud.hint('The flag stays on the mast. Take the cart out again whenever you like', 6)); } p.happy = 2; this.#off(p, true);
  }
  #off(p, still) { const a = this.yaw + (this.run.D > 0 ? 1 : -1) * 1.45; p.vel.set(Math.sin(a) * 2.3 + (still ? 0 : Math.sin(this.yaw) * this.run.v * 0.3), 3.0, Math.cos(a) * 2.3 + (still ? 0 : Math.cos(this.yaw) * this.run.v * 0.3)); return false; }
  released(p) {
    p.gaze = null; p.hostSpeed = 0; if (this.tilted) { const g = p.model.group.rotation; g.x = g.z = 0; g.order = 'XYZ'; this.tilted = false; } this.rest = 0.6; if (this.phase === 'mark') { this.phase = 'lie'; return; } if (this.phase === 'turn') { const R = this.run; if (R.turn > HALF) R.D = -R.D; R.turn = 0; } this.phase = 'lie'; this.run.goal = 0; this.gone = 0; this.roll = this.run.v; if (this.roll < 0.3) this.#lie();
  }
  #paw(dt, p, t) {
    const B = this.board, G = this.game, A = G.audio, v = this.view; v.look.set(B.at.x, B.at.y + 0.12, B.at.z); v.yaw = B.yaw + Math.PI + 0.35; v.pitch = 0.16; v.dist = 2.5; const X = lerp(B.pot.x, B.stand.x, smooth(1.5, 2.2, t)), Z = lerp(B.pot.z, B.stand.z, smooth(1.5, 2.2, t)), u = smooth(0, 0.6, t), s = Math.sin(B.yaw), c = Math.cos(B.yaw), ox = X - s * 0.36 * (1 - smooth(1.5, 2.2, t)), oz = Z - c * 0.36 * (1 - smooth(1.5, 2.2, t)); p.pos.set(lerp(this.from.x, ox, u), 0, lerp(this.from.z, oz, u)); p.pos.y = this.level.heightAt(p.pos.x, p.pos.z); p.yaw = dampAngle(p.yaw, B.yaw, 9, dt); const go = t < 0.6 || (t > 1.5 && t < 2.2); p.pose = go ? 'walk' : 'stand'; p.hostSpeed = go ? 1.3 : 0; p.gaze = t < 1.5 ? B.pot : B.at;
    if (t > 0.9 && !this.dipped) { this.dipped = true; p.model.startSwat(); A.lap(); A.hiss({ f0: 700, f1: 400, t: 0.12, g: 0.06 }); } if (t > 2.5 && !this.done) { this.done = true; p.model.startSwat(); this.level.later(0.14, () => { A.stamp(true); this.print.visible = true; G.particles.sparkle(B.at, 12, [2.4, 1.9, 0.6], 0.3); }); }
    if (t > 3.3 && !this.flag.visible) { this.flag.visible = true; G.note('sc_mark'); this.earn(3, 'One paw among the hands', B.at.clone().setY(B.at.y + 0.5)); p.happy = 2; this.level.later(1.6, () => G.hud.hint('There is a flag on the cart now. Turn it round and sail it back', 6)); } return t < 4.6;
  }

  // ---- Every frame ----
  update(dt) {
    this.rest -= dt; const R = this.run, p = this.cat, G = this.game, d = this.far, on = p.host === this && this.phase !== 'mark'; this.#swing(dt); if (this.phase === 'lie' && this.roll > 0) { /* she has jumped off, and it rolls to a stop */ this.roll = Math.max(0, this.roll - 10 * dt); R.v = this.roll; R.s = clamp(R.s + R.D * this.roll * dt, HOME, this.end); R.ang = damp(R.ang, 0, 4, dt); R.lat = damp(R.lat, clamp(R.lat, -0.9, 0.9), 2, dt); this.#place(dt); if (!this.roll) { R.v = 0; this.#lie(); } }
    if (!on) { R.up = damp(R.up, 0.09, 3, dt); R.heel = damp(R.heel, 0, 4, dt); R.gust = damp(R.gust, 0, 3, dt); this.flap = damp(this.flap || 0, 0.35, 3, dt); if (Math.abs(this.body.rotation.z - R.heel) > 1e-4) { this.body.rotation.z = R.heel; this.body.position.y = Math.abs(Math.sin(R.heel)) * TRACK * 0.92; } }
    this.g.visible = d < 420; if (d > 420) { this.#fetch(dt, d); return; } if (!on) this.#fetch(dt, d); if (G.state === 'play' && !p.host && !G.noted('sc_on')) this.greetSail(d); if (d < 170) this.#cloth(dt);
    // The wheels turn, and the back of it dips when it comes down
    for (const w of this.wheels) w.rotation.x += (R.v * dt) / w.userData.r; this.axle.rotation.y = damp(this.axle.rotation.y, -(R.steer || 0) * 0.34, 9, dt); this.dipT = Math.max(0, (this.dipT || 0) - dt); if (this.dipT > 0 && on) this.view.look.y -= Math.sin((this.dipT / 0.22) * Math.PI) * 0.05;
  }
  greetSail(d) { if (!this.greeted && d < 13) { this.greeted = true; this.game.hud.hint('The children of the school have built this one', 5); } }
  /** Left standing out there, it is back where it belongs as soon as she is far away and does not look. */
  #fetch(dt, d) { const R = this.run, s = this.away ? this.end : HOME; if (d < 160 || Math.abs(R.s - s) < 3 || (this.gone = (this.gone || 0) + dt) < 6 || !this.unseen(this.g.position) || this.cat.host === this) return; R.s = s; R.D = this.away ? 1 : 1; R.lat = 0; R.ang = R.v = 0; this.#lie(); }
  /** The boom, the belly of the sail, its ropes and the flag. */
  #cloth(dt) {
    const R = this.run, T = this.level.time, h = R.up, f = this.flap || 0, on = this.phase === 'sail', full = on ? 1 - f * 0.7 : 0.25; if (!on) { const D = R.D, q = this.way.at(R.s), lee = Math.sign((-q.tz * WIND.x + q.tx * WIND.z) * D) || 1; R.swing = damp(R.swing, lee * 0.5 + 0.06 * Math.sin(T * 0.8), 1.5, dt); } this.boom.rotation.y = R.swing + f * 0.06 * Math.sin(T * 11);
    const A = this.sail.geometry.attributes.position, o = this.own, side = -Math.sign(R.swing || 1); for (let i = 0; i < A.count; i++) { const y = o[i * 3 + 1] / LUFF, z = -o[i * 3 + 2] / FOOT, w = Math.max(1 - y, 1e-3), v = z / w, b = 4 * v * (1 - v) * (1 - 0.30 * v), fold = 1 - h, wave = Math.sin(T * 13 - v * 9 + y * 6) * f * v * w * 0.05 + Math.sin(T * 5.2 - z * 7 + y * 9) * 0.006 * v; A.setX(i, side * (0.17 * full + 0.03 * R.gust * full) * b * Math.sqrt(w) * smooth(0.2, 0.9, h) + wave + fold * 0.062 * Math.sin(y * 41 + v * 3.1) * (0.5 + 0.5 * noise2(v * 4, y * 9))); A.setY(i, o[i * 3 + 1] * h + 0.010 * fold * Math.sin(v * 23 + y * 31)); A.setZ(i, o[i * 3 + 2] * (1 - fold * 0.05) + fold * 0.045 * Math.sin(y * 37 + 1)); } A.needsUpdate = true; this.sail.geometry.computeVertexNormals();
    // From the boom to the deck, and up the mast to the head of the sail
    const s = Math.sin(this.boom.rotation.y), c = Math.cos(this.boom.rotation.y), tie = (m, a, b) => { tmp.subVectors(b, a); const l = tmp.length(); m.position.copy(a).addScaledVector(tmp, 0.5); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(UP, tmp.divideScalar(l)); }; tie(this.lines[0], PA.set(-s * FOOT, DECK + BOOM, MAST - c * FOOT), PB.set(0, DECK + 0.02, -0.52)); tie(this.lines[1], PA.set(0, DECK + 2.02, MAST - 0.028), PB.set(0, DECK + BOOM + 0.02 + LUFF * h, MAST - 0.028));
    if (this.flag.visible) { const F = this.flag, a = F.geometry.attributes.position, L = (this.flagX ||= a.array.slice()); F.rotation.y = Math.atan2(-WIND.z, WIND.x) - this.yaw; for (let i = 0; i < a.count; i++) { const u = L[i * 3] / 0.34; a.setZ(i, 0.036 * Math.sin(T * 12 - u * 8) * u); a.setY(i, L[i * 3 + 1] - 0.05 * u * u); } a.needsUpdate = true; F.geometry.computeVertexNormals(); }
  }
  /** The cans swing, a little in the wind and a lot after her paw. */
  #swing(dt) {
    const p = this.cat, T = this.level.time; for (const q of this.cans) { const x = p.pos.x - q.at.x, z = p.pos.z - q.at.z, d = x * x + z * z; if (d > 8100) continue; const h = Math.min(dt, 0.05); q.w += (-46 * Math.sin(q.a) - 0.9 * q.w + 1.3 * Math.sin(T * 1.3 + q.s) * smooth(0.4, 0.8, noise2(T * 0.4, q.s))) * h; q.a += q.w * h; q.u += (-46 * q.b - 0.9 * q.u) * h; q.b += q.u * h; if (Math.abs(q.a) > 1.9) { q.a = Math.sign(q.a) * 1.9; q.w *= -0.3; } q.g.rotation.set(-q.a, q.yaw, q.b, 'YXZ'); q.hush -= dt; /* on foot she can reach the low ones as well */ if (!p.host && p.swatT > 0 && q.hush < 0 && d < 1.2 && !q.high) { q.hush = 0.5; this.#ring(q, 0.7); } }
  }
}
const UP = new V(0, 1, 0), PA = new V(), PB = new V();
