import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildFine, gridLines, instantiate, peltMaterial, shellInstances } from '../world/creature.js';
import { clamp, fbm, lerp, noise2, rng, smooth, TAU } from '../core/util.js';

// Kevin, a small shaggy dog. Cream white with a tan back and tan cheeks, long ears that go dark at the tips, a beard, a fringe that will not stay out of his eyes, and a plume of a tail.
// It is made in three layers: a plain dog from soft shapes, short dense fur in thin shells on top of it, and over that some thousands of locks, each a bent strip with a picture of hair on it. The locks are what one sees.
// He looks toward +z and stands at y = 0, in the same measures as the cats before they are drawn 1.3 times their size (CAT_SCALE).
// This file is the body. How he moves is in kevinMoves.js, how he goes along with the cat in kevinBuddy.js.

const V = THREE.Vector3, both = (f) => [f(1, 'l'), f(-1, 'r')].flat(), hex = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, mix = (a, b, t) => { t = clamp(t); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export const TAILS = 6, LINK = 0.036, HEAD = [0, 0.432, 0.222], EYE = [0.0415, 0.4735, 0.2965], EYE_R = 0.0172, NOSE = [0, 0.4565, 0.3655], EARS = [0.066, 0.52, 0.236], COLLAR = [0, 0.352, 0.186];
const HC = [0, 0.468, 0.252], TAIL0 = [0, 0.326, -0.212];
/** The hair moves in groups, each of them hangs on one bone: [bone, where on it the hair is] */
export const GROUPS = [['head', [0, 0.08, 0.02]], ['jaw', [0, -0.02, 0.05]], ['earl2', [0, -0.03, 0]], ['earr2', [0, -0.03, 0]], ['body', [0, 0, 0.06]], ['hips', [0, 0, 0]], ['body', [0, -0.1, 0.05]], ['hips', [0, -0.1, -0.05]], ['t3', [0, 0, 0]]];

const BONES = (() => {
  const B = { body: { pos: [0, 0.27, 0.1] }, waist: { parent: 'body', pos: [0, 0.275, -0.01] }, hips: { parent: 'waist', pos: [0, 0.28, -0.12] }, neck: { parent: 'body', pos: [0, 0.31, 0.155] }, head: { parent: 'neck', pos: HEAD }, jaw: { parent: 'head', pos: [0, 0.43, 0.262] } };
  both((s, k) => {
    B['ear' + k] = { parent: 'head', pos: [s * EARS[0], EARS[1], EARS[2]] }; B['ear' + k + '2'] = { parent: 'ear' + k, pos: [s * (EARS[0] + 0.031), EARS[1] - 0.05, EARS[2] + 0.002] };
    B['f' + k] = { parent: 'body', pos: [s * 0.056, 0.245, 0.142] }; B['f' + k + '2'] = { parent: 'f' + k, pos: [s * 0.058, 0.142, 0.114] }; B['f' + k + '3'] = { parent: 'f' + k + '2', pos: [s * 0.058, 0.044, 0.132] };
    B['b' + k] = { parent: 'hips', pos: [s * 0.053, 0.252, -0.168] }; B['b' + k + '2'] = { parent: 'b' + k, pos: [s * 0.061, 0.156, -0.128] }; B['b' + k + '3'] = { parent: 'b' + k + '2', pos: [s * 0.06, 0.078, -0.206] };
  });
  for (let i = 0; i < TAILS; i++) B['t' + i] = { parent: i ? 't' + (i - 1) : 'hips', pos: [0, TAIL0[1], TAIL0[2] - i * LINK] }; return B;
})();
/** Where the feet stand: front, then hind */
export const SOLES = [[0.058, 0, 0.14], [0.06, 0, -0.186]];

/** The dog without his coat. */
const PRIMS = [
  { a: [0, 0.262, 0.128], b: [0, 0.266, 0.01], r: 0.078, r2: 0.074, bone: 'body', sq: [0.92, 1.02, 1] }, { a: [0, 0.255, 0.155], r: 0.062, bone: 'body', sq: [1, 1, 0.8] }, { a: [0, 0.267, 0.01], b: [0, 0.275, -0.1], r: 0.074, r2: 0.071, bone: 'waist', sq: [0.95, 1, 1] }, { a: [0, 0.275, -0.1], b: [0, 0.278, -0.172], r: 0.073, r2: 0.066, bone: 'hips', sq: [0.97, 1, 1] },
  { a: [0, 0.3, 0.142], b: [0, 0.42, 0.21], r: 0.064, r2: 0.052, bone: 'neck', k: 0.045 },
  { a: [0, 0.474, 0.236], r: 0.07, bone: 'head', sq: [1.18, 0.96, 1.0] }, { a: [0, 0.497, 0.262], r: 0.044, bone: 'head', sq: [1.35, 0.9, 0.95], k: 0.03 }, { a: [0, 0.4475, 0.29], b: [0, 0.4455, 0.333], r: 0.041, r2: 0.0325, bone: 'head', sq: [1.18, 0.78, 1], k: 0.022 },
  { a: [0, 0.48, 0.308], b: [0, 0.4625, 0.347], r: 0.018, r2: 0.0145, bone: 'head', k: 0.02 }, ...both((s) => [{ a: [s * 0.046, 0.447, 0.262], r: 0.036, bone: 'head', k: 0.03 }, { a: [s * 0.0165, 0.4395, 0.342], r: 0.0185, bone: 'head', k: 0.012 }]),
  ...both((s, k) => [
    { a: [s * 0.05, 0.248, 0.14], b: [s * 0.058, 0.142, 0.116], r: 0.038, r2: 0.026, bone: 'f' + k, sq: [0.85, 1, 1], k: 0.035 }, { a: [s * 0.058, 0.142, 0.114], b: [s * 0.058, 0.046, 0.132], r: 0.0245, r2: 0.0195, bone: 'f' + k + '2', k: 0.015 }, { a: [s * 0.058, 0.046, 0.132], b: [s * 0.058, 0.024, 0.142], r: 0.0195, r2: 0.022, bone: 'f' + k + '3', k: 0.012 }, { a: [s * 0.058, 0.0205, 0.145], b: [s * 0.059, 0.018, 0.166], r: 0.024, r2: 0.0205, bone: 'f' + k + '3', sq: [1.12, 0.86, 1], k: 0.012 },
    { a: [s * 0.046, 0.252, -0.16], b: [s * 0.06, 0.16, -0.132], r: 0.059, r2: 0.034, bone: 'b' + k, sq: [0.78, 1, 1], k: 0.035 }, { a: [s * 0.061, 0.156, -0.13], b: [s * 0.06, 0.082, -0.202], r: 0.031, r2: 0.0205, bone: 'b' + k + '2', k: 0.018 }, { a: [s * 0.06, 0.078, -0.205], b: [s * 0.06, 0.024, -0.19], r: 0.0195, r2: 0.021, bone: 'b' + k + '3', k: 0.012 }, { a: [s * 0.06, 0.0205, -0.188], b: [s * 0.061, 0.018, -0.166], r: 0.0235, r2: 0.02, bone: 'b' + k + '3', sq: [1.12, 0.86, 1], k: 0.012 }]),
  ...Array.from({ length: TAILS }, (_, i) => ({ a: [0, TAIL0[1], TAIL0[2] - i * LINK], b: [0, TAIL0[1], TAIL0[2] - (i + 1) * LINK], r: lerp(0.0155, 0.007, i / TAILS), r2: lerp(0.0155, 0.007, (i + 1) / TAILS), bone: 't' + i, k: i ? 0.01 : 0.03 })),
];

// ---- Colors
const C = { white: hex(0xebe2d2), cream: hex(0xe2d2b8), pale: hex(0xd4bb97), tan: hex(0xbf9465), gold: hex(0xb68750), brown: hex(0x7d5534), dark: hex(0x33241c), gray: hex(0x8d8378), black: hex(0x17110f), lip: hex(0x1a1312) };
/** The color of the hair that grows at p. b: the bone it grows on. j: two random numbers for this lock */
function coat([x, y, z], b, j = 0.5, q = 0.5) {
  const X = Math.abs(x), n = fbm(x * 16 + 40, y * 13 + z * 16 + 40, 3) - 0.5, w = noise2(z * 34 + 90 + x * 20, y * 34 + 90) - 0.5;
  if (b === 'head' || b === 'jaw') {
    // A white blaze from the nose over the forehead, white lips and beard, tan round the eyes and on the cheeks, and a pale mop
    let c = mix(C.pale, C.tan, 0.55 + n * 1.2 + (q - 0.5) * 0.5); const e = Math.hypot(X - 0.05, (y - 0.474) * 0.9, (z - 0.285) * 0.8);
    c = mix(C.cream, c, smooth(0.062, 0.03, e + n * 0.02) * 0.95 + smooth(0.3, 0.24, z) * smooth(0.036, 0.058, X) * smooth(0.45, 0.48, y) * 0.8); c = mix(c, C.white, smooth(0.021, 0.0095, X + w * 0.008) * smooth(0.27, 0.3, z)); // the blaze
    c = mix(c, C.white, smooth(0.468, 0.45, y + n * 0.02 - smooth(0.31, 0.36, z) * 0.02) * smooth(0.29, 0.318, z)); c = mix(c, mix(C.cream, C.white, 0.7), smooth(0.45, 0.425, y + n * 0.02)); if (y > 0.505) c = mix(c, mix(C.cream, C.pale, q * 0.9), smooth(0.505, 0.525, y) * 0.75);
    if (z > 0.318 && y < 0.447 && y > 0.424 && X < 0.03) c = mix(c, C.gray, 0.55 * q);
    return j < 0.05 && y > 0.48 ? mix(c, C.brown, 0.35) : c;
  }
  if (/^ear/.test(b)) { const t = clamp((EARS[1] + 0.012 - y) / 0.125); let c = mix(mix(C.pale, C.tan, 0.7 + q * 0.3), C.brown, smooth(0.34, 0.72, t + w * 0.24 + (j - 0.5) * 0.3)); return mix(c, C.dark, smooth(0.52, 0.9, t + w * 0.3 + (j - 0.5) * 0.35)); }
  if (/^t\d/.test(b)) { const t = (TAIL0[2] - z) / (TAILS * LINK); return mix(mix(C.pale, C.tan, smooth(0.25, 0.7, q + n) * 0.8), C.white, smooth(0.15, 0.5, t + (j - 0.5) * 0.5) * 0.9); }
  if (b === 'neck') return mix(mix(C.pale, C.tan, 0.35 + q * 0.5), C.white, clamp(smooth(0.13, 0.17, z - (y - 0.31) * 0.42 + n * 0.05) + smooth(0.02, 0.06, X - (y - 0.33) * 0.4) * 0.35));
  // Tan over the back and down the flanks, with the shoulders, the chest, the belly and the legs left white
  const side = smooth(0.215, 0.268, y + n * 0.11 - smooth(0.05, -0.05, z) * 0.012), long = smooth(0.135, 0.06, z + n * 0.09 + (0.32 - y) * 0.45) * smooth(-0.262, -0.2, z - n * 0.06), t = side * long, leg = /^[fb][lr]/.test(b) ? smooth(0.17, 0.245, y + n * 0.05) : 1;
  return mix(mix(C.white, C.cream, 0.15 + q * 0.5), mix(C.tan, C.gold, clamp(0.35 + n * 1.6 + (q - 0.5) * 0.6)), t * leg * (0.82 + 0.2 * j));
}

// ---- Which way the hair grows
/** For a spot on the skin: which way, how long, how wide a lock, how far it stands off, how curly, how strongly it hangs, how far apart, which group */
function grain(p, n, b, R) {
  const [x, y, z] = p, X = Math.abs(x), s = x < 0 ? -1 : 1, r = (R() - 0.5) * 0.55, r2 = (R() - 0.5) * 0.55, o = { d: [0, -1, 0], len: 0.054, w: 0.0145, lift: 0.24, curl: 0.0042, hang: 0.75, gap: 0.0074, g: 4 };
  if (b === 'jaw') return { ...o, face: true, d: [s * Math.min(0.32, X * 9) + r * 0.7, -1, 0.3], len: 0.04 * (0.75 + R() * 0.45), w: 0.0125, lift: 0.26, hang: 0.8, curl: 0.0022, gap: 0.006, g: 1 };
  if (b === 'head') {
    const nd = Math.hypot(x, y - NOSE[1], z - NOSE[2] + 0.006), e = Math.hypot(X - EYE[0], y - EYE[1], z - EYE[2]); Object.assign(o, { g: 0, face: true, w: 0.0125, gap: 0.0064, curl: 0.0024 }); if (nd < 0.0195 || e < EYE_R * 1.08) return null;
    // Round the nose it grows outward like the rays of a flower, short on the bridge and longer and longer toward the cheeks
    if (z > 0.3 && y < 0.484) { const m = smooth(0.018, 0.055, nd), top = smooth(0.456, 0.472, y); return { ...o, d: [s * lerp(0.62, 0.7, top) + r * 0.3, lerp(-1, -0.15, top), lerp(-0.05, -0.6, top)], len: lerp(0.011, 0.056, m) * lerp(1, 0.27, top) * (0.8 + R() * 0.4), w: lerp(0.0034, 0.0112, m) * lerp(1, 0.75, top), root: lerp(0.62, 0.15, m), lift: lerp(0.04, 0.25, m) * lerp(1, 0.4, top), hang: 1.15, gap: lerp(0.0027, 0.0047, m), puff: lerp(lerp(0.3, 0.9, m), 0.25, top), curl: 0.0014, g: 1 }; }
    if (y > 0.452 && z > 0.262) {
      // Between the eyes it grows upward, over them forward and out to the sides, like a curtain that is half open
      if (X < 0.018 && y < 0.51) return { ...o, d: [s * 0.5 + r * 0.6, 1, 0.1], len: 0.017 * (0.7 + R() * 0.6), w: 0.004, root: 0.55, lift: 0.07, hang: 0.0, gap: 0.0031, puff: 0.25, curl: 0.0008 };
      if (y > EYE[1] + 0.004) return { ...o, d: [s * 1.15 + r * 0.6, -0.2 + r2 * 0.5, 0.45], len: 0.05 * (0.6 + R() * 0.7), w: 0.0098, lift: 0.4, hang: 0.95, gap: 0.0062, curl: 0.002 };
      return { ...o, d: [s * 0.9 + r * 0.2, -0.8 + r2 * 0.3, 0.05], len: 0.054 * (0.75 + R() * 0.45), w: 0.0118, lift: 0.3, hang: 0.9, gap: 0.0058 };
    }
    const ear = smooth(0.05, 0.066, X) * smooth(0.2, 0.215, z) * smooth(0.28, 0.265, z) * smooth(0.49, 0.505, y);
    if (ear > 0.3) return { ...o, d: [s * 0.7 + r * 0.4, -0.8, r2 * 0.7], len: 0.05 * (0.7 + R() * 0.5), w: 0.0118, lift: 0.36, hang: 1, gap: 0.0056, puff: 1.6 };
    if (y > 0.516) return { ...o, d: [s * 0.95 + r * 1.3, r2 * 0.5, 0.35 + (R() - 0.5) * 0.9], len: lerp(0.062, 0.045, smooth(0.03, 0.055, X)) * (0.6 + R() * 0.7), w: 0.0122, lift: 0.46 + (R() < 0.05 ? 0.5 : 0) + R() * 0.16, hang: 0.9, gap: 0.0063, curl: 0.0034 };
    return { ...o, d: [s * 0.45 + r * 0.4, -1, z > 0.225 ? 0.12 : -0.35], len: 0.072 * (0.75 + R() * 0.45), w: 0.014, lift: 0.28, hang: 0.95, gap: 0.0068, g: z > 0.24 && y < 0.46 ? 1 : 0, curl: 0.0028 };
  }
  const f = smooth(0.15, 0.65, n[2]);
  if (b === 'neck') { const low = Math.hypot(x, y - 0.318, z - 0.225) < 0.05; return { ...o, d: [s * Math.min(0.25, X * 6) + r * 0.5, -1, lerp(-0.5, 0.15, f)], len: X < 0.04 && f > 0.3 && y > 0.335 ? clamp((y - 0.33) * 0.9, 0.012, 0.056) : low ? 0.03 : 0.056, lift: low ? 0.12 : 0.24, puff: low ? 0.4 : 1, g: 4, w: 0.013 }; }
  if (/^t\d/.test(b)) { const t = (TAIL0[2] - z) / (TAILS * LINK), a = Math.atan2(n[1], n[0]); return { ...o, d: [Math.cos(a) * 0.55 + r * 0.3, Math.sin(a) * 0.55 + r2 * 0.3, -1], len: lerp(0.06, 0.118, smooth(0, 0.45, t)) * lerp(1, 0.72, smooth(0.75, 1, t)) * (0.8 + R() * 0.4), w: 0.0118, root: 0.3, lift: 0.46, hang: 0.2, curl: 0.0044, gap: 0.0054, g: 8 }; }
  if (/3$/.test(b)) { const z0 = z > 0 ? 0.14 : -0.186, front = smooth(z0, z0 + 0.03, z); return { ...o, d: [n[0] * 0.7 + r * 0.6, -0.8, lerp(0.05, 0.8, front)], len: lerp(0.026, 0.02, front) * (0.8 + R() * 0.4), w: 0.0088, root: 0.35, lift: 0.26, hang: 0.8, gap: 0.0052, curl: 0.0022, g: z > 0 ? 6 : 7 }; }
  if (/2$/.test(b)) return { ...o, d: [n[0] * 0.35 + r * 0.4, -1, n[2] < -0.3 ? -0.35 : 0.1], len: (n[2] < -0.35 ? 0.062 : 0.052) * (0.8 + R() * 0.4), w: 0.013, lift: 0.32, hang: 0.7, gap: 0.0068, curl: 0.0042, g: z > 0 ? 6 : 7 };
  if (/^[fb][lr]/.test(b)) return { ...o, d: [s * 0.15 + r * 0.4, -1, lerp(-0.35, 0.1, f)], len: 0.058 * (0.8 + R() * 0.4), lift: 0.27, g: z > 0 ? 6 : 7, curl: 0.0046 };
  // The trunk: a parting along the spine, down over the flanks and a little to the back
  const up = smooth(0.35, 0.9, n[1]), low = smooth(-0.2, -0.7, n[1]), tag = smooth(0.045, 0.03, X) * smooth(0.16, 0.18, z) * smooth(0.2, 0.225, y); // flat and short where the tags lie
  return { ...o, d: [s * lerp(0.2, 1, up) + r * 0.35, lerp(-1, -0.3, up), lerp(lerp(-0.42, -0.75, up), 0.12, f) + r2 * 0.3], len: lerp(lerp(0.066, 0.058, up), lerp(0.05, 0.07, low), Math.max(f, low)) * (0.8 + R() * 0.45) * lerp(1, 0.65, tag), lift: lerp(lerp(0.22, 0.28, f), 0.06, tag), puff: lerp(1, 0.25, tag), hang: lerp(0.75, 0.8, low), curl: lerp(0.0042, 0.0054, f) * lerp(1, 0.4, tag), g: z > 0.03 ? 4 : 5 };
}

// ---- Locks
/** Does a lock that reaches this spot hang in front of an eye? */
const blinds = (q) => { const x = Math.abs(q[0]) - EYE[0], y = q[1] - EYE[1], z = q[2] - EYE[2], f = z * 0.955 + x * 0.296, a = Math.hypot(x - f * 0.22, y - f * 0.05); return f > 0 && f < 0.09 && a < EYE_R * (y > 0.004 ? 0.62 : 0.92); };
const STRIPS = 8, STEPS = 6;
/** Eight locks side by side: many single hairs, each with its own length, so that a lock gets thinner and softer toward its end. Red: how light a hair is, alpha: hair or no hair */
let picture = null; const hairPicture = () => (picture ||= (() => {
  const w = 96, W = w * STRIPS, H = 512, d = new Uint8Array(W * H * 4), R = rng(77); for (let i = 0; i < W * H; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 60; }
  const hair = (k, x, y, th, lum, len, a) => { for (let j = 0; j < H * Math.min(1, len); j++) { const t = j / H / len, r = th * (1 - t ** 1.7 * 0.94), c = x(t) * w, e = Math.ceil(r); for (let q = -e; q <= e; q++) { const i = Math.round(c + q); if (i < 1 || i > w - 2) continue; const v = clamp(r + 0.5 - Math.abs(i - c)) * a; if (v <= 0) continue; const o = (j * W + k * w + i) * 4; d[o] = d[o + 1] = d[o + 2] = lerp(d[o], lum * (1 - (Math.abs(i - c) / (r + 1)) * 0.6), v); d[o + 3] = Math.max(d[o + 3], v * 255); } } };
  for (let k = 0; k < STRIPS; k++) {
    // Fine wisps, each with its own thin end, and single hairs over them. All bend the same way in a slow wave. The ones behind are darker
    const wave = 1.5 + R() * 2.2, ph = R() * 6, sway = 0.02 + R() * 0.03, M = 11, order = Array.from({ length: M }, (_, i) => i).sort(() => R() - 0.5), way = (x0, to, own, f) => (t) => lerp(x0, to, smooth(0, 1, t)) + Math.sin(t * wave + ph) * sway * t + Math.sin(t * f + x0 * 40) * own * t;
    order.forEach((i, n) => { const x0 = 0.07 + (0.86 * (i + 0.5)) / M, far = Math.abs(x0 - 0.5) * 2, to = lerp(x0, 0.5, 0.12) + (R() - 0.5) * 0.13, l = lerp(1, 0.7, far * far) * (0.62 + R() * 0.38), lum = lerp(92, 150, n / M) * (0.88 + R() * 0.24), own = (R() - 0.5) * 0.02; hair(k, way(x0, to, own, 6), 0, 6.2, lum, l, 1); for (let q = 0; q < 5; q++) { const o = (R() - 0.5) * 0.075; hair(k, way(x0 + o, to + o * 0.35, own, 6), 0, 0.7 + R() * 0.6, lum * (0.75 + R() * 0.85), l * (0.85 + R() * 0.2), 1); } });
    for (let i = 0; i < 14; i++) { const x0 = 0.1 + R() * 0.8; hair(k, way(x0, x0 + (R() - 0.5) * 0.3, 0.02, 5), 0, 0.75, 130 + R() * 90, 0.6 + R() * 0.4, 0.95); }
  }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
})());

/** Collects locks and turns them into one skinned shape. */
class Locks {
  constructor(field) { this.field = field; this.pos = []; this.nor = []; this.col = []; this.uv = []; this.lk = []; this.dir = []; this.si = []; this.sw = []; this.idx = []; this.n = 0; }
  /** One lock from p along o.d. n: the way out of the skin. col(t): its color from root to tip. skin: [bones], [weights]. bones(t): instead, for one that hangs over several bones */
  add(p, n, o, col, si, sw, R, bones) {
    const F = this.field, h = o.len / STEPS, first = this.pos.length / 3, strip = (R() * STRIPS) | 0, roll = (R() - 0.5) * 0.7, ph = noise2(p[0] * 22 + 60, p[1] * 22 + p[2] * 22 + 60) * 10 + R() * 0.9, k = TAU / (0.052 + R() * 0.014), flip = R() < 0.5, open = o.open ?? 1; let t = unit(add(o.d, n, -dot(o.d, n))), at = add(p, n, -0.002), dir = unit(add([t[0] * Math.cos(o.lift), t[1] * Math.cos(o.lift), t[2] * Math.cos(o.lift)], n, Math.sin(o.lift)));
    const pts = [at]; for (let i = 0; i < STEPS; i++) { const u = (i + 1) / STEPS; dir = unit(add(dir, [0, -1, 0], o.hang * 0.34 * u)); at = add(at, dir, h); if (F) { const clear = 0.004 + 0.011 * Math.sin(Math.min(1, u * 1.3) * 1.57) * (o.puff ?? 1), d = F(...at); if (d < clear) { const e = 0.004, g = unit([F(at[0] + e, at[1], at[2]) - F(at[0] - e, at[1], at[2]), F(at[0], at[1] + e, at[2]) - F(at[0], at[1] - e, at[2]), F(at[0], at[1], at[2] + e) - F(at[0], at[1], at[2] - e)]); at = add(at, g, clear - d); dir = unit(add(at, pts[pts.length - 1], -1)); } } if (at[1] < 0.003) at[1] = 0.003; pts.push(at); }
    if (o.face ? pts.some((q) => blinds(q)) && R() < 0.93 : Math.abs(p[0]) < 0.05 && pts.some((q) => Math.abs(q[0]) < 0.026 && q[2] > 0.232 && q[1] > 0.25 && q[1] < 0.345)) return; // nor in front of the tags
    let out = n; for (let i = 0; i <= STEPS; i++) {
      const u = i / STEPS, a = pts[Math.max(0, i - 1)], b = pts[Math.min(STEPS, i + 1)], T = unit(add(b, a, -1)); let S = unit(cross(T, out)); out = unit(cross(S, T)); const cr = Math.cos(roll), sr = Math.sin(roll), U = add([out[0] * cr, out[1] * cr, out[2] * cr], S, sr); S = add([S[0] * cr, S[1] * cr, S[2] * cr], out, -sr);
      const amp = o.curl * smooth(0, 0.5, u), s = u * o.len, side = Math.sin(s * k + ph) * amp, rise = Math.cos(s * k + ph) * amp * 0.6, c = add(add(pts[i], S, side), U, rise), w = o.w * (0.85 + 0.45 * smooth(0, 0.35, u)) * (1 - 0.25 * u * u), cc = col(u), B = bones ? bones(u) : null;
      for (const q of [-1, 1]) { this.pos.push(...add(c, S, q * w * 0.5)); this.nor.push(...unit(add(add([U[0] * 0.16, U[1] * 0.16, U[2] * 0.16], n, 1), S, q * 0.22))); this.dir.push(...T); this.col.push(...cc); this.uv.push((strip + 0.5 + (flip ? -q : q) * 0.48) / STRIPS, u); this.lk.push(o.root ? lerp(o.root, 1, u) : u, o.len * u ** 1.5 * (o.free ?? 1), o.g, open); this.si.push(...(B ? B[0] : si)); this.sw.push(...(B ? B[1] : sw)); }
    }
    for (let i = 0; i < STEPS; i++) { const a = first + i * 2; this.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } this.n++;
  }
  geometry() { const g = new THREE.BufferGeometry(), f = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); f('position', this.pos, 3); f('normal', this.nor, 3); f('color', this.col, 3); f('uv', this.uv, 2); f('lk', this.lk, 4); f('lay', this.dir, 3); f('skinWeight', this.sw, 4); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setIndex(this.idx); g.computeBoundingSphere(); return g; }
}

/** Shape, colors and hair. Made once. */
let made = null; export function kevinShape() {
  if (made) return made; const names = Object.keys(BONES), id = (k) => names.indexOf(k), R = rng(2027), step = (list) => (t) => { let s = list[0][1]; for (const [at, v, w = 0.02] of list.slice(1)) s = lerp(s, v, smooth(at - w, at + w, t)); return s; };
  const grid = [gridLines(-0.13, 0.13, (x) => lerp(0.0062, 0.0095, smooth(0.045, 0.075, Math.abs(x)))), gridLines(-0.012, 0.565, step([[0, 0.0078], [0.06, 0.0115], [0.41, 0.0064, 0.02]])), gridLines(-0.45, 0.405, step([[0, 0.0125], [0.2, 0.0066, 0.03]]))];
  const { geo, ao, field } = buildFine({ prims: PRIMS, bones: BONES, grid, k: 0.03, carve: [1, -1].map((s) => ({ a: [EYE[0] * s, EYE[1], EYE[2]], r: EYE_R * 0.97, k: 0.003 })) });
  // The lower jaw is a piece of its own, dark on top where the mouth is
  const J = buildFine({ prims: [{ a: [0, 0.4255, 0.28], b: [0, 0.4255, 0.33], r: 0.0225, r2: 0.0185, bone: 'jaw', sq: [1.18, 0.72, 1] }, { a: [0, 0.42, 0.27], r: 0.021, bone: 'jaw', sq: [1.25, 0.7, 1] }], bones: BONES, grid: [gridLines(-0.045, 0.045, () => 0.0062), gridLines(0.39, 0.45, () => 0.0055), gridLines(0.24, 0.375, () => 0.0062)], k: 0.02 });
  const parts = [[geo, ao, false], [J.geo, J.ao, true]].map(([g, open, jaw]) => {
    const P = g.attributes.position.array, N = g.attributes.normal.array, si = g.attributes.skinIndex.array, n = open.length, col = new Float32Array(n * 3), lay = new Float32Array(n * 3), pelt = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], m = [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]], b = names[si[i * 4]], o = grain(p, m, b, () => 0.5), nd = Math.hypot(p[0], p[1] - NOSE[1], p[2] - NOSE[2]); let c = coat(p, b), l = o ? clamp(o.len * 0.3, 0.004, 0.015) : 0.001; if (b === 'head' && p[2] > 0.3) l *= 0.55;
      if (jaw && m[1] > 0.35) { c = mix(c, C.lip, smooth(0.55, 0.75, m[1])); l *= smooth(0.7, 0.5, m[1]); } if (!jaw && b === 'head' && p[2] > 0.286 && m[1] < -0.72 && p[1] < 0.432) { c = C.lip; l = 0; } if (nd < 0.017) { c = C.black; l = 0; } else if (nd < 0.026) l *= smooth(0.017, 0.026, nd); const e = Math.hypot(Math.abs(p[0]) - EYE[0], p[1] - EYE[1], p[2] - EYE[2]); if (e < EYE_R * 1.25) { c = mix(C.black, c, smooth(EYE_R * 1.05, EYE_R * 1.3, e)); l *= 0.25; open[i] = Math.max(open[i], 0.75); }
      col.set(c, i * 3); const t = o ? unit(add(o.d, m, -dot(o.d, m))) : [0, -1, 0]; lay.set([t[0] * l * 1.5, t[1] * l * 1.5, t[2] * l * 1.5], i * 3); pelt.set([l, 0, open[i], 0], i * 4);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('lay', new THREE.BufferAttribute(lay, 3)); g.setAttribute('pelt', new THREE.BufferAttribute(pelt, 4)); return g;
  });
  // The ears: thin leaves that hang down beside the head
  const leaf = (s, k) => { const nu = 6, nv = 9, pos = [], nor = [], col = [], si = [], sw = [], lay = [], pelt = [], idx = []; for (const back of [0, 1]) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = (i / nu) * 2 - 1, v = j / nv, p = earAt(s, u, v), o = back ? -0.004 : 0; pos.push(p[0] - s * o * -1, p[1], p[2]); nor.push(s * (back ? -1 : 1), 0, 0); col.push(...(back ? mix(C.pale, C.dark, v) : coat(p, 'ear' + k))); const w = smooth(0.25, 0.65, v); si.push(id('ear' + k), id('ear' + k + '2'), id('head'), 0); const h = smooth(0.12, 0, v) * 0.6; sw.push((1 - w) * (1 - h), w * (1 - h), h, 0); lay.push(0, -0.01, 0); pelt.push(back ? 0 : 0.007, 0, back ? 0.5 : 0.9, 0); } const M = (nu + 1) * (nv + 1); for (const back of [0, 1]) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = back * M + j * (nu + 1) + i, b = a + nu + 1; (s > 0) === !back ? idx.push(a, a + 1, b, a + 1, b + 1, b) : idx.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); for (const [n, a, w] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['skinWeight', sw, 4], ['lay', lay, 3], ['pelt', pelt, 4]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, w)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setIndex(idx); return g; };
  const skin = mergeGeometries([...parts, leaf(1, 'l'), leaf(-1, 'r')]); skin.computeBoundingSphere();

  // Roots of the locks, spread evenly: throw darts, and keep those that are far enough from all others
  const L = new Locks(field), cells = new Map(), key = (a, b, c) => ((a + 200) * 512 + b + 100) * 512 + c + 200, S = 0.0165;
  const roots = (g, tries, jaw) => {
    const P = g.attributes.position.array, N = g.attributes.normal.array, si = g.attributes.skinIndex.array, sw = g.attributes.skinWeight.array, ix = g.index.array, T = ix.length / 3, sum = new Float32Array(T); let A = 0; for (let t = 0; t < T; t++) { const [a, b, c] = [ix[t * 3] * 3, ix[t * 3 + 1] * 3, ix[t * 3 + 2] * 3], u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], v = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]]; A += Math.hypot(...cross(u, v)); sum[t] = A; }
    for (let q = 0; q < tries; q++) {
      const at = R() * A; let lo = 0, hi = T - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (sum[m] < at) lo = m + 1; else hi = m; } let a = R(), b = R(); if (a + b > 1) { a = 1 - a; b = 1 - b; } const c = 1 - a - b, [i, j, k] = [ix[lo * 3], ix[lo * 3 + 1], ix[lo * 3 + 2]], v = (B, o) => B[i * 3 + o] * c + B[j * 3 + o] * a + B[k * 3 + o] * b, p = [v(P, 0), v(P, 1), v(P, 2)], n = unit([v(N, 0), v(N, 1), v(N, 2)]), m = c > a && c > b ? i : a > b ? j : k, bone = names[si[m * 4]];
      if (jaw && (n[1] > 0.35 || (p[2] > 0.332 && Math.abs(p[0]) < 0.017 && n[1] > 0.3))) continue; if (!jaw && bone === 'head' && p[2] > 0.29 && n[1] < -0.5) continue; if (p[1] < 0.011) continue; const o = grain(p, n, bone, R); if (!o) continue;
      const [x, y, z] = [Math.floor(p[0] / S), Math.floor(p[1] / S), Math.floor(p[2] / S)]; let ok = true; for (let e = -1; e < 2 && ok; e++) for (let f = -1; f < 2 && ok; f++) for (let h = -1; h < 2 && ok; h++) for (const w of cells.get(key(x + e, y + f, z + h)) || []) if (Math.hypot(w[0] - p[0], w[1] - p[1], w[2] - p[2]) < o.gap) { ok = false; break; } if (!ok) continue; const K = key(x, y, z); cells.has(K) ? cells.get(K).push(p) : cells.set(K, [p]);
      const j1 = R(), j2 = 0.5 + (R() - 0.5) * 0.6, base = coat(p, bone, j1, j2), tone = 0.93 + R() * 0.13; o.open = clamp((bone === 'jaw' ? 0.66 : 0.58) + field(p[0] + n[0] * 0.03, p[1] + n[1] * 0.03, p[2] + n[2] * 0.03) / 0.055); L.add(p, n, o, (t) => { const d = tone * lerp(0.82, 1.06, t); return [base[0] * d, base[1] * d, base[2] * d]; }, [...si.slice(m * 4, m * 4 + 4)], [...sw.slice(m * 4, m * 4 + 4)], R);
    }
  };
  roots(parts[0], 110000, false); roots(parts[1], 9000, true);
  // Hair on the ears: long, straight, dark toward the end
  both((s, k) => { const E = [id('ear' + k), id('ear' + k + '2'), id('head'), 0]; for (let q = 0; q < 620; q++) { const v = R() ** 0.85 * 1.06 - 0.08, u = (R() * 2 - 1) * 0.98, p = earAt(s, u, v), inside = R() < 0.24, n = [s * (inside ? -1 : 1), 0.1, u * 0.35], j1 = R(), j2 = R(), len = lerp(0.062, 0.07, v) * (0.7 + R() * 0.45), tone = 0.9 + R() * 0.2; L.field = null; L.add(p, unit(n), { ...grain([0, 0.3, 0], [1, 0, 0], 'body', R), d: [s * 0.12, -1, u * 0.3 + (R() - 0.5) * 0.25], len, w: 0.0125, lift: inside ? 0.08 : 0.17, hang: 0.6, curl: 0.0018, g: s > 0 ? 2 : 3, open: inside ? 0.5 : 1, root: inside ? 0 : lerp(0.5, 0.15, smooth(0, 0.4, v)) }, (t) => { const c = coat([p[0], p[1] - len * t * 0.9, p[2]], 'ear' + k, j1, j2), d = tone * lerp(0.85, 1.05, t); return [c[0] * d, c[1] * d, c[2] * d]; }, null, null, R, (t) => { const y = v + (t * len) / 0.1, w = smooth(0.25, 0.65, y), h = smooth(0.12, 0, y) * 0.6; return [E, [(1 - w) * (1 - h), w * (1 - h), h, 0]]; }); } });
  return (made = { bones: BONES, skin, locks: L.geometry(), field, count: L.n });
}
/** A spot on an ear: u from the back edge (-1) to the front edge (1), v from the root (0) down to the tip (1) */
function earAt(s, u, v) { const w = lerp(0.021, 0.027, smooth(0, 0.55, v)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (v - 0.55) / 0.5) ** 2.4)); return [s * (EARS[0] + 0.032 * smooth(-0.05, 0.42, v) - 0.006 * smooth(0.5, 1, v) - u * u * 0.005), EARS[1] + 0.006 - v * 0.098 - Math.abs(u) * 0.004 * (1 - v), EARS[2] + 0.002 + u * w + v * 0.004]; }

// ---- Materials
/** Locks: strips of hair that hang from the bones, and swing by themselves on top of that. uSwing: how far each group is drawn to one side, for a lock of length 1 */
export function lockMaterial({ fine = true, sheen = 0.07, glow = 0.42 } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.78, vertexColors: true, side: THREE.DoubleSide, alphaToCoverage: fine }), swing = GROUPS.map(() => new V()); m.userData.swing = swing; m.shadowSide = THREE.DoubleSide;
  m.onBeforeCompile = (s) => {
    s.uniforms.uSwing = { value: swing }; s.uniforms.uHair = { value: hairPicture() };
    s.vertexShader = `attribute vec4 lk; attribute vec3 lay; uniform vec3 uSwing[${GROUPS.length}]; varying vec2 vHair; varying vec3 vTan; varying vec2 vLock;\n` + s.vertexShader
      .replace('#include <defaultnormal_vertex>', `vec3 tl = lay;
        #ifdef USE_SKINNING
          tl = (bindMatrixInverse * (boneMatX*skinWeight.x + boneMatY*skinWeight.y + boneMatZ*skinWeight.z + boneMatW*skinWeight.w) * bindMatrix * vec4(tl, 0.)).xyz;
        #endif
        vec3 pull = uSwing[int(lk.z + .5)]; pull -= objectNormal * min(dot(pull, objectNormal), 0.) * .9; tl = normalize(tl + pull * lk.x * 1.3); vTan = normalMatrix * tl;\n#include <defaultnormal_vertex>`)
      .replace('#include <skinning_vertex>', '#include <skinning_vertex>\n transformed += pull * lk.y; vHair = uv; vLock = lk.xw;');
    s.fragmentShader = `uniform sampler2D uHair; varying vec2 vHair; varying vec3 vTan; varying vec2 vLock;\n` + s.fragmentShader
      .replace('#include <color_fragment>', `{ vec4 tx = texture2D(uHair, vHair); vec2 ts = vec2(textureSize(uHair, 0)), du = dFdx(vHair)*ts, dv = dFdy(vHair)*ts; float lod = max(0., .5*log2(max(max(dot(du,du), dot(dv,dv)), 1e-6))), a = tx.a * (1. + lod*.32); // small in the picture, thin hair gets thicker, or it would thin out into nothing
        ${fine ? 'a = clamp((a - mix(.26, .46, vHair.y))/max(fwidth(a)*1.2, .3) + .5, 0., 1.); if (a < .06) discard; diffuseColor.a = a;' : 'if (a < .42) discard;'}
        float lum = mix(tx.r, .52, clamp(lod*.22 - .25, 0., .8)); diffuseColor.rgb = vColor.rgb * mix(.46, 1.62, lum) * mix(.64, 1.02, smoothstep(-.05, .6, vLock.x)); }`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal); /* the hair on the far side of a strip is lit like the near one */')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + normalize(vTan)*.14);')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        float open = vLock.y * mix(.55, 1., smoothstep(0., .6, vLock.x)); reflectedLight.indirectDiffuse *= mix(.56, 1., open); reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, dot(reflectedLight.indirectDiffuse, vec3(.3,.55,.15)) * diffuseColor.rgb / max(.02, dot(diffuseColor.rgb, vec3(.3,.55,.15))), .45); reflectedLight.directDiffuse *= mix(.6, 1., open);
        #if NUM_DIR_LIGHTS > 0
        { vec3 Ld = directLight.direction, V = geometryViewDir, T = normalize(vTan); float a = dot(T, Ld), b = dot(T, V), nv = abs(dot(normalize(vNormal), V)), kk = pow(max(0., sqrt(max(0., 1.-a*a))*sqrt(max(0., 1.-b*b)) - a*b), 12.);
          reflectedLight.directSpecular += directLight.color * kk * ${sheen.toFixed(3)} * mix(vec3(1.), diffuseColor.rgb*2., .5) * open * smoothstep(-.25, .35, dot(normalize(vNormal), Ld));
          reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * ${(glow / 3.14).toFixed(3)} * vLock.x * pow(1. - nv, 2.) * (.25 + pow(max(0., dot(-V, Ld)*.5+.5), 3.)*2.2); }
        #endif`);
  };
  m.customProgramCacheKey = () => 'locks' + fine + sheen + glow; return m;
}
/** For his shadow: the dog, as thick as his coat. */
const shade = () => { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = (s) => { s.vertexShader = 'attribute vec4 pelt;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * pelt.x * 1.5;'); }; m.customProgramCacheKey = () => 'kevinshade'; return m; };

export function noseShape() {
  const g = new THREE.SphereGeometry(1, 30, 22), p = g.attributes.position, col = []; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), X = Math.abs(x), w = lerp(0.0105, 0.0196, smooth(-0.95, 0.15, y)), hole = smooth(0.42, 0.14, Math.hypot((X - 0.56) * 1.25, (y + 0.12 + (X - 0.56) * 0.7) * 2.1)) * step0(z), slit = smooth(0.1, 0.01, X) * smooth(0.15, -0.35, y) * step0(z); p.setXYZ(i, x * w, y * 0.0132 + X * X * 0.0014 * smooth(-0.3, 0.6, y), (z > 0 ? z ** 0.7 : z) * 0.0118 - hole * 0.0042 - slit * 0.0016); const c = mix([0.026, 0.023, 0.023], [0.003, 0.002, 0.002], hole + slit * 0.7); col.push(...c); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
const step0 = (z) => (z > 0 ? 1 : 0);
/** A tongue: rises out of the jaw, runs along it, and hangs over the edge when it is out. `out` 0 to 1 is set in the shader */
export function tongueShape() { const nu = 8, nv = 24, pos = [], idx = [], t = [], nor = []; for (const side of [1, -1]) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = (i / nu) * 2 - 1, q = Math.max(0, j - 12) / 12, v = j < 12 ? (j / 12) * 0.87 : 0.87 + 0.13 * Math.sin((q * Math.PI) / 2), e = Math.max(0.02, Math.cos((q * Math.PI) / 2)), w = 0.0166 * e * lerp(0.86, 1.06, v); pos.push(u * w, side * 0.0016 * (1 - u * u) * Math.sqrt(e) - Math.exp(-u * u * 26) * 0.0011 * e * (side > 0 ? 1 : 0) + u * u * 0.0022 * e, v * 0.082); nor.push(u * 0.25, side, 0); t.push(v); } const M = (nu + 1) * (nv + 1); for (const s of [0, 1]) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = s * M + j * (nu + 1) + i, b = a + nu + 1; s ? idx.push(a, a + 1, b, a + 1, b + 1, b) : idx.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('along', new THREE.Float32BufferAttribute(t, 1)); g.setIndex(idx); g.computeVertexNormals(); return g; }
export function tongueMaterial(out) { const m = new THREE.MeshStandardMaterial({ color: 0xd9727c, roughness: 0.4, side: THREE.DoubleSide }); m.onBeforeCompile = (s) => { s.uniforms.uOut = out; s.vertexShader = 'attribute float along; uniform vec2 uOut; varying float vAlong, vAcross;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', `float len = position.z * mix(.72, 1.62, uOut.x), lip = .080, over = max(0., len - lip), bend = min(1.35, over*40.)*uOut.x; vec3 objectNormal = vec3(normal.x, normal.y*cos(bend) - normal.z*sin(bend), normal.y*sin(bend) + normal.z*cos(bend));`).replace('#include <begin_vertex>', `vAlong = along; vAcross = position.x; vec3 transformed = position; transformed.z = min(len, lip) + sin(bend)*over*.55; transformed.y += -(1. - cos(bend))*over*1.25 + uOut.y*along*along*.006;`); s.fragmentShader = 'varying float vAlong, vAcross;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(.35, 1.06, smoothstep(.1, .75, vAlong))*(1. - .22*exp(-vAcross*vAcross*90000.));').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularF90 = .12;'); }; m.customProgramCacheKey = () => 'kevintongue'; return m; }
/** Dark, round, wet. The iris shows only at the rim */
export function eyeMaterial(cross) { const m = new THREE.MeshStandardMaterial({ roughness: 0.05, envMapIntensity: 1.15 }); m.defines.SOFT_GLOW = ''; m.onBeforeCompile = (s) => { s.uniforms.uCross = cross; s.vertexShader = 'varying vec3 vE;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vE = normalize(position);'); s.fragmentShader = 'uniform float uCross; varying vec3 vE;\n' + s.fragmentShader.replace('#include <color_fragment>', `{ float d = length(vE.xy); vec3 c = mix(vec3(.040,.017,.007), vec3(.012,.006,.004), smoothstep(.60,.78,d)); c *= .8 + .4*smoothstep(.5,-.5,vE.y); c = mix(vec3(.003), c, smoothstep(.44,.52,d)); c = mix(c, vec3(.16,.12,.10)*(1. + 1.3*uCross), max(smoothstep(mix(.88,.84,uCross),mix(.94,.90,uCross),d)*step(0.,vE.z), uCross*step(vE.z,0.))); diffuseColor.rgb = c; }`).replace('#include <emissivemap_fragment>', `{ vec3 R = reflect(-normalize(vViewPosition), normalize(vNormal)); totalEmissiveRadiance = vec3(.95,.97,1.) * (smoothstep(.945,.985,dot(R, normalize(vec3(-.42,.62,.66))))*.8 + smoothstep(.975,1.,dot(R, normalize(vec3(.5,-.35,.8))))*.05); }`); }; m.customProgramCacheKey = () => 'kevineye'; return m; }

/** The tags lie on top of the coat: where hairs would stand up to 2 cm in front of them, the tags win */
const onTop = (m) => { m.onBeforeCompile = (s) => (s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vec4 nearer = projectionMatrix * vec4(mvPosition.xyz * (1. - .02 / max(.1, length(mvPosition.xyz))), 1.); gl_Position.z = nearer.z / nearer.w * gl_Position.w;')); return m; };
/** His collar: a dark band, a ring, and three small tags, red, dark and orange. The tags hang by themselves, see kevinMoves.js */
function collarOf() {
  const g = new THREE.Group(), band = new THREE.Mesh(new THREE.TorusGeometry(0.0685, 0.0056, 8, 40).scale(1, 1, 1.55), new THREE.MeshStandardMaterial({ color: 0x1d1819, roughness: 0.62 })), steel = onTop(new THREE.MeshStandardMaterial({ color: 0xb9bcc2, roughness: 0.28, metalness: 0.9 })), tags = new THREE.Group(); band.rotation.x = Math.PI / 2; band.scale.set(1.02, 1, 0.94); g.add(band); tags.position.set(0, -0.004, 0.093); const loop = (r, x, y, z, a) => { const o = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0009, 6, 22), steel); o.position.set(x, y, z); o.rotation.y = a; tags.add(o); }; loop(0.0098, 0, -0.009, 0, 0.35); loop(0.0072, 0.0052, -0.0215, 0.0016, -0.5);
  const plate = (shape, color, rough) => { const q = new THREE.ExtrudeGeometry(shape, { depth: 0.0016, bevelEnabled: true, bevelSize: 0.0005, bevelThickness: 0.0004, bevelSegments: 2, curveSegments: 18 }); q.translate(0, 0, -0.0008); const o = new THREE.Mesh(q, onTop(new THREE.MeshStandardMaterial({ color, roughness: rough }))), h = new THREE.Group(); h.add(o); h.position.y = -0.0165; o.castShadow = true; tags.add(h); return h; };
  const slab = (w, h, r) => { const s = new THREE.Shape(); s.moveTo(-w + r, 0); s.lineTo(w - r, 0); s.quadraticCurveTo(w, 0, w, -r); s.lineTo(w, -h + r); s.quadraticCurveTo(w, -h, w - r, -h); s.lineTo(-w + r, -h); s.quadraticCurveTo(-w, -h, -w, -h + r); s.lineTo(-w, -r); s.quadraticCurveTo(-w, 0, -w + r, 0); return s; }, disc = new THREE.Shape(); disc.absarc(0, -0.013, 0.013, 0, TAU);
  const T = [plate(slab(0.0062, 0.034, 0.003), 0x201c1f, 0.4), plate(slab(0.0066, 0.0375, 0.0025), 0xc3262b, 0.42), plate(disc, 0xf07c1c, 0.38)]; T[0].position.x = -0.006; T[0].position.z = -0.0024; T[0].rotation.z = -0.22; T[1].position.x = -0.0015; T[1].rotation.z = -0.05; T[2].position.set(0.009, -0.0275, 0.0035); T[2].rotation.z = 0.12; g.add(tags); return { group: g, tags, plates: T };
}

/** All the parts, hung on their bones. shells: layers of short fur, 0 for none. share: how many of the locks are drawn, 0 to 1. fine: soft edges on the hair */
export function kevinBody({ shells = 8, share = 1, fine = true, env = null } = {}) {
  const S = kevinShape(), look = (m) => { if (env) { m.envMap = env; m.envMapIntensity = m.envMapIntensity === 1 ? 0.55 : m.envMapIntensity; } return m; }, { mesh, bones, skeleton } = instantiate({ geo: S.skin, bones: S.bones }, look(peltMaterial({ tint: true, cell: 0.0024, sheen: 0.05, glow: 0.3, bare: !shells }))); mesh.customDepthMaterial = shade();
  if (shells) { const f = new THREE.SkinnedMesh(shellInstances(S.skin, shells), look(peltMaterial({ tint: true, layered: true, cell: 0.0024, sheen: 0.05, glow: 0.35 }))); f.bind(skeleton, mesh.bindMatrix); f.boundingSphere = mesh.boundingSphere; f.receiveShadow = true; mesh.add(f); }
  const g = S.locks.clone(); if (share < 1) { /* fewer, wider locks */ const src = S.locks.index.array, n = STEPS * 6, idx = []; let e = 0; for (let i = 0; i < src.length; i += n) if ((e += share) >= 1) { e -= 1; for (let j = 0; j < n; j++) idx.push(src[i + j]); } g.setIndex(idx); }
  const lm = look(lockMaterial({ fine })), locks = new THREE.SkinnedMesh(g, lm); locks.bind(skeleton, mesh.bindMatrix); locks.boundingSphere = mesh.boundingSphere; locks.receiveShadow = true; mesh.add(locks);
  const H = bones.head, on = (o, p, b = 'head') => { const q = S.bones[b].pos; o.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); bones[b].add(o); return o; }, eg = new THREE.SphereGeometry(EYE_R, 26, 20), cross = { value: 0 }, em = look(eyeMaterial(cross)), lidG = new THREE.SphereGeometry(EYE_R * 1.045, 22, 10, 0, TAU, 0, 1.72);
  { const c = lidG.attributes.position, a = []; for (let i = 0; i < c.count; i++) { const e = smooth(0.34, 0.0, c.getY(i) / EYE_R); const r = 0.92 + 0.16 * Math.abs(Math.sin(i * 12.9898) * 43758.5453 % 1); a.push(...mix(mix(C.tan, C.brown, 0.42).map((v) => v * r), C.dark, e)); } lidG.setAttribute('color', new THREE.Float32BufferAttribute(a, 3)); } const lidM = look(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
  const lids = both((s) => { const e = on(new THREE.Mesh(eg, em), [s * EYE[0], EYE[1], EYE[2]]); e.rotation.set(-0.04, s * 0.3, 0, 'YXZ'); const up = new THREE.Mesh(lidG, lidM), lo = new THREE.Mesh(lidG, lidM), tip = new THREE.Group(); tip.rotation.z = -s * 0.12; tip.add(up, lo); e.add(tip); return [[up, lo]]; });
  const nose = on(new THREE.Mesh(noseShape(), look(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36 }))), NOSE); nose.rotation.x = -0.2; const out = { value: new THREE.Vector2(0, 0) }, tongue = on(new THREE.Mesh(tongueShape(), look(tongueMaterial(out))), [0, 0.4425, 0.272], 'jaw'); tongue.rotation.x = 0.03;
  const collar = collarOf(); on(collar.group, COLLAR, 'neck'); collar.group.rotation.x = 0.52; collar.group.traverse((o) => { if (o.material) look(o.material); });
  return { mesh, bones, skeleton, rest: S.bones, field: S.field, locks, swing: lm.userData.swing, lids, cross, nose, out, collar, count: S.count };
}
