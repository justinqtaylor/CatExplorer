import * as THREE from 'three';
import { clamp, dampAngle, rng, smooth } from '../../../core/util.js';
import { site } from '../sites.js';
import { TownKit, boxGeo } from '../town/parts.js';
import { Spot, V, piece, plain, rnd, shed } from './base.js';

// The domino table in Balfour Town, in the shade beside the road. Somebody has stood the whole set on end, in a long row. One of the twenty-eight is missing, the double six, and there the row stops. It is inside the drum, see band.js.

const N = 28, W = 0.029, H = 0.058, T = 0.0125, TOP = 0.62, GONE = 18, HALF = Math.PI / 2;
/** Everything from the double blank to the double six. The double six has the place in the row where it stops without it. */
const SET = (() => { const l = []; for (let a = 0; a < 7; a++) for (let b = a; b < 7; b++) l.push([a, b]); const R = rng(9); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } const k = l.findIndex(([a, b]) => a === 6 && b === 6); [l[k], l[GONE]] = [l[GONE], l[k]]; return l; })();
const PIPS = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]];
const BONE = [0.80, 0.755, 0.655], INK = [0.02, 0.018, 0.016], BRASS = [0.5, 0.36, 0.14];
/** One tile, standing on its short edge, its feet at 0 and its face toward -z. Corners rounded a little. */
export function domino([a, b]) {
  const P = [], C = [], s = new THREE.Shape(), r = 0.0022, w = W / 2, h = H; s.moveTo(-w + r, 0); s.lineTo(w - r, 0); s.quadraticCurveTo(w, 0, w, r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, r); s.quadraticCurveTo(-w, 0, -w + r, 0);
  const put = (g, c) => { const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); C.push(...c); } }; put(new THREE.ExtrudeGeometry(s, { depth: T - 0.0024, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0009, bevelSegments: 2, curveSegments: 4 }).translate(0, 0, -T / 2 + 0.0012), BONE);
  const face = -T / 2 - 0.0002, dot = (x, y, q, c) => put(new THREE.CircleGeometry(q, 10).rotateY(Math.PI).translate(x, y, face), c); for (const [n, y] of [[a, h * 0.74], [b, h * 0.26]]) for (const [x, z] of PIPS[n]) dot(x * W * 0.27, y + z * W * 0.27, 0.0028, INK); put(new THREE.PlaneGeometry(W * 0.8, 0.0009).rotateY(Math.PI).translate(0, h / 2, face), INK); dot(0, h / 2, 0.0019, BRASS);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}

/** The table, with a bench on two sides and a roof of old iron on four posts. */
export class Dominoes extends Spot {
  exit = 'Stop';
  constructor(level) {
    const S = site('dominoes'); super(level, 'evening', S.x, S.z); const y = this.at.y, k = (this.k = new TownKit(level.physics, { x: S.x, y, z: S.z, yaw: S.yaw })), { c, wood } = level.town.mats, Q = rng(77), blue = wood(0x4f86a0, 0.42);
    // Table: boards that have been painted often, and are dark in the middle from all those hands
    const A = 0.52; for (let i = 0; i < 6; i++) k.add(blue, boxGeo(2 * A, 0.026, (2 * A) / 6 - 0.004, 1, true), 0, TOP - 0.013, -A + ((i + 0.5) * 2 * A) / 6); for (const s of [-1, 1]) { k.box(blue, 0.03, 0.09, 0.9, s * 0.43, TOP - 0.116, 0, { solid: false }); k.box(blue, 0.86, 0.09, 0.03, 0, TOP - 0.116, s * 0.43, { solid: false }); for (const t of [-1, 1]) k.box(blue, 0.065, TOP - 0.026, 0.065, s * 0.42, 0, t * 0.42, { solid: false }); } this.top = k.solid(2 * A, 2 * A, 0, 0, TOP, TOP - 0.12, 0, 'nocam');
    for (const [x, z, r, col] of [[0, 1.02, 0.03, c.weathered], [0.06, -1.05, -0.04, c.teal]]) { const cs = Math.cos(r), sn = Math.sin(r); for (const o of [-0.075, 0.075]) k.add(col, boxGeo(1.25, 0.032, 0.14, 1, true), x + sn * o, 0.384, z + cs * o, 0, r); for (const s of [-1, 1]) { k.box(col, 0.035, 0.37, 0.24, x + cs * s * 0.5, 0, z - sn * s * 0.5, { solid: false, ry: r }); } k.solid(1.25, 0.31, x, z, 0.4, 0.3, r, 'nocam'); }
    for (const [x, z, r] of [[1.05, 0.05, 0.4], [-1.08, -0.1, 0.9]]) { k.add(c.brown, new THREE.CylinderGeometry(0.16, 0.17, 0.4, 18), x, 0.2, z, 0, r); k.add(c.weathered, new THREE.CylinderGeometry(0.165, 0.165, 0.02, 18), x, 0.405, z); for (const v of [0.07, 0.33]) k.add(c.rust, new THREE.CylinderGeometry(0.172, 0.173, 0.022, 20, 1, true), x, v, z); k.cylinder(x, z, 0.17, 0.415, -0.1, 'nocam'); }
    const { px, pz } = shed(k, level.town.mats, Q, { px: 1.75, pz: 1.6, h0: 2.28, h1: 1.98 });
    // A board on one post with nails in it, for the score, and a tin mug that was forgotten
    k.box(wood(0x2b3a34, 0.25), 0.5, 0.34, 0.02, -px + 0.31, 1.22, pz - 0.04, { solid: false }); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) if (i + j * 4 !== 7) for (let q = 0; q < 5; q++) k.beam(level.town.mats.paint(0xe9e6da, 0.95), q < 4 ? [-px + 0.115 + i * 0.105 + q * 0.016, 1.42 - j * 0.14, pz - 0.0525] : [-px + 0.103 + i * 0.105, 1.44 - j * 0.14, pz - 0.0525], q < 4 ? [-px + 0.117 + i * 0.105 + q * 0.016, 1.5 - j * 0.14, pz - 0.0525] : [-px + 0.172 + i * 0.105, 1.485 - j * 0.14, pz - 0.0525], 0.005, 0.002);
    k.add(level.town.mats.paint(0x2e5b86, 0.35), new THREE.LatheGeometry([[0, 0], [0.036, 0], [0.038, 0.006], [0.039, 0.07], [0.0375, 0.07], [0.036, 0.008], [0, 0.007]].map((q) => new THREE.Vector2(...q)), 20), 0.41, TOP, -0.4); k.add(level.town.mats.paint(0x2e5b86, 0.35), new THREE.TorusGeometry(0.02, 0.0035, 6, 14, Math.PI), 0.449, TOP + 0.036, -0.4, 0, 0, -HALF); k.finish(level.scene); level.fade(k.group, 0, 170);
    // The row: twice across the table and back, an S laid down
    const c3 = new THREE.CatmullRomCurve3([[-0.36, 0.36], [0.05, 0.37], [0.34, 0.27], [0.29, 0.06], [0, 0.015], [-0.31, -0.05], [-0.33, -0.26], [-0.05, -0.36], [0.3, -0.34]].map(([x, z]) => new V(x, 0, z))); c3.arcLengthDivisions = 400; this.gap = c3.getLength() / (N - 1);
    this.tiles = SET.map((f, i) => { const u = i / (N - 1), p = c3.getPointAt(u), d = c3.getTangentAt(Math.min(0.999, Math.max(0.001, u))), g = domino(f); return { P: g.attributes.position.array, M: g.attributes.normal.array, C: g.attributes.color.array, x: p.x, z: p.z, yaw: Math.atan2(d.x, d.z) + Q.range(-0.05, 0.05), a: 0, w: 0, dir: 0, state: 0 }; });
    const n = this.tiles.reduce((q, o) => q + o.P.length / 3, 0), g = (this.geo = new THREE.BufferGeometry()); this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.nor = new THREE.BufferAttribute(new Float32Array(n * 3), 3); g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); const col = new Float32Array(n * 3); let o = 0; for (const t of this.tiles) { t.o = o; col.set(t.C, o * 3); o += t.P.length / 3; } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); this.mesh = piece(g, plain(0xffffff, 0.32, { vertexColors: true, envMap: level.env, envMapIntensity: 0.45 }), k.group, 0, TOP, 0); g.boundingSphere = new THREE.Sphere(new V(0, 0, 0), 0.9); level.fade(this.mesh, 0, 40);
    this.run = null; this.front = k.world(-0.36, TOP + 0.05, 0.36); this.sit = k.world(-0.34, 0.4, 0.98); this.spot = k.world(this.tiles[GONE].x, TOP + 0.03, this.tiles[GONE].z); this.marks = [{ pos: k.world(0, TOP + 0.1, 0), label: 'Dominoes' }]; this.#stand();
  }
  /** The double six has been put back into its place. */
  get whole() { return this.game.noted('row'); }
  #stand() { for (const [i, t] of this.tiles.entries()) { t.a = t.w = 0; t.dir = 0; t.state = i === GONE && !this.whole ? -1 : 0; this.#write(t); } this.run = null; this.fallen = 0; this.over = false; }
  /** One tile into the big list: turned round its foot by a, forward or back. */
  #write(t) {
    const cy = Math.cos(t.yaw), sy = Math.sin(t.yaw), a = Math.abs(t.a), f = t.a < 0 ? -1 : 1, ca = Math.cos(a), sa = Math.sin(a) * f, e = (f * T) / 2, P = this.pos.array, M = this.nor.array, off = t.state === -1; for (let i = 0, j = t.o * 3; i < t.P.length; i += 3, j += 3) { const x = t.P[i], y = t.P[i + 1], z = t.P[i + 2] - e, Y = y * ca - z * sa, Z = y * sa + z * ca + e, nx = t.M[i], ny = t.M[i + 1], nz = t.M[i + 2], NY = ny * ca - nz * sa, NZ = ny * sa + nz * ca; P[j] = off ? 0 : t.x + x * cy + Z * sy; P[j + 1] = off ? -0.05 : Y + 0.0009; P[j + 2] = off ? 0 : t.z - x * sy + Z * cy; M[j] = nx * cy + NZ * sy; M[j + 1] = NY; M[j + 2] = -nx * sy + NZ * cy; } this.pos.needsUpdate = this.nor.needsUpdate = true;
  }
  markers() { return this.marks; }
  target(p) {
    if (this.rest > 0 || this.run || this.over || !p.grounded || p.pos.y > this.at.y + 1.2 || p.pos.distanceTo(this.spot) > 2.3) return null; const has = this.game.pockets.has('six');
    if (!this.whole && has) return { pos: this.spot, label: 'Put the double six in the row', range: 2.3, weight: -0.5, act: () => this.#sit(p, true) }; return { pos: this.front, label: 'Bat the first one', range: 2.6, act: () => this.#sit(p) };
  }
  #sit(p, put) { this.from = p.pos.clone(); this.t = 0; this.put = put; this.done = false; this.stop = 0; p.attach(this); if (p.pos.distanceTo(this.sit) > 0.5) this.game.audio.jump(); const y = this.k.yaw; this.view = { yaw: y + Math.PI + 0.42, pitch: 0.6, dist: 1.6, look: this.k.world(0, TOP + 0.05, 0.12) }; }
  control(dt, p, input, mv) {
    const t = (this.t += dt), u = smooth(0, 0.42, t), G = this.game, mid = this.k.world(-0.12, TOP, 0.1); p.pos.lerpVectors(this.from, this.sit, u); p.pos.y += Math.sin(u * Math.PI) * 0.2; p.yaw = dampAngle(p.yaw, Math.atan2(mid.x - this.sit.x, mid.z - this.sit.z), 10, dt); p.pose = u < 1 ? 'rise' : 'stand'; p.hostSpeed = 0; p.gaze = this.run ? this.eye || this.front : this.front;
    if (t > 0.75 && !this.done) { this.done = true; p.swat(); if (this.put) { G.note('row'); G.lose('six'); const q = this.tiles[GONE]; q.state = 0; this.#write(q); G.audio.tone({ f: 1500, f1: 1300, t: 0.05, g: 0.12, type: 'triangle' }); G.particles.sparkle(this.spot, 12); this.earn(3, 'Twenty-eight again', this.spot); this.put = false; this.again = t + 1.1; } else this.#push(0, 1, 2.2); }
    if (this.again && t > this.again) { this.again = 0; p.swat(); this.#push(0, 1, 2.2); } if (this.stop && t > this.stop) return false; return !(t > 0.9 && (input.hit('jump') || input.hit('act') || mv.mag > 0.5) && !this.again);
  }
  released(p) { this.rest = 0.6; p.gaze = null; this.eye = null; this.again = 0; }
  /** Tile i gets a push: forward (1) or back (-1) along the row. */
  #push(i, dir, w) { const t = this.tiles[i]; if (!t || t.state) return; t.state = 1; t.dir = dir; t.w = w; this.run ||= { full: false, n: 0, t: 0 }; if (i === 0 && dir === 1 && !this.fallen) this.run.full = true; }
  #fall(dt) {
    const R = this.run, G = this.game, A = G.audio, near = smooth(16, 2, this.far); R.t += dt; let busy = false; const n = Math.max(1, Math.ceil(dt / 0.006)), h = dt / n;
    for (let k = 0; k < n; k++) for (const [i, t] of this.tiles.entries()) {
      if (t.state !== 1) continue; busy = true; const o = this.tiles[i + t.dir], open = !o || o.state === -1; t.w += (120 * Math.sin(Math.max(0.05, Math.abs(t.a))) + 6) * h; let a = Math.abs(t.a) + t.w * h; const touch = Math.asin(clamp((this.gap - T) / H));
      if (o && o.state === 0 && a > touch) { this.#push(i + t.dir, t.dir, Math.max(1.6, t.w * 0.62)); t.w *= 0.5; } const end = open ? HALF : o.state === 0 ? HALF : Math.min(HALF, touch + Math.max(0, Math.abs(o.a)) * 0.82, HALF - Math.asin(clamp(T / this.gap)) * 0.86); if (a > end) { a = Math.max(Math.abs(t.a), end); t.w = Math.min(t.w, 1.2); if (open || (o.state === 2 && a >= end - 1e-3)) { t.state = 2; } } t.a = a * t.dir;
      if (!t.said && a > touch * 0.9) { t.said = true; this.fallen++; R.n++; R.last = i; this.eye = this.k.world(t.x, TOP + 0.03, t.z, (this.eyeV ||= new V())); if (near > 0.02) A.tone({ f: 2150 + rnd(-160, 160), f1: 1500, t: 0.035, g: 0.085 * near, type: 'triangle' }); }
    }
    for (const t of this.tiles) if (t.state > 0) this.#write(t); if (busy) return; for (const t of this.tiles) t.said = false; this.run = null; this.over = true; const all = this.fallen === N, p = this.cat, at = this.k.world(0, TOP + 0.15, 0), on = p.host === this; if (on) this.stop = this.t + (all ? 1.4 : 1);
    if (R.full && all) { if (near > 0.02) A.tone({ f: 900, f1: 500, t: 0.09, g: 0.2, type: 'triangle' }); this.earn(5, 'All twenty-eight', at); G.particles.sparkle(at, 26); G.award('dominoes'); p.happy = 4; return; }
    if (!this.whole && R.full) { this.earn(2, 'Eighteen, and then a gap', at); if (!G.pockets.has('six')) this.level.later(0.9, () => G.hud.hint('It stops at a gap. One of the twenty-eight is missing: the double six', 7)); } else if (R.n > 3 && !R.full) this.earn(1, 'Not from the end, but still', at);
  }
  update(dt) {
    this.rest -= dt; const d = this.far; if (d > 60) { if (this.over) for (const t of this.tiles) t.said = false; if (this.over || this.run) this.#stand(); return; } if (this.run) this.#fall(dt); const p = this.cat, G = this.game; this.greet(8, 'Somebody has put up a long row of dominoes');
    // In the evening somebody stands them up again: when she is not looking
    if (this.over && !this.run && d > 14 && this.unseen(this.at, 14)) this.#stand();
    // A cat on the table is a small earthquake
    if (!p.host && p.grounded && p.surface === this.top && !this.over && !this.run) { let best = -1, bd = 0.2; this.tiles.forEach((t, i) => { const q = this.k.world(t.x, 0, t.z), l = Math.hypot(q.x - p.pos.x, q.z - p.pos.z); if (t.state === 0 && l < bd) { bd = l; best = i; } }); if (best >= 0) { const t = this.tiles[best]; this.#push(best, 1, 3); if (this.run) this.run.full = false; this.#push(best - 1, -1, 3); G.audio.tone({ f: 1700, f1: 1200, t: 0.04, g: 0.1, type: 'triangle' }); if (!this.oops) { this.oops = true; G.hud.hint('They fall both ways from the middle', 3.5); } } }
  }
}
