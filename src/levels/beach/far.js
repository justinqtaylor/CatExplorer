import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, dampAngle, lerp, noise2, rng, smooth, wrapAngle, TAU } from '../../core/util.js';
import { boxGeo } from '../../world/kit.js';
import { Toy } from '../toy.js';
import { photo } from '../../photo/state.js';
import { TownKit } from './town/parts.js';
import { basinAt, coastAt, roadZ } from './island.js';
import { FIELD } from './plane.js';
import { sandMaterial } from './ground.js';
import { site } from './sites.js';
import { NAMES } from './minimap.js';
import { STOPS, isOpen } from './stops.js';
import { SEEN } from './afar.js';

// Things to do a long way from the village: a kite over Long Bay, the old lookout on Taylor's Hill, and seeing every place that is on the map.

const V = THREE.Vector3, tmp = new V(), tmp2 = new V(), rnd = (a, b) => a + (b - a) * Math.random(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** The trade wind blows this way, along the runway and over the beach to the land. */
const WIND = new V(-0.613, 0, -0.79), DOWN = Math.atan2(WIND.x, WIND.z);

export const FAR_ACTIVITIES = [
  { id: 'places', name: 'Every place on the map', hint: 'Press B to see where they are. A ring means that you have not been there', cap: NAMES.length * 2 },
  { id: 'kite', name: 'The kite', hint: 'Over Long Bay, on the far side of the island. Its tail comes down to the sand now and then', cap: 20, again: true },
  { id: 'lookout', name: 'The lookout', hint: 'On Taylor\u2019s Hill, where the whalers kept watch. There is something up there to sit in', cap: 12, again: true },
  { id: 'foal', name: 'The lost foal', hint: 'Somebody small is crying beside the track below Taylor\u2019s Hill', cap: 16 },
];

// ---- The kite ----
const LINE = 15, N = 17, SEG = 0.29, CATCHES = 4;
/** Somebody has tied it to a piece of driftwood. It flies by itself, and every so often it comes down low, and then the end of the tail runs over the sand. */
export class Kite extends Toy {
  constructor(level) {
    super(level, 'kite'); const H = level.heightAt, [x, z] = coastAt(150, 1890, -11), y = H(x, z), S = level.scene; this.pin = new V(x, y + 0.34, z); this.at = new V(); this.vel = new V(); this.az = DOWN; this.el = 0.8; this.state = 'high'; this.t = 6; this.n = 0; this.clock = 0;
    // The log
    const c = new THREE.CatmullRomCurve3([[-1.5, 0.1, 0.1], [-0.6, 0.2, -0.05], [0.4, 0.17, 0.06], [1.3, 0.26, -0.1], [1.9, 0.42, 0.05]].map((p) => new V(...p))), log = new THREE.TubeGeometry(c, 22, 0.17, 10), q = log.attributes.position; for (let i = 0; i < q.count; i++) { const u = Math.floor(i / 11) / 22, p = c.getPoint(u), r = lerp(1.05, 0.45, u) * (0.9 + 0.25 * noise2(i * 0.7, u * 9)); q.setXYZ(i, p.x + (q.getX(i) - p.x) * r, p.y + (q.getY(i) - p.y) * r, p.z + (q.getZ(i) - p.z) * r); } log.computeVertexNormals();
    const yaw = 0.5, wood = new THREE.Mesh(log, level.M.pile); wood.position.set(x, y, z); wood.rotation.y = yaw; wood.castShadow = wood.receiveShadow = true; S.add(wood); level.fade(wood, 0, 160); level.physics.addBox({ x: x + 0.1 * Math.cos(yaw), z: z - 0.1 * Math.sin(yaw), hx: 1.6, hz: 0.17, yaw, top: y + 0.34, bottom: y - 0.3 });
    // The kite: four fields of cloth on two sticks, bent back a little by the wind
    const P = [], C = [], tri = (hex, ...p) => { const k = new THREE.Color(hex); for (const e of p) { P.push(...e); C.push(k.r, k.g, k.b); } }, top = [0, 0.66, 0], bot = [0, -0.86, 0], l = [-0.56, 0.2, -0.13], r = [0.56, 0.2, -0.13], mid = [0, 0.2, 0.02]; tri(0xd2402c, top, l, mid); tri(0xf0b429, top, mid, r); tri(0xf0b429, bot, mid, l); tri(0x1f8a8c, bot, r, mid);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.75, envMap: level.env, envMapIntensity: 0.5 });
    // The sun shines through it
    cloth.emissive.set(0x3a2a1c); this.kite = new THREE.Group(); const body = new THREE.Mesh(g, cloth), stick = new THREE.MeshStandardMaterial({ color: 0x8a6a42, roughness: 0.8 }); body.castShadow = true; this.kite.add(body, new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 1.5, 6).translate(0, -0.1, 0.012), stick)); this.kite.scale.setScalar(1.25); S.add(this.kite);
    this.line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(18 * 3), 3)), new THREE.LineBasicMaterial({ color: 0xf4f1e6, transparent: true, opacity: 0.75 })); this.line.frustumCulled = false; S.add(this.line);
    // The tail: a ribbon that hangs by its first point, with a bow on every third
    this.pts = Array.from({ length: N }, () => ({ pos: new V(), old: new V() })); const ix = []; for (let i = 0; i < N - 1; i++) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } let k = N * 2; this.bows = []; for (let i = 2; i < N; i += 2) { this.bows.push([i, k]); ix.push(k, k + 1, k + 2, k + 2, k + 3, k + 4); k += 5; }
    const tg = (this.tg = new THREE.BufferGeometry()); tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(k * 3), 3)); const tc = new Float32Array(k * 3), hues = [0xd2402c, 0xf7f1e2, 0x1f8a8c].map((h) => new THREE.Color(h)); for (let i = 0; i < k; i++) hues[i < N * 2 ? 1 : Math.floor((i - N * 2) / 5) % 3].toArray(tc, i * 3); tg.setAttribute('color', new THREE.BufferAttribute(tc, 3)); tg.setIndex(ix); this.tail = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); this.tail.material.color.setScalar(0.86); this.tail.frustumCulled = false; this.tail.castShadow = true; S.add(this.tail);
    this.#fly(0); for (const [i, p] of this.pts.entries()) { p.pos.copy(this.at); p.pos.y -= i * SEG; p.old.copy(p.pos); } this.parts = [this.kite, this.line, this.tail];
  }
  markers() { return [{ pos: this.at, label: 'A kite' }]; }
  target(p) { if (this.state === 'down' || this.held) return null; let best = null, bd = 3.1; for (let i = N >> 1; i < N; i++) { const q = this.pts[i].pos, d = p.pos.distanceTo(q); if (d < bd && q.y < p.pos.y + 1.5) { bd = d; best = q; } } return best && { pos: best, label: 'Pounce on the tail', range: 3.1, pounce: true, weight: 0.2 }; }
  /** Where it is in the sky: a direction and an angle over the ground, at the end of its line. */
  #fly(dt) { const c = Math.cos(this.el) * LINE; tmp.copy(this.at); this.at.set(this.pin.x + Math.sin(this.az) * c, this.pin.y + Math.sin(this.el) * LINE, this.pin.z + Math.cos(this.az) * c); if (dt > 0) this.vel.lerp(tmp2.copy(this.at).sub(tmp).divideScalar(dt), 0.2); }
  /** The angle at which it is `h` metres over the ground that way. */
  #low(az, h) { const H = this.level.heightAt; let el = 0.3; for (let i = 0; i < 3; i++) { const c = Math.cos(el) * LINE; el = Math.asin(clamp((H(this.pin.x + Math.sin(az) * c, this.pin.z + Math.cos(az) * c) + h - this.pin.y) / LINE, -0.2, 0.95)); } return el; }
  update(dt) {
    const p = this.cat, cam = this.game.camera.position, d = flat(cam, this.pin), see = d < 460; for (const m of this.parts) if (m.visible !== see) m.visible = see; if (!see) return; dt = Math.min(dt, 0.05); this.clock += dt; this.t -= dt; const T = this.clock, near = flat(p.pos, this.pin) < 34;
    let az = this.az, el = this.el, k = 0.8;
    if (this.state === 'high') { az = DOWN + Math.sin(T * 0.23) * 0.45 + Math.sin(T * 0.61) * 0.12; el = 0.86 + Math.sin(T * 0.37) * 0.10; if (this.t < 0) { this.state = 'low'; this.t = near ? rnd(6, 9) : rnd(4, 6); this.to = DOWN + rnd(-0.8, 0.8); if (near) this.to = DOWN + clamp(wrapAngle(Math.atan2(p.pos.x - this.pin.x, p.pos.z - this.pin.z) - DOWN), -1.15, 1.15); } }
    else if (this.state === 'low') { az = this.to + Math.sin(T * 1.25) * 0.20; el = this.#low(az, 3.7 + Math.sin(T * 0.9) * 0.5); k = 1.35; if (this.t < 0 && !this.held) { this.state = 'high'; this.t = near ? rnd(4, 7) : rnd(14, 26); } }
    else { el = this.#low(this.az, this.state === 'fall' ? 0.3 : 0.06); k = 2.2; if (this.state === 'fall' && this.t < 0) { this.state = 'down'; this.t = 24; } else if (this.t < 0 && flat(p.pos, this.at) > 2) { this.state = 'high'; this.t = 9; this.n = 0; } }
    // Her weight on the tail pulls it down, and then it gets away
    const h = this.held; if (h) { h.t -= dt; el -= 0.10; k = 1; if (h.t < 0 || p.host || !p.pos || h.p.distanceTo(p.pos) > 2.4) { this.held = null; if (this.n >= CATCHES) { this.state = 'fall'; this.t = 2.2; this.level.later(1.7, () => { this.earn(8, 'The kite is down', this.at); this.game.audio.gain(4); }); } else { this.state = 'high'; this.t = rnd(3, 5); this.game.audio.hiss({ f0: 900, f1: 2600, t: 0.35, g: 0.05, q: 1 }); } } }
    this.az += wrapAngle(az - this.az) * (1 - Math.exp(-k * dt)); this.el += (el - this.el) * (1 - Math.exp(-k * dt)); this.#fly(dt); this.#pull(dt, p, near); this.#show(T);
    if (d < 40 && (this.flap = (this.flap || 0) - dt) < 0 && this.state !== 'down') { this.flap = rnd(0.12, 0.5); const g = smooth(26, 4, cam.distanceTo(this.at)) * (0.4 + Math.min(1, this.vel.length() / 6)); if (g > 0.03) this.game.audio.hiss({ f0: rnd(500, 900), f1: 300, t: rnd(0.05, 0.12), g: 0.035 * g, q: 0.8 }); }
  }
  /** The tail blows and falls, keeps its length, and lies on the ground where there is some. Whoever lunges at the lower half has it. */
  #pull(dt, p, near) {
    const Q = this.pts, H = this.level.heightAt, still = this.state === 'down', air = 1 - Math.exp(-2.4 * dt); this.sub = Math.min(3, (this.sub || 0) + dt * 60);
    for (; this.sub >= 1; this.sub--) {
      const s = 1 / 60; for (let i = 1; i < N; i++) { const q = Q[i], v = tmp.copy(q.pos).sub(q.old); q.old.copy(q.pos); const gust = still ? 0.2 : 5.2 + Math.sin(this.clock * 3.1 - i * 0.55) * 2.4, side = Math.cos(this.clock * 4.3 - i * 0.7) * (still ? 0 : 1.6); v.x += (WIND.x * gust - WIND.z * side) * s * 0.042 - v.x * 0.045; v.z += (WIND.z * gust + WIND.x * side) * s * 0.042 - v.z * 0.045; v.y += -v.y * 0.045 - 0.00165; q.pos.add(v); }
      for (let j = 0; j < 4; j++) { Q[0].pos.copy(this.kite.localToWorld(tmp2.set(0, -0.86, 0))); for (let i = 1; i < N; i++) { const a = Q[i - 1].pos, b = Q[i].pos, l = tmp.copy(b).sub(a), m = l.length() || 1, e = (m - SEG) / m; if (i === 1) b.addScaledVector(l, -e); else { a.addScaledVector(l, e * 0.5); b.addScaledVector(l, -e * 0.5); } } if (this.held) Q[this.held.i].pos.copy(this.held.p); }
      if (near || still) for (let i = 1; i < N; i++) { const q = Q[i].pos, y = H(q.x, q.z) + 0.03; if (q.y < y) { q.y = y; Q[i].old.x = lerp(Q[i].old.x, q.x, 0.3); Q[i].old.z = lerp(Q[i].old.z, q.z, 0.3); } }
    }
    if (this.held) { p.front(this.held.p, 0.26); return; } if (!p.lunging) this.missed = false; if (still || this.state === 'fall' || !p.lunging || this.missed) return; p.front(tmp, 0.24); for (let i = N >> 1; i < N; i++) if (Q[i].pos.distanceTo(tmp) < 0.52) { this.n++; this.held = { i, t: 0.9 + this.n * 0.25, p: tmp.clone() }; this.earn(3, ['Got the tail', 'It pulls', 'It got away again', 'This time'][(this.n - 1) % 4], tmp); this.game.audio.hiss({ f0: 500, f1: 1400, t: 0.2, g: 0.08, q: 1 }); this.state = 'low'; this.t = 3; if (this.n === 1) this.level.later(1.6, () => this.game.hud.hint('It will come down again. Catch it often enough and it stays down', 5)); return; }
  }
  #show(T) {
    // It looks back along its line, and its nose goes where it flies
    const K = this.kite, z = tmp.copy(this.pin).sub(this.at).normalize(), up = tmp2.set(0, 1, 0).addScaledVector(this.vel, 0.16); if (this.state === 'down') { z.set(0.1, 1, 0.05).normalize(); up.copy(WIND).negate(); } up.addScaledVector(z, -up.dot(z)).normalize(); const x = new V().crossVectors(up, z); K.position.copy(this.at); K.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, z)); if (this.state !== 'down') K.rotateZ(Math.sin(T * 2.3) * 0.06); K.updateMatrixWorld();
    const L = this.line.geometry.attributes.position, sag = this.state === 'down' ? 0.2 : 0.55; for (let i = 0; i < 18; i++) { const u = i / 17; L.setXYZ(i, lerp(this.pin.x, this.at.x, u), lerp(this.pin.y, this.at.y, u) - Math.sin(u * Math.PI) * sag, lerp(this.pin.z, this.at.z, u)); } L.needsUpdate = true;
    const A = this.tg.attributes.position, Q = this.pts, cam = this.game.camera.position; for (let i = 0; i < N; i++) { const a = Q[Math.max(0, i - 1)].pos, b = Q[Math.min(N - 1, i + 1)].pos, w = new V().subVectors(b, a).cross(tmp.copy(cam).sub(Q[i].pos)).normalize().multiplyScalar(0.022), q = Q[i].pos; A.setXYZ(i * 2, q.x + w.x, q.y + w.y, q.z + w.z); A.setXYZ(i * 2 + 1, q.x - w.x, q.y - w.y, q.z - w.z); }
    for (const [i, k] of this.bows) { const q = Q[i].pos, a = Q[i - 1].pos, d = tmp.copy(q).sub(a).normalize(), f = T * 5 + i, w = new V(Math.cos(f * 0.31), Math.sin(f * 0.7) * 0.3, Math.sin(f * 0.31)); w.addScaledVector(d, -w.dot(d)).normalize().multiplyScalar(0.19); const e = 0.075; A.setXYZ(k, q.x + w.x + d.x * e, q.y + w.y + d.y * e, q.z + w.z + d.z * e); A.setXYZ(k + 1, q.x + w.x - d.x * e, q.y + w.y - d.y * e, q.z + w.z - d.z * e); A.setXYZ(k + 2, q.x, q.y, q.z); A.setXYZ(k + 3, q.x - w.x + d.x * e, q.y - w.y + d.y * e, q.z - w.z + d.z * e); A.setXYZ(k + 4, q.x - w.x - d.x * e, q.y - w.y - d.y * e, q.z - w.z - d.z * e); } A.needsUpdate = true;
  }
}

const WINDS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
/** In which direction b is, seen from a. */
export const wind = (a, b) => WINDS[Math.round(Math.atan2(b.z - a.z, b.x - a.x) / (TAU / 8) + 8) % 8];

// ---- The lookout ----
/** A whaler's pot of cast iron, two sides flattened so that a pair of them stood close together over the fire. It has the seam of the mold, two lugs under the rim, and a hundred and fifty years of rust and knocks. */
const POT = [[0.001, 0.0], [0.13, 0.004], [0.25, 0.024], [0.35, 0.068], [0.43, 0.135], [0.485, 0.22], [0.52, 0.32], [0.54, 0.42], [0.55, 0.498], [0.557, 0.503], [0.557, 0.519], [0.553, 0.525], [0.565, 0.54], [0.612, 0.549], [0.624, 0.557], [0.626, 0.572], [0.618, 0.584], [0.60, 0.588], [0.545, 0.586], [0.527, 0.576], [0.518, 0.55], [0.51, 0.47], [0.495, 0.36], [0.455, 0.245], [0.39, 0.165], [0.30, 0.105], [0.16, 0.068], [0.001, 0.06]];
function tryPot(seed) {
  const g = new THREE.LatheGeometry(POT.map((q) => new THREE.Vector2(...q)), 96), p = g.attributes.position, R = rng(seed * 31), nicks = Array.from({ length: 5 }, () => [R() * TAU, R.range(0.025, 0.07), R.range(0.006, 0.02)]);
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const r = Math.hypot(x, z), a = Math.atan2(z, x), u = smooth(0.2, 0.5, r), rim = smooth(0.535, 0.56, y) * smooth(0.52, 0.56, r), out = r > 0.5 || y < 0.05 ? 1 : 0;
    let q = 1 - 0.035 * u * Math.pow(Math.abs(Math.sin(a)), 6) + (noise2(Math.cos(a) * 2.2 + seed * 7, Math.sin(a) * 2.2 + y * 5) - 0.5) * 0.014 * u; if (out && y < 0.53) q += 0.007 * u * Math.exp(-Math.pow(Math.sin(a) / 0.012, 2));
    if (rim > 0) { y += (noise2(a * 5 + seed, 3) - 0.5) * 0.007 * rim; for (const [b, w, d] of nicks) { const n = Math.exp(-Math.pow(wrapAngle(a - b) / w, 2)) * rim; q -= n * d * 0.9 * smooth(0.56, 0.62, r); y -= n * d * 0.8; } } p.setXYZ(i, x * q, y, z * q);
  }
  g.computeVertexNormals(); { const n = g.attributes.normal, c = POT.length; for (let j = 0; j < c; j++) { const e = 96 * c + j; tmp.fromBufferAttribute(n, j).add(tmp2.fromBufferAttribute(n, e)).normalize(); n.setXYZ(j, tmp.x, tmp.y, tmp.z); n.setXYZ(e, tmp.x, tmp.y, tmp.z); } }
  const lugs = [0, Math.PI].map((a) => { const l = new THREE.TorusGeometry(0.052, 0.0165, 10, 20, Math.PI); l.rotateZ(-Math.PI / 2); l.rotateX(0.12); l.translate(0.53, 0.43, 0); l.rotateY(a + 0.5); return l; }); return [g, ...lugs];
}

/** One stone of the ring round the fire: wider on the outside, its edges broken off and no face quite flat. Local +z looks away from the fire. */
function hearthStone(R, r) {
  const w = (TAU * r) / 11 - 0.018, h = 0.25, d = R.range(0.27, 0.34), g = new THREE.BoxGeometry(w, h, d, 5, 4, 4), p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv, S = R() * 90;
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)], H = [w / 2, h / 2, d / 2], E = v.map((c, k) => smooth(H[k] - 0.05, H[k], Math.abs(c))), soft = E[0] * E[1] + E[1] * E[2] + E[0] * E[2], j = noise2(v[0] * 9 + S, v[1] * 9 + v[2] * 11) - 0.5;
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), [a, b] = nx > 0.5 ? [v[2], v[1]] : ny > 0.5 ? [v[0], v[2]] : [v[0], v[1]]; t.setXY(i, a * 0.8 + S, b * 0.8 + S * 0.7);
    const q = 1 - soft * (0.045 + j * 0.05); p.setXYZ(i, (v[0] * (r + v[2]) / r) * q + j * 0.012, v[1] * (1 - soft * 0.05) + j * 0.016 * (v[1] > 0 ? 1 : 0), v[2] * q + j * 0.014);
  }
  const m = mergeVertices(g.deleteAttribute('normal') && g, 1e-4); m.computeVertexNormals(); return m;
}

/** On the highest place of the island: what is left of a small stone house, and the two iron pots of the whalers. Local +z looks out to sea. */
const HILL = site('lookout');
export function buildLookout(level) {
  const H = level.heightAt, yaw = HILL.yaw, y = H(HILL.x, HILL.z), M = level.town.mats.c, R = rng(23), k = new TownKit(level.physics, { x: HILL.x, y, z: HILL.z, yaw }), W = 3.4, D = 2.3, T = 0.46, g = (x, z) => { const w = k.world(x, 0, z); return H(w.x, w.z) - y; };
  /** Rows of stones from (x0, z0) to (x1, z1), as high as `high` says along the way. */
  const lay = (x0, z0, x1, z1, high, seed) => { const len = Math.hypot(x1 - x0, z1 - z0), ry = -Math.atan2(z1 - z0, x1 - x0), at = (s) => [lerp(x0, x1, s / len), lerp(z0, z1, s / len)]; for (let r = 0; r < 9; r++) { const y0 = r * 0.29; for (let s = (r % 2) * -0.2; s < len;) { const w = R.range(0.3, 0.62), m = clamp(s + w / 2, 0.1, len - 0.1), [x, z] = at(m), b = g(x, z); s += w; if (y0 + 0.1 > high(m) + (noise2(m * 1.9 + seed, r * 0.4) - 0.5) * 0.35) continue; k.add(R() < 0.6 ? M.ruin : M.coral, boxGeo(w - 0.02, 0.28, T + R.range(-0.06, 0.05), 0.8), x, b + y0 + 0.08, z, R.range(-0.03, 0.03), ry + R.range(-0.04, 0.04), R.range(-0.02, 0.02)); } }
    const n = Math.round(len / 0.55); for (let i = 0; i < n; i++) { const m = ((i + 0.5) / n) * len, h = high(m), [x, z] = at(m); if (h > 0.12) k.solid(len / n, T, x, z, g(x, z) + Math.ceil((h - 0.1) / 0.29) * 0.29, g(x, z) - 0.4, ry); } };
  lay(-W, -D, W, -D, (s) => 2.1 - 1.2 * smooth(3.4, 6.6, s) - 0.5 * smooth(1.2, 0, s), 1); lay(-W, -D + 0.3, -W, D, (s) => 1.75 - 1.35 * smooth(1.2, 4, s), 2); lay(W, -D + 0.3, W, D - 0.6, (s) => 0.85 - 0.5 * smooth(0.6, 3, s), 3); lay(-W + 0.3, D, -1.1, D, () => 0.45, 4); lay(1.3, D, W, D, (s) => 0.55 - 0.2 * s, 5);
  for (let i = 0; i < 30; i++) { const a = R() * TAU, r = R.range(2.6, 5.4), x = Math.cos(a) * r * 1.2, z = Math.sin(a) * r, s = R.range(0.12, 0.34); if (Math.abs(x) < 0.9 && z > 0) continue; k.add(M.coral, boxGeo(s * 1.4, s * 0.8, s, 0.8), x, g(x, z) + s * 0.2, z, R.range(-0.3, 0.3), R() * TAU, R.range(-0.3, 0.3)); }
  // The hearth with the good pot in it, and the other one, which has rolled over
  const iron = photo.on ? photo.scanShore(new THREE.MeshStandardMaterial({ roughness: 0.9 }), 'rust', { tone: [0.175, 0.092, 0.058] }) : M.pot, px = 0.3, pz = 0.1, b = g(px, pz);
  for (let r = 0; r < 2; r++) for (let i = 0; i < 11; i++) { const a = (i + r * 0.5) / 11 * TAU; if (r === 0 && Math.abs(wrapAngle(a - Math.PI / 2)) < 0.35) continue; k.add(R() < 0.5 ? M.ruin : M.coral, hearthStone(R, 0.62 + r * 0.07), px + Math.cos(a) * (0.62 + r * 0.07), b + 0.12 + r * 0.25, pz + Math.sin(a) * (0.62 + r * 0.07), 0, -a + Math.PI / 2 + R.range(-0.08, 0.08), 0); }
  tryPot(1).forEach((q) => k.add(iron, q, px, b + 0.14, pz)); k.cylinder(px, pz, 0.78, b + 0.5, b - 0.3); rim(k, px, pz, b); const ox = -1.9, oz = 0.9; tryPot(2).forEach((q) => k.add(iron, q, ox, g(ox, oz) + 0.52, oz, 1.9, 0.5, 0)); k.cylinder(ox + 0.1, oz + 0.2, 0.5, g(ox, oz) + 0.75, g(ox, oz) - 0.2);
  // Sand has blown into it for a hundred and fifty years, and makes it just deep enough
  { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.475, 0.44, 0.1, 40, 1), sandMaterial(true)), q = s.geometry.attributes.position; s.position.copy(k.world(px, b + 0.42, pz)); for (let i = 0; i < q.count; i++) if (q.getY(i) > 0) q.setY(i, q.getY(i) + (Math.hypot(q.getX(i), q.getZ(i)) < 0.1 ? 0.02 : 0)); s.geometry.computeVertexNormals(); s.receiveShadow = true; level.scene.add(s); level.fade(s, 0, 160); }
  k.finish(level.scene); level.fade(k.group, 0, 520); return { pot: k.world(px, b + 0.47, pz + 0.12), yaw, k };
}
/** The rim of the pot, which stands a little above the stones round it. */
function rim(k, x, z, b) { for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; k.solid(0.34, 0.1, x + Math.cos(a) * 0.585, z + Math.sin(a) * 0.585, b + 0.72, b + 0.3, -a + Math.PI / 2, 'nocam'); } }

/** She fits exactly into the pot. Whoever sits there for a while and watches the water sees a whale. */
export class Lookout extends Toy {
  exit = 'Climb out';
  constructor(level) { super(level, 'lookout'); const B = buildLookout(level); this.pos = B.pot; this.yaw = B.yaw; this.rest = 0; this.sits = 0; }
  markers() { return [{ pos: this.pos, label: 'An iron pot' }]; }
  target(p) { return this.rest <= 0 && p.pos.distanceTo(this.pos) < 2.3 ? { pos: this.pos, label: 'Climb into the pot', range: 2.3, weight: 0.1, act: () => { this.t = 0; this.paid = 0; this.from = p.pos.clone(); p.attach(this); this.game.audio.jump(); } } : null; }
  control(dt, p, input, mv) {
    const t = (this.t += dt), u = smooth(0, 0.55, t), G = this.game; p.pos.lerpVectors(this.from, this.pos, u); p.pos.y += Math.sin(u * Math.PI) * 0.62; p.yaw = dampAngle(p.yaw, this.yaw, 7, dt); p.pose = t < 0.55 ? 'rise' : t < 9 || this.paid === 2 || this.level.tails?.on ? 'sit' : 'loaf'; p.hostSpeed = 0; p.speed = 0; p.grounded = true; p.happy = 1; p.model.purr = damp(p.model.purr || 0, t > 1.5 ? 1 : 0, 2, dt); if (t > 0.5 && !this.in) { this.in = true; G.audio.tone({ f: 196, f1: 188, t: 0.9, g: 0.05, type: 'triangle', wet: 1 }); G.audio.tone({ f: 523, t: 0.5, g: 0.02, wet: 1 }); }
    { // The view turns to where she looks, and then goes out over her head toward the water, and closer to it when a whale is there. Later it stays wherever the player turns it
      const r = G.rig, W = this.level.afar.whale, up = this.paid === 2 && (W.state === 'blow' || W.state === 'jump'), V = (this.view ||= { look: new THREE.Vector3(), yaw: 0, pitch: 0, dist: 2.6, fov: 54 }), k = smooth(2, 5, t); V.look.set(this.pos.x + Math.sin(this.yaw) * 2.4 * k, this.pos.y + 0.62 + 1.5 * k, this.pos.z + Math.cos(this.yaw) * 2.4 * k); V.dist = lerp(2.6, 1.2, k); if (t < 4.5) { V.yaw = this.yaw + Math.PI; V.pitch = lerp(0.2, 0.05, k); } else if (r.idle < 0.8) { V.yaw = r.yaw; V.pitch = r.pitch = clamp(r.pitch, -0.05, 0.4); } else if (up) V.yaw = Math.atan2(W.x - p.pos.x, W.z - p.pos.z) + Math.PI; V.fov = up && r.idle > 0.8 ? 17 : lerp(54, 25, k); V.dip = 0; if (this.level.tails?.on && r.idle >= 0.8) this.level.tails.aim(V);
    }
    if (t > 2.5 && !this.paid) { this.paid = 1; this.sits++; this.earn(this.sits === 1 ? 6 : 2, this.sits === 1 ? 'It fits exactly' : 'Still fits', p.pos); G.hud.hint('Watch the water', 5); }
    if (t > 6 && this.paid === 1) { if (this.level.tails?.begin(p)) this.paid = 4; else { this.paid = 2; this.level.afar.call(); this.blew = 0; } } const w = this.level.afar.whale; if (this.paid === 2 && w.state === 'blow' && w.blew > this.blew) { if (!this.blew) G.hud.hint(`A spout, out to the ${wind(p.pos, w)}`, 6); this.blew = w.blew; } if (w.state === 'down') this.blew = 0; if (this.paid === 2 && this.level.afar.whale.seen > SEEN && this.level.afar.whale.state === 'down') { this.paid = 3; }
    if (t > 0.9 && (mv.mag > 0.4 || input.hit('jump') || input.hit('act'))) { p.yaw = this.yaw + 0.4; p.vel.set(Math.sin(p.yaw) * 2.4, 4.6, Math.cos(p.yaw) * 2.4); return false; } return true;
  }
  released(p) { p.model.purr = 0; this.rest = 1; this.view = null; this.in = false; this.level.afar.call(false); this.level.tails?.end(); }
  update(dt) { this.rest -= dt; }
}

// ---- The lost foal ----
/** It stands by the track and cries for its mother, who is looking for it on the other side of the hills. Now and then she answers. It goes with a cat who has said hello, or carries her, and between them they find the way. */
export class LostFoal extends Toy {
  constructor(level) { super(level, 'foal'); this.herd = level.town.folk; this.ask = 5; this.told = 0; }
  get foal() { return this.herd.foals.lost; }
  markers() { return this.foal ? [{ pos: this.foal.pos, label: 'A lost foal' }] : []; }
  update(dt) {
    const a = this.foal; if (!a || this.game.state !== 'play') return; const G = this.game, p = this.cat, F = this.herd.foals, D = this.herd.donkeys, m = a.mom, d = flat(p.pos, a.pos), far = flat(a.pos, m.pos), up = F.rider === a, along = up || (a.knows && d < 26);
    if (!this.told && d < 24) { this.told = 1; G.note('foal0'); G.hud.hint('A baby donkey, all by itself, is crying for its mother', 5); }
    if (far < 13) { F.found(); G.note('foal'); this.earn(12, 'Back with its mother', m.pos); G.audio.gain(6); D.bray(m); G.particles.sparkle(tmp.copy(m.pos).setY(m.pos.y + 1.2), 18, [2.4, 1.9, 1], 0.6); if (up) this.level.later(2, () => F.rider === a && G.hud.hint('There she is. Click to get off', 5)); return; }
    if (along && this.told < 2) { this.told = 2; this.earn(4, 'It trusts you', a.pos); this.ask = 2.5; } if (!along || (this.ask -= dt) > 0) return;
    // It calls, and she answers
    this.ask = far < 90 ? 9 : 14; D.bray(a, 1.62, 4); this.level.later(2.4, () => { if (this.foal !== a) return; D.bray(m, 1, 4, Math.max(14, flat(p.pos, m.pos) * 0.3)); const w = wind(p.pos, m.pos), l = flat(a.pos, m.pos); G.hud.hint(l < 90 ? `She is very near, to the ${w}` : l < 260 ? `She answers, not far away now, to the ${w}` : `Its mother answers, from far away to the ${w}`, 4.5); });
  }
}

// ---- Every place on the map ----
export class Places extends Toy {
  constructor(level) { super(level, 'places'); this.been = new Set(NAMES.map((_, i) => i).filter((i) => this.game.noted('at' + i))); this.t = 1; level.been = this.been; this.open = new Set(STOPS.filter((s) => isOpen(s, this.game))); }
  update(dt) {
    if ((this.t -= dt) > 0) return; this.t = 0.5; const p = this.cat, G = this.game; if (G.state !== 'play' || G.playT < 8 || (p.host && p.host.id === 'flight')) return;
    for (const s of STOPS) if (!this.open.has(s) && isOpen(s, G)) { this.open.add(s); G.hud.notice({ icon: 'donkey', small: 'From now on the map can take you here', big: s.name }); }
    const { x: X, z: Z } = p.pos; for (const [i, [name, x, z, , r, kind]] of NAMES.entries()) { if (this.been.has(i) || (kind === 'salt' ? !(X > -1270 && X < 0 && Z > roadZ(X) + 22 && Z < 940 && basinAt(X, Z) > 4) : kind === 'field' ? flat(p.pos, FIELD) > 95 : Math.hypot(X - x, Z - z) > r)) continue; this.been.add(i); G.note('at' + i); this.earn(2, name, p.pos); if (this.been.size === NAMES.length) { G.award('places'); G.audio.gain(6); } return; }
  }
}
