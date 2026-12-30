import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildCreature, instantiate } from '../world/creature.js';
import { Kit } from '../world/kit.js';
import { patch, GLSL_BUMP, FOLIAGE_NORMAL } from '../world/materials.js';
import { canvasTexture } from '../world/textures.js';
import { noise2, lerp, damp, clamp, smooth, rng, TAU } from '../core/util.js';

const V = THREE.Vector3, Q = THREE.Quaternion, SIZE = 1.24, HEAD = 1.12;
export const both = (o) => [o, { ...o, a: [-o.a[0], o.a[1], o.a[2]], b: o.b && [-o.b[0], o.b[1], o.b[2]] }];
export const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
export const bell = (d, w) => Math.exp(-(d * d) / (w * w));
const vec = (a) => `vec3(${a.map((v) => v.toFixed(4)).join(',')})`;

// Rest pose of the left arm (the right one is its mirror image). Shader and skeleton both use it.
const SH = [0.214, 0.93, -0.062], EL = [0.392, 0.702, -0.02], WR = [0.412, 0.612, 0.232], NECK = [0, 1.0, -0.045];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), dir = (a, b) => { const l = dist(a, b); return b.map((v, i) => (v - a[i]) / l); };
const L1 = dist(SH, EL), L2 = dist(EL, WR), UA = dir(SH, EL), FA = dir(EL, WR);

// ---------------------------------------------------------------- shapes

const EYE = [0.0345, 0.012, 0.0635];
function headGeo() {
  const skin = [0.60, 0.335, 0.225], ruddy = [0.62, 0.185, 0.125];
  return buildCreature({ cell: 0.0061, k: 0.022, bones: { head: { pos: [0, 0, 0] } }, prims: [
    { a: [0, 0.026, -0.014], r: 0.089, bone: 'head', sq: [0.95, 1.04, 1.06] }, { a: [0, -0.008, 0.016], b: [0, -0.066, 0.028], r: 0.069, r2: 0.056, bone: 'head' },
    { a: [-0.036, 0.0335, 0.0675], b: [0.036, 0.0335, 0.0675], r: 0.0165, bone: 'head', k: 0.018 }, ...both({ a: [0.0435, -0.0225, 0.0555], r: 0.0275, bone: 'head', k: 0.018 }),
    { a: [0, 0.018, 0.079], b: [0, -0.015, 0.0985], r: 0.0115, r2: 0.016, bone: 'head', k: 0.013 }, { a: [0, -0.0215, 0.1], r: 0.018, bone: 'head', k: 0.012, sq: [1.05, 0.94, 1] }, ...both({ a: [0.0155, -0.0275, 0.0915], r: 0.0108, bone: 'head', k: 0.007 }),
    ...both({ a: [0.0905, 0.0, -0.014], r: 0.026, bone: 'head', sq: [0.4, 1.22, 0.82], k: 0.01 }), { a: [0, -0.06, -0.025], b: [0, -0.135, -0.048], r: 0.06, r2: 0.066, bone: 'head', k: 0.03 },
  ], // Eye sockets are pressed in; so is the bowl of each ear
  displace: (x, y, z) => { const X = Math.abs(x); return (z > 0.03 && y > -0.03 && y < 0.055 && X < 0.075 ? 0.0135 * bell(Math.hypot(X - EYE[0], (y - EYE[1]) * 1.25), 0.0165) : 0) + (X > 0.088 && Math.abs(y) < 0.03 ? 0.004 * bell(Math.hypot(y - 0.002, z + 0.008), 0.012) : 0); },
  color: (x, y, z) => {
    const X = Math.abs(x), n = 0.94 + noise2(x * 160 + 9, y * 160 + z * 90 + 9) * 0.12;
    let c = mix(skin, ruddy, clamp(0.72 * bell(Math.hypot(X - 0.044, y + 0.019, z - 0.076), 0.026) + 0.62 * bell(Math.hypot(x, y + 0.022, z - 0.113), 0.022) + (X > 0.084 ? 0.5 : 0)));
    c = mix(c, [0.42, 0.20, 0.13], 0.5 * bell(Math.hypot(X - EYE[0], y - EYE[1] + 0.002), 0.019)); c = mix(c, [0.26, 0.15, 0.10], smooth(-0.036, -0.06, y) * smooth(0.10, 0.08, z + X * 0.1)); return c.map((v) => v * n);
  } });
}

/** How grey his hair is, 0..1: brown, with two pale streaks down the chin and frosted temples. */
const grey = (x, y, R) => clamp(0.05 + 0.6 * bell(Math.abs(x) - 0.026 - noise2(y * 26 + 9, 4) * 0.012, 0.016) * smooth(-0.05, -0.1, y) + 0.36 * smooth(0.06, 0.085, Math.abs(x)) + (R - 0.5) * 0.34);
const BROWN = [0.13, 0.064, 0.029], SILVER = [0.43, 0.395, 0.345], hairTone = (x, y, r, k = 1) => mix(BROWN, SILVER, grey(x, y, r)).map((v) => v * k);

function beardGeo() {
  return buildCreature({ cell: 0.0068, k: 0.026, skinSoft: 0.02, bones: { jaw: { pos: [0, -0.012, 0.0] }, tip: { parent: 'jaw', pos: [0, -0.098, 0.052] } }, prims: [
    ...both({ a: [0.0835, 0.006, -0.002], b: [0.079, -0.05, 0.018], r: 0.013, r2: 0.022, bone: 'jaw' }), ...both({ a: [0.077, -0.052, 0.02], b: [0.04, -0.094, 0.064], r: 0.025, r2: 0.034, bone: 'jaw' }), { a: [-0.02, -0.098, 0.068], b: [0.02, -0.098, 0.068], r: 0.034, bone: 'jaw' },
    ...both({ a: [0.052, -0.105, 0.036], b: [0.024, -0.165, 0.052], r: 0.038, r2: 0.034, bone: 'tip' }), { a: [0, -0.12, 0.062], b: [0, -0.187, 0.054], r: 0.046, r2: 0.026, bone: 'tip', sq: [1.1, 1, 0.9] },
  ], displace: (x, y, z) => Math.sin(Math.atan2(x, z) * 17 + noise2(y * 24 + 9, x * 20 + 9) * 6) * 0.0022, color: (x, y, z) => [...hairTone(x, y, 0.4, 0.5), smooth(-0.004, -0.03, y)] });
}
function moustacheGeo() {
  return buildCreature({ cell: 0.0048, k: 0.007, bones: { head: { pos: [0, 0, 0] } }, prims: [...both({ a: [0.0055, -0.0395, 0.0958], b: [0.03, -0.0455, 0.0905], r: 0.0066, r2: 0.0078, bone: 'head' }), ...both({ a: [0.03, -0.0455, 0.0905], b: [0.0555, -0.0425, 0.0765], r: 0.0076, r2: 0.0042, bone: 'head' })], color: (x, y) => hairTone(x * 0.6, y, 0.3, 0.5) });
}
function hairGeo() {
  return buildCreature({ cell: 0.0066, k: 0.018, bones: { head: { pos: [0, 0, 0] } }, prims: [
    { a: [0, 0.022, -0.036], r: 0.085, bone: 'head', sq: [1.0, 1.04, 1] }, { a: [0, -0.05, -0.058], r: 0.062, bone: 'head', sq: [1.15, 0.95, 0.75] }, ...both({ a: [0.0775, 0.05, 0.014], b: [0.083, 0.008, 0.004], r: 0.0115, r2: 0.011, bone: 'head' }),
  ], displace: (x, y, z) => Math.sin(Math.atan2(x, z) * 30 + noise2(y * 30 + 9, x * 20 + 9) * 5) * 0.0012, color: (x, y, z) => hairTone(x, y, 0.35, z > -0.01 ? 0.85 : 0.5) });
}

/**
 * Tapered ribbons of hair growing out of a base shape. `root(p, n, R)` returns null to skip a spot, or
 * { d: direction, len, w, pull: bend per step, tone, soft: 0..1 follow the second bone }.
 */
export function grow(base, count, seed, root) {
  const R = rng(seed), P = base.attributes.position, N = base.attributes.normal, SEG = 4, per = SEG * 2 + 1, pos = new Float32Array(count * per * 3), nor = pos.slice(), col = pos.slice(), si = new Uint16Array(count * per * 4), sw = new Float32Array(count * per * 4), ix = [], p = new V(), n = new V(), d = new V(), w = new V(), m = new V();
  let i = 0; for (let tries = 0; i < count && tries < count * 30; tries++) {
    const j = Math.floor(R() * P.count); p.fromBufferAttribute(P, j); n.fromBufferAttribute(N, j); const s = root(p, n, R); if (!s) continue; const o = i * per, step = s.len / SEG; d.copy(s.d).normalize(); p.addScaledVector(n, -0.002);
    w.crossVectors(d, n).normalize(); m.copy(n).addScaledVector(w, (R() - 0.5) * 1.1).normalize(); // each strand leans its own way, so it catches the light on its own
    for (let k = 0; k <= SEG; k++) {
      const t = k / SEG, half = s.w * 0.5 * Math.min(1, 0.55 + t * 1.6) * (1 - t ** 3), a = (o + k * 2) * 3, tone = lerp(0.62, 1.14, Math.min(1, t * 1.5)), soft = s.soft ? s.soft(p) : 0;
      for (const e of k === SEG ? [0] : [0, 1]) { const g = e ? 1 : -1, b = a + e * 3, c = o + k * 2 + e; pos[b] = p.x + w.x * half * g; pos[b + 1] = p.y + w.y * half * g; pos[b + 2] = p.z + w.z * half * g; nor[b] = m.x; nor[b + 1] = m.y; nor[b + 2] = m.z; for (let q = 0; q < 3; q++) col[b + q] = s.tone[q] * tone; si[c * 4 + 1] = s.soft ? 1 : 0; sw[c * 4] = 1 - soft; sw[c * 4 + 1] = soft; }
      p.addScaledVector(d, step); d.add(s.pull).addScaledVector(w, (R() - 0.5) * 0.16).normalize();
    }
    for (let k = 0; k < SEG; k++) { const a = o + k * 2; k === SEG - 1 ? ix.push(a, a + 1, a + 2) : ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } i++;
  }
  const g = new THREE.BufferGeometry(); for (const [name, arr, size] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['skinIndex', si, 4], ['skinWeight', sw, 4]]) g.setAttribute(name, new THREE.BufferAttribute(arr.subarray(0, i * per * size), size)); g.setIndex(ix); return g;
}
/** Drops the triangles nobody can see, such as the skull under the cap. */
export const trim = (g, seen) => { const P = g.attributes.position, ok = Array.from({ length: P.count }, (_, i) => seen(P.getX(i), P.getY(i), P.getZ(i))), a = g.index.array, ix = []; for (let i = 0; i < a.length; i += 3) if (ok[a[i]] || ok[a[i + 1]] || ok[a[i + 2]]) ix.push(a[i], a[i + 1], a[i + 2]); g.setIndex(ix); return g; };
export const plain = (g) => { const o = g.clone(); o.deleteAttribute('fur'); return o; }, withHair = (base, ...hair) => { const g = mergeGeometries([plain(base), ...hair]); g.computeBoundingSphere(); return g; };

function jumperGeo() {
  const arm = (o) => both(o).map((p, i) => ({ ...p, bone: o.bone + (i ? 'R' : 'L') })), neg = (a) => [-a[0], a[1], a[2]], fold = (x, y, z) => 0.5 + 0.5 * Math.sin(x * 21 + Math.sin(y * 27 + z * 13) * 1.9 + z * 17);
  const near = (X, y, z) => { const t = clamp((X - SH[0]) * UA[0] + (y - SH[1]) * UA[1] + (z - SH[2]) * UA[2], 0, L1), u = clamp((X - EL[0]) * FA[0] + (y - EL[1]) * FA[1] + (z - EL[2]) * FA[2], 0, L2 + 0.05); return [t, u, Math.hypot(X - EL[0] - FA[0] * u, y - EL[1] - FA[1] * u, z - EL[2] - FA[2] * u)]; };
  const pucker = (x, y, z) => { const X = Math.abs(x); if (X < 0.28) return y < 0.64 && z > 0 ? Math.sin(y * 150 + fold(x, y, z) * 6) * 0.0024 * smooth(0.64, 0.6, y) : 0; const [t, u, d] = near(X, y, z), low = d < 0.09 && u > 0; return low ? Math.sin(u * 105 + fold(x, y, z) * 5) * 0.0042 * smooth(0.02, 0.1, u) * smooth(0.215, 0.19, u) : Math.sin(t * 95 + fold(x, y, z) * 6) * 0.0032 * smooth(0.13, 0.26, t); };
  const sew = { base: { pos: [0, 0.48, -0.08] }, spine: { parent: 'base', pos: [0, 0.54, -0.085] }, chest: { parent: 'spine', pos: [0, 0.745, -0.075] }, upL: { parent: 'chest', pos: SH }, loL: { parent: 'upL', pos: EL }, upR: { parent: 'chest', pos: neg(SH) }, loR: { parent: 'upR', pos: neg(EL) } };
  return buildCreature({ cell: 0.0138, k: 0.075, skinSoft: 0.026, bones: sew, prims: [
    { a: [0, 0.53, -0.07], r: 0.172, bone: 'base', sq: [1.12, 0.9, 0.98] }, { a: [0, 0.645, -0.045], r: 0.182, bone: 'spine', sq: [1.1, 0.98, 1] }, { a: [0, 0.82, -0.058], r: 0.178, bone: 'chest', sq: [1.26, 1, 0.94] }, ...both({ a: [0.08, 0.855, 0.012], r: 0.088, bone: 'chest', k: 0.06 }),
    { a: [-0.155, 0.934, -0.072], b: [0.155, 0.934, -0.072], r: 0.084, bone: 'chest' }, { a: [0, 0.94, -0.06], b: [0, 1.005, -0.04], r: 0.092, r2: 0.074, bone: 'chest', k: 0.05 }, { a: [0, 0.86, -0.13], r: 0.12, bone: 'chest', sq: [1.5, 1.1, 0.8] },
    ...arm({ a: SH, b: EL, r: 0.087, r2: 0.07, bone: 'up', k: 0.045 }), ...arm({ a: EL, b: WR, r: 0.071, r2: 0.048, bone: 'lo', k: 0.03 }), ...arm({ a: [WR[0] - FA[0] * 0.028, WR[1] - FA[1] * 0.028, WR[2] - FA[2] * 0.028], b: WR, r: 0.049, r2: 0.046, bone: 'lo', k: 0.008 }),
  ], displace: (x, y, z) => { const X = Math.abs(x), cut = (X - WR[0]) * FA[0] + (y - WR[1]) * FA[1] + (z - WR[2]) * FA[2]; return pucker(x, y, z) + (fold(x, y, z) - 0.5) * 0.006 + (X > 0.3 && cut > 0.004 ? (cut - 0.004) * 1.6 : 0); },
  color: (x, y, z) => { const s = clamp(0.9 - pucker(x, y, z) * 60 + (0.5 - fold(x, y, z)) * 0.16, 0.6, 1.12) * lerp(0.72, 1, smooth(0.545, 0.6, y + Math.max(0, Math.abs(x) - 0.25) * 9)); return [s, s, s]; } });
}
function breechesGeo() {
  const crease = (x, y, z) => Math.sin(z * 58 + Math.abs(x) * 30 + noise2(x * 20 + 9, z * 20 + 9) * 5) * smooth(0.13, 0.05, z) * smooth(0.6, 0.55, y) + Math.sin(y * 85 + z * 40 + noise2(x * 18 + 9, y * 18 + 9) * 5) * smooth(0.33, 0.4, z) * smooth(0.52, 0.46, y) * 0.8;
  return buildCreature({ cell: 0.0144, k: 0.05, bones: { base: { pos: [0, 0.48, -0.08] } }, prims: [
    { a: [0, 0.535, -0.07], r: 0.184, bone: 'base', sq: [1.13, 0.78, 1.0] }, { a: [-0.08, 0.475, -0.085], b: [0.08, 0.475, -0.085], r: 0.118, bone: 'base' }, ...both({ a: [0.1, 0.484, 0.0], b: [0.14, 0.488, 0.385], r: 0.1, r2: 0.09, bone: 'base', sq: [1.16, 1, 1], k: 0.035 }), { a: [0, 0.5, 0.05], b: [0, 0.523, 0.27], r: 0.068, r2: 0.055, bone: 'base', k: 0.06, sq: [1.4, 1, 1] },
    ...both({ a: [0.142, 0.47, 0.392], b: [0.146, 0.37, 0.402], r: 0.092, r2: 0.083, bone: 'base', k: 0.03 }), ...both({ a: [0.146, 0.352, 0.402], b: [0.146, 0.338, 0.402], r: 0.074, bone: 'base', k: 0.006 }),
  ], displace: (x, y, z) => crease(x, y, z) * 0.0034 + (y > 0.605 ? (y - 0.605) * 1.2 : 0), color: (x, y, z) => { const s = 0.92 - crease(x, y, z) * 0.13 + noise2(x * 30 + 9, z * 30 + y * 20 + 9) * 0.12 + noise2(x * 9 + 9, z * 9 + y * 7 + 9) * 0.16 - 0.08; return [s, s, s]; } });
}
function sockGeo() {
  const ankle = (y, z) => Math.sin(y * 150 + z * 60) * smooth(0.06, 0.09, y) * smooth(0.19, 0.12, y);
  return buildCreature({ cell: 0.0112, k: 0.03, bones: { base: { pos: [0, 0, 0] } }, prims: both({ a: [0.146, 0.345, 0.402], b: [0.15, 0.09, 0.412], r: 0.069, r2: 0.05, bone: 'base' }).concat(both({ a: [0.146, 0.27, 0.382], r: 0.066, bone: 'base', sq: [1, 1.3, 1] }), both({ a: [0.146, 0.336, 0.402], b: [0.146, 0.296, 0.402], r: 0.079, r2: 0.077, bone: 'base', k: 0.006 }), both({ a: [0.15, 0.047, 0.385], r: 0.049, bone: 'base' }), both({ a: [0.151, 0.05, 0.42], b: [0.17, 0.04, 0.555], r: 0.052, r2: 0.047, bone: 'base', sq: [1.06, 0.95, 1] })),
    displace: (x, y, z) => ankle(y, z) * 0.0028 + (y < 0.004 ? (0.004 - y) * 1.5 : 0), color: (x, y, z) => { const s = 0.94 - ankle(y, z) * 0.1 + (noise2(x * 60 + 9, z * 60 + y * 50 + 9) - 0.5) * 0.16; return [s, s, s]; } });
}

// Fingers from index to little: sideways place, start, fan angle, bone lengths, thickness
export const FINGERS = [[0.031, 0.071, 0.17, 0.037, 0.024, 0.017, 0.0108], [0.0105, 0.077, 0.05, 0.041, 0.027, 0.018, 0.0112], [-0.0105, 0.074, -0.08, 0.038, 0.025, 0.018, 0.0106], [-0.03, 0.066, -0.22, 0.03, 0.019, 0.016, 0.0094]];
const PALE_HAND = { back: [0.55, 0.29, 0.185], knuckle: [0.56, 0.19, 0.125], nail: [0.60, 0.315, 0.225] };
/** Right hand, palm down, fingers along +Z, thumb towards +X. `palm` is given for skin that is lighter on the inside of the hand. */
export function handGeo({ back, knuckle, nail, palm } = PALE_HAND) {
  const bones = { hand: { pos: [0, 0, 0] } }, prims = [
    { a: [0, 0, -0.018], b: [0, 0, 0], r: 0.0255, bone: 'hand', sq: [1.1, 0.82, 1], k: 0.02 }, { a: [0.014, 0, 0.006], b: [0.02, 0.001, 0.064], r: 0.0275, r2: 0.0235, bone: 'hand', sq: [1, 0.64, 1], k: 0.016 }, { a: [-0.012, 0, 0.004], b: [-0.02, -0.001, 0.058], r: 0.0265, r2: 0.022, bone: 'hand', sq: [1, 0.64, 1], k: 0.016 }, { a: [0.022, -0.009, 0.014], b: [0.034, -0.01, 0.036], r: 0.0165, r2: 0.0155, bone: 'hand', k: 0.016 }];
  FINGERS.forEach(([x, z, a, l1, l2, l3, r], i) => { let p = [x, 0, z]; [l1, l2, l3].forEach((l, j) => { const e = [p[0] + Math.sin(a) * l, 0, p[2] + Math.cos(a) * l], name = `f${i}${j}`; bones[name] = { parent: j ? `f${i}${j - 1}` : 'hand', pos: p }; prims.push({ a: p, b: j === 2 ? [e[0] - Math.sin(a) * 0.007, 0, e[2] - Math.cos(a) * 0.007] : e, r: r * (1 - j * 0.07), r2: r * (0.93 - j * 0.07), bone: name, k: j ? 0.003 : 0.007 }); p = e; }); });
  bones.t0 = { parent: 'hand', pos: [0.036, -0.01, 0.034] }; bones.t1 = { parent: 't0', pos: [0.056, -0.015, 0.066] }; prims.push({ a: bones.t0.pos, b: bones.t1.pos, r: 0.0138, r2: 0.0122, bone: 't0', k: 0.01 }, { a: bones.t1.pos, b: [0.068, -0.017, 0.088], r: 0.012, r2: 0.0108, bone: 't1', k: 0.004 });
  const tips = FINGERS.map(([x, z, a, l1, l2, l3, r]) => { const l = l1 + l2 + l3 - 0.0085; return [x + Math.sin(a) * l, r * 0.62, z + Math.cos(a) * l, a, r * 0.62]; }), knuckles = FINGERS.flatMap(([x, z, a, l1]) => [[x, 0.012, z], [x + Math.sin(a) * l1, 0.01, z + Math.cos(a) * l1]]);
  const hand = buildCreature({ cell: 0.0047, k: 0.012, skinSoft: 0.0055, bones, prims, color: (x, y, z) => { const n = 0.9 + noise2(x * 150 + 9, z * 150 + 9) * 0.16, red = Math.max(...knuckles.map((q) => bell(Math.hypot(x - q[0], y - q[1], z - q[2]), 0.009))); const c = mix(back, knuckle, clamp(red * 0.7 + smooth(0.06, 0.15, z) * 0.25 + (y < -0.006 && !palm ? 0.12 : 0))); return (palm ? mix(c, palm, smooth(-0.001, -0.009, y)) : c).map((v) => v * n); } });
  // Fingernails, each riding on the last bone of its finger
  const names = Object.keys(bones), nails = [...tips.map(([x, y, z, a, r], i) => [x, y, z, a, 0, r, names.indexOf(`f${i}2`)]), [0.0645, -0.0068, 0.0845, 0.36, -0.35, 0.0074, names.indexOf('t1')]].map(([x, y, z, a, roll, r, b]) => { const g = new THREE.SphereGeometry(1, 12, 8).scale(r * 0.94, r * 0.3, r * 1.12).rotateZ(roll).rotateX(0.1).rotateY(a).translate(x, y, z), N = g.attributes.position.count, fill = (n, v) => new Float32Array(N * n).map((_, i) => v[i % n]); g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(fill(3, nail), 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(N * 4).map((_, i) => (i % 4 ? 0 : b)), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(fill(4, [1, 0, 0, 0]), 4)); return g; });
  return { geo: withHair(hand.geo, ...nails), bones };
}
/** The thing he has been carving all along: a small sitting cat, left with its knife marks. It gets its ears at stage 2, and the coat of the cat that sat for them. After it comes a fox: 3 on its legs, 4 with a tail, 5 with ears. */
function carvingGeo(stage, look) {
  // Stage 0 is the next piece: a block with the corners off
  if (!stage) { const g = new THREE.BoxGeometry(0.062, 0.125, 0.07, 6, 10, 6).toNonIndexed(), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 - Math.max(0, Math.abs(x) + Math.abs(z) - 0.048) * 9 - smooth(0.02, 0.0625, y) * 0.2, n = (noise2(x * 90 + 9, y * 70 + z * 90 + 9) - 0.5) * 0.007; p.setXYZ(i, x * k + n, y + 0.0625, z * k - n); const s = 0.9 + Math.sin(x * 420 + y * 34) * 0.08; c.set([0.62 * s, 0.4 * s, 0.2 * s], i * 3); } g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g; }
  // Eyes and nose are burnt in with a hot nail
  const dot = (x, y, z, r) => { const d = new THREE.SphereGeometry(r, 8, 6).translate(x, y, z), n = d.attributes.position.count; d.deleteAttribute('uv'); for (const [k, m] of [['color', 3], ['skinIndex', 4], ['skinWeight', 4]]) d.setAttribute(k, new THREE.BufferAttribute(k === 'skinIndex' ? new Uint16Array(n * m) : new Float32Array(n * m).fill(0.035), m)); return d; };
  // Stained with coffee and a little ash
  const cut = (x, y, z) => 0.86 + Math.sin(x * 420 + y * 34 + noise2(y * 40 + 9, z * 60 + 9) * 4) * 0.09;
  if (stage > 2) {
    const stain = (x, y, z) => (stage < 5 ? 1 : y > 0.119 || (y < 0.046 && y > 0.013 && z > -0.04) ? 0.4 : (z < -0.05 && y < 0.034) || (z > 0.026 && y > 0.05 && y < 0.093) ? 1.55 : 0.92);
    const g = buildCreature({ cell: 0.0046, k: 0.007, bones: { c: { pos: [0, 0, 0] } }, prims: [
      { a: [0, 0.005, -0.016], b: [0, 0.005, 0.018], r: 0.021, bone: 'c', sq: [1, 0.3, 1], k: 0.003 }, { a: [0, 0.061, -0.021], b: [0, 0.066, 0.018], r: 0.0155, r2: 0.0165, bone: 'c' }, { a: [0, 0.071, 0.021], b: [0, 0.09, 0.031], r: 0.0135, r2: 0.0115, bone: 'c' }, { a: [0, 0.098, 0.035], r: 0.0142, bone: 'c', sq: [1.12, 0.9, 1] }, { a: [0, 0.0945, 0.043], b: [0, 0.0895, 0.063], r: 0.0085, r2: 0.0036, bone: 'c', k: 0.005 },
      ...both({ a: [0.0092, 0.055, -0.022], b: [0.0098, 0.01, -0.021], r: 0.0088, r2: 0.0056, bone: 'c', k: 0.004 }), { a: [0.0088, 0.055, 0.019], b: [0.0088, 0.01, 0.02], r: 0.0072, r2: 0.0054, bone: 'c', k: 0.004 }, { a: [-0.0088, 0.055, 0.019], b: [-0.0092, 0.043, 0.037], r: 0.0072, r2: 0.0054, bone: 'c', k: 0.004 }, { a: [-0.0092, 0.043, 0.037], b: [-0.0092, 0.029, 0.034], r: 0.0054, r2: 0.005, bone: 'c', k: 0.003 },
      ...(stage > 3 ? [{ a: [0, 0.063, -0.034], b: [0, 0.052, -0.051], r: 0.0062, r2: 0.0122, bone: 'c' }, { a: [0, 0.052, -0.051], b: [0, 0.024, -0.062], r: 0.0122, r2: 0.0044, bone: 'c' }] : []), ...(stage > 4 ? both({ a: [0.0094, 0.107, 0.031], b: [0.0142, 0.131, 0.028], r: 0.0088, r2: 0.002, bone: 'c', k: 0.003 }) : [{ a: [0.007, 0.106, 0.029], b: [0.0085, 0.129, 0.026], r: 0.0115, r2: 0.0095, bone: 'c', sq: [1, 1, 0.8], k: 0.003 }, { a: [-0.007, 0.106, 0.029], b: [-0.0085, 0.124, 0.026], r: 0.0115, r2: 0.0095, bone: 'c', sq: [1, 1, 0.8], k: 0.003 }]), // until then there is a lump of wood left for the ears
    ], color: (x, y, z) => { const k = cut(x, y, z) * stain(x, y, z); return [0.6 * k, 0.33 * k, 0.14 * k]; } }).geo;
    const f = withHair(g, dot(0.0088, 0.1015, 0.0462, 0.0024), dot(-0.0088, 0.1015, 0.0462, 0.0024), dot(0, 0.0905, 0.0662, 0.0028)).toNonIndexed(); f.scale(1.15, 1.15, 1.15); f.computeVertexNormals(); return f;
  }
  const coat = (x, y, z) => { if (stage < 2) return 1; const front = smooth(0.008, 0.02, z) * smooth(0.016, 0.008, Math.abs(x)) * smooth(0.075, 0.06, y); if (look === 'tabby') return lerp(lerp(1, 0.42, smooth(0.25, 0.6, Math.sin(y * 390 + Math.abs(x) * 130 + z * 60))), 1.12, front); return lerp(lerp(1.05, 0.4, smooth(0.52, 0.58, noise2(x * 42 + 5, y * 40 + z * 34 + 3))), 1.5, front); };
  const g = buildCreature({ cell: 0.0054, k: 0.009, bones: { c: { pos: [0, 0, 0] } }, prims: [
    { a: [0, 0.006, 0], r: 0.027, bone: 'c', sq: [1, 0.3, 1.1], k: 0.004 }, { a: [0, 0.026, -0.008], b: [0, 0.062, 0.0], r: 0.0245, r2: 0.0165, bone: 'c' }, { a: [0, 0.089, 0.007], r: 0.0205, bone: 'c', sq: [1.05, 0.92, 1] }, { a: [0, 0.083, 0.024], r: 0.0085, bone: 'c' }, ...(stage > 1 ? both({ a: [0.0115, 0.1, 0.005], b: [0.0175, 0.13, 0.002], r: 0.0105, r2: 0.0026, bone: 'c', k: 0.003 }) : []),
    ...both({ a: [0.0085, 0.052, 0.012], b: [0.0095, 0.012, 0.022], r: 0.0085, r2: 0.0085, bone: 'c' }), ...both({ a: [0.017, 0.02, -0.004], r: 0.0165, bone: 'c' }), { a: [0.012, 0.012, -0.026], b: [0.031, 0.012, 0.004], r: 0.0075, r2: 0.0055, bone: 'c' },
  ], color: (x, y, z) => { const k = cut(x, y, z) * coat(x, y, z); return [0.56 * k, 0.335 * k, 0.155 * k]; } }).geo;
  const f = withHair(g, dot(0.0082, 0.0935, 0.0236, 0.0029), dot(-0.0082, 0.0935, 0.0236, 0.0029), dot(0, 0.0862, 0.0318, 0.0026)).toNonIndexed(); f.scale(1.15, 1.15, 1.15); f.computeVertexNormals(); return f;
}

// ---------------------------------------------------------------- cloth, skin and hair

const BLUE = '#33506f', CREAM = '#efe3c8', RUST = '#b4472f', PALE = '#8fa9bd';
// One repeat of the yoke, from the collar down. o cream, r rust, p pale blue
const YOKE = ['............', 'o..o..o..o..', '............', 'rrrrrrrrrrrr', '............', '..o...o...o.', '.ooo.ooo.ooo', 'oooooooooooo', '............', '..oo...oo...', '..ooo.ooo...', 'oo.oo.oo.oo.', 'ooo.o.o.ooo.', '.ooo...ooo.p', '.....r.....p', '.ooo...ooo.p', 'ooo.o.o.ooo.', 'oo.oo.oo.oo.', '..ooo.ooo...', '..oo...oo...', '............', 'oooooooooooo', 'p.ppp.ppp.pp', '..o...o...o.', '............', 'rrrrrrrrrrrr', '............', '.o.....o....'];
let cloth;
function clothTextures() {
  if (cloth) return cloth;
  const vee = (g, x, y, w, h) => { for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + w / 2 + s * w * 0.235, y + h / 2, w * 0.2, h * 0.64, s * 0.5, 0, TAU); g.fill(); } };
  const stitch = canvasTexture(384, 384, (g) => { const R = rng(5); g.fillStyle = '#1c1c1c'; g.fillRect(0, 0, 384, 384); for (let j = -1; j <= 12; j++) for (let i = 0; i < 12; i++) { const x = i * 32, y = j * 32, d = g.createLinearGradient(x, y - 6, x, y + 38), v = 205 + R() * 50; d.addColorStop(0, `rgb(${v * 0.5},${v * 0.5},${v * 0.5})`); d.addColorStop(0.35, `rgb(${v},${v},${v})`); d.addColorStop(1, `rgb(${v * 0.72},${v * 0.72},${v * 0.72})`); g.fillStyle = d; vee(g, x, y, 32, 32); } });
  const grid = (rows, back) => canvasTexture(192, rows.length * 16, (g) => { const ink = { o: CREAM, r: RUST, p: PALE }; g.fillStyle = back; g.fillRect(0, 0, 192, rows.length * 16); rows.forEach((row, j) => [...row].forEach((c, i) => { if (!ink[c]) return; g.fillStyle = ink[c]; vee(g, i * 16, j * 16, 16, 16); g.fillRect(i * 16 + 2, j * 16 + 3, 12, 10); })); });
  stitch.colorSpace = THREE.NoColorSpace; const none = '............', lice = grid(['..o.........', none, none, none, none, none, '........o...', none, none, none, none, none], BLUE), yoke = grid(YOKE, BLUE);
  for (const t of [stitch, lice]) t.wrapS = t.wrapT = THREE.RepeatWrapping; yoke.wrapS = THREE.RepeatWrapping; return (cloth = { stitch, lice, yoke });
}
/** Knitted cloth. `at` works out the stitch position `kc` (12 stitches to a unit) from the resting point p, and may set `tint`, `rib`, `flat_`. */
function knit(env, key, at, { color = 0xffffff, head = '' } = {}) {
  const T = clothTextures(), m = new THREE.MeshStandardMaterial({ color, vertexColors: true, roughness: 0.96, envMap: env, envMapIntensity: 0.42 });
  return patch(m, { key: 'knit' + key, uniforms: { uStitch: { value: T.stitch }, uLice: { value: T.lice }, uYoke: { value: T.yoke } }, vertHead: 'varying vec3 vRest;', vert: { begin_vertex: 'vRest = position;' },
    fragHead: `varying vec3 vRest; uniform sampler2D uStitch, uLice, uYoke; ${GLSL_BUMP}
      vec4 grad(vec2 u){ vec4 g = vec4(dFdx(u), dFdy(u)); g.xz -= round(g.xz); return g; }\n${head}`,
    frag: { color_fragment: `vec3 p = vRest, tint = vec3(1.); vec2 kc; vec4 kg; float rib = 0., plainK = 0., hK; ${at}
        float st = textureGrad(uStitch, kc, kg.xy, kg.zw).r, rb = .5 + .5*cos(kc.x*75.398/2.); hK = mix(st*.0021, st*.0012 + rb*.0042, rib) * (1.-plainK);
        tint *= mix(mix(.62, 1.16, st) * mix(1., mix(.62, 1.1, rb), rib), 1., plainK); diffuseColor.rgb *= tint;
        diffuseColor.rgb += (1.-plainK) * .05 * pow(1.-abs(dot(normalize(vNormal), normalize(vViewPosition))), 3.);`,
      normal_fragment_maps: 'normal = bumpN(-vViewPosition, normal, hK);' } });
}
const JUMPER = `
  float side = sign(p.x); vec3 q = vec3(abs(p.x), p.yz), S0 = ${vec(SH)}, E0 = ${vec(EL)}, ua = ${vec(UA)}, fa = ${vec(FA)}; float t1 = dot(q-S0, ua), t2 = dot(q-E0, fa); bool low = t2 > 0. && length(q-E0-fa*t2) < .1; vec3 ax = low ? fa : ua, off = low ? q-E0 : q-S0, nn = normalize(cross(ua, fa)), bb = cross(ax, nn); off -= ax*dot(off, ax);
  float av = low ? ${L1.toFixed(4)} + t2 : t1; vec2 cA = vec2(atan(dot(off, nn), dot(off, bb))/6.28318*5., -av/.074), cB = vec2(atan(p.x, p.z+.06)/6.28318*14., p.y/.074);
  vec3 dn = (p - ${vec(NECK)}) * vec3(1., .92, 1.12); float yk = length(dn), yv = (yk-.092)/.176; vec2 cY = vec2(atan(p.x, p.z+.045)/6.28318*14., -yv*28./12.); vec4 gA = grad(cA), gB = grad(cB), gY = grad(cY), gP = gY; gP.yw *= 12./28.;
  bool arm = q.x > .21 && t1 > .035, yoke = yv < 1.; kc = yoke ? cY : arm ? cA : cB; kg = yoke ? gY : arm ? gA : gB; tint = yoke ? textureGrad(uYoke, vec2(kc.x, 1.-yv), gP.xy*vec2(1.,-1.), gP.zw*vec2(1.,-1.)).rgb : textureGrad(uLice, kc, kg.xy, kg.zw).rgb;
  if (arm && av > .505) { rib = 1.; tint = av < .517 ? vec3(.86,.77,.58) : vec3(.033,.080,.158); }
  // Leather braces: straight down the front, crossed at the back
  float fr = smoothstep(-.07, -.05, p.z), xb = abs(.112 - (.985-p.y)*.62), xs = mix(xb, .112 - (1.-smoothstep(.56, .8, p.y))*.012, fr), sd = abs(q.x-xs) * mix(.85, 1., fr);
  if (!arm && p.y < 1.03 && sd < .021) { plainK = 1.; float edge = smoothstep(.021, .0175, sd), sew = smoothstep(.0011, .0005, abs(sd-.0152)) * step(.35, fract(p.y*150.)); tint = mix(vec3(.21,.085,.035) * (.85 + .3*texture2D(uStitch, p.xy*.7).r), vec3(.75,.62,.42), sew); hK = edge; tint *= mix(.45, 1., edge); }
`;
function corduroy(env) {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.125, 0.074, 0.043), vertexColors: true, roughness: 0.92, envMap: env, envMapIntensity: 0.4 });
  return patch(m, { key: 'cord', vertHead: 'varying vec3 vRest; varying vec3 vRN;', vert: { begin_vertex: 'vRest = position; vRN = normal;' }, fragHead: `varying vec3 vRest; varying vec3 vRN; ${GLSL_BUMP}`, frag: { color_fragment: `
      vec3 p = vRest; float X = abs(p.x), knee = smoothstep(-.03, .03, (p.z-.385) - (p.y-.488)), sideC = mix(p.y-.485, p.z-.395, knee), hC;
      float w1 = .5+.5*cos(X*1000.), w2 = .5+.5*cos(sideC*1000.), k = smoothstep(.55, .8, abs(normalize(vRN).x)), wale = mix(w1, w2, k), fadeC = 1. - smoothstep(.6, 2.2, fwidth(p.x)*1000. + fwidth(p.y)*300.);
      bool band = p.y > .588 || (p.y < .358 && p.z > .2); wale = mix(.6, wale, fadeC); if (band) wale = .75; hC = wale*.0016; diffuseColor.rgb *= mix(.55, 1.22, wale) * (band ? .72 : 1.);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*1.3+.006, smoothstep(.09, .02, length(vec3(X-.14, p.y-.56, p.z-.42)))*.6);
      // A patch on one knee, sewn on by somebody who learned it himself
      vec2 pu = vec2(p.x+.147, (p.z-.452)-(p.y-.545)*.95) / vec2(.05, .062) + vec2(p.z-.45, -p.x-.147)*1.2; float pd = max(abs(pu.x), abs(pu.y)); if (p.x < 0. && p.z+p.y > .9 && pd < 1.) { float th = step(.45, fract(dot(pu, abs(pu.x) > abs(pu.y) ? vec2(0., 5.5) : vec2(5.5, 0.)))) * smoothstep(.05, .02, abs(pd-.86)); hC = smoothstep(1., .93, pd)*.0024 + th*.0012; diffuseColor.rgb = mix(vec3(.045,.068,.042) * (.8 + .4*step(.5, fract((p.x+p.z+p.y)*90.))) * (.6 + .4*smoothstep(1., .9, pd)), vec3(.5,.42,.28), th); } diffuseColor.rgb += .03 * pow(1.-abs(dot(normalize(vNormal), normalize(vViewPosition))), 3.);`, normal_fragment_maps: 'normal = bumpN(-vViewPosition, normal, hC);' } });
}
function skinMat(env, face) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.56, envMap: env, envMapIntensity: 0.45 });
  // Pores and fine lines; on the face also forehead lines, crow's feet, bags and laughter lines
  return patch(m, { key: 'urs' + face, vertHead: 'varying vec3 vRest;', vert: { begin_vertex: 'vRest = position;' }, fragHead: `varying vec3 vRest; ${GLSL_BUMP}
      float h3(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); } float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f *= f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float ln(float d, float w){ return exp(-d*d/(w*w)); }`, frag: { color_fragment: `
      vec3 p = vRest; float X = abs(p.x), cut = 0., hS = vn(p*520.)*.00022 + vn(p*180.)*.0004;
      ${face ? `if (p.z > .015) { float wv = vn(vec3(p.x*40., p.y*60., 3.)); cut += (ln(p.y-.0545-X*X*1.6-wv*.002, .0011) + ln(p.y-.0635-X*X*1.9-wv*.003, .0012)*.9 + ln(p.y-.0725-X*X*2.-wv*.002, .001)*.6) * smoothstep(.05, .03, X);
        vec2 c = vec2(X-.0535, p.y-.0105); float r = length(c), a = atan(c.y, c.x); cut += pow(.5+.5*cos(a*8.5+.4), 5.) * smoothstep(.003, .008, r) * smoothstep(.027, .013, r) * smoothstep(1.25, .8, abs(a)) * .9;
        vec2 b = vec2(X-.0345, p.y-.0125); float rb = length(b*vec2(1., 1.18)); cut += (ln(rb-.0205, .0013)*.6 + ln(rb-.0275-wv*.002, .0013)*.35) * smoothstep(-.001, -.008, b.y) * smoothstep(.026, .014, abs(b.x)); cut += ln(X-.0065-abs(p.y-.04)*.1, .0009) * smoothstep(.02, .028, p.y) * smoothstep(.048, .04, p.y) * .7; }` : ''}
      cut = min(cut, 1.); hS -= cut*.0011; diffuseColor.rgb *= mix(vec3(1.), vec3(.66,.53,.49), cut*.8) * (.93 + .14*vn(p*260.));`, normal_fragment_maps: 'normal = bumpN(-vViewPosition, normal, hS);' } });
}
/** Hair keeps the normals it was given on both faces, so a ribbon shades like the lock it belongs to. */
export const hairMat = (env) => patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.4 }), { key: 'ursHair', fragReplace: { normal_fragment_begin: FOLIAGE_NORMAL } });

// ---------------------------------------------------------------- the man

/** Seconds for one stroke, head to tail. */
export const STROKE = 2.3;
/** His portrait for the dialogue box. */
export const CAMEO = `<svg class="cameo" viewBox="0 0 100 120" aria-hidden="true"><defs><radialGradient id="ug" cx=".5" cy=".35"><stop offset="0" stop-color="#8fb0c0"/><stop offset="1" stop-color="#2b4860"/></radialGradient><clipPath id="uc"><ellipse cx="50" cy="60" rx="41" ry="51"/></clipPath></defs>
  <ellipse cx="50" cy="60" rx="41" ry="51" fill="url(#ug)"/><g clip-path="url(#uc)"><path d="M4 80l17-27 7 9 8-12 14 22 13-19 8 10 6-7 19 26v30H4z" fill="#e8f0f3" opacity=".3"/><path d="M3 126c0-25 17-35 47-35s47 10 47 35z" fill="#33506f"/><path d="M12 109l4.5-5 4.5 5 4.5-5 4.5 5 4.5-5 4.5 5 4.5-5 4.5 5 4.5-5 4.5 5 4.5-5 4.5 5 4.5-5 4.5 5 4.5-5 4.5 5" stroke="#efe3c8" stroke-width="2" fill="none" stroke-linejoin="round"/><path d="M10 114q40-9 80 0" stroke="#b4472f" stroke-width="1.8" fill="none"/><path d="M26 93l-3 32M74 93l3 32" stroke="#8a4c25" stroke-width="6.5"/><path d="M24.2 93l-3 32M75.8 93l3 32" stroke="#e0c08c" stroke-width=".7" stroke-dasharray="1.6 1.4"/>
  <g transform="matrix(.92 0 0 .92 4 5.5)"><ellipse cx="27" cy="56" rx="4" ry="6.5" fill="#d8967a"/><ellipse cx="73" cy="56" rx="4" ry="6.5" fill="#d8967a"/><path d="M26 34h48c3 9 2 18-1 25l-5-9H32l-5 9c-3-7-4-16-1-25z" fill="#79543a"/><path d="M29.5 54c0-13 8-20 20.5-20s20.5 7 20.5 20c0 17-9 28-20.5 28S29.5 71 29.5 54z" fill="#e6a888"/><circle cx="36" cy="62" r="6" fill="#dc7a63" opacity=".6"/><circle cx="64" cy="62" r="6" fill="#dc7a63" opacity=".6"/><path d="M27 51c1 8 4 13 8 15q15 4 30 0c4-2 7-7 8-15 6 13 6 29-1 39-5 8-13 15-22 17-9-2-17-9-22-17-7-10-7-26-1-39z" fill="#7d5538"/><path d="M28 60c-3 12-1 22 5 30M72 60c3 12 1 22-5 30M31 68c0 10 3 19 9 27M69 68c0 10-3 19-9 27M46 82c-1 8 0 15 2 21M54 82c1 8 0 15-2 21" stroke="#5d3d26" stroke-width="1.3" fill="none" stroke-linecap="round"/><path d="M38 78c0 9 2 16 6 23M62 78c0 9-2 16-6 23M41.5 79c0 7 1 13 4 19M58.5 79c0 7-1 13-4 19M29.5 72c0 6 2 11 5 16M70.5 72c0 6-2 11-5 16" stroke="#c9bba6" stroke-width="1.5" fill="none" stroke-linecap="round"/><path d="M39.5 70.5q10.5 11 21 0-10.5 3-21 0z" fill="#8e3b30"/><path d="M43 74.8q7 5.5 14 0" stroke="#d98873" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M50 66.5c-5-3-10 1.5-18.5-2.5 1 8 12 11.5 18.5 6.5 6.5 5 17.5 1.5 18.5-6.5-8.5 4-13.5-.5-18.5 2.5z" fill="#a67b58"/><path d="M47 69c-4 2-9 1.5-12-1M53 69c4 2 9 1.5 12-1" stroke="#5d3d26" stroke-width="1" fill="none" stroke-linecap="round"/><path d="M50 51c-1.5 4-5.5 6-5.5 9.5 0 3 2.5 4.5 5.5 4.5s5.5-1.5 5.5-4.5c0-3.5-4-5.5-5.5-9.5z" fill="#dd9176"/><path d="M45.5 62.5q4.5 3.5 9 0" stroke="#b3694f" stroke-width="1.3" fill="none" stroke-linecap="round"/><g fill="#4b2a14"><circle cx="40.5" cy="54" r="2.5"/><circle cx="59.5" cy="54" r="2.5"/></g><g fill="#fff"><circle cx="39.7" cy="53.2" r=".8"/><circle cx="58.7" cy="53.2" r=".8"/></g><path d="M36 54.5q4.5-5 9 0M55 54.5q4.5-5 9 0" stroke="#5b3523" stroke-width="1.7" fill="none" stroke-linecap="round"/><path d="M37.5 57.5q3 1.3 6 0M56.5 57.5q3 1.3 6 0M33.5 53l-2-1.2M33.3 55l-2.3.4M66.5 53l2-1.2M66.7 55l2.3.4" stroke="#bd7b60" stroke-width="1" fill="none" stroke-linecap="round"/><path d="M34 48.8q4.5-5 11-3M55 45.8q6.5-2 11 3" stroke="#6b472f" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M36.5 46.5q3-2 7.5-1.4M56 45.1q4.5-.6 7.5 1.4" stroke="#a58a70" stroke-width=".9" fill="none" stroke-linecap="round"/><path d="M42 42.5q8-1.5 16 0" stroke="#c98a6d" stroke-width="1" fill="none" stroke-linecap="round"/><path d="M40 38c5 1 11 1 17 4-1-3-3-5-6-6z" fill="#79543a"/><path d="M26 34C24 17 36 9 50 9s26 8 24 25z" fill="#a93527"/><path d="M33 30c0-8 3-14 8-18M42 29c0-8 1-14 4-18M58 29c0-8-1-14-4-18M67 30c0-8-3-14-8-18M50 28V11" stroke="#7d2219" stroke-width="1.4" fill="none" stroke-linecap="round"/><path d="M24.5 40.5c-2-4-1.5-9 1-11.5q24.5-7 49 0c2.5 2.5 3 7.5 1 11.5q-25.5-8-51 0z" fill="#bb4030" stroke="#bb4030" stroke-width="1.5" stroke-linejoin="round"/><path d="M24 35.5q26-8 52 0" stroke="#efe3c8" stroke-width="2.8" fill="none"/></g></g>
  <g fill="none"><ellipse cx="50" cy="60" rx="43" ry="53" stroke="#5a3614" stroke-width="7"/><ellipse cx="50" cy="60" rx="43" ry="53" stroke="#e2b45a" stroke-width="4.5"/><ellipse cx="50" cy="60" rx="43" ry="53" stroke="#fff0c0" stroke-width="1.2" stroke-dasharray="1 5" stroke-linecap="round"/></g></svg>`;

const AX = new V(), AY = new V(), AZ = new V(), m4 = new THREE.Matrix4(), v1 = new V(), v2 = new V(), q1 = new Q(), q2 = new Q();
/** Rotation that points z along `z` with y as close to `y` as it can be. */
export const aim = (z, y, out = new Q()) => { AZ.set(...z).normalize(); AX.set(...y).cross(AZ).normalize(); AY.crossVectors(AZ, AX); return out.setFromRotationMatrix(m4.makeBasis(AX, AY, AZ)); };
export const frame = (u, n, out) => out.setFromRotationMatrix(m4.makeBasis(AX.copy(u), AY.copy(n), AZ.crossVectors(u, n)));

const LAP = 0.583, REST = { R: [-0.15, LAP + 0.045, 0.235], L: [0.155, LAP + 0.06, 0.215] };
/**
 * Poses. lean, bend: hips and chest forwards; R, L: wrists; rz, ry (lz, ly): where fingers and the back of the hand point;
 * rf, lf: curl of fingers, thumb, spread; head: pitch, turn, tilt on top of looking; brow: lift, worry, one-sided; lid: 1 open; jaw; smile.
 */
const POSES = {
  carve: { lean: 0.07, bend: 0.13, R: [-0.088, 0.812, 0.232], L: [0.105, 0.728, 0.245], rz: [0.36, -0.12, 0.9], ry: [-0.12, 0.94, 0.26], lz: [-0.45, 0.12, 0.85], ly: [0.85, -0.1, 0.45], rf: [0.95, 0.8, 0], lf: [0.72, 0.55, 0], head: [0.5, 0, 0.03], brow: [0, 0.1, 0], lid: 0.52, jaw: 0, smile: 0.35 },
  startled: { lean: -0.13, bend: -0.12, R: [-0.33, 0.985, 0.17], L: [0.33, 0.985, 0.17], rz: [-0.28, 1, 0.05], ry: [-0.15, 0.05, -1], lz: [-0.12, 0.42, 0.85], ly: [0.95, 0.05, 0.25], rf: [0.1, 0.05, 1], lf: [0.72, 0.55, 0.2], head: [-0.04, 0, 0], brow: [1, 0.35, 0], lid: 1.18, jaw: 1, smile: 0 },
  wary: { lean: -0.03, bend: 0.0, R: REST.R, L: REST.L, rz: [0.2, -0.12, 1], ry: [0.1, 1, 0.1], lz: [-0.3, -0.05, 0.9], ly: [0.95, 0.2, 0.25], rf: [0.3, 0.2, 0.2], lf: [0.72, 0.55, 0], head: [0, 0, 0.23], brow: [0.35, 0.25, 0.6], lid: 1, jaw: 0, smile: 0.4 },
  // Talking, with his hands in his lap. Holding something out to you
  tell: { lean: 0.09, bend: 0.06, R: [-0.17, LAP + 0.06, 0.225], L: [0.14, LAP + 0.075, 0.205], rz: [0.45, -0.12, 0.9], ry: [0.1, 1, 0.1], lz: [-0.4, -0.05, 0.9], ly: [0.9, 0.25, 0.3], rf: [0.45, 0.4, 0.1], lf: [0.72, 0.55, 0], head: [0, 0, 0.09], brow: [0.45, 0.02, 0], lid: 0.96, jaw: 0, smile: 0.75 },
  give: { lean: 0.26, bend: 0.14, R: [-0.17, LAP + 0.06, 0.225], L: [0.095, 0.71, 0.5], rz: [0.45, -0.12, 0.9], ry: [0.1, 1, 0.1], lz: [-0.22, 0.06, 1], ly: [0.05, -1, 0.06], rf: [0.45, 0.4, 0.1], lf: [0.14, 0.05, 0.25], head: [0, 0, 0.1], brow: [0.8, 0.1, 0], lid: 1, jaw: 0.05, smile: 1 },
  offer: { lean: 0.36, bend: 0.2, R: [-0.3, 0.5, 0.43], L: [0.15, LAP + 0.06, 0.2], rz: [0.12, -0.16, 1], ry: [0.12, -1, -0.12], lz: [-0.3, -0.05, 0.9], ly: [0.95, 0.2, 0.25], rf: [0.2, 0.1, 0.4], lf: [0.72, 0.55, 0], head: [0, 0, 0.12], brow: [0.75, 0.25, 0], lid: 1.04, jaw: 0.1, smile: 1 },
  // A dog beside his chair: one hand on its head, see `hand` in update
  dog: { lean: 0.3, bend: 0.17, R: [-0.3, 0.5, 0.4], L: [0.15, LAP + 0.06, 0.2], rz: [-0.1, -0.3, 1], ry: [0.06, 1, 0.3], lz: [-0.3, -0.05, 0.9], ly: [0.95, 0.2, 0.25], rf: [0.2, 0.15, 0.3], lf: [0.72, 0.55, 0], head: [0.06, 0, 0.08], brow: [0.5, 0.2, 0], lid: 0.9, jaw: 0, smile: 0.9 },
  // Animals on the wall to his right, made with his hands in front of a light, see levels/alps/shadows.js. `tips`: how far each finger is bent, from the first to the little one
  hare: { lean: 0.05, bend: 0.03, R: [-0.44, 1.0, 0.27], L: [-0.34, 0.93, 0.33], rz: [-0.02, 1, 0.12], ry: [-0.9, 0, 0.42], lz: [-0.35, 0.8, 0.3], ly: [0.9, 0.1, -0.42], rf: [0.1, 0.9, 0.3], lf: [0.75, 0.5, 0], head: [0, 0, 0.06], brow: [0.5, 0.1, 0], lid: 1, jaw: 0.03, smile: 0.9, tips: { R: [0.05, 0.08, 1.15, 1.15] } },
  bird: { lean: 0.05, bend: 0.03, R: [-0.42, 1.0, 0.2], L: [-0.38, 1.0, 0.36], rz: [-0.25, 0.75, -0.62], ry: [-0.9, 0, 0.42], lz: [0.2, 0.75, 0.62], ly: [-0.9, 0, 0.42], rf: [0.08, 0.1, 0.9], lf: [0.08, 0.1, 0.9], head: [-0.05, 0, 0.06], brow: [0.7, 0.05, 0], lid: 1.05, jaw: 0.05, smile: 1 },
  fox: { lean: 0.05, bend: 0.03, R: [-0.45, 1.02, 0.2], L: [-0.3, 0.92, 0.26], rz: [0.3, 0.06, 0.95], ry: [-0.95, 0, 0.3], lz: [-0.45, 0.6, 0.2], ly: [0.9, 0.1, -0.42], rf: [0.06, 0.0, 0.1], lf: [0.8, 0.5, 0], head: [0, 0, 0.06], brow: [0.35, 0.3, 0.3], lid: 0.95, jaw: 0.03, smile: 1, tips: { R: [0.12, 0.1, 0.12, 0.5] } },
  pet: { lean: 0.03, bend: 0.1, R: [0, 0, 0], L: [0.305, LAP + 0.075, 0.115], rz: [0.3, -0.05, 1], ry: [0, 1, 0.05], lz: [-0.2, -0.14, 1], ly: [0.85, 0.6, 0.1], rf: [0.13, 0.15, 0.4], lf: [0.3, 0.2, 0.1], head: [0.42, 0.1, 0.1], brow: [0.35, 0.35, 0], lid: 0.7, jaw: 0.03, smile: 1 },
};
/** Bending down for the knife and the carving. */
const FETCH = { ...POSES.carve, lean: 0.72, bend: 0.42, R: [-0.35, 0.21, 0.4], L: [0.35, 0.21, 0.37], rz: [-0.05, -1, 0.3], ry: [-0.8, 0.1, 0.5], lz: [0.05, -1, 0.3], ly: [0.8, 0.1, 0.5], rf: [0.5, 0.3, 0.1], lf: [0.4, 0.3, 0.1], head: [0.6, 0, 0], smile: 0.2 };
const CHEST = new V(0, 0.745, -0.075), QUATKEYS = ['rz', 'ry', 'lz', 'ly'], SHOWS = ['hare', 'bird', 'fox'], KEYS = Object.keys(POSES.carve), QUATS = { R: ['rz', 'ry'], L: ['lz', 'ly'] }; for (const p of [...Object.values(POSES), FETCH]) for (const k in QUATS) p[k + 'q'] = aim(p[QUATS[k][0]], p[QUATS[k][1]]);

/** Urs, on his stool by the stove. He whittles until a cat walks in. */
export class Hermit {
  constructor(M, env) {
    this.group = new THREE.Group(); this.group.scale.setScalar(SIZE); this.man = new THREE.Group(); this.group.add(this.man); this.t = 0; this.stroke = 0; this.petting = 0; this.mood = null; this.since = 0; this.look = { x: 0.4, y: 0 }; this.eye = { x: 0, y: 0, dx: 0, dy: 0, next: 1 }; this.blink = 2; this.w = { carve: 1, startled: 0, wary: 0, offer: 0, pet: 0, tell: 0, give: 0, dog: 0, hare: 0, bird: 0, fox: 0 };
    this.#stool(M); const add = (o, to = this.man) => { o.castShadow = o.receiveShadow = true; to.add(o); return o; }, skin = skinMat(env, true), palm = skinMat(env, false), hair = hairMat(env);
    const body = (this.body = instantiate(jumperGeo(), knit(env, 'body', JUMPER))); trim(body.mesh.geometry, (x, y) => y > 0.565 || Math.abs(x) > 0.27); add(body.mesh); this.bones = body.bones;
    add(instantiate(breechesGeo(), corduroy(env)).mesh); add(instantiate(sockGeo(), knit(env, 'sock', `vec2 fc = vec2(abs(p.x)-.148, p.z-.405); bool foot = p.y < .085 && p.z > .4; kc = foot ? vec2(atan(abs(p.x)-.158, p.y-.05)/6.28318*4., p.z/.09) : vec2(atan(fc.x, fc.y)/6.28318*4., p.y/.09); kg = grad(kc); rib = foot ? 0. : 1.;
      tint = vec3(.215,.212,.205) * (.85 + .3*texture2D(uStitch, p.xy*2.3).g); if (abs(p.y-.322) < .0065 || abs(p.y-.301) < .0045) tint = vec3(.34,.05,.035); if (p.z > .535 || (p.y < .05 && p.z < .385)) tint = vec3(.085,.083,.084);`)).mesh);
    this.#head(add, skin, hair, env); this.#dress(M, add, env);
    const hg = handGeo(); this.arms = [-1, 1].map((s) => { const h = instantiate(hg, palm); add(h.mesh); h.mesh.scale.set(-s * 1.08, 1.08, 1.08); const n = s < 0 ? 'R' : 'L', S = new V(s * SH[0], SH[1], SH[2]), u = new V(s * UA[0], UA[1], UA[2]), f = new V(s * FA[0], FA[1], FA[2]), side = u.clone().cross(f).normalize(); return { s, n, hand: h.mesh, b: h.bones, up: this.bones['up' + n], lo: this.bones['lo' + n], S, u0: frame(u, side, new Q()).invert(), f0: frame(f, side, new Q()).invert(), at: new V(), q: new Q() }; });
    this.#props(M, add, env); this.now = {}; for (const k of KEYS) this.now[k] = Array.isArray(POSES.carve[k]) ? [...POSES.carve[k]] : POSES.carve[k]; this.nq = { R: POSES.carve.Rq.clone(), L: POSES.carve.Lq.clone() }; this.update(0.001, { cat: null, mood: 'carve' }); this.mood = null;
  }

  #stool(M) {
    const k = new Kit(null), pts = [[0, 0.386], [0.1, 0.388], [0.185, 0.4], [0.212, 0.4], [0.22, 0.388], [0.218, 0.356], [0.205, 0.344], [0, 0.344]].map((p) => new THREE.Vector2(...p)), seat = new THREE.LatheGeometry(pts.reverse(), 40), P = seat.attributes.position, U = seat.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getZ(i) * 0.5, P.getX(i) * 0.5 + P.getY(i)); k.add(M.woodIn, seat, 0, 0, -0.075);
    for (const a of [Math.PI, 0.95, -0.95]) { const x = Math.sin(a), z = Math.cos(a), g = new THREE.CylinderGeometry(0.025, 0.019, 0.37, 14, 4), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i) * 0.2, u.getX(i) * 0.12); g.applyQuaternion(new Q().setFromUnitVectors(new V(0, 1, 0), new V(-x * 0.2, 0.98, -z * 0.2).normalize())); k.add(M.wood, g, x * 0.165, 0.178, z * 0.165 - 0.075); }
    k.finish(this.group);
  }

  #head(add, skin, hair, env) {
    const H = (this.head = new THREE.Group()); H.scale.setScalar(HEAD); this.man.add(H); this.neck = new V(0, 1.135, 0.032); H.position.copy(this.neck); const face = headGeo().geo; trim(face, (x, y, z) => y < 0.1 && (z > -0.05 || y < -0.05) && (y > -0.075 || z < 0.03));
    // The nape stays with the shoulders when he looks down or to the side, see #nape
    { const P = face.attributes.position, n = P.count, I = new Uint16Array(n * 4), W = new Float32Array(n * 4), root = new THREE.Bone(); this.nape = new THREE.Bone(); for (let i = 0; i < n; i++) { const w = smooth(-0.035, -0.105, P.getY(i)) * smooth(0.035, -0.005, P.getZ(i)); I[i * 4 + 1] = 1; W[i * 4] = 1 - w; W[i * 4 + 1] = w; } const g = face.clone(); g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); const m = new THREE.SkinnedMesh(g, skin); m.boundingSphere = new THREE.Sphere(new V(), 0.3); add(m, H); H.add(root, this.nape); H.updateWorldMatrix(true, true); m.bind(new THREE.Skeleton([root, this.nape])); }
    // Beard: a dark, soft body with several thousand strands lying over it. It hangs from the jaw, and its lower half swings
    const bg = beardGeo(), out = new V(), soft = (p) => smooth(-0.066, -0.165, p.y), wave = (p, s) => (noise2(p.x * 46 + 40 + s, p.y * 22 + p.z * 40 + 40) - 0.5);
    const strands = grow(bg.geo, 4300, 11, (p, n, R) => {
      const X = Math.abs(p.x), low = smooth(-0.04, -0.15, p.y), chin = X < 0.036 && p.y > -0.082 && p.z > 0.05; if (n.z < -0.75 || (p.z > 0.07 && X < 0.037 && p.y > -0.0635) || (!chin && p.z > 0.05 && R() < 0.12)) return null;
      const d = out.set(p.x * lerp(4, -3.5, low) + wave(p, 0) * 0.9, -1, lerp(0.35, 0.1, low)).normalize(); d.addScaledVector(n, -d.dot(n) + 0.16 + R() * 0.24 - (R() > 0.93 ? -0.3 : 0));
      return { d, len: lerp(0.026, 0.05, low) * R.range(0.75, 1.3) * (chin ? 0.7 : 1), w: R.range(0.002, 0.0036), pull: new V(-p.x * 0.9 + wave(p, 50) * 0.22, -0.17, -0.03), tone: hairTone(p.x, p.y, R(), R.range(0.75, 1.25)), soft };
    });
    const bw = bg.geo.attributes, at = new V(); for (let i = 0; i < bw.position.count; i++) { const u = soft(at.fromBufferAttribute(bw.position, i)); bw.skinIndex.setXYZW(i, 0, 1, 0, 0); bw.skinWeight.setXYZW(i, 1 - u, u, 0, 0); }
    trim(bg.geo, (x, y, z) => y < -0.1 || Math.hypot(x, z - 0.01) > 0.062 || Math.abs(x) > 0.066); const geo = withHair(bg.geo, strands); this.beard = instantiate({ geo, bones: bg.bones }, hair); this.beard.mesh.receiveShadow = this.beard.mesh.castShadow = true; H.add(this.beard.mesh); const jaw = this.beard.bones.jaw;
    // Moustache, swept out and a little up at the ends
    const mg = moustacheGeo().geo; const mf = withHair(mg, grow(mg, 620, 23, (p, n, R) => { if (n.z < 0.05 || n.y < -0.75) return null; const X = Math.abs(p.x), s = Math.sign(p.x) || 1, d = new V(s * lerp(0.9, 1, X * 20), lerp(-0.6, -0.4, smooth(0, 0.02, X)) + 0.62 * smooth(0.026, 0.05, X), -0.2 - X * 5); d.addScaledVector(n, -d.dot(n) + 0.3 + R() * 0.2); return { d, len: R.range(0.018, 0.029) * lerp(0.62, 1, smooth(0.004, 0.026, X)), w: R.range(0.0017, 0.0027), pull: new V(s * 0.06, lerp(-0.06, 0.3, smooth(0.016, 0.04, X)), -0.03), tone: hairTone(p.x * 0.7, p.y, R() * 0.9, R.range(0.85, 1.3)) }; })); this.mo = [-1, 1].map((s) => add(new THREE.Mesh(trim(mf.clone(), (x) => x * s > 0), hair), H)); for (const m of this.mo) m.castShadow = false;
    // Hair at the temples and neck, and a forelock that has escaped from the cap
    const hg = trim(hairGeo().geo, (x, y, z) => y < 0.092 - z * 0.3), lock = grow(face, 420, 41, (p, n, R) => { if (p.z < 0.02 || p.y < 0.076 || p.y > 0.095) return null; const big = p.x < 0.02 && p.x > -0.042, d = big ? new V(1, 0.05 + p.x * 6 - R() * 0.25, 0.5) : new V(Math.sign(p.x) * 0.8, -0.5, 0.2); return { d, len: big ? R.range(0.034, 0.056) : R.range(0.012, 0.024), w: R.range(0.0016, 0.0029), pull: big ? new V(-0.02 + wave(p, 9) * 0.3, -0.21 + wave(p, 20) * 0.2, -0.14) : new V(0, -0.2, -0.15), tone: hairTone(p.x * 0.5, 0, R() * 0.7, R.range(0.9, 1.35)) }; });
    const temple = grow(hg, 300, 37, (p, n, R) => { const s = Math.sign(p.x); if (Math.abs(p.x) < 0.06 || p.z < -0.012 || n.x * s < -0.2) return null; const d = new V(s * 0.12, -1, -0.32 - R() * 0.25); d.addScaledVector(n, -d.dot(n) + 0.3 + R() * 0.2); p.addScaledVector(n, 0.0012); return { d, len: R.range(0.018, 0.032), w: R.range(0.002, 0.0032), pull: new V(0, -0.05, -0.06), tone: hairTone(p.x * 0.95, 0, R(), R.range(0.85, 1.25)) }; });
    add(new THREE.Mesh(withHair(hg, lock, temple, grow(hg, 1050, 31, (p, n, R) => { if (p.y > 0.05 || p.z > -0.008 || n.y > 0.6) return null; const d = new V(p.x * 1.2, -1, -0.5 - R() * 0.3); d.addScaledVector(n, -d.dot(n) + 0.18 + R() * 0.25); return { d, len: R.range(0.022, 0.044), w: R.range(0.0021, 0.0034), pull: new V(p.x * 0.8, -0.05, -0.05 + (p.y < -0.05 ? -0.12 : 0)), tone: hairTone(p.x * 0.95, p.y > -0.04 ? 0 : p.y * 0.4, R(), R.range(0.8, 1.25)) }; })), hair), H);
    // Mouth: a dark hollow behind the lower lip, which belongs to the jaw
    const flat = (color, roughness = 0.6) => new THREE.MeshStandardMaterial({ color, roughness, envMap: env, envMapIntensity: 0.35 }), tube = (pts, r, m, to, n = 20) => { const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V(...p))), n, r, 10), m); to.add(o); return o; };
    const hollow = new THREE.Mesh(new THREE.SphereGeometry(0.021, 20, 14).scale(1.05, 0.62, 0.62), flat(0x260c0a, 0.9)); hollow.position.set(0, -0.055, 0.0745); H.add(hollow); const teeth = new THREE.Mesh(new THREE.SphereGeometry(0.0175, 18, 10, 0, TAU, 0, 1.35).scale(1, 0.4, 0.62).rotateX(Math.PI), flat(0xe9dfc9, 0.35)); teeth.position.set(0, -0.0455, 0.0775); H.add(teeth); this.teeth = teeth;
    const lipM = flat(new THREE.Color(0.50, 0.195, 0.145), 0.5); this.lip = new THREE.Group(); this.lip.position.set(0, -0.039, 0.0005); jaw.add(this.lip); const L = tube([[-0.034, 0.0085, 0.0705], [-0.019, 0.0012, 0.0845], [0, -0.002, 0.0905], [0.019, 0.0012, 0.0845], [0.034, 0.0085, 0.0705]], 0.0043, lipM, this.lip); L.castShadow = false;
    // Eyes: warm brown, under heavy lids that slope down at the outside
    const iris = canvasTexture(512, 256, (g) => { const R = rng(3); g.fillStyle = '#e9e0d3'; g.fillRect(0, 0, 512, 256); g.strokeStyle = 'rgba(170,60,45,.22)'; for (let i = 0; i < 26; i++) { const a = R() * TAU, r = 66 + R() * 14; g.beginPath(); g.moveTo(256 + Math.cos(a) * 92, 128 + Math.sin(a) * 92); g.lineTo(256 + Math.cos(a + 0.1) * r, 128 + Math.sin(a + 0.1) * r); g.stroke(); } const d = g.createRadialGradient(256, 128, 6, 256, 128, 51); d.addColorStop(0, '#a8682c'); d.addColorStop(0.55, '#7a431b'); d.addColorStop(0.86, '#512a10'); d.addColorStop(1, '#22110a'); g.fillStyle = d; g.beginPath(); g.arc(256, 128, 50, 0, TAU); g.fill(); for (let i = 0; i < 110; i++) { const a = R() * TAU, e = 28 + R() * 17; g.strokeStyle = R() > 0.5 ? 'rgba(232,170,96,.35)' : 'rgba(50,22,8,.35)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(256 + Math.cos(a) * 20, 128 + Math.sin(a) * 20); g.lineTo(256 + Math.cos(a) * e, 128 + Math.sin(a) * e); g.stroke(); } g.fillStyle = '#080505'; g.beginPath(); g.arc(256, 128, 21, 0, TAU); g.fill(); });
    const eg = new THREE.SphereGeometry(0.0145, 26, 18); eg.rotateY(-Math.PI / 2); const em = new THREE.MeshStandardMaterial({ map: iris, roughness: 0.07, envMap: env, envMapIntensity: 0.7 }), lidM = flat(new THREE.Color(0.47, 0.23, 0.155), 0.6), line = flat(0x2c1610, 0.8), cap = new THREE.SphereGeometry(0.0163, 24, 12, 0, TAU, 0, Math.PI / 2), glint = new THREE.MeshBasicMaterial({ color: 0xfff3df }); this.eyes = []; this.lids = []; this.brows = [];
    for (const s of [-1, 1]) {
      const o = new THREE.Group(); o.position.set(s * EYE[0], EYE[1], EYE[2]); o.rotation.set(0, s * 0.1, -s * 0.07); H.add(o); const e = new THREE.Mesh(eg, em); o.add(e); this.eyes.push(e); const g = new THREE.Mesh(new THREE.SphereGeometry(0.0017, 10, 8), glint); g.position.set(-0.0042, 0.0062, 0.0128); o.add(g);
      const up = new THREE.Mesh(cap, lidM), lo = new THREE.Mesh(cap, lidM), lash = new THREE.Mesh(new THREE.TorusGeometry(0.0163, 0.0009, 6, 26, Math.PI), line); lash.rotation.x = Math.PI / 2; lo.scale.setScalar(0.985); up.add(lash); o.add(up, lo); this.lids.push([up, lo, g]);
      const B = new THREE.Group(); B.position.set(s * 0.034, 0.0345, 0.084); H.add(B); const bb = buildCreature({ cell: 0.0042, k: 0.006, bones: { b: { pos: [0, 0, 0] } }, prims: [{ a: [-s * 0.0165, -0.0005, 0.003], b: [s * 0.004, 0.0035, 0.001], r: 0.0026, r2: 0.0042, bone: 'b' }, { a: [s * 0.004, 0.0035, 0.001], b: [s * 0.024, -0.0035, -0.013], r: 0.0042, r2: 0.0024, bone: 'b' }], color: () => hairTone(0, 0, 0.3, 0.9) }).geo;
      add(new THREE.Mesh(withHair(bb, grow(bb, 240, 50 + s, (p, n, R) => { if (n.z < 0) return null; const t = clamp((p.x * s + 0.02) / 0.044); return { d: new V(s * lerp(0.35, 1, t) - s * (t < 0.12 ? R() * 0.5 : 0), lerp(0.7, 0.0, t) + (R() - 0.4) * 0.5, 0.3 - t * 0.45).addScaledVector(n, 0.25), len: R.range(0.01, 0.018), w: R.range(0.0016, 0.0026), pull: new V(s * 0.06, -0.14, -0.06), tone: hairTone(0.02, -0.03, R(), R.range(0.95, 1.4)) }; })), hair), B); B.traverse((c) => (c.castShadow = false)); this.brows.push(B);
    }
    // Knitted cap, pushed back off the forehead
    const prof = [[0.0905, 0.012], [0.1, 0.008], [0.1065, 0.016], [0.108, 0.032], [0.1055, 0.047], [0.0985, 0.0535], [0.0985, 0.066], [0.0945, 0.087], [0.082, 0.108], [0.06, 0.1225], [0.032, 0.1305], [0.006, 0.133], [0, 0.1325]], cg = new THREE.LatheGeometry(new THREE.CatmullRomCurve3(prof.map(([x, y]) => new V(x, y, 0))).getPoints(34).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)), 72), cp = cg.attributes.position, cc = new Float32Array(cp.count * 3).fill(1);
    for (let i = 0; i < cp.count; i++) { const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i), top = smooth(0.055, 0.13, y), a = Math.atan2(x, z), l = 1 + (noise2(Math.cos(a) * 1.6 + 9, Math.sin(a) * 1.6 + y * 24 + 9) - 0.5) * 0.09 * smooth(0.04, 0.09, y); cp.setXYZ(i, x * l, y - (noise2(x * 24 + 9, z * 24 + 9) - 0.4) * 0.016 * top, z * l * 1.04 - top * 0.02); }
    cg.computeVertexNormals(); cg.setAttribute('color', new THREE.BufferAttribute(cc, 3)); const beanie = add(new THREE.Mesh(cg, knit(env, 'cap', 'kc = vec2(atan(p.x, p.z)/6.28318*6., p.y/.075); kg = grad(kc); rib = 1.; tint = vec3(.36,.062,.040); if (p.y > .024 && p.y < .036 && length(p.xz) > .1) tint = vec3(.80,.70,.52);')), H); beanie.position.set(0, 0.026, -0.022); beanie.rotation.set(-0.5, 0, 0.035);
  }

  /** Rolled collar and the brass clips of his braces. */
  #dress(M, add, env) {
    const c = new THREE.TorusGeometry(0.083, 0.0225, 14, 56).rotateX(Math.PI / 2).scale(1.06, 1.15, 1), col = new Float32Array(c.attributes.position.count * 3).fill(0.95); c.setAttribute('color', new THREE.BufferAttribute(col, 3)); const chest = this.bones.chest, ring = add(new THREE.Mesh(c, knit(env, 'collar', 'kc = vec2(atan(p.x, p.z)/6.28318*6., length(p.xz)*9.+p.y*9.); kg = grad(kc); rib = 1.; tint = vec3(.033,.080,.158);')), chest); ring.position.set(0, 0.278, 0.032); ring.rotation.x = 0.3;
    const round = (c, w, h, r) => { c.moveTo(-w + r, -h); c.lineTo(w - r, -h); c.quadraticCurveTo(w, -h, w, -h + r); c.lineTo(w, h - r); c.quadraticCurveTo(w, h, w - r, h); c.lineTo(-w + r, h); c.quadraticCurveTo(-w, h, -w, h - r); c.lineTo(-w, -h + r); c.quadraticCurveTo(-w, -h, -w + r, -h); return c; }, slab = (s, y) => new THREE.ExtrudeGeometry(s, { depth: 0.003, bevelThickness: 0.0014, bevelSize: 0.0014, bevelSegments: 2, curveSegments: 5 }).translate(0, y, 0), loop = round(new THREE.Shape(), 0.0265, 0.014, 0.005); loop.holes.push(round(new THREE.Path(), 0.02, 0.0065, 0.002)); const clip = mergeGeometries([slab(loop, 0.006), slab(round(new THREE.Shape(), 0.0125, 0.016, 0.006), -0.02)]);
    const P = this.body.mesh.geometry.attributes.position, spine = this.bones.spine; for (const s of [-1, 1]) { let z = -1; for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i) - s * 0.1) < 0.012 && Math.abs(P.getY(i) - 0.622) < 0.012) z = Math.max(z, P.getZ(i)); const g = new THREE.Group(); g.position.set(s * 0.1, 0.622 - 0.54, z + 0.085); g.rotation.set(0.06, s * 0.45, 0); add(new THREE.Mesh(clip, M.brass), g); spine.add(g); }
  }

  #props(M, add, env) {
    this.carving = add(new THREE.Mesh(carvingGeo(1), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, envMap: env, envMapIntensity: 0.5 }))); const K = (this.knife = new THREE.Group()); this.man.add(K);
    const s = new THREE.Shape(); s.moveTo(0, -0.0075); s.lineTo(0.046, -0.0075); s.quadraticCurveTo(0.064, -0.006, 0.07, 0.0055); s.lineTo(0.05, 0.0075); s.lineTo(0, 0.0075); const bg = new THREE.ExtrudeGeometry(s, { depth: 0.0022, bevelEnabled: false }); bg.translate(0.048, 0, -0.0011); add(new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ color: 0xc3c8cc, roughness: 0.28, metalness: 0.9, envMap: env, envMapIntensity: 0.8 })), K);
    const h = new THREE.CapsuleGeometry(0.0095, 0.078, 6, 14).rotateZ(Math.PI / 2).scale(1, 1.15, 0.9); add(new THREE.Mesh(h, new THREE.MeshStandardMaterial({ color: 0x5b3216, roughness: 0.5, envMap: env, envMapIntensity: 0.5 })), K); const f = new THREE.CylinderGeometry(0.0098, 0.0104, 0.011, 14).rotateZ(Math.PI / 2); f.translate(0.045, 0, 0); add(new THREE.Mesh(f, M.brass), K);
    // Shavings: a few in the air, the rest where they fell
    const c = new THREE.PlaneGeometry(0.008, 0.06, 1, 16), p = c.attributes.position; for (let i = 0; i < p.count; i++) { const a = (p.getY(i) + 0.03) * 150, r = 0.0038 + a * 0.0009; p.setXYZ(i, p.getX(i) * (1 - a * 0.05) + a * 0.0032 - 0.014, Math.sin(a) * r, Math.cos(a) * r); } c.computeVertexNormals(); const N = 46, S = (this.curls = new THREE.InstancedMesh(c, new THREE.MeshStandardMaterial({ color: 0xc89a5c, roughness: 0.75, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.5 }), N)); S.castShadow = S.receiveShadow = true; S.frustumCulled = false; this.group.add(S);
    const R = rng(77); this.fly = []; this.nextFly = 0; for (let i = 0; i < N; i++) { if (i < 10) { this.fly.push({ p: new V(0, -9, 0), v: new V(), r: new V(), w: new V(), t: 9 }); m4.makeScale(0, 0, 0); } else { const a = R.range(-1.5, 1.5), d = 0.5 + R() * 0.24; m4.compose(v1.set(Math.sin(a) * d * 0.75 * (R() > 0.5 ? 1 : 0.6), 0.012, 0.12 + Math.cos(a) * d), q1.setFromEuler(new THREE.Euler(R() * 0.5, R() * TAU, R() * 0.5)), v2.setScalar(R.range(0.6, 1.25))); } S.setMatrixAt(i, m4); }
    // Each prop is in his hand, in the air, or lying on the floor. Offsets are from the wrist, in the hand's own frame
    const prop = (o, arm, off, turn, rest, restTurn) => ({ o, arm, off: new V(...off), turn: new Q().setFromEuler(new THREE.Euler(...turn)), rest: new V(...rest), restQ: new Q().setFromEuler(new THREE.Euler(...restTurn)), at: 'hand', t: 0, p0: new V(), q0: new Q() });
    this.prop = { knife: prop(K, 0, [0.012, -0.034, 0.083], [-1.35, 0, 0], [-0.36, 0.011, 0.44], [Math.PI / 2, 0, 0.7]), cat: prop(this.carving, 1, [-0.022, -0.036, 0.062], [0, 0, Math.PI / 2], [0.36, 0, 0.4], [0, -0.25, 0]) }; Object.assign(this.prop.cat, { palm: new V(0.004, -0.017, 0.052), stand: new Q().setFromAxisAngle(new V(0, 0, 1), Math.PI) }); // and standing on his open palm
  }

  /** How far the carving has got, see carvingGeo. A new block starts on the floor. */
  carve(stage, look) { this.carving.geometry.dispose(); this.carving.geometry = carvingGeo(stage, look); const p = this.prop.cat; if (!stage) { p.at = 'floor'; p.o.position.copy(p.rest); p.o.quaternion.copy(p.restQ); } }
  /** Point on his thighs where a cat sits, in world space. */
  lap(out) { this.group.updateWorldMatrix(true, false); return this.group.localToWorld(out.set(0, LAP, 0.215)); }
  /** Where his face is, in world space. */
  face(out) { this.head.updateWorldMatrix(true, false); return this.head.localToWorld(out.set(0, -0.005, 0.1)); }

  /** Something happened: let go of what does not belong in the new pose. */
  #change(mood) {
    const { knife, cat } = this.prop, drop = (p, h) => { if (p.at !== 'hand' && p.at !== 'take') return; p.at = 'fall'; p.t = 0; p.h = h; p.p0.copy(p.o.position); p.q0.copy(p.o.quaternion); };
    if (mood !== 'carve' && mood !== 'tell' && mood !== 'give') drop(knife, mood === 'startled' ? 0.16 : 0.05); if (mood === 'pet') drop(cat, 0.1); if (SHOWS.includes(mood)) drop(cat, 0.05); if (this.mood === null) for (const p of [knife, cat]) if (p.at === 'fall') { p.at = 'floor'; p.o.position.copy(p.rest); p.o.quaternion.copy(p.restQ); } this.mood = mood; this.since = 0;
  }
  /** Two-bone reach: turns the sleeve so that the wrist ends at A.at, with the elbow hanging out and down. */
  #reach(A, C, inv) {
    const root = A.up.position, d = v1.copy(A.at).applyMatrix4(inv).sub(root), len = clamp(d.length(), 0.12, L1 + L2 - 0.003); d.normalize(); const cos = (L1 * L1 + len * len - L2 * L2) / (2 * L1 * len), sin = Math.sqrt(Math.max(0, 1 - cos * cos)), pole = v2.set(A.s * 0.8, -1, -0.3); pole.addScaledVector(d, -pole.dot(d)).normalize();
    const u = d.clone().multiplyScalar(cos).addScaledVector(pole, sin), f = d.clone().multiplyScalar(len).addScaledVector(u, -L1).normalize(), n = pole.clone().cross(d); A.hand.position.copy(root).addScaledVector(d, len).applyMatrix4(C);
    A.up.quaternion.copy(frame(u, n, q1)).multiply(A.u0); A.lo.quaternion.copy(A.up.quaternion).invert().multiply(frame(f, n, q1)).multiply(A.f0); A.hand.quaternion.copy(A.q);
  }
  /** Each finger for itself */
  #sign(tips, k) { for (const A of this.arms) tips?.[A.n]?.forEach((c, i) => { [1.2, 1.55, 1.05].forEach((m, j) => { const r = A.b[`f${i}${j}`].rotation; r.x = lerp(r.x, c * m, k); }); }); }
  #fingers(A, [curl, thumb, spread], wave = 0) {
    FINGERS.forEach(([, , fan], i) => { const c = curl * (0.9 + i * 0.06) + wave * Math.sin(this.t * 3.2 - i * 0.55), b = A.b; b[`f${i}0`].rotation.set(c * 1.2, -fan * (1 - spread) * 0.85, 0); b[`f${i}1`].rotation.x = c * 1.55; b[`f${i}2`].rotation.x = c * 1.05; });
    A.b.t0.rotation.set(0.12 + thumb * 0.62, 0.15 - thumb * 0.95, 0); A.b.t1.rotation.set(thumb * 0.35, -thumb * 0.6, 0);
  }

  /**
   * s: { cat: where to look (world) or null, mood: one of POSES, talk: 0..1, peek: looks up at the cat again and again while he carves,
   *      back: height of the cat's back above his lap, in metres, hand: for the pose `dog`, the top of its head (world) }
   */
  update(dt, s) {
    const first = this.mood === null, want = POSES[s.mood] ? s.mood : 'carve'; if (want !== this.mood) this.#change(want); this.t += dt; this.since += dt; const t = this.t, e = this.since, { knife, cat } = this.prop, [R, L] = this.arms, N = this.now, talk = +s.talk || 0;
    // Tools on the floor? Then he bends down for them first
    const fetch = want === 'carve' && !first && (knife.at !== 'hand' || cat.at !== 'hand'), P = fetch ? FETCH : POSES[want]; if (fetch && e > 0.95) for (const p of [knife, cat]) if (p.at === 'floor') { p.at = 'take'; p.t = 0; p.p0.copy(p.o.position); p.q0.copy(p.o.quaternion); }
    const k = first ? 1 : 1 - Math.exp(-(want === 'startled' ? 13 : fetch ? 4.2 : 3.3) * dt), ease = (key, goal) => { if (Array.isArray(goal)) goal.forEach((g, i) => (N[key][i] += (g - N[key][i]) * k)); else N[key] += (goal - N[key]) * k; }; for (const key of KEYS) if (!QUATKEYS.includes(key)) ease(key, P[key]); this.nq.R.slerp(P.Rq, k); this.nq.L.slerp(P.Lq, k); for (const m in this.w) this.w[m] = damp(this.w[m], m === want && !fetch ? 1 : 0, first ? 999 : m === 'startled' ? 9 : 3.3, dt); const w = this.w;

    // Where is the cat? Head first follows the eyes, then the shoulders follow the head
    let ty = 0.05, tx = 0; const peek = (this.peek = damp(this.peek || 0, want === 'carve' && !fetch && s.cat && (s.peek ? t % 3.4 > 1.9 : 0) ? 1 : 0, 6, dt)); if (peek > 0.01 && s.cat) { this.man.updateWorldMatrix(true, false); const p = this.man.worldToLocal(v1.copy(s.cat)).sub(this.head.position); ty = lerp(ty, clamp(Math.atan2(p.x, p.z), -1, 1), peek); tx = lerp(0, -Math.atan2(p.y, Math.hypot(p.x, p.z)) - N.head[0] / 0.85, peek); } if (want === 'pet') { ty = 0.2 + Math.sin(t * 0.5) * 0.08; tx = -talk * 0.12; } else if (want !== 'carve') { ty = Math.sin(t * 0.31) * 0.12; tx = 0.12; if (s.cat) { this.man.updateWorldMatrix(true, false); const p = this.man.worldToLocal(v1.copy(s.cat)).sub(this.head.position); ty = Math.atan2(p.x, p.z); tx = -Math.atan2(p.y, Math.hypot(p.x, p.z)); if (Math.abs(ty) > 1.7) ty = tx = 0; } }
    const E = this.eye, turn = first ? 1 : 1 - Math.exp(-(want === 'startled' ? 9 : 2.7) * dt), hy = clamp(ty + N.head[1], -1.05, 1.05), hx = clamp(tx * 0.85 + N.head[0], -0.5, 0.66); this.look.y += (hy - this.look.y) * turn; this.look.x += (hx - this.look.x) * turn; if ((E.next -= dt) < 0) { E.next = 0.5 + Math.random() * 1.9; E.dx = (Math.random() - 0.5) * 0.09; E.dy = (Math.random() - 0.5) * 0.12; }

    // Body: breath, lean, and the jump when he is startled
    const breath = Math.sin(t * 1.35), b = this.bones, hop = want === 'startled' ? Math.sin(clamp(e / 0.34) * Math.PI) * 0.06 + Math.sin(clamp((e - 0.34) / 0.2) * Math.PI) * 0.012 : 0, shake = w.startled * Math.exp(-e * 1.6) * Math.sin(t * 41) * 0.006, follow = this.look.y * ((w.wary + w.tell + w.give) * 0.16 + w.startled * 0.12 + (w.offer + w.dog) * 0.3 + (w.hare + w.bird + w.fox) * 0.55); this.man.position.y = hop;
    b.spine.rotation.set(N.lean + breath * 0.004, follow * 0.4, 0); b.chest.rotation.set(N.bend - breath * 0.008, follow * 0.6, N.head[2] * -0.12); b.chest.scale.setScalar(1 + breath * 0.006); for (const n of ['base', 'spine', 'chest']) b[n].updateMatrix(); const C = (this.C ||= new THREE.Matrix4()).multiplyMatrices(b.base.matrix, b.spine.matrix).multiply(b.chest.matrix), inv = (this.Ci ||= new THREE.Matrix4()).copy(C).invert(); this.head.position.copy(this.neck).sub(CHEST); this.head.position.y += w.startled * 0.022; this.head.position.z += w.startled * 0.03; this.head.position.applyMatrix4(C);

    // Hands. Carving: five slow cuts, then he holds it up for a look. Petting: shoulders to tail, then round again
    const c = e % 8.6, cutting = 1 - smooth(5.6, 6.0, c) + smooth(8.2, 8.6, c), u = (c / 1.12) % 1, push = smooth(0, 0.55, u) * (1 - smooth(0.62, 1, u)) * cutting, wc = w.carve, insp = wc * (1 - cutting), n = Math.floor(e / 1.12); R.at.fromArray(N.R); L.at.fromArray(N.L); R.q.copy(this.nq.R); L.q.copy(this.nq.L);
    if (wc > 0.01) { R.at.x += wc * (push * 0.016 - 0.004) - insp * 0.05; R.at.y += wc * 0.01 * push - insp * 0.14; R.at.z += wc * (push * 0.042 - 0.014) + insp * 0.01; L.at.y += insp * 0.055; L.at.z += insp * 0.045 - wc * push * 0.006; L.at.x -= insp * 0.05; R.q.multiply(q1.setFromAxisAngle(v1.set(1, 0, 0), wc * push * -0.1)); L.q.multiply(q1.setFromAxisAngle(v1.set(1, 0, 0), insp * Math.sin((c - 5.8) * 2.1) * 0.55 + wc * cutting * Math.sin(n * 2.4) * 0.12)); }
    if (want === 'carve' && !fetch && cutting > 0.9 && u > 0.5 && this.cut !== n) { this.cut = n; this.#sliver(); }
    if (want === 'pet' && w.pet > 0.62) this.stroke += dt / STROKE; const su = this.stroke % 1, down = smooth(0, 0.62, su), round = smooth(0.68, 1, su), lift = Math.sin(clamp((su - 0.62) / 0.38) * Math.PI) * 0.085, wp = w.pet; this.petting = want === 'pet' && su < 0.62 && wp > 0.82 ? 1 : 0;
    if (wp > 0.01) { v2.set(lerp(0.165, -0.21, down * (1 - round)), LAP + (s.back || 0.26) / SIZE + 0.033 + lift + 0.012 * bell(down - 0.2, 0.25), 0.135 - lift * 0.3); R.at.lerp(v2, wp); R.at.y += Math.sin(wp * Math.PI) * 0.05; R.q.multiply(q1.setFromAxisAngle(v1.set(1, 0, 0), -lift * 3.2 * wp)); L.at.y += Math.sin(wp * Math.PI) * 0.06; }
    if (w.offer > 0.01) { const a = clamp(ty, -0.9, 0.9); R.at.x += w.offer * (a * 0.09 + (a > 0 ? 0 : a * 0.02)); R.at.z += w.offer * (Math.sin(t * 1.1) * 0.008); R.at.y += w.offer * Math.sin(t * 1.7) * 0.004; R.q.premultiply(q1.setFromAxisAngle(v1.set(0, 1, 0), a * 0.5 * w.offer)); }
    if (w.dog > 0.01) { if (s.hand) { this.man.worldToLocal(v2.copy(s.hand)); (this.handAt ||= v2.clone()).lerp(v2, 1 - Math.exp(-7 * dt)); } if (this.handAt) { const u = Math.sin(t * 2.1); v2.copy(this.handAt); v2.y += 0.064 + 0.006 * u; v2.z -= 0.07 + 0.022 * u; v2.x += 0.03; R.at.lerp(v2, w.dog * (this.pats = damp(this.pats || 0, s.hand ? 1 : 0, 3, dt))); } }
    if (w.bird > 0.01) for (const A of [R, L]) A.q.premultiply(q1.setFromAxisAngle(v1.set(-0.9, 0, 0.42).normalize(), (A.s < 0 ? 1 : -1) * w.bird * 0.3 * Math.sin(t * 9))); // it flies
    if (w.wary + w.tell > 0.01 && talk) R.q.multiply(q1.setFromAxisAngle(v1.set(1, 0, 0), -(w.wary + w.tell * 0.6) * talk * (0.18 + 0.12 * Math.sin(t * 5)))); R.at.x += shake; R.at.y += shake * 0.7; L.at.x -= shake; L.at.y += shake * 0.7 + breath * 0.002; for (const A of [R, L]) this.#reach(A, C, inv);
    const free = cat.at === 'hand' || cat.at === 'take' ? 0 : 1; this.#fingers(R, [N.rf[0] + (knife.at === 'hand' && want !== 'carve' ? 0.3 : 0), N.rf[1], N.rf[2]], w.offer * 0.07 + wp * 0.025); this.#fingers(L, w.give > 0.3 ? N.lf : free ? [want === 'startled' ? 0.1 : 0.32, 0.2, want === 'startled' ? 1 : 0.2] : N.lf, wp * 0.03 * Math.sin(t * 0.7)); for (const n of SHOWS) if (w[n] > 0.01) this.#sign(POSES[n].tips, w[n]); this.#tools(dt);

    // Face
    this.blink -= dt; if (this.blink < -0.13) this.blink = (want === 'startled' ? 1.2 : 2.2) + Math.random() * 3.4; const chat = talk ? (Math.abs(Math.sin(t * 8.3)) * 0.6 + Math.abs(Math.sin(t * 12.7 + 1)) * 0.4) * talk : 0, H = this.head, pitch = this.look.x, nod = Math.sin(t * 1.35) * 0.01 + chat * 0.022; H.rotation.set(pitch + nod, this.look.y + Math.sin(t * 0.43) * 0.015, N.head[2] * (want === 'wary' || want === 'offer' || want === 'tell' ? Math.sign(-this.look.y || 1) : 1) + Math.sin(t * 0.6) * 0.02 - insp * 0.12, 'YXZ'); this.nape.quaternion.copy(H.quaternion).invert().multiply(q1.setFromRotationMatrix(this.C)); this.tilt = H.rotation.z;
    E.y = damp(E.y, clamp(ty + (want === 'pet' ? 0.05 : 0) - this.look.y + E.dy, -0.5, 0.5), 16, dt); E.x = damp(E.x, clamp((want === 'carve' ? lerp(0.62, tx * 0.85 + N.head[0], peek) : want === 'pet' ? 0.5 + tx : tx) - this.look.x + E.dx, -0.35, 0.4), 16, dt); const open = this.blink < 0 ? 0 : clamp(N.lid + peek * 0.4 - Math.max(0, E.x) * 0.55 + Math.max(0, -E.x) * 0.3 - N.smile * 0.03, 0, 1.25);
    this.lids.forEach(([a, l, g], i) => { a.rotation.x = lerp(0.44, -0.52, open); l.rotation.x = Math.PI + lerp(-0.12, 0.74, open) - N.smile * 0.3 * Math.min(1, open * 1.5); g.visible = open > 0.35; this.eyes[i].rotation.set(E.x, E.y - (i ? 1 : -1) * 0.07, 0); });
    this.brows.forEach((B, i) => { const sg = i ? 1 : -1, solo = i ? 0 : N.brow[2]; B.position.y = 0.0345 + N.brow[0] * 0.0135 + solo * 0.007 + chat * 0.002; B.position.z = 0.084 - N.brow[0] * 0.003; B.rotation.z = -sg * (N.brow[1] * 0.34 - solo * 0.25 - 0.06); });
    const jaw = this.beard.bones.jaw, tip = this.beard.bones.tip, j = clamp(N.jaw * 0.19 + chat * 0.11, 0, 0.24); jaw.rotation.x = j; tip.rotation.set(clamp(Math.min(-(pitch + j) * 0.6, (N.lean + N.bend - pitch - j) * 1.15), -0.85, 0.2) + Math.sin(t * 1.35) * 0.012 + chat * 0.05, 0, -this.tilt * 0.5 + Math.sin(t * 0.9) * 0.01); this.lip.scale.set(1 + N.smile * 0.12 - N.jaw * 0.14, 1 + N.smile * 1.3, 1); this.lip.position.y = -0.039 - N.smile * 0.0008; this.mo.forEach((m, i) => { const sg = i ? 1 : -1; m.rotation.z = sg * (N.smile * 0.11 - N.jaw * 0.06); m.position.set(N.smile * sg * -0.004, N.smile * 0.0015 + N.jaw * 0.004 + chat * 0.0014, 0); }); this.teeth.visible = j > 0.03;
  }

  /** Works out where knife and carving are: in his hand, falling, on the floor, or on the way back. */
  #tools(dt) {
    for (const p of [this.prop.knife, this.prop.cat]) {
      const A = this.arms[p.arm], o = p.o; v1.copy(p.off); v1.x *= -A.s; v1.applyQuaternion(A.hand.quaternion).add(A.hand.position); q1.copy(A.hand.quaternion).multiply(p.turn); const out = p.palm ? this.w.give : 0; if (out > 0.01) { v1.lerp(v2.copy(p.palm).applyQuaternion(A.hand.quaternion).add(A.hand.position), out); q1.slerp(q2.copy(A.hand.quaternion).multiply(p.stand), out); }
      if (p.at === 'hand') { o.position.copy(v1); o.quaternion.copy(q1); continue; } if (p.at === 'floor') continue;
      const air = p.at === 'fall'; p.t += dt / (air ? (p.h > 0.12 ? 0.5 : 0.65) : 0.3); const u = Math.min(1, p.t); if (air) { o.position.lerpVectors(p.p0, p.rest, u); o.position.y = lerp(p.p0.y, p.rest.y, u * u) + p.h * 4 * u * (1 - u); o.position.x += A.s * Math.sin(u * Math.PI) * 0.14; q2.copy(p.q0).slerp(p.restQ, u); o.quaternion.copy(q2).premultiply(q1.setFromAxisAngle(v1.set(1, 0, 0), p.h > 0.12 ? (1 - u) * -9 * u : 0)); if (u === 1) { const v = p.t - 1; if (p.h > 0.12 && v < 0.7) o.position.y += Math.abs(Math.sin(v * 9)) * 0.035 * (1 - v / 0.7); else p.at = 'floor'; } } else { o.position.lerpVectors(p.p0, v1, smooth(0, 1, u)); o.quaternion.copy(p.q0).slerp(q1, u); if (u === 1) p.at = 'hand'; }
    }
    this.fly.forEach((f, i) => { if (f.t > 3) return; f.t += dt; if (f.p.y > 0.012 || f.v.y > 0) { f.v.y -= 6.5 * dt; f.v.multiplyScalar(1 - dt * 0.9); f.p.addScaledVector(f.v, dt); f.r.addScaledVector(f.w, dt); if (f.p.y < 0.012) { f.p.y = 0.012; f.v.set(0, 0, 0); f.w.set(0, 0, 0); f.r.x *= 0.1; } } const g = f.size * smooth(3, 2.4, f.t); m4.compose(f.p, q1.setFromEuler(new THREE.Euler(f.r.x, f.r.y, f.r.z)), v2.setScalar(g)); this.curls.setMatrixAt(i, m4); this.curls.instanceMatrix.needsUpdate = true; });
  }
  #sliver() {
    const f = this.fly[this.nextFly++ % this.fly.length], r = Math.random; f.p.set(0.085, 0, 0).applyQuaternion(this.prop.knife.o.quaternion).add(this.prop.knife.o.position); f.v.set((r() - 0.5) * 0.35, 0.55 + r() * 0.4, 0.62 + r() * 0.35); f.r.set(r() * 6, r() * 6, r() * 6); f.w.set(r() * 9, r() * 9, r() * 5); f.t = 0; f.size = 0.7 + r() * 0.6;
  }
}
