import * as THREE from 'three';
import { clamp, dampAngle, lerp, noise2, rng, smooth, TAU } from '../../../core/util.js';
import { site } from '../sites.js';
import { sandMaterial } from '../ground.js';
import { spray } from '../toys.js';
import { TownKit } from '../town/parts.js';
import { Quest } from './quest.js';

// Whale House Bay: what the whalers left lies on its back under the sand, thirteen metres of it. The tips of a few ribs show. Six heaps of sand have to go.

const V = THREE.Vector3, tmp = new V(), rnd = (a, b) => a + (b - a) * Math.random();
/** The heaps: along the whale (its head is at -x), to the side, how wide, how high. */
const HEAPS = [[-4.8, 0.1, 2.5, 0.80], [-2.7, -0.15, 2.3, 0.98], [-0.6, 0.25, 2.3, 1.12], [1.5, -0.2, 2.1, 0.98], [3.6, 0.2, 1.9, 0.62], [5.6, -0.1, 1.7, 0.46]], DIG = 2.1;

/** A bone along a curve: r(t) is its half width, flat how much thinner it is the other way. The ends are thicker, as ends of bones are. */
function bone(pts, r, { flat = 0.7, seg = 22, round = 9, seed = 1, up = new V(0, 1, 0) } = {}) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new V(...p))), P = [], U = [], I = [], t = new V(), a = new V(), b = new V(), q = new V(); const us = [], len = c.getLength(), e0 = r(0) * 0.85 / len, e1 = r(1) * 0.85 / len; for (let i = 0; i < 4; i++) us.push([e0 * (1 - Math.cos(i * 0.52)), Math.sin(i * 0.52)]); for (let i = 1; i < seg; i++) { const u = i / seg; if (u > e0 * 1.3 && u < 1 - e1 * 1.3) us.push([u, 1]); } for (let i = 3; i >= 0; i--) us.push([1 - e1 * (1 - Math.cos(i * 0.52)), Math.sin(i * 0.52)]);   // the ends are round
  for (const [u, cap] of us) { c.getPointAt(u, q); c.getTangentAt(u, t); a.crossVectors(up, t).normalize(); b.crossVectors(t, a); const R = r(u) * cap; for (let j = 0; j <= round; j++) { const w = (j / round) * TAU, n = 1 + 0.16 * (noise2(u * 14 + seed * 3.1, (j % round) * 0.9 + seed) - 0.5); P.push(q.x + (a.x * Math.cos(w) + b.x * Math.sin(w) * flat) * R * n, q.y + (a.y * Math.cos(w) + b.y * Math.sin(w) * flat) * R * n, q.z + (a.z * Math.cos(w) + b.z * Math.sin(w) * flat) * R * n); U.push(u, j / round); } }
  for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < round; j++) { const k = i * (round + 1) + j, l = k + round + 1; I.push(k, l, k + 1, k + 1, l, l + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/** The skeleton of a humpback, on its back. */
function skeleton(k, mats) {
  const { paint } = mats, R = rng(21), tone = [paint(0xcdc3ae, 0.92), paint(0xbdb39d, 0.95), paint(0xd8cfbc, 0.9), paint(0xaaa28c, 0.95)], pick = () => tone[(R() * 4) | 0], add = (g) => k.add(pick(), g);
  // Backbone, from the neck to the tail: a drum, and a spike to each side
  for (let i = 0; i < 38; i++) { const u = i / 37, x = -2.55 + 9.6 * u ** 1.04, r = lerp(0.165, 0.05, u ** 1.5) * (u < 0.06 ? 0.8 : 1), l = lerp(0.135, 0.09, u), z = Math.sin(u * 2.7) * 0.16, y = 0.035 + r * 0.35 + (R() - 0.5) * 0.025, g = new THREE.CylinderGeometry(r, r * 0.97, l, 16, 3); { const p = g.attributes.position; for (let q = 0; q < p.count; q++) { const v = Math.abs(p.getY(q)) / (l / 2), f = lerp(0.84, 1, v * v); p.setX(q, p.getX(q) * f); p.setZ(q, p.getZ(q) * f); } g.computeVertexNormals(); } k.add(pick(), g, x, y, z, (R() - 0.5) * 0.1, (R() - 0.5) * 0.16, Math.PI / 2 + (R() - 0.5) * 0.08);
    const s = lerp(0.52, 0.05, u ** 1.2); if (s > 0.13) for (const o of [-1, 1]) add(bone([[x, y, z + o * r * 0.7], [x + 0.03, y + 0.02, z + o * (r + s * 0.5)], [x + 0.07, y - 0.03, z + o * (r + s)]], (t) => lerp(0.045, 0.062, t) * (0.5 + s), { flat: 0.34, seg: 8, seed: i + o })); }
  // Ribs: out to the sides, up, and in again at the tips. Two have broken off
  for (let i = 0; i < 13; i++) for (const o of [-1, 1]) { const u = i / 12, x = -2.15 + i * 0.315, h = 1.28 * (0.72 + 0.34 * Math.sin((u * 0.8 + 0.16) * Math.PI)) * (1 + (R() - 0.5) * 0.07), w = 0.98 * (0.62 + 0.44 * Math.sin((u * 0.75 + 0.2) * Math.PI)), back = 0.16 + u * 0.42, z0 = Math.sin((x + 2.55) / 9.6 * 2.7) * 0.16, j = () => (R() - 0.5) * 0.07, cut = (i === 4 && o > 0) || (i === 9 && o < 0) ? 0.52 : 1, all = [[x, 0.10, z0 + o * 0.13], [x + back * 0.2, 0.13 + j(), z0 + o * w * 0.62], [x + back * 0.45 + j(), h * 0.40, z0 + o * w], [x + back * 0.8 + j(), h * 0.78, z0 + o * (w * 0.93 + j())], [x + back + j(), h, z0 + o * (w * 0.66 + j())]]; add(bone(cut < 1 ? all.slice(0, 3) : all, (t) => lerp(0.052, 0.030, t) * (1 + 0.3 * smooth(0.12, 0, t)), { flat: 0.62, seg: 26, seed: i * 2 + o, up: new V(1, 0, 0) })); }
  // One rib tip lies in the sand
  add(bone([[-0.5, 0.05, 1.62], [0.0, 0.08, 1.75], [0.42, 0.05, 1.70]], (t) => lerp(0.045, 0.030, t), { flat: 0.6, seed: 77 }));
  // Head: the wide back of the skull, the long flat upper jaw on the sand, and on both sides of it the great bows of the lower jaw
  { const g = new THREE.SphereGeometry(1, 40, 28), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + 0.16 * (noise2(x * 2.3 + 5, z * 2.3 + y * 2) - 0.5), hollow = 1 - 0.22 * Math.exp(-((z * z) / 0.05 + ((x - 0.1) ** 2) / 0.25)) * smooth(0, 1, y); p.setXYZ(i, x * 0.58 * n, y * 0.36 * n * hollow, z * 0.86 * n * (1 - 0.35 * smooth(0, 1, x)) * (1 - 0.2 * smooth(0.2, 1, -x))); } g.computeVertexNormals(); k.add(tone[0], g, -3.12, 0.16, 0.02); }
  for (const o of [-1, 1]) { add(bone([[-3.2, 0.16, o * 0.70], [-3.55, 0.20, o * 0.80], [-3.75, 0.17, o * 0.62]], (t) => 0.13 - t * 0.04, { flat: 0.7, seed: 5 + o })); add(bone([[-3.35, 0.16, o * 0.24], [-4.3, 0.15, o * 0.30], [-5.35, 0.12, o * 0.17], [-6.15, 0.08, o * 0.05]], (t) => lerp(0.24, 0.045, t ** 0.8), { flat: 0.36, seg: 34, round: 12, seed: 9 + o })); add(bone([[-3.02, 0.24, o * 1.02], [-3.7, 0.34, o * 1.26], [-4.7, 0.30, o * 1.12], [-5.65, 0.19, o * 0.66], [-6.35, 0.10, o * 0.16]], (t) => lerp(0.145, 0.085, t) * (1 + 0.45 * smooth(0.08, 0, t)), { flat: 0.72, seg: 44, round: 14, seed: 13 + o })); }
  // Shoulder blade and the long bones of a flipper, five metres in life
  { const s = new THREE.Shape([[0, 0], [0.18, -0.08], [0.72, 0.18], [0.80, 0.52], [0.48, 0.74], [0.10, 0.70], [-0.10, 0.36]].map((q) => new THREE.Vector2(...q))), g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.015, bevelSegments: 2 }); k.add(tone[1], g, -2.35, 0.10, 1.15, -Math.PI / 2 + 0.12, 0, 0.5); }
  let x = -1.75, z = 1.32; const arm = (l, a, r, dz = 0) => { const X = x + Math.cos(a) * l, Z = z + dz + Math.sin(a) * l; add(bone([[x, 0.06, z + dz], [(x + X) / 2, 0.075, (z + dz + Z) / 2 + 0.01], [X, 0.05, Z]], (t) => r * (0.78 + 0.5 * Math.abs(t - 0.5) * 2), { flat: 0.6, seg: 12, seed: l * 9 + dz })); return [X, Z]; }; let [X, Z] = arm(0.42, 0.95, 0.10); x = X; z = Z; arm(0.62, 0.82, 0.062, -0.06); [X, Z] = arm(0.60, 0.88, 0.05, 0.08); x = X; z = Z - 0.03; for (let f = 0; f < 4; f++) { let px = x + 0.02 + f * 0.05, pz = z + 0.04 - f * 0.055; const a = 0.98 - f * 0.17, n = [5, 6, 5, 3][f]; for (let i = 0; i < n; i++) { const l = 0.20 - i * 0.022, nx = px + Math.cos(a - i * 0.03) * l, nz = pz + Math.sin(a - i * 0.03) * l; add(bone([[px, 0.045, pz], [(px + nx) / 2, 0.05, (pz + nz) / 2], [nx - 0.012, 0.043, nz - 0.012]], (t) => (0.032 - i * 0.003) * (0.8 + 0.45 * Math.abs(t - 0.5) * 2), { flat: 0.65, seg: 7, round: 7, seed: f * 9 + i })); px = nx + 0.015; pz = nz + 0.015; } }
}

export class Bones extends Quest {
  exit = 'Stop';
  constructor(level) {
    super(level, 'bones'); const S = site('bones'), y = level.heightAt(S.x, S.z) - 0.03, k = (this.kit = new TownKit(level.physics, { x: S.x, y, z: S.z, yaw: S.yaw })); skeleton(k, level.town.mats); k.finish(level.scene); level.fade(k.group, 0, 320); this.bones = k.group; this.y = y;
    const done = this.done; this.shut = done ? [] : null; this.list = done ? [] : HEAPS.map(([a, b, r, h], i) => this.#heap(a, b, r, h, i)); if (done) this.#solid();
  }
  /** Sand over a part of it. It lies on the ground as the ground is, and she can walk over it. */
  #heap(a, b, r, h, i) {
    const L = this.level, H = L.heightAt, at = this.kit.world(a, 0, b), N = 48, M = 14, P = [], I = []; for (let j = 0; j <= M; j++) for (let q = 0; q < N; q++) { const w = (q / N) * TAU, e = noise2(Math.cos(w) * 1.4 + i * 3, Math.sin(w) * 1.4 + 5), d = (j / M) * r * (1.02 + 0.26 * (e - 0.5)), x = at.x + Math.cos(w) * d, z = at.z + Math.sin(w) * d, t = j / M; P.push(x - at.x, H(x, z) - at.y + h * (1 - t * t) ** 1.6 * (0.9 + 0.22 * (noise2(x * 1.7, z * 1.7) - 0.5)) - 0.03 * t, z - at.z); if (j < M) { const u = j * N + q, v = j * N + ((q + 1) % N); I.push(u, v, u + N, v, v + N, u + N); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, (this.sand ||= sandMaterial(true))); m.position.copy(at); m.castShadow = m.receiveShadow = true; L.scene.add(m); L.fade(m, 0, 320); const box = L.physics.loose(() => L.physics.addMound({ x: at.x, z: at.z, r: r * 0.96, h: h * 0.94, y: at.y, tag: 'nocam' })); return { m, at, r, h, box, pos: at.clone().setY(at.y + h * 0.7) };
  }
  /** What can be stood on and bumped into once the sand has gone. */
  #solid() { const k = this.kit; k.solid(1.1, 1.5, -3.1, 0, 0.46, -0.5, 0, 'nocam'); k.solid(2.3, 0.62, -4.7, 0, 0.26, -0.5, 0, 'nocam'); for (const o of [-1, 1]) { k.solid(1.2, 0.24, -3.6, o * 1.18, 0.44, -0.5, 0, 'nocam'); k.solid(1.5, 0.24, -5.0, o * 0.98, 0.38, -0.5, o * 0.42, 'nocam'); for (let i = 0; i < 13; i += 1) k.solid(0.10, 0.16, -2.15 + i * 0.315 + 0.2, o * 0.92, 0.95, -0.5, 0, 'nocam'); } }
  markers() { return this.list.map((q) => ({ pos: q.pos, label: 'A heap of sand' })); }
  target(p) { if (this.done || this.dig) return null; let best = null, bd = 0.7; for (const q of this.list) { const d = Math.hypot(p.pos.x - q.at.x, p.pos.z - q.at.z) - q.r; if (d < bd) { bd = d; best = q; } } return best && p.grounded ? { pos: best.pos, label: 'Dig the sand away', range: best.r + 1, act: () => this.#start(best, p) } : null; }
  #start(q, p) { this.dig = q; this.t = 0; this.paws = 0; this.yaw = Math.atan2(q.at.x - p.pos.x, q.at.z - p.pos.z); p.attach(this); }
  control(dt, p, input) {
    const q = this.dig, t = (this.t += dt), P = this.game.particles, L = this.level; p.yaw = dampAngle(p.yaw, this.yaw, 12, dt); p.pose = 'stalk'; p.hostSpeed = 0; p.pos.y = L.physics.ground(p.pos.x, p.pos.z, p.pos.y + 0.4).y; if ((this.paws -= dt) < 0) { this.paws = 0.15; p.model.startSwat(); this.game.audio.hiss({ f0: 1500 + Math.random() * 900, f1: 700, t: 0.12, g: 0.10, q: 0.7 }); spray(P, tmp.set(p.pos.x + Math.sin(p.yaw) * 0.2, p.pos.y + 0.08, p.pos.z + Math.cos(p.yaw) * 0.2), 14, 1.25, p.yaw + Math.PI); for (let i = 0; i < 2; i++) { const a = rnd(0, TAU), d = rnd(0, q.r * 0.8); spray(P, tmp.set(q.at.x + Math.cos(a) * d, q.at.y + q.h * 0.5, q.at.z + Math.sin(a) * d), 5, 0.6); } }
    const k = clamp(t / DIG); q.m.scale.y = 1 - 0.92 * smooth(0, 1, k); q.box[0].h = q.h * 0.94 * q.m.scale.y; if (k < 1) return !(t > 0.3 && input.hit('jump')); this.#gone(q, p); return false;
  }
  released() { const q = this.dig; this.dig = null; if (q && this.list.includes(q)) { q.m.scale.y = 1; q.box[0].h = q.h * 0.94; } }
  #gone(q, p) {
    const L = this.level; L.scene.remove(q.m); q.m.geometry.dispose(); L.fades = L.fades.filter((f) => f.m !== q.m); L.physics.drop(q.box); this.list.splice(this.list.indexOf(q), 1); this.game.audio.gain(2); const n = 6 - this.list.length; if (n < 6) { this.earn(2, ['Something very old', 'A bone as long as a cat', 'And another', 'A row of them', 'Nearly all of it'][n - 1], p.pos); if (n === 1) this.game.hud.hint('There is more of it', 4); return; }
    this.#solid(); this.level.physics.resolve(p.pos, 0.2, 0.5, 0.4); this.finish('A whole whale', this.kit.world(-1, 0.8, 0));
  }
  update() { this.greet(26, 'Something sticks out of the sand here'); }
}
