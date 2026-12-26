import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildCreature, buildFine, furMaterial, gridLines, instantiate, peltMaterial, shellInstances } from '../world/creature.js';
import { photo } from '../photo/state.js';
import { beads, once, skin } from './animals.js';
import { Young } from './babies.js';
import { Cow, makeCalf } from './cattle.js';
import { HERONS, makeHeron } from './waders.js';
import { clamp, damp, fbm, lerp, noise2, smooth, TAU } from '../core/util.js';

// The animals that own the town: donkeys, brown-and-white cattle, a rooster, and the small white egret that follows the cattle. They look toward +z.

const both = (o) => [o, { ...o, a: [-o.a[0], o.a[1], o.a[2]], b: o.b && [-o.b[0], o.b[1], o.b[2]], bone: o.boneR || o.bone }], pairs = (o, n) => both({ ...o, bone: n, boneR: n.replace('l', 'r') });
const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], clamp(t)));
/** Which way the hair falls on each part: back and down over the body, down the legs, toward the nose on the face. Only for the fine coats of the Photo picture. */
const FALL = { body: [0, -0.55, -0.84], neck: [0, -0.62, -0.78], neck2: [0, -0.62, -0.78], head: [0, -0.66, 0.75], jaw: [0, -0.66, 0.75], el: [0, 1, 0], er: [0, 1, 0], tail: [0, -1, -0.1], tail2: [0, -1, -0.1] }, LEG = [0, -1, -0.08];
function comb(g, names, ao, fur, hair) {
  const N = g.attributes.normal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, lay = new Float32Array(N.count * 3), pelt = new Float32Array(N.count * 4), way = names.map((n) => FALL[n] || LEG), d = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < N.count; i++) { d.set(0, 0, 0); let face = 0; for (let j = 0; j < 4; j++) { const b = si.getComponent(i, j), w = sw.getComponent(i, j); d.x += way[b][0] * w; d.y += way[b][1] * w; d.z += way[b][2] * w; if (names[b] === 'head' || names[b] === 'jaw') face += w; } n.fromBufferAttribute(N, i); d.addScaledVector(n, -d.dot(n)); const l = fur[i] * hair; d.setLength(Math.max(1e-4, l * 1.25)); lay.set([d.x, d.y, d.z], i * 3); pelt.set([l, face > 0.5 ? 1 : 0, 0.55 + 0.45 * ao[i], 0], i * 4); }
  g.setAttribute('lay', new THREE.BufferAttribute(lay, 3)); g.setAttribute('pelt', new THREE.BufferAttribute(pelt, 4));
}
const fine = (o) => [peltMaterial({ tint: true, sheen: 0.06, glow: 0.4, ...o }), peltMaterial({ tint: true, layered: true, sheen: 0.06, glow: 0.4, ...o })];
/** The same body in another coat: only the colours are new. color(x, y, z, normal, bone) gives red, green, blue and how long the hair is. */
const coat = ({ geo, bones, ao }, color, layers = 5, hair = 0) => {
  const names = Object.keys(bones), g = new THREE.BufferGeometry(), p = geo.attributes.position, n = geo.attributes.normal, s = geo.attributes.skinIndex, c = new Float32Array(p.count * 3), f = new Float32Array(p.count);
  for (const k of ['position', 'normal', 'skinIndex', 'skinWeight']) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index); g.boundingSphere = geo.boundingSphere;
  for (let i = 0; i < p.count; i++) { const q = color(p.getX(i), p.getY(i), p.getZ(i), [n.getX(i), n.getY(i), n.getZ(i)], names[s.getX(i)]), o = 0.45 + 0.55 * ao[i]; c[i * 3] = q[0] * o; c[i * 3 + 1] = q[1] * o; c[i * 3 + 2] = q[2] * o; f[i] = q[3] ?? 1; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('fur', new THREE.BufferAttribute(f, 1)); if (hair) comb(g, names, ao, f, hair); return { geo: { geo: g, bones }, shell: shellInstances(g, layers) };
};

/** An unhurried four-beat walk. A foot on the ground moves back exactly as fast as the animal goes forward. o: { leg: length, swing: how far a leg reaches, scale } */
function stride(k, dt, v, o) {
  const A = o.swing * Math.min(1, Math.sqrt(v / 1.1)), D = 0.62, S = o.scale || 1; k.gait = damp(k.gait || 0, Math.min(1, v * 3), 8, dt); k.beat = (k.beat ?? Math.random()) + (v > 0.03 ? dt * (v / S) * D / (2 * o.leg * Math.sin(Math.max(A, 0.12))) : 0); const g = k.gait;
  [['bl', 0], ['fl', 0.25], ['br', 0.5], ['fr', 0.75]].forEach(([n, off]) => { const u = (k.beat + off) % 1, w = (u - D) / (1 - D), back = n[0] === 'b', q = u < D ? lerp(-1, 1, u / D) : lerp(1, -1, smooth(0, 1, w)), lift = u < D ? 0 : Math.sin(w * Math.PI); k.b[n].rotation.x = (q * A + lift * (back ? 0.14 : -0.30)) * g; k.b[n + '2'].rotation.x = lift * (back ? -0.55 : 0.95) * g; });
}

// ---- Donkeys ----

const EYE = [0.083, 1.328, 0.800], NOSE = [0.034, 1.094, 1.056], REST = [-0.15, -0.42], UP = [0.14, 0.04];
/** Walks, grazes, looks about, and says what it thinks with its ears. */
class Donkey extends Young {
  constructor(model, mats) { super(model, mats, 0.86, [EYE, 0.0195, 0.16], 0.28, 0.7); this.ear = 0; this.nod = 0; this.jaw = 0; this.turn = 0; this.side = Math.random() < 0.5 ? 1 : -1; this.shell = this.mesh.children.find((c) => c.isSkinnedMesh); }
  animate(dt, v, down) {
    this.clock += dt; this.graze = damp(this.graze, down ? 1 : 0, 1.7, dt); stride(this, dt, v, { leg: 0.78, swing: 0.36 }); const p = this.beat * TAU; this.b.body.position.y = 0.86 + Math.cos(p * 2) * 0.009 * this.gait; this.b.body.rotation.set(0, 0, Math.sin(p) * 0.022 * this.gait); this.b.neck.rotation.set(0, 0, 0); this.b.head.rotation.set(0, 0, 0);
  }
  /** s: { down: grazing, lie, reach: stretching to sniff, ears: -1 back .. 1 up and forward, yaw: where the head turns, raise: head up, jaw: mouth open 0..1 } */
  pose(dt, speed, s) {
    super.pose(dt, speed, s); const b = this.b, t = this.clock, g = this.graze * (1 - this.lie), p = this.beat * TAU, idle = 1 - g; this.ear = damp(this.ear, s.ears || 0, 6, dt); this.turn = damp(this.turn, clamp(s.yaw || 0, -1.1, 1.1), 2.6, dt); this.nod = damp(this.nod, s.raise || 0, 5, dt); this.jaw = damp(this.jaw, s.jaw || 0, 14, dt);
    const chew = Math.sin(t * 7) * smooth(0.3, 0.6, Math.sin(t * 0.4)), glance = Math.sin(t * 0.31 + this.side) * 0.22 * idle * (1 - Math.min(1, Math.abs(s.yaw || 0) * 3)), yaw = this.turn * idle + glance;
    b.neck.rotation.set(g * 1.62 - this.nod * 0.34 + Math.sin(t * 0.7) * 0.03 + Math.cos(p * 2 + 0.6) * 0.035 * this.gait + this.reach * 0.45, yaw * 0.4 + Math.sin(t * 0.23) * 0.2 * g, 0, 'YXZ'); b.neck2.rotation.set(g * 0.45 - this.nod * 0.12 + this.reach * 0.12, yaw * 0.25, 0, 'YXZ');
    b.head.rotation.set(-g * 1.0 + chew * 0.03 * g - this.nod * 0.40 + Math.cos(p * 2) * 0.03 * this.gait - this.reach * 0.3, yaw * 0.4, Math.sin(t * 0.43) * 0.06 * idle, 'YXZ'); b.jaw.rotation.x = this.jaw * 0.40 + Math.max(0, chew) * 0.07 * Math.max(g, 0.3);
    // Ears: each on its own, up when something is up, now and then a flick at a fly
    const flick = (k) => Math.max(0, Math.sin(t * 0.83 + k) - 0.95) * 9 * Math.sin(t * 31), lazy = Math.max(0, -this.ear), up = Math.max(0, this.ear); for (const [n, q, k] of [['el', 1, 0], ['er', -1, 2.4]]) b[n].rotation.set(lerp(REST[0] + Math.sin(t * 0.37 + k) * 0.2, UP[0], up) - lazy * 0.7, 0, q * (lerp(REST[1] + Math.sin(t * 0.29 + k) * 0.1, UP[1], up) + flick(k)));
    const w = Math.max(0, Math.sin(t * 0.47 + this.side * 2)), sway = Math.sin(t * 5.2) * 0.42 * w * w + Math.sin(p) * 0.08 * this.gait; b.tail.rotation.set(0.05 + this.gait * 0.08, 0, sway); b.tail2.rotation.z = damp(b.tail2.rotation.z, sway * 1.5, 7, dt);
  }
  /** Fine hair and eyes only when somebody is near enough to see them. */
  detail(d) { this.shell.visible = d < 14; this.eyes.visible = d < 45; }
}

const donkeyBody = () => once('donkeybody', () => {
  const bones = { body: { pos: [0, 0.86, 0] }, neck: { parent: 'body', pos: [0, 0.92, 0.34] }, neck2: { parent: 'neck', pos: [0, 1.12, 0.52] }, head: { parent: 'neck2', pos: [0, 1.32, 0.685] }, jaw: { parent: 'head', pos: [0, 1.215, 0.775] }, el: { parent: 'head', pos: [0.045, 1.405, 0.69] }, er: { parent: 'head', pos: [-0.045, 1.405, 0.69] }, tail: { parent: 'body', pos: [0, 1.02, -0.565] }, tail2: { parent: 'tail', pos: [0, 0.70, -0.66] } };
  for (const [n, s] of [['l', 1], ['r', -1]]) Object.assign(bones, { ['f' + n]: { parent: 'body', pos: [0.112 * s, 0.80, 0.33] }, ['f' + n + '2']: { parent: 'f' + n, pos: [0.112 * s, 0.385, 0.345] }, ['b' + n]: { parent: 'body', pos: [0.10 * s, 0.82, -0.40] }, ['b' + n + '2']: { parent: 'b' + n, pos: [0.108 * s, 0.45, -0.535] } });
  const B = 'body', ear = [1.455, 1.49, 1.53, 1.57, 1.61, 1.645], prims = [
    // Barrel, round belly, chest, and the line of the back: withers, a slight dip, croup
    { a: [0, 0.855, 0.22], b: [0, 0.840, -0.22], r: 0.228, r2: 0.236, sq: [0.80, 1, 1], bone: B }, { a: [0, 0.790, -0.07], r: 0.212, sq: [1.0, 1, 1.5], bone: B }, { a: [0, 0.835, 0.42], b: [0, 0.82, 0.2], r: 0.145, r2: 0.215, sq: [0.85, 1, 1], bone: B }, { a: [0, 1.050, 0.24], b: [0, 1.020, -0.30], r: 0.042, bone: B, k: 0.08 }, { a: [0, 1.062, 0.25], r: 0.048, bone: B, k: 0.1 }, { a: [0, 0.930, -0.36], b: [0, 0.895, -0.49], r: 0.172, r2: 0.135, bone: B }, { a: [0, 1.052, -0.35], b: [0, 1.015, -0.52], r: 0.046, r2: 0.032, bone: B, k: 0.08 },
    ...pairs({ a: [0.095, 0.95, 0.27], b: [0.120, 0.71, 0.36], r: 0.118, r2: 0.082, sq: [0.7, 1, 1], k: 0.08 }, 'fl'), ...pairs({ a: [0.116, 0.70, 0.342], b: [0.112, 0.40, 0.345], r: 0.066, r2: 0.036, k: 0.05 }, 'fl'), ...pairs({ a: [0.112, 0.375, 0.350], r: 0.042, sq: [0.92, 1.1, 1], k: 0.025 }, 'fl2'), ...pairs({ a: [0.112, 0.35, 0.345], b: [0.112, 0.13, 0.342], r: 0.027, r2: 0.0235, k: 0.02 }, 'fl2'), ...pairs({ a: [0.112, 0.120, 0.342], r: 0.031, k: 0.016 }, 'fl2'), ...pairs({ a: [0.112, 0.10, 0.348], b: [0.112, 0.060, 0.364], r: 0.0255, r2: 0.028, k: 0.012 }, 'fl2'), ...pairs({ a: [0.112, 0.046, 0.368], b: [0.112, 0.020, 0.376], r: 0.033, r2: 0.039, sq: [0.95, 0.8, 1.15], k: 0.006 }, 'fl2'),
    ...pairs({ a: [0.092, 0.87, -0.42], b: [0.112, 0.63, -0.405], r: 0.155, r2: 0.092, sq: [0.68, 1, 1.05], k: 0.08 }, 'bl'), ...pairs({ a: [0.112, 0.64, -0.40], b: [0.108, 0.475, -0.515], r: 0.074, r2: 0.040, sq: [0.8, 1, 1], k: 0.05 }, 'bl'), ...pairs({ a: [0.108, 0.455, -0.538], r: 0.040, sq: [0.8, 1.1, 1], k: 0.03 }, 'bl2'), ...pairs({ a: [0.108, 0.43, -0.528], b: [0.108, 0.13, -0.497], r: 0.030, r2: 0.0245, k: 0.02 }, 'bl2'), ...pairs({ a: [0.108, 0.120, -0.496], r: 0.032, k: 0.016 }, 'bl2'), ...pairs({ a: [0.108, 0.10, -0.489], b: [0.108, 0.060, -0.474], r: 0.026, r2: 0.0285, k: 0.012 }, 'bl2'), ...pairs({ a: [0.108, 0.046, -0.470], b: [0.108, 0.020, -0.462], r: 0.032, r2: 0.0375, sq: [0.95, 0.8, 1.15], k: 0.006 }, 'bl2'),
    // Neck with a short mane that stands up
    { a: [0, 0.93, 0.36], b: [0, 1.12, 0.53], r: 0.182, r2: 0.130, sq: [0.56, 1, 1], bone: 'neck', k: 0.08 }, { a: [0, 1.12, 0.53], b: [0, 1.30, 0.665], r: 0.130, r2: 0.092, sq: [0.62, 1, 1], bone: 'neck2', k: 0.05 }, { a: [0, 1.105, 0.27], b: [0, 1.255, 0.435], r: 0.026, r2: 0.036, sq: [0.36, 1, 1], bone: 'neck', k: 0.02 }, { a: [0, 1.255, 0.435], b: [0, 1.410, 0.625], r: 0.036, r2: 0.034, sq: [0.36, 1, 1], bone: 'neck2', k: 0.02 },
    // A long straight face, heavy cheeks, a soft square muzzle
    { a: [0, 1.348, 0.715], r: 0.082, sq: [0.98, 0.95, 1], bone: 'head', k: 0.04 }, { a: [0, 1.325, 0.760], b: [0, 1.120, 0.982], r: 0.076, r2: 0.048, sq: [0.94, 1, 1], bone: 'head', k: 0.04 }, ...both({ a: [0.040, 1.255, 0.748], b: [0.030, 1.165, 0.870], r: 0.060, r2: 0.034, bone: 'head', k: 0.035 }), ...both({ a: [0.066, 1.352, 0.788], r: 0.026, bone: 'head', k: 0.03 }), { a: [0, 1.088, 1.010], r: 0.057, sq: [1.14, 0.95, 0.9], bone: 'head', k: 0.035 }, { a: [0, 1.165, 0.850], b: [0, 1.056, 0.972], r: 0.040, r2: 0.031, bone: 'jaw', k: 0.022 }, { a: [0, 1.044, 0.984], r: 0.029, sq: [1.15, 0.85, 1.1], bone: 'jaw', k: 0.016 }, { a: [0, 1.425, 0.700], b: [0, 1.396, 0.785], r: 0.030, r2: 0.016, sq: [0.8, 1, 1], bone: 'head', k: 0.022 },
    ...pairs({ a: [0.045, 1.400, 0.690], b: [0.058, 1.500, 0.685], r: 0.025, r2: 0.045, sq: [1, 1, 0.44], k: 0.014 }, 'el'), ...pairs({ a: [0.058, 1.500, 0.685], b: [0.080, 1.600, 0.680], r: 0.045, r2: 0.040, sq: [1, 1, 0.44], k: 0.008 }, 'el'), ...pairs({ a: [0.080, 1.600, 0.680], b: [0.102, 1.700, 0.672], r: 0.040, r2: 0.007, sq: [1, 1, 0.44], k: 0.008 }, 'el'),
    { a: [0, 1.020, -0.555], b: [0, 0.840, -0.645], r: 0.030, r2: 0.020, bone: 'tail', k: 0.03 }, { a: [0, 0.840, -0.645], b: [0, 0.660, -0.660], r: 0.020, r2: 0.016, bone: 'tail', k: 0.01 }, { a: [0, 0.660, -0.660], b: [0, 0.420, -0.655], r: 0.022, r2: 0.028, bone: 'tail2', k: 0.012 }, { a: [0, 0.420, -0.655], b: [0, 0.320, -0.650], r: 0.028, r2: 0.006, bone: 'tail2', k: 0.01 }];
  const X = gridLines(-0.26, 0.26, (x) => (Math.abs(x) < 0.13 ? 0.0115 : 0.017)), Y = gridLines(-0.02, 1.74, (y) => (y < 0.14 || y > 1.0 ? 0.0120 : 0.021)), Z = gridLines(-0.74, 1.12, (z) => (z > 0.62 ? 0.0115 : 0.021));
  return buildFine({ prims, bones, grid: [X, Y, Z], k: 0.07, skinSoft: 0.024, carve: [...both({ a: EYE, r: 0.0205, k: 0.007 }), ...both({ a: NOSE, r: 0.0125, k: 0.008 }), ...ear.flatMap((y) => both({ a: [lerp(0.052, 0.090, (y - 1.455) / 0.19), y, 0.722 - (y - 1.455) * 0.06], r: y > 1.62 ? 0.026 : 0.032, k: 0.012 }))] });
});
/** 0 fawn, 1 russet, 2 chocolate, 3 grey-brown, 4 pale sand. Muzzle, eye rings and belly are pale on every one of them. */
const COATS = [{ c: [0.44, 0.235, 0.125], dark: [0.10, 0.055, 0.035], pale: [0.74, 0.68, 0.58], cross: 1 }, { c: [0.36, 0.165, 0.080], dark: [0.075, 0.035, 0.022], pale: [0.72, 0.65, 0.56], cross: 0.8 }, { c: [0.088, 0.044, 0.036], dark: [0.022, 0.014, 0.012], pale: [0.62, 0.56, 0.48], cross: 0.2, leg: 0.35 }, { c: [0.29, 0.225, 0.165], dark: [0.065, 0.050, 0.040], pale: [0.70, 0.67, 0.62], cross: 1 }, { c: [0.60, 0.41, 0.26], dark: [0.17, 0.105, 0.065], pale: [0.80, 0.75, 0.66], cross: 0.9 }];

export function makeDonkey(kind = 0) {
  const K = COATS[kind % COATS.length], m = once('donkey' + (kind % COATS.length) + photo.on, () => coat(donkeyBody(), (x, y, z, n, bone) => {
    const ax = Math.abs(x), s = noise2(x * 34 + 9, z * 34 + y * 24 + 9), big = fbm(x * 5 + y * 4 + kind * 9 + 20, z * 5 + 20, 2), leg = /^[fb][lr]/.test(bone); let c = K.c.map((v) => v * (0.80 + s * 0.24 + big * 0.18)), fur = 0.8;
    if (bone === 'el' || bone === 'er') { const mid = lerp(0.050, 0.102, smooth(1.41, 1.70, y)), e = Math.abs(ax - mid) / lerp(0.040, 0.012, smooth(1.60, 1.70, y)); return n[2] > 0.25 ? [...mix(mix(K.pale, [0.30, 0.20, 0.15], smooth(0.5, 0.1, e) * 0.6), K.dark, Math.max(smooth(0.72, 0.98, e) * 0.9, smooth(1.61, 1.67, y))), 1.1] : [...mix(c, K.dark, smooth(1.60, 1.67, y) * 0.95), 0.5]; }
    if (/^tail/.test(bone)) return [...mix(c, K.dark, smooth(0.72, 0.64, y)), y < 0.66 ? 1.5 : 0.6];
    if (bone === 'head' || bone === 'jaw') {
      const along = (z - 0.70) * 0.74 + (1.33 - y) * 0.67, ring = Math.hypot(ax - EYE[0], (y - EYE[1]) * 1.1, z - EYE[2]), nose = Math.hypot(ax - NOSE[0], y - NOSE[1], z - NOSE[2]); c = mix(c, K.pale, smooth(0.21, 0.29, along + (s - 0.5) * 0.03)); c = mix(c, K.pale, smooth(0.056, 0.036, ring) * 0.62 + (bone === 'jaw' ? 0.7 : 0)); c = mix([0.022, 0.016, 0.014], c, smooth(0.0255, 0.0325, ring));
      if (y > 1.395 && ax < 0.045) { c = mix(K.c, K.dark, 0.35); fur = 1.8; } c = mix(c, [0.17, 0.155, 0.15], smooth(1.03, 1.06, z) * 0.6); c = mix([0.03, 0.024, 0.024], c, smooth(0.013, 0.019, nose)); if (Math.abs(y - 1.062 - (1.0 - z) * 0.55) < 0.0055 && z > 0.945) c = mix(c, [0.07, 0.055, 0.05], 0.85); if (z > 0.955) fur = 0.12; return [...c, fur];
    }
    if (/^neck/.test(bone) && ax < 0.015 && n[1] > -0.2 && y - 1.105 > (z - 0.27) * 0.86 - 0.004) return [...mix(K.dark, K.c, (s - 0.4) * 0.5), 1.8];
    c = mix(c, K.pale, smooth(-0.25, -0.75, n[1]) * smooth(0.84, 0.74, y) * (leg ? 0.7 : 1)); if (bone === 'neck') c = mix(c, K.pale, smooth(0.05, 0, ax) * smooth(0.1, -0.5, n[1]) * 0.7);
    // The dark line down the back, and the cross over the shoulders
    c = mix(c, K.dark, smooth(0.022, 0.010, ax) * smooth(0.6, 0.85, n[1]) * smooth(0.98, 1.02, y) * 0.85); c = mix(c, K.dark, smooth(0.026, 0.012, Math.abs(z - 0.255)) * smooth(0.80, 0.93, y) * smooth(0.36, 0.30, z) * K.cross * 0.8);
    if (leg) { const low = smooth(0.62, 0.42, y); c = mix(c, K.pale, low * (K.leg ?? 0.62) + smooth(0.02, -0.5, n[0] * Math.sign(x)) * 0.25 * low); c = mix(c, K.dark, smooth(0.11, 0.07, y) * 0.4); fur = lerp(0.3, 0.8, smooth(0.3, 0.6, y)); if (y < 0.054) { c = [0.055, 0.047, 0.042].map((v) => v * (0.8 + s * 0.4)); fur = 0; } }
    return [...c, fur];
  }, photo.on ? 12 : 5, photo.on ? 0.0125 : 0));
  return new Donkey(m, photo.on ? once('donkeycoat', () => fine({ cell: 0.0024 })) : [once('donkeyskin', () => skin({ roughness: 0.85 })), once('donkeyhair', () => furMaterial({ length: 0.018, density: 130, curl: 0.35 }))]);
}

// ---- Baby donkeys ----

const LEGS = ['bl', 'fl', 'br', 'fr'], FEYE = [0.067, 1.122, 0.573], FNOSE = [0.0285, 0.953, 0.762], SOLE = 0.70;
/** Walk, trot, canter, gallop: the speed from and up to which it is used, how much of a stride a foot is on the ground, how far it reaches, when each foot lands, how far knee and hock fold, how high the body bounces and how far it rocks. */
const GAITS = [{ v: [0, 1.5], D: 0.62, A: 0.36, at: [0, 0.25, 0.5, 0.75], knee: 0.95, hock: 0.55, hop: 0.007, rock: 0 }, { v: [3, 4.6], D: 0.42, A: 0.50, at: [0, 0.5, 0.5, 1], knee: 1.25, hock: 0.8, hop: 0.022, rock: 0 }, { v: [6.6, 9.8], D: 0.30, A: 0.70, at: [-0.2, 0.08, 0.5, 0.8], knee: 1.5, hock: 1.05, hop: 0.045, rock: 0.085 }, { v: [12.4, 99], D: 0.24, A: 0.80, at: [-0.39, 0.07, 0.5, 0.95], knee: 1.65, hock: 1.2, hop: 0.05, rock: 0.095 }];

/** A donkey a few months old: nearly as long in the leg as its mother, half as long in the body, and not yet sure about walking when it could run. */
class Foal extends Young {
  constructor(model, mats) { super(model, mats, 0.75, [FEYE, 0.0185, 0.22], 0.245, 0.55); this.ear = this.nod = this.jaw = this.turn = this.beat = this.doze = 0; this.pace = 0; this.side = Math.random() < 0.5 ? 1 : -1; this.steps = 0; this.shell = this.mesh.children.find((c) => c.isSkinnedMesh); this.rest = {}; for (const n of LEGS) { this.rest[n] = this.b[n].position.clone(); this.rest[n + '2'] = this.b[n + '2'].position.clone(); } }
  /** Legs, and the back they carry. */
  animate(dt, v, down) {
    this.clock += dt; this.graze = damp(this.graze, down ? 1 : 0, 2, dt); let i = 0; while (i < 3 && v > GAITS[i].v[1]) i++; const P = GAITS[Math.max(0, i - 1)], Q = GAITS[i], k = i ? clamp((v - P.v[1]) / (Q.v[0] - P.v[1])) : 0, a = i ? P : Q, mixed = (n) => lerp(a[n], Q[n], k);
    const D = mixed('D'), A = mixed('A') * Math.min(1, Math.sqrt(v / 1.1)), rock = mixed('rock'), fast = smooth(4.6, 7, v), slide = 0.05 * fast, tan = Math.tan(Math.max(A, 0.1)), go = (this.gait = damp(this.gait || 0, Math.min(1, v * 3), 8, dt)), up = 1 - this.air; if (v > 0.03) this.beat += (dt * v * D) / (2 * (SOLE * tan + slide)) * up;
    const p = this.beat * TAU, hop = mixed('hop') * go * up, tilt = -Math.cos(p - 0.62 * TAU) * rock * go * up, y = lerp(-Math.cos(2 * (p - (D / 2) * TAU)), -Math.cos(p - 0.95 * TAU), fast) * hop, b = this.b; b.body.position.y = 0.75 + y - this.graze * 0.03 * (1 - go); b.body.rotation.set(tilt, 0, Math.sin(p) * 0.02 * go * (1 - fast)); this.sway = p; this.rise = y; this.tilt = tilt; this.down = 0;
    LEGS.forEach((n, j) => {
      const back = n[0] === 'b', u = (((this.beat - lerp(a.at[j], Q.at[j], k)) % 1) + 1) % 1, on = u < D, w = (u - D) / (1 - D), q = on ? lerp(-1, 1, u / D) : lerp(1, -1, smooth(0, 1, w)), lift = on ? 0 : Math.sin(w * Math.PI), th = Math.atan(q * tan) * go; let hip = th + lift * (back ? 0.16 : -0.34) * go, fold = lift * (back ? -mixed('hock') : mixed('knee')) * go, long = 0;
      // On the ground the leg is as long as it has to be: bent when the back is low, stretched at the ends of the stride
      if (on) { this.down |= 1 << j; const r = (SOLE + y - this.graze * 0.03 * (1 - go) - Math.sin(tilt) * this.rest[n].z) / Math.cos(th) / SOLE; if (r < 1) { const f = 2 * Math.acos(Math.max(r, 0.86)); hip += f * (back ? 0.5 : -0.5); fold += f * (back ? -1 : 1); } else long = Math.min(r - 1, 0.1) * SOLE; }
      hip -= tilt; const L = b[n], K = b[n + '2']; L.rotation.set(hip, 0, 0); K.rotation.x = fold; L.position.z = this.rest[n].z - q * slide * go; K.position.y = damp(K.position.y, this.rest[n + '2'].y - long, 40, dt);
    }); const wide = this.graze * (1 - go); b.fl.rotation.x -= 0.34 * wide; b.fr.rotation.x += 0.26 * wide; b.fl.rotation.z = 0.10 * wide; b.fr.rotation.z = -0.10 * wide;
  }
  /** s: { down: grazing, lie, reach: stretching to sniff, ears: -1 back .. 1 up, yaw: where the head turns, raise: head up, jaw: mouth open, air: off the ground, vy: going up or down } */
  pose(dt, speed, s) {
    this.animate(dt, speed, s.down); const b = this.b, t = this.clock, lie = (this.lie = damp(this.lie, s.lie ? 1 : 0, 2.6, dt)), a = (this.air = damp(this.air, s.air ? 1 : 0, 16, dt)), g = this.graze * (1 - lie), go = this.gait, p = this.sway, vy = clamp((s.vy || 0) / 6, -1, 1); this.reach = damp(this.reach, s.reach || 0, 4, dt); this.ear = damp(this.ear, s.ears || 0, 7, dt); this.turn = damp(this.turn, clamp(s.yaw || 0, -1.1, 1.1), 4, dt); this.nod = damp(this.nod, s.raise || 0, 5, dt); this.jaw = damp(this.jaw, s.jaw || 0, 14, dt); this.doze = damp(this.doze, s.sleep ? lie : 0, 1.2, dt);
    // Lying down the legs are folded under. In a leap the front ones tuck up and then reach for the ground, the hind ones push and follow
    b.body.position.y = lerp(b.body.position.y, this.low + Math.sin(t * 1.7) * 0.003, lie); b.body.rotation.x += -vy * 0.3 * a; this.tilt += -vy * 0.3 * a;
    for (const n of LEGS) { const f = n[0] === 'f', H = b[n].rotation, K = b[n + '2'].rotation, up = Math.max(0, vy), dn = Math.max(0, -vy); H.x = lerp(lerp(H.x, f ? -0.75 * (1 - dn * 0.4) : lerp(0.15, 0.75, up) - dn * 0.35, a), -1.42, lie); K.x = lerp(lerp(K.x, f ? lerp(1.5, 0.25, dn) : lerp(-0.7, -0.15, up), a), f ? 2.94 : 2.96, lie); b[n].position.z = lerp(b[n].position.z, this.rest[n].z + (f ? 0 : 0.05), lie); }
    const chew = Math.sin(t * 7.6) * smooth(0.2, 0.6, Math.sin(t * 0.43)), idle = 1 - g, glance = Math.sin(t * 0.37 + this.side) * 0.26 * idle * (1 - Math.min(1, Math.abs(s.yaw || 0) * 3)) * (1 - go), yaw = this.turn * idle + glance, fast = smooth(4, 9, speed);
    b.neck.rotation.set(g * 1.95 - this.nod * 0.3 + Math.sin(t * 0.7) * 0.03 * (1 - go) + Math.cos(p * 2 + 0.6) * 0.04 * go * (1 - fast) + fast * 0.30 * (1 - a) - this.tilt * 0.9 + this.reach * 0.95 + this.doze * 0.8, yaw * 0.42 + Math.sin(t * 0.23) * 0.2 * g, 0, 'YXZ'); b.neck2.rotation.set(g * 0.5 - this.nod * 0.1 + this.reach * 0.35 + this.doze * 0.25 + fast * 0.08, yaw * 0.28, 0, 'YXZ');
    b.head.rotation.set(-g * 1.05 - this.doze * 0.2 + chew * 0.03 * g - this.nod * 0.4 + Math.cos(p * 2) * 0.03 * go * (1 - fast) - this.reach * 0.5 - fast * 0.34 - this.tilt * 0.3, yaw * 0.4, Math.sin(t * 0.43) * 0.09 * idle * (1 - go), 'YXZ'); b.jaw.rotation.x = this.jaw * 0.42 + Math.max(0, chew) * 0.07 * Math.max(g, 0.25);
    const flick = (k) => Math.max(0, Math.sin(t * 0.91 + k) - 0.94) * 9 * Math.sin(t * 33), lazy = Math.max(0, -this.ear), up = Math.max(0, this.ear), flap = Math.cos(p + 0.9) * 0.16 * go * fast + clamp((s.vy || 0) * 0.05, -0.3, 0.3) * a; for (const [n, q, k] of [['el', 1, 0], ['er', -1, 2.1]]) b[n].rotation.set(lerp(-0.12 + Math.sin(t * 0.41 + k) * 0.18, 0.14, up) - lazy * 0.75 + flap, 0, q * (lerp(-0.40 + Math.sin(t * 0.33 + k) * 0.12, 0.02, up) + flick(k)));
    const w = Math.max(0, Math.sin(t * 0.61 + this.side * 2)), sway = Math.sin(t * 6.4) * 0.5 * w * w * (1 - fast) + Math.sin(p) * 0.1 * go; b.tail.rotation.set(0.06 + go * 0.12 + fast * 0.75 + a * 0.5, 0, sway); b.tail2.rotation.set(-fast * 0.35, 0, damp(b.tail2.rotation.z, sway * 1.5, 8, dt));
    this.blink -= dt; if (this.blink < -0.12) this.blink = 1.5 + Math.random() * 4; this.eyes.scale.y = this.blink < 0 || (this.lie > 0.8 && s.sleep) ? 0.12 : 1;
  }
  detail(d) { this.shell.visible = d < 16; this.eyes.visible = d < 45; }
}

const foalBody = () => once('foalbody', () => {
  const bones = { body: { pos: [0, 0.75, 0] }, neck: { parent: 'body', pos: [0, 0.80, 0.235] }, neck2: { parent: 'neck', pos: [0, 0.955, 0.375] }, head: { parent: 'neck2', pos: [0, 1.118, 0.488] }, jaw: { parent: 'head', pos: [0, 1.040, 0.555] }, el: { parent: 'head', pos: [0.038, 1.198, 0.492] }, er: { parent: 'head', pos: [-0.038, 1.198, 0.492] }, tail: { parent: 'body', pos: [0, 0.865, -0.372] }, tail2: { parent: 'tail', pos: [0, 0.655, -0.432] } };
  for (const [n, s] of [['l', 1], ['r', -1]]) Object.assign(bones, { ['f' + n]: { parent: 'body', pos: [0.080 * s, SOLE, 0.235] }, ['f' + n + '2']: { parent: 'f' + n, pos: [0.080 * s, 0.357, 0.249] }, ['b' + n]: { parent: 'body', pos: [0.074 * s, SOLE, -0.270] }, ['b' + n + '2']: { parent: 'b' + n, pos: [0.076 * s, 0.412, -0.365] } });
  const B = 'body', prims = [
    // A short deep body with the belly still tucked up, and a croup as high as the withers
    { a: [0, 0.757, 0.16], b: [0, 0.752, -0.17], r: 0.164, r2: 0.166, sq: [0.86, 1, 1], bone: B }, { a: [0, 0.718, -0.04], r: 0.148, sq: [1, 1, 1.5], bone: B }, { a: [0, 0.735, 0.295], b: [0, 0.732, 0.14], r: 0.110, r2: 0.156, sq: [0.88, 1, 1], bone: B }, { a: [0, 0.892, 0.17], b: [0, 0.882, -0.22], r: 0.030, bone: B, k: 0.07 }, { a: [0, 0.900, 0.18], r: 0.035, bone: B, k: 0.08 }, { a: [0, 0.803, -0.24], b: [0, 0.785, -0.33], r: 0.131, r2: 0.104, bone: B }, { a: [0, 0.900, -0.25], b: [0, 0.872, -0.36], r: 0.034, r2: 0.024, bone: B, k: 0.07 },
    // Long legs with knees and hocks that are too big for them
    ...pairs({ a: [0.068, 0.815, 0.195], b: [0.084, 0.62, 0.255], r: 0.084, r2: 0.060, sq: [0.72, 1, 1], k: 0.07 }, 'fl'), ...pairs({ a: [0.082, 0.61, 0.245], b: [0.080, 0.375, 0.247], r: 0.049, r2: 0.0295, k: 0.04 }, 'fl'), ...pairs({ a: [0.080, 0.352, 0.251], r: 0.0390, sq: [0.94, 1.12, 1], k: 0.022 }, 'fl2'), ...pairs({ a: [0.080, 0.325, 0.247], b: [0.080, 0.122, 0.245], r: 0.0230, r2: 0.0195, k: 0.018 }, 'fl2'), ...pairs({ a: [0.080, 0.112, 0.245], r: 0.0275, k: 0.014 }, 'fl2'), ...pairs({ a: [0.080, 0.094, 0.250], b: [0.080, 0.056, 0.264], r: 0.0210, r2: 0.0230, k: 0.01 }, 'fl2'), ...pairs({ a: [0.080, 0.043, 0.268], b: [0.080, 0.018, 0.275], r: 0.0265, r2: 0.0310, sq: [0.95, 0.8, 1.15], k: 0.005 }, 'fl2'),
    ...pairs({ a: [0.066, 0.765, -0.285], b: [0.080, 0.575, -0.270], r: 0.110, r2: 0.066, sq: [0.70, 1, 1.05], k: 0.07 }, 'bl'), ...pairs({ a: [0.080, 0.585, -0.265], b: [0.076, 0.435, -0.350], r: 0.053, r2: 0.0310, sq: [0.84, 1, 1], k: 0.04 }, 'bl'), ...pairs({ a: [0.076, 0.415, -0.368], r: 0.0360, sq: [0.82, 1.15, 1], k: 0.024 }, 'bl2'), ...pairs({ a: [0.076, 0.390, -0.360], b: [0.076, 0.122, -0.336], r: 0.0250, r2: 0.0200, k: 0.018 }, 'bl2'), ...pairs({ a: [0.076, 0.112, -0.335], r: 0.0280, k: 0.014 }, 'bl2'), ...pairs({ a: [0.076, 0.094, -0.329], b: [0.076, 0.056, -0.316], r: 0.0210, r2: 0.0230, k: 0.01 }, 'bl2'), ...pairs({ a: [0.076, 0.043, -0.312], b: [0.076, 0.018, -0.305], r: 0.0260, r2: 0.0305, sq: [0.95, 0.8, 1.15], k: 0.005 }, 'bl2'),
    { a: [0, 0.800, 0.255], b: [0, 0.955, 0.375], r: 0.122, r2: 0.088, sq: [0.62, 1, 1], bone: 'neck', k: 0.07 }, { a: [0, 0.955, 0.375], b: [0, 1.105, 0.470], r: 0.088, r2: 0.067, sq: [0.68, 1, 1], bone: 'neck2', k: 0.04 }, { a: [0, 0.918, 0.175], b: [0, 1.024, 0.290], r: 0.016, r2: 0.025, sq: [0.5, 1, 1], bone: 'neck', k: 0.018 }, { a: [0, 1.024, 0.290], b: [0, 1.172, 0.408], r: 0.025, r2: 0.028, sq: [0.5, 1, 1], bone: 'neck2', k: 0.018 },
    // A short face under a round forehead
    { a: [0, 1.142, 0.512], r: 0.071, sq: [1, 0.97, 1], bone: 'head', k: 0.035 }, { a: [0, 1.152, 0.545], r: 0.050, bone: 'head', k: 0.04 }, { a: [0, 1.122, 0.545], b: [0, 0.972, 0.700], r: 0.062, r2: 0.0405, sq: [0.96, 1, 1], bone: 'head', k: 0.035 }, ...both({ a: [0.032, 1.072, 0.535], b: [0.025, 1.000, 0.625], r: 0.047, r2: 0.028, bone: 'head', k: 0.03 }), ...both({ a: [0.054, 1.143, 0.564], r: 0.022, bone: 'head', k: 0.026 }), { a: [0, 0.948, 0.722], r: 0.0475, sq: [1.12, 0.95, 0.9], bone: 'head', k: 0.03 }, { a: [0, 1.003, 0.606], b: [0, 0.925, 0.695], r: 0.033, r2: 0.0255, bone: 'jaw', k: 0.018 }, { a: [0, 0.915, 0.703], r: 0.0240, sq: [1.15, 0.85, 1.1], bone: 'jaw', k: 0.014 }, { a: [0, 1.214, 0.492], b: [0, 1.192, 0.572], r: 0.028, r2: 0.015, sq: [0.9, 1, 1], bone: 'head', k: 0.02 },
    ...pairs({ a: [0.038, 1.196, 0.492], b: [0.050, 1.285, 0.488], r: 0.0225, r2: 0.0405, sq: [1, 1, 0.44], k: 0.012 }, 'el'), ...pairs({ a: [0.050, 1.285, 0.488], b: [0.070, 1.375, 0.484], r: 0.0405, r2: 0.0365, sq: [1, 1, 0.44], k: 0.007 }, 'el'), ...pairs({ a: [0.070, 1.375, 0.484], b: [0.090, 1.465, 0.477], r: 0.0365, r2: 0.0065, sq: [1, 1, 0.44], k: 0.007 }, 'el'),
    { a: [0, 0.862, -0.368], b: [0, 0.745, -0.425], r: 0.022, r2: 0.016, bone: 'tail', k: 0.025 }, { a: [0, 0.745, -0.425], b: [0, 0.655, -0.432], r: 0.016, r2: 0.014, bone: 'tail', k: 0.008 }, { a: [0, 0.655, -0.432], b: [0, 0.530, -0.430], r: 0.017, r2: 0.023, bone: 'tail2', k: 0.01 }, { a: [0, 0.530, -0.430], b: [0, 0.460, -0.428], r: 0.023, r2: 0.005, bone: 'tail2', k: 0.008 }];
  const X = gridLines(-0.20, 0.20, (x) => (Math.abs(x) < 0.115 ? 0.0098 : 0.0135)), Y = gridLines(-0.02, 1.50, (y) => (y < 0.13 || y > 0.88 ? 0.0100 : 0.0165)), Z = gridLines(-0.50, 0.81, (z) => (z > 0.43 ? 0.0098 : 0.0165));
  return buildFine({ prims, bones, grid: [X, Y, Z], k: 0.06, skinSoft: 0.022, carve: [...both({ a: FEYE, r: 0.0192, k: 0.006 }), ...both({ a: FNOSE, r: 0.0100, k: 0.007 }), ...[1.248, 1.28, 1.315, 1.35, 1.385, 1.417].flatMap((y) => both({ a: [lerp(0.045, 0.080, (y - 1.248) / 0.17), y, 0.521 - (y - 1.248) * 0.06], r: y > 1.39 ? 0.023 : 0.0285, k: 0.010 }))] });
});

/** kind: the coat of its mother, a shade lighter and much fluffier. */
export function makeFoal(kind = 0) {
  const K = COATS[kind % COATS.length], C = K.c.map((v, i) => lerp(v, K.pale[i], 0.10) * 1.06), m = once('foal' + (kind % COATS.length) + photo.on, () => coat(foalBody(), (x, y, z, n, bone) => {
    const ax = Math.abs(x), s = noise2(x * 40 + 9, z * 40 + y * 28 + 9), big = fbm(x * 6 + y * 5 + kind * 7 + 20, z * 6 + 20, 2), leg = /^[fb][lr]/.test(bone); let c = C.map((v) => v * (0.80 + s * 0.26 + big * 0.18)), fur = 1;
    if (bone === 'el' || bone === 'er') { const mid = lerp(0.043, 0.090, smooth(1.205, 1.465, y)), e = Math.abs(ax - mid) / lerp(0.036, 0.011, smooth(1.375, 1.465, y)); return n[2] > 0.25 ? [...mix(mix(K.pale, [0.34, 0.22, 0.17], smooth(0.5, 0.1, e) * 0.6), K.dark, Math.max(smooth(0.74, 0.98, e) * 0.7, smooth(1.395, 1.445, y) * 0.9)), 0.42] : [...mix(c, K.dark, smooth(1.385, 1.445, y) * 0.9), 0.45]; }
    if (/^tail/.test(bone)) return [...mix(c, K.dark, smooth(0.70, 0.62, y)), y < 0.65 ? 1.1 : 0.6];
    if (bone === 'head' || bone === 'jaw') {
      const along = (z - 0.50) * 0.72 + (1.13 - y) * 0.69, ring = Math.hypot(ax - FEYE[0], (y - FEYE[1]) * 1.1, z - FEYE[2]), nose = Math.hypot(ax - FNOSE[0], y - FNOSE[1], z - FNOSE[2]); fur = 0.62 * smooth(0.27, 0.16, along) + 0.12; c = mix(c, K.pale, smooth(0.145, 0.215, along + (s - 0.5) * 0.03)); c = mix(c, K.pale, smooth(0.050, 0.032, ring) * 0.6 + (bone === 'jaw' ? 0.7 : 0)); c = mix([0.022, 0.016, 0.014], c, smooth(0.0235, 0.030, ring)); fur *= smooth(0.024, 0.045, ring);
      if (y > 1.185 && ax < 0.05) { c = mix(C, K.dark, 0.3 + s * 0.2); fur = 1.7; } c = mix(c, [0.19, 0.17, 0.165], smooth(0.735, 0.762, z) * 0.55); c = mix([0.03, 0.024, 0.024], c, smooth(0.0105, 0.016, nose)); if (Math.abs(y - 0.926 - (0.712 - z) * 0.55) < 0.0045 && z > 0.668) c = mix(c, [0.08, 0.06, 0.055], 0.8); return [...c, fur];
    }
    if (/^neck/.test(bone) && ax < 0.017 && n[1] > -0.2 && y - 0.918 > (z - 0.175) * 0.98 - 0.006) return [...mix(K.dark, C, 0.12 + s * 0.35), 1.35];
    c = mix(c, K.pale, smooth(-0.2, -0.75, n[1]) * smooth(0.74, 0.64, y) * (leg ? 0.7 : 1)); if (bone === 'neck') c = mix(c, K.pale, smooth(0.05, 0, ax) * smooth(0.1, -0.5, n[1]) * 0.6);
    c = mix(c, K.dark, smooth(0.020, 0.008, ax) * smooth(0.55, 0.85, n[1]) * smooth(0.85, 0.89, y) * 0.8); c = mix(c, K.dark, smooth(0.024, 0.010, Math.abs(z - 0.185)) * smooth(0.70, 0.82, y) * smooth(0.29, 0.24, z) * K.cross * 0.75);
    if (leg) { const low = smooth(0.56, 0.36, y); c = mix(c, K.pale, low * (K.leg ?? 0.6) + smooth(0.02, -0.5, n[0] * Math.sign(x)) * 0.25 * low); c = mix(c, K.dark, smooth(0.10, 0.065, y) * 0.35); fur = lerp(0.13, 0.9, smooth(0.36, 0.60, y)); if (y < 0.050) { c = [0.060, 0.052, 0.046].map((v) => v * (0.8 + s * 0.4)); fur = 0; } }
    return [...c, fur];
  }, photo.on ? 13 : 7, photo.on ? 0.021 : 0));
  return new Foal(m, photo.on ? once('foalcoat', () => fine({ cell: 0.0022 })) : [once('donkeyskin', () => skin({ roughness: 0.85 })), once('foalhair', () => furMaterial({ length: 0.030, density: 118, curl: 0.6 }))]);
}

// ---- Cattle ----

/** Two short horns that curve up, for a head bone resting at [0, 1.37, 1.1]. */
const horns = () => once('horns', () => mergeGeometries([1, -1].map((s) => {
  const c = new THREE.CatmullRomCurve3([[0.045, 0.085, -0.005], [0.10, 0.105, -0.005], [0.155, 0.135, 0.01], [0.175, 0.20, 0.045], [0.165, 0.25, 0.075]].map(([x, y, z]) => new THREE.Vector3(x * s, y, z))), g = new THREE.TubeGeometry(c, 18, 1, 10), p = g.attributes.position, col = [], v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { const t = Math.floor(i / 11) / 18, q = c.getPointAt(t), r = lerp(0.024, 0.004, t ** 1.3) * (1 + Math.max(0, Math.sin(t * 60)) * 0.05 * (1 - t)); v.fromBufferAttribute(p, i).sub(q).setLength(r).add(q); p.setXYZ(i, v.x, v.y, v.z); col.push(...mix([0.50, 0.42, 0.31], [0.06, 0.048, 0.04], smooth(0.6, 0.95, t))); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
})));
const untag = (c) => { c.tags.forEach((t) => t.removeFromParent()); return c; };
/** The farm's cow in the brown and white of the island: leaner, with horns, no tags in her ears, nobody's property. */
class RangeCow extends Cow {
  constructor(look) { super(look); untag(this); const h = new THREE.Mesh(horns(), once('hornmat', () => skin({ roughness: 0.4 }))); h.castShadow = true; this.b.head.add(h); this.group.scale.set(0.89, 0.97, 0.97); this.turn = 0; this.ear = 0; }
  animate(dt, v, down) { super.animate(dt, v, down); stride(this, dt, v, { leg: 0.96, swing: 0.32 }); }
  /** s: { down, ears, yaw, raise } */
  pose(dt, v, s) { this.animate(dt, v, s.down); const b = this.b, k = 1 - this.graze; this.turn = damp(this.turn, clamp(s.yaw || 0, -1, 1), 2, dt); this.ear = damp(this.ear, s.ears || 0, 6, dt); b.neck.rotation.y += this.turn * 0.4 * k; b.neck2.rotation.y += this.turn * 0.3 * k; b.head.rotation.x -= (s.raise || 0) * 0.3; b.el.rotation.y -= this.ear * 0.3; b.er.rotation.y += this.ear * 0.3; }
}
/** 0 red-brown and white, 1 plain brown. */
export const makeRangeCow = (kind = 0) => new RangeCow([{ seed: 8.4, dark: -0.02, blaze: 0.05, ink: [0.15, 0.052, 0.021] }, { seed: 4.3, dark: 0.6, blaze: 0, ink: [0.20, 0.085, 0.036] }][kind % 2]);
/** White with a brown patch or two and a dark brown front, like the one that stands on South Wells Street. */
export function makeRangeCalf() {
  const c = untag(makeCalf(0, { seed: 9.3, dark: -0.08, blaze: 0.012, front: 0.6, ink: [0.085, 0.036, 0.020] })), young = c.pose.bind(c); c.group.scale.setScalar(1.1);
  c.pose = (dt, v, s) => { young(dt, v, s); if (c.lie < 0.02) stride(c, dt, v, { leg: 0.55, swing: 0.36, scale: 1.1 }); }; return c;
}

/** The stocky white egret that walks beside the cattle and rides on them. */
export function makeCattleEgret() { HERONS.cattle ||= { size: 0.52, body: [0.93, 0.93, 0.91], neck: [0.93, 0.92, 0.89], bill: [0.88, 0.56, 0.06], lore: [0.86, 0.62, 0.10], leg: [0.17, 0.16, 0.07], foot: [0.12, 0.12, 0.06], shaggy: 0.01, wing: [[0.94, 0.94, 0.93], [0.94, 0.94, 0.93]] }; return makeHeron('cattle'); }

// ---- The rooster ----

export function makeRooster() {
  const m = once('rooster', () => {
    const arc = (x, y, z, l, up, r) => { const at = (t) => [x * (1 + t * 0.9), y + 4 * up * t * (1 - 0.93 * t), z - l * t], R = [0.62, 0.92, 1, 1, 0.9, 0.7, 0.2]; return [0, 1, 2, 3, 4, 5].map((i) => ({ a: at(i / 6), b: at((i + 1) / 6), r: r * R[i], r2: r * R[i + 1], bone: 'tail', sq: [0.30, 1, 1], k: 0.005 })); };
    const bones = { body: { pos: [0, 0.235, 0] }, neck: { parent: 'body', pos: [0, 0.29, 0.075] }, head: { parent: 'neck', pos: [0, 0.425, 0.115] }, tail: { parent: 'body', pos: [0, 0.285, -0.12] }, wl: { parent: 'body', pos: [0.065, 0.285, 0.05] }, wr: { parent: 'body', pos: [-0.065, 0.285, 0.05] }, l: { parent: 'body', pos: [0.036, 0.185, -0.005] }, r: { parent: 'body', pos: [-0.036, 0.185, -0.005] } };
    const prims = [{ a: [0, 0.255, 0.055], b: [0, 0.255, -0.085], r: 0.092, r2: 0.066, bone: 'body', sq: [0.82, 1, 1] }, { a: [0, 0.268, 0.085], b: [0, 0.418, 0.112], r: 0.070, r2: 0.032, bone: 'neck', sq: [0.9, 1, 1], k: 0.03 }, { a: [0, 0.437, 0.120], r: 0.0315, bone: 'head', sq: [0.86, 1, 1.05], k: 0.012 }, { a: [0, 0.435, 0.146], b: [0, 0.424, 0.180], r: 0.0115, r2: 0.004, bone: 'head', k: 0.006 },
      ...[[0.150, 0.468, 0.012], [0.134, 0.486, 0.013], [0.114, 0.493, 0.013], [0.094, 0.486, 0.0125], [0.077, 0.469, 0.011]].map(([z, y, r]) => ({ a: [0, 0.462, lerp(z, 0.115, 0.4)], b: [0, y, z], r: 0.016, r2: r * 0.55, bone: 'head', sq: [0.42, 1, 1], k: 0.004 })), ...both({ a: [0.009, 0.412, 0.142], b: [0.011, 0.384, 0.145], r: 0.0095, r2: 0.0125, bone: 'head', sq: [0.5, 1, 1], k: 0.004 }), ...both({ a: [0.071, 0.285, 0.045], b: [0.058, 0.245, -0.090], r: 0.049, r2: 0.022, bone: 'wl', boneR: 'wr', sq: [0.42, 1, 1], k: 0.012 }),
      ...both({ a: [0.036, 0.185, -0.005], b: [0.036, 0.110, 0.004], r: 0.037, r2: 0.014, bone: 'l', boneR: 'r', k: 0.025 }), ...both({ a: [0.036, 0.110, 0.004], b: [0.036, 0.012, 0], r: 0.0095, r2: 0.0085, bone: 'l', boneR: 'r', k: 0.006 }), ...[1, -1].flatMap((s) => [[-0.022, 0.046], [0, 0.056], [0.022, 0.046], [0, -0.028]].map(([x, z]) => ({ a: [s * 0.036, 0.009, 0], b: [s * 0.036 + x, 0.006, z], r: 0.0075, r2: 0.005, bone: s > 0 ? 'l' : 'r', k: 0.005 }))),
      { a: [0, 0.285, -0.09], b: [0, 0.375, -0.165], r: 0.052, r2: 0.028, bone: 'tail', sq: [0.6, 1, 1], k: 0.03 }, ...arc(0.006, 0.325, -0.115, 0.27, 0.165, 0.021), ...arc(-0.012, 0.318, -0.12, 0.27, 0.130, 0.021), ...arc(0.018, 0.312, -0.12, 0.23, 0.100, 0.020), ...arc(-0.020, 0.300, -0.12, 0.21, 0.068, 0.019), ...arc(0.012, 0.290, -0.115, 0.17, 0.040, 0.018)];
    return buildCreature({ prims, bones, cell: 0.0086, k: 0.03, skinSoft: 0.010, color: (x, y, z, n, bone) => {
      const s = noise2(x * 70 + 9, z * 55 + y * 55 + 9), fine = 0.72 + noise2(x * 190 + 9, y * 90 + z * 60 + 9) * 0.5, ax = Math.abs(x); if ((bone === 'l' || bone === 'r') && y < 0.112) return [0.66, 0.42, 0.08];
      if (bone === 'head') { if (y > 0.4635 || y < 0.409 || (z > 0.118 && y < 0.437 && z < 0.151 && ax > 0.012)) return [0.60, 0.020, 0.014]; if (z > 0.149) return [0.62, 0.42, 0.14]; return [0.62, 0.23, 0.045].map((v) => v * fine); } if (bone === 'neck') return mix([0.80, 0.36, 0.055], [0.50, 0.125, 0.018], smooth(0.40, 0.27, y) + (s - 0.5) * 0.5).map((v) => v * fine);
      if (bone === 'tail') return mix([0.014, 0.030, 0.026], [0.018, 0.085, 0.062], smooth(0.35, 0.8, s) * 0.8).map((v) => v * (0.8 + fine * 0.4)); if (bone === 'wl' || bone === 'wr') return z > 0.0 ? [0.30, 0.050, 0.014].map((v) => v * fine) : z > -0.045 ? [0.016, 0.052, 0.044] : [0.19, 0.062, 0.018].map((v) => v * fine); if (n[1] > 0.35 && z < 0.05) return mix([0.30, 0.045, 0.012], [0.52, 0.17, 0.028], smooth(-0.02, -0.10, z)).map((v) => v * fine); return [0.018, 0.018, 0.019].map((v) => v * (0.7 + fine));
    } });
  });
  const { mesh, bones: b } = instantiate(m, once('plume', () => skin({ roughness: 0.55 }))), group = new THREE.Group(); group.add(mesh); group.scale.setScalar(1.12); beads(b.head, [0, 0.425, 0.115], [0.0265, 0.445, 0.128], 0.0055); let ph = 0, crow = 0, peck = 0, flap = 0, t = Math.random() * 9;
  return { group, bones: b,
    /** s: { v, crow: 0..1, peck, flap } */
    pose(dt, s) {
      const w = clamp(s.v * 1.4); t += dt; ph += dt * (2 + s.v * 7.5); crow = damp(crow, s.crow || 0, 7, dt); peck = damp(peck, s.peck ? 1 : 0, 6, dt); flap = damp(flap, s.flap || 0, 10, dt); const jab = peck * (1 + Math.max(0, Math.sin(t * 9)) * 0.25), step = (ph / Math.PI) % 1; for (const [k, o] of [['l', 0], ['r', Math.PI]]) b[k].rotation.x = Math.sin(ph + o) * 0.62 * w - crow * -0.28 - jab * 0.62;
      b.body.rotation.x = jab * 0.62 - crow * 0.30; b.body.position.y = 0.235 + Math.abs(Math.sin(ph)) * 0.008 * w; b.neck.rotation.set(jab * 0.95 - crow * 0.14 + (step < 0.5 ? step : 1 - step) * 0.34 * w, Math.sin(t * 0.9) > 0.6 ? 0.35 : Math.sin(t * 0.6) < -0.7 ? -0.35 : 0, 0, 'YXZ'); b.head.rotation.x = jab * 0.25 - crow * 0.42; b.tail.rotation.x = crow * 0.22 + Math.sin(ph * 2) * 0.03 * w; const f = flap * (0.9 + Math.sin(t * 27) * 0.7); b.wl.rotation.z = f; b.wr.rotation.z = -f;
    } };
}
