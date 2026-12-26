import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildCreature, buildFine, gridLines, instantiate } from '../world/creature.js';
import { patch, GLSL_BUMP } from '../world/materials.js';
import { canvasTexture } from '../world/textures.js';
import { noise2, lerp, damp, clamp, smooth, rng, TAU } from '../core/util.js';
import { FINGERS, aim, bell, both, frame, grow, hairMat, handGeo, mix, trim, withHair } from './hermit.js';
import { folk } from '../photo/folk.js';

// The people of Salt Cay, sitting down: Mr. Lightbourne by the road, and whoever is out in a golf cart.
// One body for everybody, in the same resting pose; faces, hair, hats and clothes differ. Units as in hermit.js: the seat is at 0.39.

const V = THREE.Vector3, Q = THREE.Quaternion, CURL = 0.0042; // how far the corners of a mouth turn up at rest
const SH = [0.176, 0.93, -0.058], EL = [0.318, 0.712, -0.02], WR = [0.35, 0.6, 0.212], CHEST = new V(0, 0.745, -0.075), NECK = new V(0, 1.105, 0.012), LAP = 0.565, THROAT = new V(0, -0.078, -0.027), PIT = new V(0, 0.945, -0.046), EYE = [0.034, 0.012, 0.0655];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), dir = (a, b) => { const l = dist(a, b); return b.map((v, i) => (v - a[i]) / l); }, vec = (a) => `vec3(${a.map((v) => v.toFixed(4)).join(',')})`;
const L1 = dist(SH, EL), L2 = dist(EL, WR), UA = dir(SH, EL), FA = dir(EL, WR), neg = (a) => [-a[0], a[1], a[2]], along = (a, d, t) => a.map((v, i) => v + d[i] * t);
const BONES = { base: { pos: [0, 0.48, -0.08] }, spine: { parent: 'base', pos: [0, 0.54, -0.085] }, chest: { parent: 'spine', pos: CHEST.toArray() }, upL: { parent: 'chest', pos: SH }, loL: { parent: 'upL', pos: EL }, upR: { parent: 'chest', pos: neg(SH) }, loR: { parent: 'upR', pos: neg(EL) } };
const arm = (o) => both(o).map((p, i) => ({ ...p, bone: o.bone + (i ? 'R' : 'L') })), once = new Map(), cached = (key, make) => { if (!once.has(key)) once.set(key, make()); return once.get(key); };
/** Metres along the upper arm from the shoulder. */
const down = (x, y, z) => (Math.abs(x) - SH[0]) * UA[0] + (y - SH[1]) * UA[1] + (z - SH[2]) * UA[2];

// Skin tones: the face, where it is warmer, lips, and the inside of the hands
export const TONES = {
  brown: { skin: [0.168, 0.071, 0.037], warm: [0.235, 0.080, 0.045], dark: [0.080, 0.031, 0.018], lip: [0.205, 0.066, 0.052], palm: [0.42, 0.22, 0.14], nail: [0.36, 0.19, 0.13] },
  deep: { skin: [0.150, 0.066, 0.036], warm: [0.208, 0.073, 0.042], dark: [0.066, 0.026, 0.016], lip: [0.16, 0.052, 0.042], palm: [0.36, 0.18, 0.115], nail: [0.30, 0.155, 0.105] },
  tan: { skin: [0.46, 0.255, 0.155], warm: [0.55, 0.245, 0.155], dark: [0.24, 0.115, 0.066], lip: [0.47, 0.165, 0.13], palm: [0.60, 0.38, 0.28], nail: [0.58, 0.36, 0.28] },
  fair: { skin: [0.62, 0.395, 0.285], warm: [0.70, 0.35, 0.26], dark: [0.36, 0.20, 0.135], lip: [0.60, 0.24, 0.20], palm: [0.68, 0.45, 0.35], nail: [0.67, 0.45, 0.37] },
  honey: { skin: [0.33, 0.158, 0.083], warm: [0.42, 0.155, 0.088], dark: [0.15, 0.062, 0.034], lip: [0.36, 0.11, 0.085], palm: [0.50, 0.28, 0.19], nail: [0.46, 0.26, 0.19] },
};

// ---------------------------------------------------------------- the head

/** f: a woman's face. old: 0..1, the cheeks sink in and the bones show. The jaw and the corners of the mouth are bones of their own, so it can talk and smile. */
function headGeo(f, tone, old) {
  const T = TONES[tone], j = 'jaw', h = 'head', w = f ? 0.95 : 1, mouth = -0.0535, o = old, half = f ? 0.0255 : 0.0275;
  const near = (v, a, b) => smooth(a - 0.02, a, v) * smooth(b + 0.02, b, v), g = buildFine({ grid: [gridLines(-0.106, 0.106, (x) => lerp(0.0064, 0.0026, near(x, -0.036, 0.036))), gridLines(-0.165, 0.132, (y) => lerp(0.0066, 0.0024, Math.max(near(y, -0.07, -0.036), near(y, -0.03, 0.024) * 0.75))), gridLines(-0.12, 0.122, (z) => lerp(0.0078, 0.003, smooth(0.035, 0.066, z)))], k: 0.02, skinSoft: 0.0085, bones: { head: { pos: [0, 0, 0] }, jaw: { parent: 'head', pos: [0, -0.012, -0.004] }, mL: { parent: 'jaw', pos: [half, mouth + CURL, 0.074] }, mR: { parent: 'jaw', pos: [-half, mouth + CURL, 0.074] }, neck: { parent: 'head', pos: THROAT.toArray() } }, prims: [
    { a: [0, 0.028, -0.016], r: 0.0865, bone: h, sq: [(0.93 - o * 0.025) * w, 1.05, 1.06] }, { a: [0, -0.004, 0.018], b: [0, -0.034, 0.028], r: 0.0655 - o * 0.003, r2: 0.058 - o * 0.005, bone: h, sq: [w, 1, 1] }, { a: [0, -0.052, 0.024], r: 0.0535 - o * 0.0045, bone: j, sq: [w, 1, 1] },
    { a: [-0.033, 0.0325, 0.069], b: [0.033, 0.0325, 0.069], r: f ? 0.012 : 0.0155, bone: h, k: 0.018 }, ...both({ a: [(0.0445 + o * 0.0015) * w, -0.0145 + o * 0.002, 0.0565], r: 0.0262 - o * 0.0045, bone: h, k: 0.018 }), ...both({ a: [(0.045 - o * 0.004) * w, -0.055, 0.02], r: f ? 0.0245 - o * 0.003 : 0.029, bone: j }), { a: [f ? -0.004 : -0.01, -0.088, 0.0535], b: [f ? 0.004 : 0.01, -0.088, 0.0535], r: f ? 0.0185 : 0.0215, bone: j, k: 0.016 },
    { a: [0, 0.014, 0.0775], b: [0, -0.0165, 0.093], r: 0.0092, r2: 0.0128, bone: h, k: 0.012 }, { a: [0, -0.0235, 0.0953], r: f ? 0.0142 : 0.0168, bone: h, k: 0.011, sq: [1.1, 0.92, 1] }, ...both({ a: [f ? 0.0148 : 0.0175, -0.0268, 0.0862], r: 0.0104, bone: h, k: 0.006 }),
    // Lips: two rolls that meet in a dark line
    ...both({ a: [0.0055, mouth + 0.0046, 0.0852], b: [half - 0.005, mouth + 0.0042, 0.0775], r: 0.0062 - o * 0.0012, r2: 0.0032, bone: h, k: 0.006 }), { a: [0, mouth - 0.0055, 0.0838], r: 0.007 - o * 0.0008, bone: j, k: 0.006 }, ...both({ a: [0.002, mouth - 0.0055, 0.0838], b: [half * 0.62, mouth - 0.0028, 0.0795], r: 0.0068 - o * 0.0008, r2: 0.0045, bone: j, k: 0.006 }), { a: [half, mouth + CURL, 0.0735], r: 0.0035, bone: 'mL', k: 0.007 }, { a: [-half, mouth + CURL, 0.0735], r: 0.0035, bone: 'mR', k: 0.007 },
    ...both({ a: [0.0855 * w, 0.0, -0.014], r: 0.0245 + o * 0.001, bone: h, sq: [0.4, 1.24, 0.82], k: 0.01 }), { a: [0, -0.045, -0.02], b: [0, -0.078, -0.027], r: 0.05 - o * 0.01, r2: 0.045 - o * 0.0085, bone: h, k: 0.03 }, { a: [0, -0.095, -0.03], b: [0, -0.15, -0.042], r: 0.043 - o * 0.008, r2: 0.036 - o * 0.006, bone: 'neck', k: 0.03 }, ...(o ? both({ a: [0.029, -0.07, 0.0], b: [0.012, -0.135, -0.018], r: 0.0075, r2: 0.005, bone: 'neck', k: 0.016 }) : []),
  ], displace: (x, y, z) => {
    const X = Math.abs(x), socket = z > 0.03 && y > -0.03 && y < 0.055 && X < 0.075 ? (0.013 + o * 0.0022) * bell(Math.hypot(X - EYE[0], (y - EYE[1]) * 1.2), 0.0168) : 0, line = z > 0.06 && X < half + 0.001 ? 0.0032 * bell(y - mouth - X * X * 6.4, 0.0019) * smooth(half + 0.001, half - 0.007, X) : 0, ear = X > 0.081 && Math.abs(y) < 0.03 ? 0.004 * bell(Math.hypot(y - 0.002, z + 0.008), 0.012) : 0;
    const sunk = o ? o * (0.0075 * bell(Math.hypot((X - 0.046) * 0.9, (y + 0.046) * 0.8, z - 0.052), 0.0175) + 0.004 * bell(Math.hypot(X - 0.072, y - 0.03, z - 0.04), 0.02)) : 0, fold = o && z > 0.04 ? o * 0.0021 * bell(X - 0.0235 - (-0.024 - y) * 0.4, 0.0031) * smooth(-0.017, -0.028, y) * smooth(-0.071, -0.055, y) : 0; return socket + line + ear + sunk + fold;
  } }), color = (x, y, z) => {
    const X = Math.abs(x), n = 0.95 + noise2(x * 160 + 9, y * 160 + z * 90 + 9) * 0.1 + (noise2(x * 46 + 9, y * 46 + z * 40 + 9) - 0.5) * 0.16 * o; let c = mix(T.skin, T.warm, clamp(0.55 * bell(Math.hypot(X - 0.044, y + 0.014, z - 0.076), 0.025) + 0.45 * bell(Math.hypot(x, y + 0.022, z - 0.108), 0.016) + (X > 0.08 ? 0.3 : 0)));
    c = mix(c, T.dark, 0.5 * bell(Math.hypot(X - EYE[0], y - EYE[1] + 0.002), 0.018) + 0.3 * smooth(-0.095, -0.12, y) + o * 0.22 * bell(Math.hypot(X - 0.047, y + 0.048, z - 0.05), 0.02)); const lip = z > 0.066 && X < half ? bell(Math.max(0, Math.abs(y - mouth - X * X * 5 + 0.0004) - (0.0094 - o * 0.0014) * Math.sqrt(Math.max(0, 1 - (X / (half - 0.001)) ** 2))), 0.0016) : 0; c = mix(c, T.lip, lip * (0.85 - o * 0.25)); c = mix(c, [0.03, 0.007, 0.006], z > 0.06 && X < half - 0.002 ? bell(y - mouth - X * X * 6.4, 0.0015) * 0.95 : 0); return c.map((v) => v * n);
  }, P = g.geo.attributes.position, col = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const e = lerp(0.62, 1, g.ao[i]); col.set(color(P.getX(i), P.getY(i), P.getZ(i)).map((v) => v * e), i * 3); } g.geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}

/** Short curly hair: a rough shell, and hundreds of small curls standing off it. bun: gathered at the back. */
function hairGeo({ tint, bun = 0, cut = 0.1, fringe = 0, side = 0 }) {
  const curl = (x, y, z) => Math.sin(x * 330 + Math.sin(y * 210) * 2) * Math.sin(y * 340 + z * 120) * Math.sin(z * 320 + x * 90) * 0.0021 + (noise2(x * 90 + 9, y * 90 + z * 60 + 9) - 0.5) * 0.006, shade = (R) => tint.map((v) => v * lerp(0.7, 1.35, R));
  const g = buildCreature({ cell: 0.0064, k: 0.016, bones: { head: { pos: [0, 0, 0] } }, prims: [
    { a: [0, 0.033, -0.026], r: 0.0885, bone: 'head', sq: [0.98, 1.06, 1.04] }, { a: [0, -0.03, -0.052], r: 0.058, bone: 'head', sq: [1.18, 1, 0.78] }, ...both({ a: [0.074, 0.04, 0.012], b: [0.0785 - side * 0.12, 0.012 - side, side * 0.35], r: 0.0135, r2: 0.009, bone: 'head' }), ...(bun ? [{ a: [0, -0.002, -0.112], r: bun, bone: 'head', sq: [1.12, 1, 0.9], k: 0.008 }] : []),
  ], displace: (x, y, z) => curl(x, y, z), color: (x, y, z) => shade(0.25 + (noise2(x * 70 + 5, y * 70 + z * 50 + 5) - 0.5) * 0.5) }).geo; trim(g, (x, y, z) => z < 0.032 + fringe && y < cut);
  const tufts = grow(g, 1900, 7, (p, n, R) => { if (p.z > 0.026 + fringe || p.y > cut - 0.004 || n.z > 0.8) return null; const d = n.clone().multiplyScalar(0.7).add(new V(R() - 0.5, R() - 0.6, R() - 0.5)); return { d, len: R.range(0.0045, 0.0095), w: R.range(0.0013, 0.0022), pull: new V((R() - 0.5) * 2.4, (R() - 0.6) * 2.4, (R() - 0.5) * 2.4), tone: shade(R()) }; });
  return withHair(g, tufts);
}

// ---------------------------------------------------------------- arms, clothes, legs

function armsGeo(tone, k, hide) {
  const T = TONES[tone], bony = k < 0.9 ? 1 : 0, made = buildCreature({ cell: bony ? 0.0084 : 0.0094, k: 0.022, skinSoft: 0.02, bones: BONES, prims: [
    { a: [0, 0.93, -0.052], b: [0, 1.055, -0.012], r: bony ? 0.046 : 0.054 * k, r2: bony ? 0.0375 : 0.046 * k, bone: 'chest', k: 0.04 }, { a: [bony ? -0.06 : -0.085, 0.915, bony ? -0.066 : -0.05], b: [bony ? 0.06 : 0.085, 0.915, bony ? -0.066 : -0.05], r: bony ? 0.041 : 0.056, bone: 'chest', k: 0.05 }, { a: [0, 0.86, -0.066], r: 0.09, bone: 'chest', sq: [1.1, 1, 0.8] }, ...(bony ? both({ a: [0.014, 0.948, -0.013], b: [0.05, 0.952, -0.036], r: 0.0075, r2: 0.005, bone: 'chest', k: 0.012 }) : []),
    ...arm({ a: SH, b: EL, r: 0.05 * k, r2: 0.0365 * k, bone: 'up' }), ...arm({ a: EL, b: along(WR, FA, -0.01), r: 0.0372 * k, r2: 0.0258 * k, bone: 'lo', k: 0.016 }), ...arm({ a: along(EL, FA, 0.065), r: 0.0385 * k, bone: 'lo', k: 0.03 }), ...(bony ? [...arm({ a: along(EL, FA, -0.004), r: 0.0305, bone: 'lo', k: 0.012 }), ...arm({ a: along(WR, FA, -0.018), r: 0.0215, bone: 'lo', k: 0.012 })] : []),
  ], color: (x, y, z) => { const X = Math.abs(x), n = 0.94 + noise2(x * 70 + 9, y * 70 + z * 60 + 9) * 0.12 + bony * (noise2(x * 190 + 9, y * 190 + z * 170 + 9) - 0.5) * 0.12; return mix(T.skin, T.warm, 0.35 * bell(Math.hypot(X - EL[0], y - EL[1], z - EL[2] + 0.03), 0.03)).map((v) => v * n); } });
  trim(made.geo, (x, y, z) => Math.abs(x) < 0.09 || down(x, y, z) > hide); return made; // nothing to see under the sleeves, and it would only poke through
}

/** What is worn above the waist. dress: round neck and short wide sleeves; otherwise a shirt with a collar. B: how much there is of somebody. */
function topGeo(dress, B) {
  const thin = clamp((1 - B) * 5), cutAt = dress ? 0.142 : 0.168, w = (dress ? 1 : 1.09) * (1 - thin * 0.05), S = 1 - thin * 0.13, NC = [0, dress ? 0.992 : 1.012, dress ? 0.008 : 0.018], rn = dress ? 0.08 : 0.068, wrinkle = (x, y, z) => 0.5 + 0.5 * Math.sin(x * 23 + Math.sin(y * 25 + z * 13) * 2.1 + z * 19), pucker = (x, y, z) => !dress ? 0 : Math.sin(y * 120 + wrinkle(x, y, z) * 7) * smooth(0.65, 0.57, y) * 0.0026 + Math.sin(down(x, y, z) * 110 + z * 60) * smooth(0.2, 0.26, Math.abs(x)) * 0.0016;
  const inNeck = (x, y, z) => Math.hypot((x - NC[0]) * 0.92, (y - NC[1]) * (y > NC[1] ? 0.5 : 0.95), z - NC[2]);
  const made = buildCreature({ cell: 0.0112, k: 0.055, skinSoft: 0.024, bones: BONES, prims: [
    ...(dress ? [{ a: [0, 0.525, -0.07], r: 0.152 * B, bone: 'base', sq: [1.14, 0.9, 1] }, { a: [0, 0.645, -0.055], r: 0.142 * B, bone: 'spine', sq: [1.1, 1, 1] }] : [{ a: [0, 0.535, -0.074], r: 0.168 - thin * 0.017, bone: 'base', sq: [1.1, 0.9, 1.04] }, { a: [0, 0.655, -0.064], r: 0.151 * lerp(1, B, 0.35), bone: 'spine', sq: [1.12, 1, 0.98] }]), { a: [0, 0.8, -0.062], r: 0.15 * S, bone: 'chest', sq: [1.2 * w, 1, 0.92] }, { a: [0, 0.85, -0.115], r: 0.105 * S, bone: 'chest', sq: [1.42 * w, 1.1, 0.8] },
    ...(dress ? both({ a: [0.062, 0.782 - thin * 0.035, 0.044 - thin * 0.022], r: 0.064 - thin * 0.012, bone: 'chest', k: 0.05 }) : both({ a: [0.058, 0.83 - thin * 0.04, 0.008 - thin * 0.024], r: 0.08 - thin * 0.004, bone: 'chest', k: 0.08 })), { a: [-0.138 * w, 0.935, -0.063], b: [0.138 * w, 0.935, -0.063], r: 0.064 - thin * 0.013, bone: 'chest', k: 0.045 },
    ...arm({ a: SH, b: along(SH, UA, cutAt + 0.03), r: 0.066 * w - thin * 0.013, r2: (dress ? 0.077 : 0.067) - thin * 0.012, bone: 'up', k: 0.035 }),
  ], displace: (x, y, z) => { const s = Math.abs(x) > 0.2 ? down(x, y, z) - cutAt : -1, d = inNeck(x, y, z), open = dress ? rn - d : z > 0 && y > 0.93 ? 0.03 - Math.abs(x) - (0.99 - y) * 0.42 : 0; return pucker(x, y, z) + (wrinkle(x, y, z) - 0.5) * 0.005 + (s > 0 ? s * (dress ? 1.7 : 0.6) : 0) + (open > 0 ? open * (dress ? 1.7 : 1.5) : 0); },
  color: (x, y, z) => { const s = Math.abs(x) > 0.2 ? down(x, y, z) - cutAt : -1, d = inNeck(x, y, z); return [clamp(0.96 - pucker(x, y, z) * 55 + (0.5 - wrinkle(x, y, z)) * 0.14, 0.6, 1.1) * (s > 0.002 ? 0.3 : 1) * lerp(0.8, 1, smooth(0.55, 0.62, y)), s, d / rn]; } });
  if (!dress) { const P = made.geo.attributes.position; for (let i = 0; i < P.count; i++) { const X = P.getX(i), s = Math.abs(X) > 0.2 ? down(X, P.getY(i), P.getZ(i)) - cutAt : -1; if (s > 0) P.setXYZ(i, X - Math.sign(X) * UA[0] * s, P.getY(i) - UA[1] * s, P.getZ(i) - UA[2] * s); } } return made; // sleeves end in a clean edge
}

/** A shirt collar, turned down, with its two points at the front. */
function collarGeo() {
  const N = 44, C = [[-0.003, -0.026, 0], [0, 0.004, 0], [0.0025, 0.0125, 0], [0.0062, 0.0132, 0], [0.0095, 0.006, 0.2], [0.0145, -0.006, 0.6], [0.0185, -0.0155, 1]], P = [], col = [], I = [];
  for (let i = 0; i <= N; i++) { const u = (i / N) * 2 - 1, U = Math.abs(u), tip = smooth(0.62, 1, U), a = u * (Math.PI - 0.3); for (const [r, y, far] of C) { const A = a - Math.sign(u) * tip * far * 0.17, R = r + tip * far * 0.006, y0 = 1.0 + Math.cos(a) * 0.017; P.push(Math.sin(A) * (0.0545 + R), y0 + y - tip * far * 0.026, -0.03 - Math.cos(A) * (0.052 + R * 1.05) + tip * far * 0.004); col.push(1.02 - (far === 0 && r < 0 ? 0.35 : 0), -1, 2); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < C.length - 1; j++) { const a = i * C.length + j, b = a + C.length; I.push(a, b, a + 1, b, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}

/** A wide skirt over the knees, down to the calves. */
function skirtGeo() {
  const f = (x, y, z) => { const a = Math.atan2(x, z - 0.3); return Math.sin(a * 11 + Math.sin(y * 9) * 0.8) * smooth(0.47, 0.28, y) * smooth(0.28, 0.38, z) * 0.0075 + Math.sin(x * 46 + z * 9 + Math.sin(z * 17) * 1.4) * smooth(0.05, 0.16, z) * smooth(0.52, 0.56, y) * 0.0024 + Math.sin(z * 40 + y * 60) * smooth(0.13, 0.18, Math.abs(x)) * 0.0022; };
  return buildCreature({ cell: 0.0128, k: 0.06, bones: { base: { pos: [0, 0.48, -0.08] } }, prims: [
    { a: [0, 0.515, -0.075], r: 0.162, bone: 'base', sq: [1.16, 0.8, 1] }, { a: [-0.09, 0.455, -0.07], b: [0.09, 0.455, -0.07], r: 0.1, bone: 'base' }, ...both({ a: [0.075, 0.482, 0.0], b: [0.098, 0.488, 0.365], r: 0.092, r2: 0.082, bone: 'base', k: 0.05 }), { a: [0, 0.475, 0.04], b: [0, 0.495, 0.365], r: 0.075, bone: 'base', sq: [1.6, 0.85, 1] },
    ...both({ a: [0.1, 0.46, 0.385], b: [0.118, 0.17, 0.395], r: 0.083, r2: 0.105, bone: 'base' }), { a: [0, 0.45, 0.38], b: [0, 0.17, 0.4], r: 0.08, r2: 0.105, bone: 'base' }, ...both({ a: [0.125, 0.42, -0.06], b: [0.13, 0.42, 0.33], r: 0.062, bone: 'base', k: 0.05 }),
  ], displace: (x, y, z) => f(x, y, z) + (y < 0.158 ? (0.158 - y) * 1.6 : 0) + (z < 0.27 && y < 0.375 ? (0.375 - y) * smooth(0.3, 0.24, z) * 1.6 : 0), color: (x, y, z) => { const s = clamp(0.95 - f(x, y, z) * 30, 0.62, 1.1) * (y < 0.155 || (z < 0.26 && y < 0.37) ? 0.3 : 1); return [s, y < 0.186 && y > 0.155 && z > 0.2 ? 1 : 0, 0]; } });
}
/** Trousers down to `cut` (0.42: shorts that end above the knee, 0.1: long). */
function trouserGeo(cut, thin) {
  const c = (x, y, z) => Math.sin(z * 55 + Math.abs(x) * 30 + noise2(x * 20 + 9, z * 20 + 9) * 5) * smooth(0.13, 0.05, z) * smooth(0.6, 0.55, y) + Math.sin(y * 80 + z * 40 + noise2(x * 18 + 9, y * 18 + 9) * 5) * smooth(0.33, 0.4, z) * smooth(0.52, 0.44, y) * 0.8;
  const short = cut > 0.3, end = short ? 0.315 : 0, made = buildCreature({ cell: 0.0125, k: 0.045, bones: { base: { pos: [0, 0.48, -0.08] } }, prims: [
    { a: [0, 0.522, -0.07], r: 0.165 - thin * 0.012, bone: 'base', sq: [1.1, 0.78, 0.97] }, { a: [-0.075, 0.462 - thin * 0.006, -0.082], b: [0.075, 0.462 - thin * 0.006, -0.082], r: 0.1 - thin * 0.008, bone: 'base' }, ...both({ a: [0.088, 0.476, 0.0], b: [0.125, 0.484, 0.372], r: 0.09 - thin * 0.008, r2: (short ? 0.083 : 0.076) - thin * 0.012, bone: 'base', sq: [1.12, 1, 1], k: 0.03 }), { a: [0, 0.49, 0.04], b: [0, 0.505, 0.2], r: 0.06, r2: 0.05, bone: 'base', k: 0.05, sq: [1.3, 1, 1] }, ...(short ? [] : both({ a: [0.126, 0.462, 0.385], b: [0.132, cut, 0.402], r: 0.073 - thin * 0.012, r2: 0.06 - thin * 0.003, bone: 'base', k: 0.03 })),
  ], displace: (x, y, z) => c(x, y, z) * 0.0032 + (short ? (z > end ? (z - end) * 0.6 : 0) : y < cut ? (cut - y) * 0.6 : 0), color: (x, y, z) => { const s = clamp(0.92 - c(x, y, z) * 0.12 + noise2(x * 30 + 9, z * 30 + y * 20 + 9) * 0.1, 0.5, 1.1) * ((short ? z > end + 0.002 : y < cut - 0.002) ? 0.3 : 1); return [s, 0, 0]; } });
  const P = made.geo.attributes.position; for (let i = 0; i < P.count; i++) if (short) P.setZ(i, Math.min(end, P.getZ(i))); else P.setY(i, Math.max(cut, P.getY(i))); return made; // the legs end in a clean edge, too
}
/** Bare legs from the knee down, in sandals. */
function legsGeo(tone, k) {
  const T = TONES[tone], toe = [0.118, 0.129, 0.139, 0.148, 0.156]; return buildCreature({ cell: 0.0088, k: 0.018, bones: { base: { pos: [0, 0, 0] } }, prims: [
    ...both({ a: [0.105, 0.485, 0.24], b: [0.122, 0.478, 0.385], r: 0.062 * k, r2: 0.05 * k, bone: 'base', k: 0.03 }), ...both({ a: [0.123, 0.455, 0.392], b: [0.126, 0.085, 0.402], r: 0.047 * k, r2: 0.0275 * k, bone: 'base' }), ...both({ a: [0.128, 0.31, 0.378], b: [0.127, 0.24, 0.382], r: 0.046 * k, r2: 0.038 * k, bone: 'base', k: 0.03 }), ...both({ a: [0.127, 0.05, 0.385], r: 0.031, bone: 'base' }), ...both({ a: [0.128, 0.058, 0.41], b: [0.136, 0.034, 0.505], r: 0.03, r2: 0.025, bone: 'base', sq: [1.25, 0.95, 1] }),
    ...toe.flatMap((x, i) => both({ a: [x - 0.003, 0.031, 0.512 - Math.abs(i - 1) * 0.003], b: [x, 0.029, 0.538 - i * 0.0062], r: i ? 0.0092 : 0.0125, bone: 'base', k: 0.004 })),
  ], color: (x, y, z) => { const n = 0.94 + noise2(x * 70 + 9, y * 70 + z * 60 + 9) * 0.12; return mix(T.skin, T.warm, 0.4 * bell(y - 0.47, 0.04) + 0.25 * smooth(0.08, 0.03, y)).map((v) => v * n); } });
}
/** Leather soles with two straps each. */
function sandals() {
  const L = []; for (const s of [-1, 1]) {
    const o = new THREE.Shape(); o.moveTo(-0.031, -0.05); o.quadraticCurveTo(0, -0.085, 0.031, -0.05); o.bezierCurveTo(0.036, 0, 0.042, 0.05, 0.043, 0.09); o.bezierCurveTo(0.044, 0.135, 0.02, 0.152, -0.004, 0.15); o.bezierCurveTo(-0.03, 0.148, -0.04, 0.12, -0.037, 0.085); o.closePath(); const g = new THREE.ExtrudeGeometry(o, { depth: 0.011, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2, curveSegments: 10 }); g.rotateX(-Math.PI / 2); g.scale(s, 1, -1); g.translate(s * 0.133, 0.002, 0.402); L.push(s < 0 ? g : g);
    for (const [z, y, r, w, tilt] of [[0.478, 0.038, 0.0365, 0.017, -0.35], [0.396, 0.074, 0.034, 0.011, 0.5]]) { const t = new THREE.CylinderGeometry(r, r, w, 26, 1, true); t.scale(1.06, 1, z > 0.45 ? 0.82 : 1.2); t.rotateX(z > 0.45 ? Math.PI / 2 + tilt : tilt * 0.4); t.translate(s * (z > 0.45 ? 0.1345 : 0.1275), y, z); L.push(t); }
  } return mergeGeometries(L.map((g) => { const o = g.index ? g.toNonIndexed() : g; o.deleteAttribute('uv'); o.computeVertexNormals(); return o; }));
}

// ---------------------------------------------------------------- cloth, skin, straw

/** Prints for cotton, one repeat each. */
const PRINTS = {
  flowers: (g, S) => { const R = rng(12); const bloom = (x, y, r, a) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { g.save(); g.translate(x + ox, y + oy); g.rotate(a); g.fillStyle = '#5d7434'; for (const q of [0.7, 2.6]) { g.save(); g.rotate(q); g.beginPath(); g.ellipse(r * 1.35, 0, r * 0.62, r * 0.24, 0, 0, TAU); g.fill(); g.restore(); } g.fillStyle = '#fffaf0'; for (let i = 0; i < 5; i++) { g.save(); g.rotate((i * TAU) / 5); g.beginPath(); g.ellipse(r * 0.56, 0, r * 0.52, r * 0.34, 0.25, 0, TAU); g.fill(); g.restore(); } g.fillStyle = '#c4622a'; g.beginPath(); g.arc(0, 0, r * 0.2, 0, TAU); g.fill(); g.restore(); } };
    for (const [x, y, r] of [[0.2, 0.22, 0.098], [0.7, 0.14, 0.066], [0.52, 0.55, 0.1], [0.12, 0.72, 0.07], [0.86, 0.74, 0.092], [0.36, 0.9, 0.06], [0.88, 0.42, 0.056]]) bloom(x * S, y * S, r * S, R() * TAU); },
  stripes: (g, S) => { g.fillStyle = 'rgba(255,255,255,.82)'; for (let i = 0; i < 4; i++) g.fillRect((i * S) / 4, 0, S * 0.085, S); g.fillStyle = 'rgba(30,60,90,.4)'; for (let i = 0; i < 4; i++) g.fillRect((i * S) / 4 + S * 0.13, 0, S * 0.012, S); },
  leaves: (g, S) => { const R = rng(4); for (let i = 0; i < 15; i++) { const x = R() * S, y = R() * S, a = R() * TAU, c = ['rgba(255,255,255,.75)', 'rgba(20,70,80,.55)', 'rgba(240,190,90,.7)'][i % 3]; for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { g.save(); g.translate(x + ox, y + oy); g.rotate(a); g.strokeStyle = c; g.lineWidth = S * 0.012; g.lineCap = 'round'; for (let k = -4; k <= 4; k++) { g.beginPath(); g.moveTo(k * S * 0.02, 0); g.quadraticCurveTo(k * S * 0.034, S * 0.05, k * S * 0.03 + S * 0.01, S * (0.09 - Math.abs(k) * 0.012)); g.stroke(); } g.restore(); } } },
};
const printTexture = (name, color) => cached('print' + name + color, () => { const t = canvasTexture(512, 512, (g) => { g.fillStyle = color; g.fillRect(0, 0, 512, 512); PRINTS[name]?.(g, 512); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
/** Cotton. The red in the vertex colour is shade; green and blue say where sleeves, hem and neckline are. `trim` edges the neckline and the hem; `placket` adds buttons down the front. */
function cotton(env, { color, print = '', trim: edge, size = 0.2, placket }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, envMap: env, envMapIntensity: 0.4, side: THREE.DoubleSide }), e = edge && new THREE.Color(edge);
  return patch(m, { key: `cotton${print}${size}${edge || ''}${!!placket}`, uniforms: { uPrint: { value: printTexture(print, color) } }, vertHead: 'varying vec3 vRest; varying vec3 vRN;', vert: { begin_vertex: 'vRest = position; vRN = normal;' }, fragHead: `varying vec3 vRest; varying vec3 vRN; uniform sampler2D uPrint; float hC; ${GLSL_BUMP}`, fragReplace: { color_fragment: `
      vec3 p = vRest, w = pow(abs(normalize(vRN)), vec3(14.)); w /= w.x+w.y+w.z; vec3 q = p/${size.toFixed(3)}; diffuseColor.rgb = (texture2D(uPrint, q.zy).rgb*w.x + texture2D(uPrint, q.xz+.37).rgb*w.y + texture2D(uPrint, q.xy).rgb*w.z) * vColor.r;
      float near1 = smoothstep(.0013, .0005, fwidth(p.x)+fwidth(p.y)+fwidth(p.z)), th = .5+.25*sin(p.x*2600.)+.25*sin(p.y*2600.+p.z*2600.); hC = th*.0003*near1; diffuseColor.rgb *= mix(1., .86+.26*th, near1);
      ${edge ? `bool rim = ${placket === undefined ? 'p.y > .88 && vColor.b < 1.17 && vColor.b > .5 && abs(p.x) < .15' : 'false'}; if (rim || (vColor.g > .5 && p.y < .19)) { diffuseColor.rgb = ${vec([e.r, e.g, e.b])} * vColor.r; }` : ''}
      ${placket ? `if (p.z > 0. && p.y < .985) { float e1 = smoothstep(.0016, .0006, abs(abs(p.x)-.0155)); hC -= e1*.0012; diffuseColor.rgb *= 1.-e1*.35; float by = abs(fract((p.y-.01)/.075)-.5)*.075, r = length(vec2(p.x, by)); if (r < .0062) { diffuseColor.rgb = vec3(.62,.58,.5) * (.55+.45*smoothstep(.0062,.0048,r)) * (r < .0014 ? .4 : 1.); hC += smoothstep(.0062,.0045,r)*.0016; } }` : ''}
      diffuseColor.rgb += .02 * pow(1.-abs(dot(normalize(vNormal), normalize(vViewPosition))), 3.);` }, frag: { normal_fragment_maps: 'normal = bumpN(-vViewPosition, normal, hC);' } });
}
/** Skin. On an older face: laughter lines, crow's feet and a few lines on the forehead. */
function skin(env, face, old) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, envMap: env, envMapIntensity: 1 });
  return patch(m, { key: 'isle' + face + old, vertHead: 'varying vec3 vRest;', vert: { begin_vertex: 'vRest = position;' }, fragHead: `varying vec3 vRest; ${GLSL_BUMP} float hS;
      float h3(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); } float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f *= f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float ln(float d, float w){ return exp(-d*d/(w*w)); }`, frag: { color_fragment: `
      vec3 p = vRest; float X = abs(p.x), cut = 0.; hS = vn(p*520.)*.00018 + vn(p*180.)*.0003;
      ${face && old ? `if (p.z > .01) { float wv = vn(vec3(p.x*40., p.y*60., 3.)), w2 = vn(vec3(p.x*90., p.y*30., 7.)); for (int i = 0; i < 4; i++) { float f = float(i); cut += ln(p.y-.0525-f*.0078-X*X*(1.5+f*.2)-(wv-.5)*.0035, .00095) * smoothstep(.052, .025, X) * (.9-f*.12); }
        vec2 c = vec2(X-.0525, p.y-.0105); float r = length(c), a = atan(c.y, c.x); cut += pow(.5+.5*cos(a*9.5+.4), 5.) * smoothstep(.002, .007, r) * smoothstep(.030, .012, r) * smoothstep(1.35, .8, abs(a));
        vec2 b = vec2(X-.034, p.y-.0125); float rb = length(b*vec2(1., 1.15)); cut += (ln(rb-.0205, .0012)*.7 + ln(rb-.0262-wv*.002, .0012)*.6 + ln(rb-.0325-wv*.003, .0013)*.4) * smoothstep(-.001, -.008, b.y) * smoothstep(.028, .014, abs(b.x));
        cut += ln(X-.0235-(-.024-p.y)*.40, .0014) * smoothstep(-.016, -.028, p.y) * smoothstep(-.074, -.058, p.y) * .75 + ln(X-.034-(-.030-p.y)*.36-(w2-.5)*.004, .0012) * smoothstep(-.026, -.038, p.y) * smoothstep(-.082, -.064, p.y) * .35 + ln(X-.044-(-.034-p.y)*.30-(w2-.5)*.005, .0012) * smoothstep(-.030, -.044, p.y) * smoothstep(-.084, -.066, p.y) * .28;
        cut += ln(X-.0062-abs(p.y-.04)*.1, .0009) * smoothstep(.022, .029, p.y) * smoothstep(.047, .04, p.y) * .5; }
        if (p.y < -.075) cut += (ln(p.y+.112+X*.25, .0012) + ln(p.y+.126+X*.2, .0012)) * .6;` : ''}
      cut = min(cut, 1.) * ${old.toFixed(2)}; hS -= cut*.0013; diffuseColor.rgb *= mix(vec3(1.), vec3(.62,.54,.50), cut*.62) * (.94 + .12*vn(p*260.));`, normal_fragment_maps: 'normal = bumpN(-vViewPosition, normal, hS);' } });
}
/** Plaited palm straw, wound round and round. uv: x goes round, y counts the rows. */
export function strawMat(env, color = 0xd9bd84) {
  const T = cached('straw', () => { const t = canvasTexture(256, 128, (g) => { const R = rng(8); g.fillStyle = '#6b5a3a'; g.fillRect(0, 0, 256, 128); for (let i = -1; i < 9; i++) for (const s of [0, 1]) { const x = i * 32 + s * 16, v = 205 + R() * 50; g.save(); g.translate(x + 16, s ? 92 : 36); g.rotate(s ? -0.62 : 0.62); const d = g.createLinearGradient(0, -13, 0, 13); d.addColorStop(0, `rgb(${v * 0.62},${v * 0.6},${v * 0.55})`); d.addColorStop(0.4, `rgb(${v},${v},${v * 0.97})`); d.addColorStop(1, `rgb(${v * 0.66},${v * 0.64},${v * 0.6})`); g.fillStyle = d; g.beginPath(); g.ellipse(0, 0, 40, 12.5, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(80,60,30,.35)'; for (const l of [-5, 0, 5]) { g.beginPath(); g.moveTo(-34, l); g.lineTo(34, l); g.stroke(); } g.restore(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
  return new THREE.MeshStandardMaterial({ color, map: T, bumpMap: T, bumpScale: 1.2, roughness: 0.85, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.45 });
}
/** A wide straw hat. The brim dips at the sides. */
export function hatGeo({ brim = 0.2, crown = 0.088, r = 0.098, dip = 0.018 } = {}) {
  const pts = [[0.001, crown], [r * 0.45, crown + 0.001], [r * 0.8, crown - 0.006], [r * 0.95, crown - 0.02], [r, crown * 0.55], [r + 0.004, 0.012], [r + 0.013, 0.002], [r + 0.04, -0.002], [brim * 0.82, -0.004], [brim, -0.007], [brim + 0.002, -0.0105], [brim - 0.003, -0.012]], curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new V(x, y, 0)), false, 'centripetal').getPoints(46).map((p) => new THREE.Vector2(Math.max(0.0005, p.x), p.y));
  const g = new THREE.LatheGeometry(curve, 72), P = g.attributes.position, U = g.attributes.uv; const len = [0]; for (let i = 1; i < curve.length; i++) len.push(len[i - 1] + curve[i].distanceTo(curve[i - 1]));
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), d = Math.hypot(x, z), out = smooth(r + 0.01, brim, d), a = Math.atan2(x, z); P.setY(i, P.getY(i) - out * dip * (Math.sin(a) ** 2 * 1.5 - 0.35) + out * (noise2(Math.cos(a) * 2 + 9, Math.sin(a) * 2 + 9) - 0.5) * 0.016); U.setXY(i, U.getX(i) * 26, len[i % curve.length] / 0.0135 + U.getX(i)); } g.computeVertexNormals(); return g;
}
const band = (r, h, y) => { const g = new THREE.CylinderGeometry(r, r + 0.0045, h, 60, 1, true); g.translate(0, y, 0); return g; };

// ---------------------------------------------------------------- poses

/** How hands lie on the top of the stick, and where that is. */
const STICK = { rz: [0.3, -0.42, 0.9], ry: [-0.12, 0.9, 0.42], lz: [-0.3, -0.42, 0.9], ly: [0.12, 0.9, 0.42] }, KNOB = [0, 0.7, 0.366], TIP = [0.012, 0.012, 0.47];
/** lean, bend: hips and chest forwards; R, L: wrists; rz, ry (lz, ly): where fingers and the back of the hand point; rf, lf: curl of fingers, thumb, spread; head: pitch, turn, tilt on top of looking; brow, lid, smile. */
export const POSES = {
  // Both hands on a walking stick, watching the road
  rest: { lean: 0.1, bend: 0.04, R: [-0.04, 0.732, 0.302], L: [0.036, 0.76, 0.3], ...STICK, rf: [0.5, 0.4, 0.1], lf: [0.46, 0.4, 0.1], head: [-0.02, 0, 0.02], brow: [0.1, 0.05], lid: 0.8, smile: 0.4 },
  tell: { lean: 0.08, bend: 0.03, R: [-0.128, LAP + 0.055, 0.225], L: [0.0, 0.735, 0.302], rz: [0.45, -0.12, 0.9], ry: [0.1, 1, 0.1], lz: STICK.lz, ly: STICK.ly, rf: [0.36, 0.3, 0.1], lf: [0.46, 0.4, 0.1], head: [0.02, 0, 0.06], brow: [0.4, 0.05], lid: 0.98, smile: 0.7 },
  greet: { lean: 0.06, bend: -0.02, R: [-0.3, 1.06, 0.17], L: [0.0, 0.735, 0.302], rz: [-0.1, 1, 0.12], ry: [0.05, 0.1, -1], lz: STICK.lz, ly: STICK.ly, rf: [0.1, 0.05, 0.8], lf: [0.46, 0.4, 0.1], head: [0, 0, 0.08], brow: [0.7, 0.05], lid: 1.05, smile: 1 },
  // One hand on the cat beside her
  pet: { lean: 0.08, bend: 0.04, R: [0.0, 0.735, 0.302], L: [0.4, 0.7, 0.2], rz: STICK.rz, ry: STICK.ry, lz: [0.35, -0.12, 1], ly: [0.05, 1, 0.1], rf: [0.5, 0.4, 0.1], lf: [0.16, 0.12, 0.4], head: [0.05, 0.1, 0.06], brow: [0.35, 0.1], lid: 0.86, smile: 0.95 },
  drive: { lean: -0.02, bend: 0.04, R: [-0.145, 0.79, 0.36], L: [0.145, 0.79, 0.36], rz: [0.25, 0.55, 0.8], ry: [-0.35, 0.7, -0.55], lz: [-0.25, 0.55, 0.8], ly: [0.35, 0.7, -0.55], rf: [0.78, 0.6, 0], lf: [0.78, 0.6, 0], head: [0.04, 0, 0], brow: [0.15, 0], lid: 0.92, smile: 0.5 },
  hail: { lean: 0, bend: 0, R: [-0.3, 1.02, 0.2], L: [0.145, 0.79, 0.36], rz: [-0.15, 1, 0.1], ry: [0.1, 0.1, -1], lz: [-0.25, 0.55, 0.8], ly: [0.35, 0.7, -0.55], rf: [0.1, 0.05, 0.8], lf: [0.78, 0.6, 0], head: [0, 0, 0.08], brow: [0.6, 0], lid: 1, smile: 1 },
  sit: { lean: -0.05, bend: 0.02, R: [-0.12, LAP + 0.055, 0.215], L: [0.115, LAP + 0.066, 0.2], rz: [0.45, -0.12, 0.9], ry: [0.1, 1, 0.1], lz: [-0.45, -0.1, 0.9], ly: [-0.1, 1, 0.12], rf: [0.4, 0.3, 0.1], lf: [0.4, 0.3, 0.1], head: [0.02, 0, 0.03], brow: [0.15, 0], lid: 0.92, smile: 0.55 },
  wave: { lean: -0.02, bend: 0, R: [-0.12, LAP + 0.055, 0.215], L: [0.3, 1.02, 0.18], rz: [0.45, -0.12, 0.9], ry: [0.1, 1, 0.1], lz: [0.15, 1, 0.1], ly: [-0.1, 0.1, -1], rf: [0.4, 0.3, 0.1], lf: [0.1, 0.05, 0.8], head: [0, 0, 0.08], brow: [0.6, 0], lid: 1, smile: 1 },
};
const KEYS = Object.keys(POSES.rest), TURNS = ['rz', 'ry', 'lz', 'ly']; for (const p of Object.values(POSES)) { p.Rq = aim(p.rz, p.ry); p.Lq = aim(p.lz, p.ly); }

const v1 = new V(), v2 = new V(), q1 = new Q(), v2m = new THREE.Matrix4(), HANG = new V(0, -0.072, -0.015).normalize();
/** How long one stroke over the cat's back takes. */
export const PET = 2.2;

/**
 * Somebody sitting. look: { woman, tone, old: 0..1, hair: { tint, bun, cut, fringe }, hat: 'straw' | 'cap' | null, hatColor, band, top: cotton options, bottom: cotton options, cut, stout, size, rings }
 */
export class Islander {
  constructor(env, look, pose = 'sit') {
    const L = (this.L = { tone: 'brown', old: 0, stout: 1, size: 1.12, stoop: 0, ...look }), f = !!L.woman, k = L.stout < 0.9 ? (f ? 0.74 : 0.8) : f ? 1 : 1.17; this.group = new THREE.Group(); this.group.scale.setScalar(L.size); this.man = new THREE.Group(); this.group.add(this.man); this.t = Math.random() * 20; this.stroke = 0; this.look = { x: 0, y: 0 }; this.eye = { x: 0, y: 0, dx: 0, dy: 0, next: 1 }; this.blink = 2; this.first = true;
    const add = (o, to = this.man) => { o.castShadow = o.receiveShadow = true; to.add(o); return o; }, palm = skin(env, false, 0);
    const body = instantiate(cached('top' + f + L.stout, () => topGeo(f, L.stout)), cotton(env, { trim: f && L.trim, ...L.top, ...(f ? {} : { placket: true }) })); trim(body.mesh.geometry, (x, y) => y > 0.53 || Math.abs(x) > 0.25); add(body.mesh); this.bones = body.bones; if (!f) { const c = add(new THREE.Mesh(cached('collar', collarGeo), cotton(env, { ...L.top })), this.bones.chest); c.position.copy(CHEST).negate(); } this.body = body.mesh;
    const ag = cached('arms' + L.tone + k, () => armsGeo(L.tone, k, f ? 0.115 : 0.148)).geo, arms = add(new THREE.SkinnedMesh(ag, palm)); arms.bind(body.skeleton, body.mesh.bindMatrix); arms.boundingSphere = body.mesh.boundingSphere;
    add(new THREE.Mesh(cached(L.cut ? 'legs' + L.cut + (k < 0.9) : 'skirt', () => (L.cut ? trouserGeo(L.cut, k < 0.9 ? 1 : 0) : skirtGeo())).geo, cotton(env, { trim: !L.cut && L.trim, ...L.top, ...L.bottom }))).scale.x = k < 0.9 ? 0.88 : 1; add(new THREE.Mesh(cached('shins' + L.tone + k, () => legsGeo(L.tone, k)).geo, palm)).scale.x = k < 0.9 ? 0.92 : 1; add(new THREE.Mesh(cached('sandals', sandals), new THREE.MeshStandardMaterial({ color: L.shoes || 0x5a3420, roughness: 0.7, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.4 }))).scale.x = k < 0.9 ? 0.92 : 1;
    if (L.stick) { const wood = new THREE.MeshStandardMaterial({ color: 0x4a2c18, roughness: 0.45, envMap: env, envMapIntensity: 0.55 }), A = new V(...KNOB), B = new V(...TIP), g = new THREE.CylinderGeometry(0.0115, 0.0088, A.distanceTo(B), 14, 6), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setX(i, P.getX(i) + Math.sin(P.getY(i) * 11) * 0.004); g.computeVertexNormals(); const s = new THREE.Mesh(mergeGeometries([g.toNonIndexed(), new THREE.SphereGeometry(0.0215, 18, 12).scale(1.05, 0.8, 1.05).translate(0, A.distanceTo(B) / 2 + 0.006, 0).toNonIndexed()]), wood); s.position.copy(A).add(B).multiplyScalar(0.5); s.quaternion.setFromUnitVectors(new V(0, 1, 0), A.clone().sub(B).normalize()); add(s); }
    this.#head(add, env); const T = TONES[L.tone], hg = cached('hand' + L.tone, () => handGeo({ back: T.skin, knuckle: T.dark, nail: T.nail, palm: T.palm })), big = f ? 0.96 : 1.08;
    this.arms = [-1, 1].map((s) => { const h = instantiate(hg, palm); add(h.mesh); h.mesh.scale.set(-s * big * (k < 0.9 ? 0.86 : 1), big * (k < 0.9 ? 0.86 : 1), big); const n = s < 0 ? 'R' : 'L', u = new V(s * UA[0], UA[1], UA[2]), a = new V(s * FA[0], FA[1], FA[2]), side = u.clone().cross(a).normalize(); return { s, n, hand: h.mesh, b: h.bones, up: this.bones['up' + n], lo: this.bones['lo' + n], u0: frame(u, side, new Q()).invert(), f0: frame(a, side, new Q()).invert(), at: new V(), q: new Q() }; });
    const P = POSES[pose]; this.mood = pose; this.now = {}; for (const key of KEYS) this.now[key] = Array.isArray(P[key]) ? [...P[key]] : P[key]; this.nq = { R: P.Rq.clone(), L: P.Lq.clone() }; this.w = {}; for (const m in POSES) this.w[m] = m === pose ? 1 : 0; this.update(0.001, { mood: pose }); this.env = env; this.pose = pose; this.bare = this.head.children.length; if (L.who) folk.all.add(this);
  }
  /** A real model (photo/people.js) takes the place of this one, with the same outside. What others have put on the head, like the pilot's headset, moves over. */
  become(P) {
    for (const c of this.head.children.slice(this.bare)) P.head.add(c); this.man.removeFromParent(); this.man.traverse((o) => o.geometry?.dispose()); this.group.add(P.man); this.real = P;
    for (const k of ['man', 'head', 'mood', 'stroke', 'look', 'splash']) Object.defineProperty(this, k, { get: () => P[k], set: (v) => { P[k] = v; } }); this.update = (dt, s) => P.update(dt, s); this.facing = (out) => P.facing(out); this.detail = () => {};
  }

  #head(add, env) {
    const L = this.L, T = TONES[L.tone], f = !!L.woman, H = (this.head = new THREE.Group()); H.scale.setScalar(1.1); this.man.add(H); H.position.copy(NECK);
    const face = instantiate(cached(`face${f}${L.tone}${L.old}`, () => { const g = headGeo(f, L.tone, L.old); trim(g.geo, (x, y, z) => (y < 0.115 || L.hat !== 'straw') && y > -0.145); return g; }), skin(env, true, L.old)); add(face.mesh, H); this.face = face.bones; const flat = (color, roughness = 0.6) => new THREE.MeshStandardMaterial({ color, roughness, envMap: env, envMapIntensity: 0.4 });
    if (L.hair) { const key = 'hair' + JSON.stringify(L.hair); add(new THREE.Mesh(cached(key, () => hairGeo(L.hair)), hairMat(env)), H); }
    if (L.beard) { const g = cached('beard' + L.tone, () => { const base = trim(headGeo(false, L.tone, 0).geo, (x, y, z) => y < -0.004 && y > -0.12 && z > -0.02), jaw = grow(base, 1500, 5, (p, n, R) => { const X = Math.abs(p.x); if (p.y > (X > 0.058 ? -0.012 : -0.034 - (0.05 - X) * 0.3) || p.y < -0.112 || p.z < 0.0 || (p.y > -0.071 && X < 0.031) || (p.y > -0.062 && X < 0.045 && p.z > 0.06)) return null; const d = n.clone().multiplyScalar(0.55).add(new V(0, -0.5, 0)); return { d, len: R.range(0.004, 0.0085), w: R.range(0.0011, 0.0018), pull: new V((R() - 0.5) * 1.2, -0.2, (R() - 0.5) * 1.2), tone: L.beard.map((v) => v * R.range(0.7, 1.3)) }; }); const q = jaw.attributes.skinIndex; for (let i = 0; i < q.count; i++) { q.setXYZW(i, 1, 0, 0, 0); jaw.attributes.skinWeight.setXYZW(i, 1, 0, 0, 0); } jaw.computeBoundingSphere(); return jaw; }); const b = new THREE.SkinnedMesh(g, hairMat(env)); H.add(b); b.bind(face.skeleton, face.mesh.bindMatrix); }
    // Eyes, dark brown, under lids of their own
    const iris = cached('iris', () => canvasTexture(512, 256, (g) => { const R = rng(3); g.fillStyle = '#ece4d8'; g.fillRect(0, 0, 512, 256); const d = g.createRadialGradient(256, 128, 6, 256, 128, 51); d.addColorStop(0, '#5a3318'); d.addColorStop(0.6, '#3c200f'); d.addColorStop(1, '#170b06'); g.fillStyle = d; g.beginPath(); g.arc(256, 128, 52, 0, TAU); g.fill(); for (let i = 0; i < 90; i++) { const a = R() * TAU, e = 28 + R() * 19; g.strokeStyle = R() > 0.5 ? 'rgba(150,92,48,.35)' : 'rgba(20,8,4,.35)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(256 + Math.cos(a) * 20, 128 + Math.sin(a) * 20); g.lineTo(256 + Math.cos(a) * e, 128 + Math.sin(a) * e); g.stroke(); } g.fillStyle = '#060404'; g.beginPath(); g.arc(256, 128, 22, 0, TAU); g.fill(); }));
    const eg = cached('eye', () => new THREE.SphereGeometry(0.0143, 26, 18).rotateY(-Math.PI / 2)), em = new THREE.MeshStandardMaterial({ map: iris, roughness: 0.08, envMap: env, envMapIntensity: 0.7 }), lidM = flat(new THREE.Color(...mix(T.skin, T.dark, 0.35)), 0.55), line = flat(0x0b0605, 0.8), cap = cached('lid', () => new THREE.SphereGeometry(0.0161, 24, 12, 0, TAU, 0, Math.PI / 2)), glint = cached('glint', () => new THREE.MeshBasicMaterial({ color: 0xfff6e6 })); this.eyes = []; this.lids = []; this.brows = [];
    for (const s of [-1, 1]) {
      const o = new THREE.Group(); o.position.set(s * EYE[0], EYE[1], EYE[2]); o.rotation.set(0, s * 0.1, s * 0.03); H.add(o); const e = new THREE.Mesh(eg, em); o.add(e); this.eyes.push(e); const g = new THREE.Mesh(cached('spark', () => new THREE.SphereGeometry(0.0016, 8, 6)), glint); g.position.set(-0.004, 0.006, 0.0127); o.add(g); const up = new THREE.Mesh(cap, lidM), lo = new THREE.Mesh(cap, lidM), lash = new THREE.Mesh(cached('lash', () => new THREE.TorusGeometry(0.0163, 0.0009, 6, 26, Math.PI)), line); lash.rotation.x = Math.PI / 2; lo.scale.setScalar(0.985); up.add(lash); o.add(up, lo); this.lids.push([up, lo, g]);
      const B = new THREE.Group(); B.position.set(s * 0.034, 0.0365, 0.0835); H.add(B); const tone = L.brow || (L.hair ? L.hair.tint : [0.02, 0.014, 0.011]), bg = cached(`brow${s}${f}${tone}`, () => { const b = buildCreature({ cell: 0.0036, k: 0.006, bones: { b: { pos: [0, 0, 0] } }, prims: [{ a: [-s * 0.016, -0.0015, 0.0015], b: [s * 0.004, 0.0032, 0.0005], r: f ? 0.0017 : 0.0028, r2: f ? 0.0025 : 0.0036, bone: 'b' }, { a: [s * 0.004, 0.0032, 0.0005], b: [s * 0.0225, -0.0032, -0.0125], r: f ? 0.0025 : 0.0036, r2: 0.0014, bone: 'b' }], color: () => tone }).geo; return withHair(b, grow(b, 110, 50 + s, (p, n, R) => { if (n.z < 0) return null; const t = clamp((p.x * s + 0.02) / 0.044); return { d: new V(s * lerp(0.5, 1, t), lerp(0.5, -0.1, t) + (R() - 0.5) * 0.3, 0.1).addScaledVector(n, 0.2), len: R.range(0.003, 0.0058), w: R.range(0.0009, 0.0014), pull: new V(0, -0.1, -0.05), tone: tone.map((v) => v * R.range(0.8, 1.5)) }; })); }); B.add(new THREE.Mesh(bg, hairMat(env))); this.brows.push(B);
      if (L.rings) { const r = new THREE.Mesh(cached('ring', () => new THREE.TorusGeometry(0.0095, 0.0012, 8, 22)), new THREE.MeshStandardMaterial({ color: 0xe0b050, roughness: 0.25, metalness: 0.9, envMap: env, envMapIntensity: 0.9 })); r.position.set(s * 0.0865, -0.0375, -0.012); r.rotation.y = Math.PI / 2 - s * 0.3; add(r, H).castShadow = false; }
    }
    if (L.glasses) { const dark = flat(0x0d0c0c, 0.12), G = new THREE.Group(); G.position.set(0, 0.012, 0.0875); H.add(G); for (const s of [-1, 1]) { const l = new THREE.Mesh(cached('lens', () => new THREE.SphereGeometry(0.0225, 22, 14).scale(1.08, 0.88, 0.22)), dark); l.position.set(s * 0.0335, -0.001, 0); l.rotation.y = s * 0.2; G.add(l); const a = new THREE.Mesh(new THREE.BoxGeometry(0.0035, 0.006, 0.1), dark); a.position.set(s * 0.0755, 0.004, -0.05); a.rotation.y = -s * 0.2; G.add(a); } const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.0045, 0.004), dark); bridge.position.set(0, 0.006, 0.003); G.add(bridge); }
    const teeth = new THREE.Mesh(cached('teeth', () => new THREE.SphereGeometry(0.0185, 18, 10, 0, TAU, 0, 1.35).scale(1, 0.34, 0.5).rotateX(Math.PI)), flat(0xefe8da, 0.35)); teeth.position.set(0, -0.0475, 0.0695); H.add(teeth); this.teeth = teeth;
    if (L.hat === 'straw') { const h = new THREE.Group(); h.position.set(0, 0.063, -0.03); h.rotation.set(-0.2, 0, 0.03); H.add(h); add(new THREE.Mesh(cached('hat' + f, () => hatGeo(f ? {} : { brim: 0.158, crown: 0.1, r: 0.097, dip: 0.022 })), strawMat(env, L.hatColor)), h); add(new THREE.Mesh(cached('band', () => band(0.1, 0.024, 0.016)), new THREE.MeshStandardMaterial({ color: L.band || 0xf4efe4, roughness: 0.9, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.4 })), h); this.hat = h; }
    if (L.hat === 'cap') { const m = new THREE.MeshStandardMaterial({ color: L.hatColor, roughness: 0.9, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.4 }), h = new THREE.Group(); h.position.set(0, 0.047, -0.021); h.rotation.x = -0.07; H.add(h); add(new THREE.Mesh(cached('dome', () => { const g = new THREE.SphereGeometry(0.0985, 34, 16, 0, TAU, 0, 1.52); g.scale(0.965, 1, 1.05); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i), z = P.getZ(i); P.setY(i, y - smooth(0.03, 0.09, y) * smooth(-0.02, -0.09, z) * 0.012 - smooth(0.05, 0.1, y) * 0.006 + smooth(0.03, 0.08, z) * 0.006 * smooth(0.02, 0.07, y)); } g.computeVertexNormals(); return g; }), m), h); add(new THREE.Mesh(cached('peak', () => { const s = new THREE.Shape(); s.moveTo(-0.079, 0.05); s.bezierCurveTo(-0.09, 0.135, -0.055, 0.183, 0, 0.185); s.bezierCurveTo(0.055, 0.183, 0.09, 0.135, 0.079, 0.05); s.quadraticCurveTo(0, 0.115, -0.079, 0.05); const g = new THREE.ExtrudeGeometry(s, { depth: 0.0045, bevelEnabled: false, curveSegments: 16 }).rotateX(Math.PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, P.getY(i) + 0.013 - P.getX(i) ** 2 * 2.6 - Math.max(0, P.getZ(i) - 0.07) * 0.24); g.computeVertexNormals(); return g; }), m), h); const b = add(new THREE.Mesh(cached('knob', () => new THREE.SphereGeometry(0.006, 10, 8)), m), h); b.position.y = 0.0925; }
  }

  /** Eyes, brows and teeth are too small to see from further away. */
  detail(d) { const cast = d < 42; if (cast !== this.casts) { this.casts = cast; if (!this.casters) { this.casters = []; this.group.traverse((o) => { if (o.castShadow) this.casters.push(o); }); } for (const m of this.casters) m.castShadow = cast; } const on = d < 24; if (on === this.close) return; this.close = on; for (const m of this.small ||= [...this.eyes.map((e) => e.parent), ...this.brows]) m.visible = on; }

  /** Where the face is, in world space. */
  facing(out) { this.head.updateWorldMatrix(true, false); return this.head.localToWorld(out.set(0, -0.005, 0.1)); }

  /** Two-bone reach, as in hermit.js: the wrist ends at A.at with the elbow hanging out and down. */
  #reach(A, C, inv) {
    const root = A.up.position, d = v1.copy(A.at).applyMatrix4(inv).sub(root), len = clamp(d.length(), 0.1, L1 + L2 - 0.003); d.normalize(); const cos = (L1 * L1 + len * len - L2 * L2) / (2 * L1 * len), sin = Math.sqrt(Math.max(0, 1 - cos * cos)), pole = v2.set(A.s * 0.75, -1, -0.35); pole.addScaledVector(d, -pole.dot(d)).normalize();
    const u = d.clone().multiplyScalar(cos).addScaledVector(pole, sin), f = d.clone().multiplyScalar(len).addScaledVector(u, -L1).normalize(), n = pole.clone().cross(d); A.hand.position.copy(root).addScaledVector(d, len).applyMatrix4(C); A.up.quaternion.copy(frame(u, n, q1)).multiply(A.u0); A.lo.quaternion.copy(A.up.quaternion).invert().multiply(frame(f, n, q1)).multiply(A.f0); A.hand.quaternion.copy(A.q);
  }
  #fingers(A, [curl, thumb, spread], wave = 0) {
    FINGERS.forEach(([, , fan], i) => { const c = curl * (0.9 + i * 0.06) + wave * Math.sin(this.t * 3.2 - i * 0.55), b = A.b; b[`f${i}0`].rotation.set(c * 1.2, -fan * (1 - spread) * 0.85, 0); b[`f${i}1`].rotation.x = c * 1.55; b[`f${i}2`].rotation.x = c * 1.05; }); A.b.t0.rotation.set(0.12 + thumb * 0.62, 0.15 - thumb * 0.95, 0); A.b.t1.rotation.set(thumb * 0.35, -thumb * 0.6, 0);
  }

  /** s: { mood, cat: where to look (world) or null, talk, pat: [from, to] places on a cat's back (world), wheel: { at: [x, y, z], r, tilt, turn } for a driver, ahead: turn of the head while driving } */
  update(dt, s) {
    const want = POSES[s.mood] ? s.mood : 'sit', P = POSES[want], N = this.now, talk = +s.talk || 0, first = this.first; this.first = false; this.t += dt; this.mood = want; const t = this.t, L0 = this.L, [R, L] = this.arms, w = this.w, k = first ? 1 : 1 - Math.exp(-3.6 * dt);
    for (const key of KEYS) { if (TURNS.includes(key)) continue; const g = P[key]; if (Array.isArray(g)) g.forEach((v, i) => (N[key][i] += (v - N[key][i]) * k)); else N[key] += (g - N[key]) * k; } this.nq.R.slerp(P.Rq, k); this.nq.L.slerp(P.Lq, k); for (const m in w) w[m] = damp(w[m], m === want ? 1 : 0, first ? 999 : 3.6, dt);
    // Where to look: the eyes first, then the head, then a little of the shoulders
    let ty = s.ahead || Math.sin(t * 0.31) * 0.1, tx = 0.02; if (s.cat) { this.man.updateWorldMatrix(true, false); const p = this.man.worldToLocal(v1.copy(s.cat)).sub(this.head.position); ty = Math.atan2(p.x, p.z); tx = -Math.atan2(p.y, Math.hypot(p.x, p.z)); if (Math.abs(ty) > 1.9) ty = tx = 0; }
    const E = this.eye, turn = first ? 1 : 1 - Math.exp(-3 * dt), hy = clamp(ty * 0.9 + N.head[1], -1.1, 1.1), hx = clamp(tx * 0.8 + N.head[0], -0.4, 0.62); this.look.y += (hy - this.look.y) * turn; this.look.x += (hx - this.look.x) * turn; if ((E.next -= dt) < 0) { E.next = 0.6 + Math.random() * 2; E.dx = (Math.random() - 0.5) * 0.08; E.dy = (Math.random() - 0.5) * 0.11; }
    const breath = Math.sin(t * 1.3), b = this.bones, follow = this.look.y * 0.2 * (1 - w.drive - w.hail); b.spine.rotation.set(N.lean + L0.stoop * 0.35 + breath * 0.004, follow * 0.4, s.sway || 0); b.chest.rotation.set(N.bend + L0.stoop * 0.65 - breath * 0.008, follow * 0.6, -N.head[2] * 0.12); b.chest.scale.setScalar(1 + breath * 0.005); for (const n of ['base', 'spine', 'chest']) b[n].updateMatrix(); const C = (this.C ||= new THREE.Matrix4()).multiplyMatrices(b.base.matrix, b.spine.matrix).multiply(b.chest.matrix), inv = (this.Ci ||= new THREE.Matrix4()).copy(C).invert(); this.head.position.copy(NECK).sub(CHEST).applyMatrix4(C);

    // Hands
    R.at.fromArray(N.R); L.at.fromArray(N.L); R.q.copy(this.nq.R); L.q.copy(this.nq.L); const wave = w.greet + w.hail + w.wave;
    if (wave > 0.01) { const A = w.wave > 0.01 ? L : R; A.at.x += wave * Math.sin(t * 7.5) * 0.03; A.q.premultiply(q1.setFromAxisAngle(v1.set(0, 0, 1), -Math.sin(t * 7.5) * 0.28 * wave)); }
    if (w.tell > 0.01 && talk) { const g = Math.max(0, Math.sin(t * 1.15)) * talk * w.tell; R.at.x -= g * 0.05; R.at.y += g * 0.115; R.at.z += g * 0.05; R.q.multiply(q1.setFromAxisAngle(v1.set(0, 0, 1), g * -1.35)); R.q.multiply(q1.setFromAxisAngle(v1.set(1, 0, 0), g * (0.1 + 0.14 * Math.sin(t * 5.2)))); }
    if (want === 'pet' && w.pet > 0.7) this.stroke += dt / PET; if (w.pet > 0.01 && s.pat) { const u = this.stroke % 1, go = smooth(0, 0.62, u) * (1 - smooth(0.68, 1, u)), lift = Math.sin(clamp((u - 0.62) / 0.38) * Math.PI) * 0.06; this.man.updateWorldMatrix(true, false); v2.lerpVectors(s.pat[0], s.pat[1], go); this.man.worldToLocal(v2); v2.y += lift + 0.02; const f = v1.set(0, 0, 0.075).applyQuaternion(L.q); v2.sub(f); L.at.lerp(v2, w.pet); L.at.y += Math.sin(w.pet * Math.PI) * 0.07; }
    if (s.wheel && w.drive + w.hail > 0.01) { const W = s.wheel, on = w.drive + w.hail; for (const A of [R, L]) { const free = A === R ? w.hail : 0, a = A.s * 1.2 + W.turn; v2.set(Math.sin(a) * W.r, Math.cos(a) * W.r * Math.cos(W.tilt), Math.cos(a) * W.r * Math.sin(W.tilt)); v1.set(0, 0, 0.06).applyQuaternion(A.q); v2.x += W.at[0]; v2.y += W.at[1]; v2.z += W.at[2]; v2.sub(v1); v2.y += 0.012; A.at.lerp(v2, on * (1 - free)); } }
    for (const A of [R, L]) this.#reach(A, C, inv); this.#fingers(R, N.rf, wave * 0.02 + w.rest * 0.012); this.#fingers(L, N.lf, w.pet * 0.03);

    // Face
    this.blink -= dt; if (this.blink < -0.13) this.blink = 2 + Math.random() * 3.6; const chat = talk ? (Math.abs(Math.sin(t * 8.3)) * 0.6 + Math.abs(Math.sin(t * 12.7 + 1)) * 0.4) * talk : 0, H = this.head, pitch = this.look.x; H.rotation.set(pitch + breath * 0.008 + chat * 0.02, this.look.y + Math.sin(t * 0.43) * 0.015, N.head[2] * Math.sign(-this.look.y || 1) + Math.sin(t * 0.6) * 0.018 + (s.sway || 0) * -0.6, 'YXZ');
    E.y = damp(E.y, clamp(ty - this.look.y + E.dy, -0.5, 0.5), 16, dt); E.x = damp(E.x, clamp(tx - this.look.x + E.dx, -0.35, 0.4), 16, dt); const open = this.blink < 0 ? 0 : clamp(N.lid - Math.max(0, E.x) * 0.5 + Math.max(0, -E.x) * 0.3 - N.smile * 0.08, 0, 1.2);
    this.lids.forEach(([a, l, g], i) => { a.rotation.x = lerp(0.44, -0.5, open); l.rotation.x = Math.PI + lerp(-0.12, 0.7, open) - N.smile * 0.34 * Math.min(1, open * 1.5); g.visible = open > 0.35; this.eyes[i].rotation.set(E.x, E.y - (i ? 1 : -1) * 0.07, 0); }); this.brows.forEach((B, i) => { const sg = i ? 1 : -1; B.position.y = 0.0365 + N.brow[0] * 0.0075 + chat * 0.002; B.rotation.z = -sg * (N.brow[1] * 0.34 - 0.03); });
    this.head.updateMatrix(); v1.copy(PIT).sub(CHEST).applyMatrix4(C).applyMatrix4(v2m.copy(this.head.matrix).invert()).sub(THROAT).normalize(); this.face.neck.quaternion.setFromUnitVectors(HANG, v1);
    const F = this.face, j = chat * 0.17 + N.smile * 0.035; F.jaw.rotation.x = j; for (const [n, sg] of [['mL', 1], ['mR', -1]]) { const m = F[n]; const r0 = (m.userData.r0 ||= m.position.clone()); m.position.set(r0.x + sg * (N.smile * 0.0036 - chat * 0.002), r0.y + N.smile * 0.0052 + j * 0.03, r0.z - N.smile * 0.0024); } this.teeth.visible = j > 0.075;
  }
}

/** Mr. Lightbourne for the dialogue box, with the salt ponds behind him. */
export const ELDER_CAMEO = `<svg class="cameo" viewBox="0 0 100 120" aria-hidden="true"><defs><linearGradient id="ig" x2="0" y2="1"><stop offset="0" stop-color="#6db4dc"/><stop offset=".52" stop-color="#dceef2"/><stop offset=".53" stop-color="#93cfc8"/><stop offset="1" stop-color="#55a6a4"/></linearGradient><clipPath id="ic"><ellipse cx="50" cy="60" rx="41" ry="51"/></clipPath><linearGradient id="is" x2="1"><stop offset="0" stop-color="#8a5638"/><stop offset=".45" stop-color="#744429"/><stop offset="1" stop-color="#553020"/></linearGradient></defs>
  <ellipse cx="50" cy="60" rx="41" ry="51" fill="url(#ig)"/><g clip-path="url(#ic)"><path d="M10 63.5q6-9 13 0zM76 63.5q5-6 11 0z" fill="#fbf9f2"/><path d="M4 64h92" stroke="#f4f0e2" stroke-width="1.8"/><path d="M4 82l24-17M97 80l-22-15" stroke="#efe9d8" stroke-width="1.8" fill="none"/>
  <path d="M7 126c0-21 15-31 43-31s43 10 43 31z" fill="#eef2f3"/><path d="M17 106v18M25 100.5v24M33 98v26M67 98v26M75 100.5v24M83 106v18" stroke="#a9c3d3" stroke-width="2.6" fill="none"/><path d="M41 78h18v13c-2 9-16 9-18 0z" fill="#4a2919"/><path d="M41 88l9 13 9-13 5 5-8 13-6-7-6 7-8-13z" fill="#fbfcfc" stroke="#a7b6bf" stroke-width="1" stroke-linejoin="round"/><path d="M50 101v24" stroke="#a7b6bf" stroke-width="1"/>
  <path d="M30 52c-4-2-6 1-5 6 1 4 3 7 6 7zM70 52c4-2 6 1 5 6-1 4-3 7-6 7z" fill="#5d3521"/><path d="M29.5 40c-3 7-2 16 1 24l5-2V38zM70.5 40c3 7 2 16-1 24l-5-2V38z" fill="#dedbd3"/>
  <path d="M50 31c12 0 18.5 8 18.5 21 0 8-1 15-4 21-3 7-8.5 12-14.5 12s-11.5-5-14.5-12c-3-6-4-13-4-21 0-13 6.5-21 18.5-21z" fill="url(#is)"/>
  <path d="M31.8 60c.5 7 2 12 5 17 3.5 6 8 9.5 13.2 9.5s9.7-3.5 13.2-9.5c3-5 4.5-10 5-17-2 5-4.5 8-7.5 9.2-2.5-1.6-6-2.7-10.7-2.7s-8.2 1.1-10.7 2.7c-3-1.2-5.5-4.2-7.5-9.2z" fill="#e6e3dc"/><path d="M36 71l1.6 4M39 75l1.8 4.5M43 78.5l1.2 4.5M47.5 80l.5 4.5M52.5 80l-.5 4.5M57 78.5l-1.2 4.5M61 75l-1.8 4.5M64 71l-1.6 4" stroke="#b9b5ab" stroke-width="1" fill="none" stroke-linecap="round"/>
  <path d="M42 72.8q8 6 16 0-3 5.8-8 5.8t-8-5.8z" fill="#6f3128"/><path d="M42.5 72.6q7.5 4.3 15 0" stroke="#f3ece0" stroke-width="1.4" fill="none" stroke-linecap="round"/><path d="M41 72q4-2.7 9-1.5 5-1.2 9 1.5" stroke="#8d4a3b" stroke-width="1.5" fill="none" stroke-linecap="round"/>
  <path d="M50 49c-1.3 5-5.7 7.5-5.7 11.2 0 3.2 2.6 4.3 5.7 4.3s5.7-1.1 5.7-4.3C55.7 56.5 51.3 54 50 49z" fill="#8f5a3b"/><path d="M45.2 62.3q4.8 3.6 9.6 0" stroke="#43241a" stroke-width="1.3" fill="none" stroke-linecap="round"/>
  <g fill="#f3ebdd"><path d="M35.5 53.5q4.7-4.6 9.4 0-4.7 3.4-9.4 0zM55.1 53.5q4.7-4.6 9.4 0-4.7 3.4-9.4 0z"/></g><g fill="#2a150c"><circle cx="40.4" cy="53" r="2.2"/><circle cx="59.8" cy="53" r="2.2"/></g><g fill="#fff"><circle cx="39.7" cy="52.3" r=".7"/><circle cx="59.1" cy="52.3" r=".7"/></g><path d="M35 53.8q5-5.2 10.2-.3M54.8 53.5q5.2-4.9 10.2.3" stroke="#331a10" stroke-width="1.5" fill="none" stroke-linecap="round"/>
  <path d="M36.5 57.3q3.7 2 7.4.2M56.1 57.5q3.7 1.8 7.4-.2M38 60q2.7 1.2 5 .4M57 60.4q2.3.8 5-.4M34 51.5l-2-1.4M33.6 54.2l-2.3.2M66 51.5l2-1.4M66.4 54.2l2.3.2M43.2 63q-3 2-4 5M56.8 63q3 2 4 5M40.5 43.5q9.5-2 19 0M42 40.8q8-1.5 16 0" stroke="#3f2217" stroke-width="1" fill="none" stroke-linecap="round" opacity=".75"/>
  <path d="M34.5 49q4.5-4.2 10.8-2.3M54.7 46.7q6.3-1.9 10.8 2.3" stroke="#e2dfd8" stroke-width="2.6" fill="none" stroke-linecap="round"/>
  <path d="M18 40c-2-4 7-7.5 14-9 2-12 5-17 18-17s16 5 18 17c7 1.5 16 5 14 9-6-3.5-18-5.5-32-5.5S24 36.5 18 40z" fill="#dcbf7f"/><path d="M34 19.5q16-4 32 0M32.7 23.5q17.3-4 34.6 0M24 35q26-7.5 52 0" stroke="#a9854a" stroke-width="1.1" fill="none"/><path d="M31.7 31c.3-2 .6-3.7 1-5.2q17.3-3.8 34.6 0c.4 1.5.7 3.2 1 5.2q-18.3-4-36.6 0z" fill="#2c3440"/><path d="M18 40c6-3.5 18-5.5 32-5.5s26 2 32 5.5c-5-1.2-17-2.3-32-2.3S23 38.8 18 40z" fill="#8a6833"/></g>
  <g fill="none"><ellipse cx="50" cy="60" rx="43" ry="53" stroke="#5a3614" stroke-width="7"/><ellipse cx="50" cy="60" rx="43" ry="53" stroke="#e2b45a" stroke-width="4.5"/><ellipse cx="50" cy="60" rx="43" ry="53" stroke="#fff0c0" stroke-width="1.2" stroke-dasharray="1 5" stroke-linecap="round"/></g></svg>`;
