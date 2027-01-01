import * as THREE from 'three';
import { buildCreature, instantiate, furShells, furMaterial, buildFine, gridLines, shellInstances, HairPainter, peltMaterial } from '../world/creature.js';
import { canvasTexture, eyeTexture, softDot } from '../world/textures.js';
import { noise2, fbm, clamp, lerp, smooth, damp, rng, TAU } from '../core/util.js';
import { LOOKS } from './cats.js';

export const CAT_SCALE = 1.3;

// Rest-pose joints in model space, x mirrored per side. y up, z forward.
const FRONT = { root: [0.05, 0.29, 0.11], mid: [0.054, 0.185, 0.082], ankle: [0.05, 0.062, 0.102], foot: [0.05, 0.02, 0.122] };
const HIND = { root: [0.05, 0.3, -0.17], mid: [0.06, 0.19, -0.125], ankle: [0.056, 0.105, -0.222], foot: [0.056, 0.02, -0.192] };
const BODY = [0, 0.3, -0.03], HIPS = [0, 0.3, -0.1], CHEST = [0, 0.3, 0.04], NECK = [0, 0.335, 0.16], HEAD = [0, 0.435, 0.255];
const TAIL_N = 7, TAIL_L = 0.055, TAIL0 = [0, 0.33, -0.235];
const QA = new THREE.Quaternion(), QB = new THREE.Quaternion(), QC = new THREE.Quaternion(), PT = new THREE.Vector3(), EU = new THREE.Euler();

const mir = (p, s) => [p[0] * s, p[1], p[2]];

function catGeometry() {
  const bones = {
    body: { pos: BODY }, hips: { parent: 'body', pos: HIPS }, chest: { parent: 'body', pos: CHEST },
    neck: { parent: 'chest', pos: NECK }, head: { parent: 'neck', pos: HEAD },
  };
  const prims = [
    { a: [0, 0.295, 0.115], b: [0, 0.292, 0.0], r: 0.082, r2: 0.08, bone: 'chest', sq: [0.86, 1, 1] },
    { a: [0, 0.29, 0.0], b: [0, 0.292, -0.08], r: 0.08, r2: 0.078, bone: 'body', sq: [0.92, 1, 1] },
    { a: [0, 0.292, -0.08], b: [0, 0.3, -0.18], r: 0.078, r2: 0.074, bone: 'hips', sq: [0.92, 1, 1] },
    { a: [0, 0.325, 0.13], b: [0, 0.42, 0.24], r: 0.068, r2: 0.05, bone: 'neck' },
    { a: [0, 0.458, 0.285], r: 0.067, bone: 'head', sq: [1.05, 0.95, 1] },
    { a: [0.03, 0.437, 0.312], r: 0.034, bone: 'head' }, { a: [-0.03, 0.437, 0.312], r: 0.034, bone: 'head' },
    { a: [0, 0.447, 0.34], b: [0, 0.44, 0.355], r: 0.02, r2: 0.016, bone: 'head', k: 0.02 },
    { a: [0.012, 0.432, 0.352], r: 0.0165, bone: 'head', k: 0.012 }, { a: [-0.012, 0.432, 0.352], r: 0.0165, bone: 'head', k: 0.012 },
    { a: [0, 0.417, 0.34], r: 0.015, bone: 'head', k: 0.012 },
  ];
  for (const [s, S] of [[1, 'L'], [-1, 'R']]) {
    for (const [J, n, par] of [[FRONT, 'f', 'chest'], [HIND, 'h', 'hips']]) {
      bones[n + 'Upper' + S] = { parent: par, pos: mir(J.root, s) };
      bones[n + 'Lower' + S] = { parent: n + 'Upper' + S, pos: mir(J.mid, s) };
      bones[n + 'Foot' + S] = { parent: n + 'Lower' + S, pos: mir(J.ankle, s) };
      const h = n === 'h';
      prims.push(
        { a: mir(J.root, s), b: mir(J.mid, s), r: h ? 0.06 : 0.044, r2: h ? 0.034 : 0.027, bone: n + 'Upper' + S, sq: [0.75, 1, 1], k: 0.025 },
        { a: mir(J.mid, s), b: mir(J.ankle, s), r: h ? 0.031 : 0.026, r2: h ? 0.0165 : 0.0185, bone: n + 'Lower' + S, k: 0.015 },
        { a: mir(J.ankle, s), b: mir(J.foot, s), r: h ? 0.0165 : 0.0185, r2: 0.019, bone: n + 'Foot' + S, k: 0.012 },
        { a: mir(J.foot, s), b: [J.foot[0] * s, 0.018, J.foot[2] + 0.022], r: 0.0205, r2: 0.0185, bone: n + 'Foot' + S, sq: [1.15, 0.92, 1], k: 0.012 },
      );
    }
  }
  for (let i = 0; i < TAIL_N; i++) {
    const z = TAIL0[2] - i * TAIL_L, a = [0, TAIL0[1], z];
    bones['tail' + i] = { parent: i ? 'tail' + (i - 1) : 'hips', pos: a };
    prims.push({ a, b: [0, TAIL0[1], z - TAIL_L], r: lerp(0.021, 0.016, i / TAIL_N), r2: lerp(0.021, 0.016, (i + 1) / TAIL_N), bone: 'tail' + i, k: i ? 0.01 : 0.03 });
  }

  const orange = [0.60, 0.235, 0.055], dark = [0.29, 0.085, 0.018], cream = [0.80, 0.67, 0.50], white = [0.86, 0.83, 0.77];
  const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
  const color = (x, y, z, n, bone) => {
    let fur = 1, stripe;
    const w = noise2(x * 30 + 50, y * 30 + z * 20 + 50) - 0.5, ax = Math.abs(x);
    if (bone.startsWith('tail')) stripe = Math.sin((z + w * 0.01) * 85);
    else if (bone === 'head') {
      const top = smooth(0.46, 0.49, y), side = smooth(0.03, 0.05, ax);
      stripe = Math.max(top * Math.sin(ax * 190 + 1.2 + w) * smooth(0.36, 0.33, z), side * Math.sin((y + z * 0.4) * 150 + w * 2) * 0.8) ;
      fur = lerp(0.22, 0.85, smooth(0.335, 0.27, z));
      if (y < 0.44 && z < 0.33) fur = Math.max(fur, 0.6);
    } else if (/Lower|Foot/.test(bone)) { stripe = Math.sin(y * 150 + w * 2); fur = lerp(0.28, 0.6, smooth(0.05, 0.2, y)); }
    else {
      const spine = smooth(0.022, 0.008, ax) * smooth(0.33, 0.36, y);
      stripe = Math.max(Math.sin((z + ax * 0.25 + w * 0.022) * 118 + Math.sin(y * 40) * 0.6), spine * 1.2);
    }
    let c = mix(orange, dark, smooth(0.15, 0.75, stripe) * 0.8);
    c = mix(c, [0.68, 0.31, 0.09], clamp(fbm(x * 40 + 9, z * 40 + y * 30 + 9, 2) - 0.35));
    const belly = smooth(-0.35, -0.8, n[1]) * smooth(0.12, 0.2, y) * (bone.startsWith('tail') || bone === 'head' ? 0 : 1);
    c = mix(c, cream, belly);
    if (bone === 'neck' || bone === 'chest' || bone === 'head') c = mix(c, white, smooth(0.02, 0.6, n[2] - n[1] * 0.6 - 0.55) * smooth(0.445, 0.41, y) * smooth(0.055, 0.03, ax) * smooth(0.13, 0.17, z));
    if (bone === 'head') {
      const muzzle = smooth(0.036, 0.024, Math.hypot(x, (y - 0.43) * 1.1, (z - 0.355) * 0.9));
      c = mix(c, white, muzzle);
      c = mix(c, white, smooth(0.010, 0.004, ax) * smooth(0.33, 0.345, z) * smooth(0.49, 0.46, y));
      c = mix(c, cream, smooth(0.006, 0.002, Math.abs(Math.hypot(ax - 0.031, y - 0.467) - 0.021)) * smooth(0.31, 0.33, z) * 0.8);
    }
    c = mix(c, white, smooth(0.055, 0.035, y) * (bone.includes('Foot') ? 1 : 0));
    if (bone === 'tail6') c = mix(c, white, smooth(-0.575, -0.6, z));
    if (bone === 'chest' && n[2] > 0.3) fur = 1.25;
    return [...c, fur];
  };
  return buildCreature({ prims, bones, cell: 0.0082, k: 0.032, color });
}

function earGeometry(front) {
  const nu = 10, nv = 8, pos = [], idx = [], col = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = (i / nu) * 2 - 1, v = j / nv, w = 0.031 * Math.pow(1 - v, 0.75);
    pos.push(u * w, v * 0.068, -(1 - u * u) * 0.017 * (1 - v * 0.7) + (front ? 0.0025 : 0) - v * 0.006);
    const edge = smooth(0.55, 0.95, Math.abs(u)) + smooth(0.8, 1, v);
    const c = front ? [lerp(0.72, 0.6, clamp(edge)), lerp(0.33, 0.235, clamp(edge)), lerp(0.26, 0.06, clamp(edge))] : [lerp(0.55, 0.3, v * v), lerp(0.21, 0.09, v * v), 0.04];
    col.push(...c);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; front ? idx.push(a, a + 1, b, a + 1, b + 1, b) : idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// ---- The two real cats (see cats.js) ----

/** Where each part of the coat lies in the painted picture, in pixels: back and sides unrolled from the spine, the head seen from the nose, chest, rear, belly, the insides of the legs, and the ears. */
const PIC = { w: 2048, h: 1024, main: [0, 0, 1024, 1024], head: [1024, 0, 640, 640], front: [1664, 0, 384, 512], rear: [1664, 512, 384, 512], belly: [1024, 832, 640, 192], inL: [0, 0, 440, 330], inR: [0, 694, 440, 330], ear: (i) => [1024 + i * 160, 640, 160, 192] }, HC = [0, 0.456, 0.285], EAR = [0.08, 0.085];
/** Signed distance from the spine, over the back and down the side and leg; the cat's left is positive. */
const spineArc = (x, y, z) => { const t = smooth(-0.225, -0.262, z), ax = Math.abs(x), Y = 0.295 + t * 0.035 + smooth(0.25, 0.33, y) * Math.max(0, z - 0.12), R = lerp(0.08, 0.022, t), dy = y - Y, a = R * Math.atan2(ax, dy); return (dy < 0 ? lerp(R * 1.5708 - dy, a, t) : a) * (x < 0 ? -1 : 1); };
const CHART = {
  main: (x, y, z) => [(z + 0.64) / 0.94, spineArc(x, y, z) / 0.84 + 0.5], front: (x, y) => [x / 0.24 + 0.5, y / 0.42], rear: (x, y) => [x / 0.24 + 0.5, y / 0.36],
  belly: (x, y, z) => [(z + 0.21) / 0.42, x / 0.18 + 0.5], inL: (x, y, z) => [(z + 0.25) / 0.48, y / 0.27], inR: (x, y, z) => [(z + 0.25) / 0.48, y / 0.27],
  head: (x, y, z) => { x -= HC[0]; y -= HC[1]; z -= HC[2]; const l = Math.hypot(x, y, z) || 1, a = Math.acos(clamp(z / l, -1, 1)) / Math.PI, r = (a * 3) / (1 + 2 * a), m = Math.hypot(x, y) || 1; return [(x / m) * r * 0.5 + 0.5, (y / m) * r * 0.5 + 0.5]; },
};
const box = ([x, y, w, h]) => `vec4(${[x / PIC.w, y / PIC.h, w / PIC.w, h / PIC.h].map((v) => v.toFixed(6)).join()})`;
const COAT_UV = `vec2 cell(vec4 b, vec2 u){ return b.xy + clamp(u, .004, .996) * b.zw; }
  vec2 coatUV(vec3 p, vec3 n, float part, float j){
    if (part + j > .5) { vec3 d = normalize(p - vec3(${HC.join()})); float a = acos(clamp(d.z, -1., 1.)) / 3.14159; return cell(${box(PIC.head)}, normalize(d.xy + 1e-5) * (a*3./(1.+2.*a)) * .5 + .5); }
    if (p.z > 0. && n.z + j > .55) return cell(${box(PIC.front)}, vec2(p.x/.24 + .5, p.y/.42)); if (p.z < -.12 && p.z > -.262 && n.z + j < -.62) return cell(${box(PIC.rear)}, vec2(p.x/.24 + .5, p.y/.36));
    if (p.y < .265 && abs(p.z + .02) < .235) { if (p.y > .17 && abs(p.z) < .2 && n.y + j < -.62) return cell(${box(PIC.belly)}, vec2((p.z + .21)/.42, p.x/.18 + .5)); if ((p.x < 0. ? -n.x : n.x) + j < -.12) return cell(p.x < 0. ? ${box(PIC.inR)} : ${box(PIC.inL)}, vec2((p.z + .25)/.48, p.y/.27)); }
    float t = smoothstep(-.225, -.262, p.z), Y = .295 + t*.035 + smoothstep(.25, .33, p.y)*max(0., p.z - .12), R = mix(.08, .022, t), dy = p.y - Y, a = R * atan(abs(p.x), dy); if (dy < 0.) a = mix(R*1.5708 - dy, a, t);
    return cell(${box(PIC.main)}, vec2((p.z + .64)/.94, a * (p.x < 0. ? -1. : 1.) / .84 + .5)); }`;

/** Muscles and bones of a real cat, on the same skeleton as the ginger one. `b` says how much rounder each part is, and how wide the trunk is for its height (cats.js). */
function anatomy(b) {
  const bones = { body: { pos: BODY }, hips: { parent: 'body', pos: HIPS }, chest: { parent: 'body', pos: CHEST }, neck: { parent: 'chest', pos: NECK }, head: { parent: 'neck', pos: HEAD } }, H = b.head, K = b.cheek, prims = [
    { a: [0, 0.297, 0.112], b: [0, 0.29, 0.01], r: 0.076 + b.chest, r2: 0.078 + b.chest, bone: 'chest', sq: [b.wide[0], 1, 1] }, { a: [0, 0.3, 0.142], b: [0, 0.268, 0.132], r: 0.05 + b.chest, r2: 0.042 + b.chest, bone: 'chest', sq: [0.95, 1, 0.9] },
    { a: [0, 0.29, 0.01], b: [0, 0.3, -0.085], r: 0.078 + b.waist, r2: 0.077 + b.waist, bone: 'body', sq: [b.wide[1], 1, 1] }, { a: [0, 0.3, -0.085], b: [0, 0.305, -0.17], r: 0.077 + b.hips, r2: 0.069 + b.hips, bone: 'hips', sq: [b.wide[2], 1, 1] }, { a: [0, 0.3, -0.195], r: 0.052 + b.hips, bone: 'hips', sq: [1, 1, 0.9] },
    { a: [0, 0.324, 0.122], b: [0, 0.42, 0.232], r: 0.069 + b.neck, r2: 0.052 + b.neck, bone: 'neck', k: 0.045, sq: [1.05, 1, 1] }, { a: [0, 0.315, 0.158], b: [0, 0.404, 0.25], r: 0.051 + b.neck, r2: 0.043 + b.neck, bone: 'neck', k: 0.04 },
    // Skull, brow, cheekbones, jaw, bridge of the nose, whisker pads, chin
    { a: [0, 0.4675, 0.268], r: 0.055 + H, bone: 'head', sq: [1.08, 0.95, 1.05] }, { a: [0, 0.4765, 0.3], r: 0.039 + H, bone: 'head', sq: [1.1, 0.9, 0.92], k: 0.025 }, { a: [0, 0.4335, 0.31], r: 0.0285 + H, bone: 'head', sq: [1.02, 0.8, 1.05], k: 0.02 },
    { a: [0, 0.4745, 0.325], b: [0, 0.4545, 0.3585], r: 0.0142, r2: 0.0094, bone: 'head', k: 0.017 }, { a: [0, 0.4205, 0.3475], r: 0.0112, bone: 'head', k: 0.009, sq: [1.12, 0.92, 1] }, { a: [0, 0.4395, 0.347], r: 0.0165, bone: 'head', k: 0.012 },
  ];
  if (b.pouch) prims.push({ a: [0, 0.238, -0.03], b: [0, 0.236, -0.115], r: 0.046, r2: 0.05, bone: 'body', sq: [1, 0.8, 1], k: 0.04 });
  for (const [s, S] of [[1, 'L'], [-1, 'R']]) {
    prims.push({ a: [s * 0.0285, 0.4505, 0.3215], b: [s * 0.04, 0.4545, 0.3095], r: 0.0132, r2: 0.0142, bone: 'head', k: 0.012 }); // under the eye
    prims.push({ a: [s * 0.0315, 0.449, 0.295], r: 0.0325 + K, bone: 'head', k: 0.025 }, { a: [s * 0.0118, 0.437, 0.3555], r: 0.0148, bone: 'head', k: 0.006, sq: [1.08, 0.94, 1] }, { a: [s * 0.024, 0.483, 0.318], r: 0.0165, bone: 'head', k: 0.018, sq: [1.1, 0.8, 0.9] });
    prims.push({ a: [s * 0.034, 0.336, 0.098], b: [s * 0.047, 0.262, 0.12], r: 0.033 + b.chest * 0.6, r2: 0.028 + b.leg, bone: 'chest', k: 0.03 }, { a: [s * 0.036, 0.29, -0.16], b: [s * 0.052, 0.228, -0.15], r: 0.052 + b.hips * 0.7, r2: 0.045 + b.leg * 1.5, bone: 'hUpper' + S, sq: [b.thigh, 1, 1], k: 0.035 });
    for (const [J, n, par] of [[FRONT, 'f', 'chest'], [HIND, 'h', 'hips']]) {
      bones[n + 'Upper' + S] = { parent: par, pos: mir(J.root, s) }; bones[n + 'Lower' + S] = { parent: n + 'Upper' + S, pos: mir(J.mid, s) }; bones[n + 'Foot' + S] = { parent: n + 'Lower' + S, pos: mir(J.ankle, s) }; const h = n === 'h', g = b.leg, F = J.foot;
      prims.push({ a: mir(J.root, s), b: mir(J.mid, s), r: (h ? 0.056 : 0.041) + g, r2: (h ? 0.033 : 0.025) + g, bone: n + 'Upper' + S, sq: [h ? b.thigh : b.thigh * 0.5 + 0.38, 1, 1], k: 0.025 }, { a: mir(J.mid, s), b: mir(J.ankle, s), r: (h ? 0.03 : 0.0245) + g, r2: (h ? 0.0145 : 0.0165) + g * 0.6, bone: n + 'Lower' + S, sq: [h ? b.thigh * 0.6 + 0.4 : 1, 1, 1], k: 0.015 }, { a: mir(J.ankle, s), b: mir(F, s), r: (h ? 0.0145 : 0.0165) + g * 0.6, r2: 0.0165 + g * 0.6, bone: n + 'Foot' + S, k: 0.012 });
      // Four toes on a round paw
      prims.push({ a: [F[0] * s, 0.0205, F[2] + 0.004], r: 0.0195 + g * 0.6, bone: n + 'Foot' + S, sq: [1.08, 0.86, 1.05], k: 0.01 }); for (const [tx, tz] of [[-0.0145, 0.016], [-0.005, 0.0225], [0.005, 0.0225], [0.0145, 0.016]]) prims.push({ a: [F[0] * s + tx, 0.0135, F[2] + tz], r: 0.0088 + g * 0.3, bone: n + 'Foot' + S, sq: [0.92, 1.1, 1.2], k: 0.0045 });
    }
  }
  for (let i = 0; i < TAIL_N; i++) { const z = TAIL0[2] - i * TAIL_L, a = [0, TAIL0[1], z], r = (t) => lerp(0.0205, 0.0155, t / TAIL_N) + b.tail; bones['tail' + i] = { parent: i ? 'tail' + (i - 1) : 'hips', pos: a }; prims.push({ a, b: [0, TAIL0[1], z - TAIL_L * (i === TAIL_N - 1 ? 0.8 : 1)], r: r(i) + (i ? 0 : 0.004), r2: r(i + 1), bone: 'tail' + i, k: i ? 0.01 : 0.04 }); }
  return { prims, bones };
}

const EYE = [0.0298, 0.4672, 0.3190], NOSE = [0, 0.4495, 0.3705], ready = new Map();
/** Forgets one look, so that it is made again from a changed entry in LOOKS. For cats that nobody is wearing any more. */
export function dropCat(key) { const r = ready.get(key); if (!r) return; ready.delete(key); for (const v of Object.values(r).flat()) v?.dispose?.(); }
/** Shape, fur and painted coat of one look. Made once, then shared by every CatModel that wears it. */
function realCat(key) {
  if (ready.has(key)) return ready.get(key);
  const L = LOOKS[key], { prims, bones } = anatomy(L.body), step = (list) => (t) => { let s = list[0][1]; for (const [at, v, w = 0.02] of list.slice(1)) s = lerp(s, v, smooth(at - w, at + w, t)); return s; };
  const grid = [gridLines(-0.128, 0.128, (x) => lerp(0.0043, 0.0066, smooth(0.045, 0.075, Math.abs(x)))), gridLines(-0.012, 0.55, step([[0, 0.0045], [0.055, 0.0074], [0.392, 0.0042, 0.012], [0.41, 0.0034, 0.006], [0.462, 0.0042, 0.008]])), gridLines(-0.665, 0.4, step([[0, 0.0088], [-0.26, 0.0068], [0.255, 0.0042, 0.012], [0.338, 0.0032, 0.006]]))];
  const { geo, ao, field } = buildFine({ prims, bones, grid, k: 0.03, carve: [1, -1].map((s) => ({ a: [EYE[0] * s, EYE[1], EYE[2] + (L.eyes.z || 0)], r: L.eyes.r * 0.965, k: 0.003 })) });
  const pos = geo.attributes.position.array, nor = geo.attributes.normal.array, si = geo.attributes.skinIndex.array, sw = geo.attributes.skinWeight.array, N = ao.length, lay = new Float32Array(N * 3), pelt = new Float32Array(N * 4), names = Object.keys(bones), id = (n) => names.indexOf(n), legs = new Float32Array(N), tails = new Float32Array(N);
  // Hair at the rim of an eye socket grows out over the face, not down into the socket
  for (let i = 0; i < N; i++) { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], t = smooth(L.eyes.r * 1.45, L.eyes.r * 1.05, Math.hypot(Math.abs(x) - EYE[0], y - EYE[1], z - EYE[2] - (L.eyes.z || 0))) * 0.9; if (!t) continue; const v = [x * 1.1, y - HC[1], z - HC[2] + 0.012], l = Math.hypot(...v), n = [0, 1, 2].map((k) => lerp(nor[i * 3 + k], v[k] / l, t)), m = Math.hypot(...n) || 1; for (let k = 0; k < 3; k++) nor[i * 3 + k] = n[k] / m; }
  // Which way the fur falls, how long it is, and which part of the picture it takes its colour from
  for (let i = 0; i < N; i++) {
    const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], n = [nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]], d = [0, 0, 0]; let len = 0, head = 0, leg = 0, tail = 0; const add = (w, x, y, z, l) => { d[0] += x * w; d[1] += y * w; d[2] += z * w; len += l * w; };
    for (let q = 0; q < 4; q++) {
      const w = sw[i * 4 + q]; if (!w) continue; const b = names[si[i * 4 + q]], f = smooth(0.1, 0.6, n[2]);
      if (b === 'head') { const v = p.map((c, k) => c - NOSE[k]), l = Math.hypot(...v) || 1; head += w; add(w, v[0] / l, v[1] / l, v[2] / l, lerp(0.1, 0.72, smooth(0.022, 0.12, l)) * (p[1] < 0.45 ? 1 + L.body.pouch * 0.35 * smooth(0.3, 0.27, p[2]) : 1)); }
      else if (b === 'neck') add(w, 0, lerp(-0.6, -1, f), lerp(-0.8, -0.05, f), 1.1); else if (b === 'chest') add(w, 0, lerp(-0.34, -1, f), lerp(-0.94, -0.1, f), lerp(1, 1.3, f)); else if (b.startsWith('tail')) { tail += w; add(w, 0, 0, -1, L.tailFur * lerp(0.8, 1, smooth(-0.24, -0.34, p[2]))); }
      else if (b.includes('Upper')) add(w, 0, -0.75, -0.62, 0.85); else if (b.includes('Lower')) { leg += w; add(w, 0, -1, -0.2, lerp(0.34, 0.68, smooth(0.07, 0.19, p[1]))); } else if (b.includes('Foot')) { leg += w; add(w, 0, -0.5, 0.6, lerp(0.17, 0.34, smooth(0.02, 0.09, p[1]))); } else add(w, 0, -0.3, -0.95, n[1] < -0.5 ? 1.15 : 1);
    }
    const e = Math.hypot(p[0] - EYE[0] * Math.sign(p[0]), p[1] - EYE[1], p[2] - EYE[2]); if (head > 0.5) { len *= lerp(0.22, 1, smooth(L.eyes.r * 0.98, L.eyes.r * 1.7, e)) * smooth(0.0085, 0.017, Math.hypot(p[0], p[1] - NOSE[1], p[2] - NOSE[2])); len = Math.max(len, 0.02); if (e < L.eyes.r * 2) ao[i] = Math.max(ao[i], 0.8); }
    const sway = (noise2(p[2] * 26 + 40, spineArc(...p) * 26 + 40) - 0.5) * 0.9; d[1] += d[2] * sway * 0.5; d[2] -= d[1] * sway * 0.35; const k = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; for (let c = 0; c < 3; c++) d[c] -= n[c] * k; const l = Math.hypot(...d) || 1; for (let c = 0; c < 3; c++) lay[i * 3 + c] = (d[c] / l) * L.lay * Math.max(len * (1 + head * 0.35), 0.16) * clamp(l * 1.6);
    pelt.set([L.fur * len, smooth(0.25, 0.8, head) * smooth(0.225, 0.245, p[2] + (p[1] - 0.44) * 0.5), ao[i], 0], i * 4); legs[i] = leg; tails[i] = tail;
  }
  geo.setAttribute('lay', new THREE.BufferAttribute(lay, 3)); geo.setAttribute('pelt', new THREE.BufferAttribute(pelt, 4));
  const out = { L, bones, geo, field, map: paintCoat(L, geo, legs, tails) }; ready.set(key, out); return out;
}

/** Paints the coat hair by hair: wide strokes to cover, then fine ones on top, from the tail forward so that each hair lies over the next. */
function paintCoat(L, geo, legs, tails) {
  const P = new HairPainter(PIC.w, PIC.h, L.base), R = rng(41), pos = geo.attributes.position.array, nor = geo.attributes.normal.array, lay = geo.attributes.lay.array, pelt = geo.attributes.pelt.array, ix = geo.index.array, T = ix.length / 3, c = [0, 0, 0, 0], h = { p: [0, 0, 0], n: [0, 0, 0] }, D = [0, 0, 0], order = [];
  for (let t = 0; t < T; t++) order.push(t); order.sort((a, b) => pos[ix[a * 3] * 3 + 2] - pos[ix[b * 3] * 3 + 2]);
  const draw = (name, l, w, a) => { const b = PIC[name], [x, y, z] = h.p, u = CHART[name](x, y, z), v = CHART[name](x + D[0] * l, y + D[1] * l, z + D[2] * l), x0 = b[0] + u[0] * b[2], y0 = b[1] + u[1] * b[3], x1 = b[0] + v[0] * b[2], y1 = b[1] + v[1] * b[3], q = Math.hypot(x1 - x0, y1 - y0); if (q < 60) P.hair(x0, y0, x1, y1, Math.max(1.1, (w * q) / l, w * 950), c, a, b); };
  for (const [every, width, long, alpha] of [[4.2e-5, 0.0068, 0.008, 1], [7.5e-6, 0.0016, 0.013, 0.9]]) for (const t of order) {
    const A = ix[t * 3], B = ix[t * 3 + 1], C = ix[t * 3 + 2], ux = pos[B * 3] - pos[A * 3], uy = pos[B * 3 + 1] - pos[A * 3 + 1], uz = pos[B * 3 + 2] - pos[A * 3 + 2], vx = pos[C * 3] - pos[A * 3], vy = pos[C * 3 + 1] - pos[A * 3 + 1], vz = pos[C * 3 + 2] - pos[A * 3 + 2], area = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2, face = pelt[A * 4 + 1] > 0.5 && pos[A * 3 + 2] > 0.29 ? 4 : 1;
    for (let n = (area * face) / every + R(); n >= 1; n--) {
      let a = R(), b = R(); if (a + b > 1) { a = 1 - a; b = 1 - b; } const g = 1 - a - b, mixA = (S, k, o) => S[A * k + o] * g + S[B * k + o] * a + S[C * k + o] * b; for (let i = 0; i < 3; i++) { h.p[i] = mixA(pos, 3, i); h.n[i] = mixA(nor, 3, i); D[i] = mixA(lay, 3, i); }
      const [x, y, z] = h.p, dl = Math.hypot(...D) || 1, l = clamp(dl * 1.25 + 0.0015, face < 2 && width > 0.005 ? 0.0078 : 0.0042, long) * (0.7 + R() * 0.6); D[0] = D[0] / dl + (R() - 0.5) * 0.3; D[1] = D[1] / dl + (R() - 0.5) * 0.3; D[2] = D[2] / dl + (R() - 0.5) * 0.3;
      const s = spineArc(x, y, z), S = Math.abs(s), part = mixA(pelt, 4, 1); h.z = z; h.s = s; h.S = S; h.side = x < 0 ? -1 : 1; h.part = part; h.r1 = R(); h.r2 = R(); h.r3 = R(); h.out = h.n[0] * h.side; h.leg = mixA(legs, 1, 0) > 0.5 || (y < 0.215 && S > 0.2 && h.n[1] > -0.75 && Math.abs(z - 0.02) > 0.065) ? (z > 0 ? 'f' : 'h') : ''; h.tail = mixA(tails, 1, 0) > 0.5 ? clamp((-0.235 - z) / 0.385, 0.001, 1) : 0;
      const m = Math.acos(clamp((z - HC[2]) / (Math.hypot(x - HC[0], y - HC[1], z - HC[2]) || 1), -1, 1)) * 57.3, o = Math.hypot(x, y - HC[1]) || 1; h.ax = (x / o) * m; h.ay = ((y - HC[1]) / o) * m; h.a = Math.abs(h.ax);
      const q = part > 0.5 ? 0 : h.side * 5; h.w1 = noise2(z * 30 + 40 + q, s * 30 + 40) * 2 - 1; h.w2 = noise2(z * 26 + 70 + q, s * 26 + 20) * 2 - 1; h.w3 = noise2(z * 55 + 90 + q, s * 55 + 60) * 2 - 1; h.fine = noise2(z * 150 + 200, s * 150 + 200) * 2 - 1; h.spots = noise2(z * 75 + 130 + q, s * 95 + 130);
      L.coat(h, c); if (part > 0.02) draw('head', l, width * (face > 1 ? 0.55 : 1), alpha); if (part < 0.995) { if (z > -0.01 && h.n[2] > 0.38) draw('front', l, width, alpha); if (z < -0.11 && z > -0.275 && h.n[2] < -0.38) draw('rear', l, width, alpha); const under = y < 0.28 && Math.abs(z + 0.02) < 0.24 && !h.tail, low = under && y > 0.16; if (low && h.n[1] < -0.35) draw('belly', l, width, alpha); if (under && h.out < 0.15) draw(x < 0 ? 'inR' : 'inL', l, width, alpha);
        if ((h.n[2] < 0.65 && h.n[2] > -0.86 || h.tail || z < -0.262) && !(under && h.out < -0.4) && !(low && h.n[1] < -0.88)) draw('main', l, width, alpha); }
    }
  }
  // The mouth, and the dark seam between the whisker pads
  const ink = (pts, w, a) => { for (let i = 0; i < pts.length - 1; i++) { const at = ([ax, ay]) => { const m = Math.hypot(ax, ay), r = m / 180, k = ((r * 3) / (1 + 2 * r)) * 0.5 / (m || 1); return [PIC.head[0] + (ax * k + 0.5) * PIC.head[2], PIC.head[1] + (ay * k + 0.5) * PIC.head[3]]; }, [x0, y0] = at(pts[i]), [x1, y1] = at(pts[i + 1]); for (let t = 0; t <= 1; t += 0.12) for (let k = -2; k <= 2; k++) for (let j = -2; j <= 2; j++) P.dab(lerp(x0, x1, t) + j * 0.5, lerp(y0, y1, t) + k * 0.5, [...L.mouth, 0], a * clamp(w - Math.hypot(j, k) * 0.5)); } };
  ink([[0, -8], [0, -15.5]], 1.5, 0.5); for (const s of [1, -1]) { ink([[0, -15.5], [s * 3, -18.5], [s * 7.5, -20], [s * 12, -19.5]], 1.6, 0.55); ink([[s * 12, -19.5], [s * 16, -17.5], [s * 19, -15]], 1.3, 0.3); }
  // Ears: backs left and right, then the pink insides
  for (let i = 0; i < 4; i++) { const inside = i > 1, s = i % 2 ? -1 : 1, b = PIC.ear(i), E = L.ears, back = (s > 0 ? E.backL : E.backR) || E.back, n = inside ? 1500 : 2600; for (let y = b[1]; y < b[1] + b[3]; y++) for (let x = b[0]; x < b[0] + b[2]; x++) { const u = ((x - b[0]) / b[2] - 0.5) * 2, v = (y - b[1]) / b[3], k = inside ? lerp(1, 0.42, smooth(0.62, 0.1, Math.hypot(u * 0.9 + s * 0.12, (v - 0.12) * 1.5))) : 1; P.dab(x, y, inside ? [E.in[0] * k, E.in[1] * k ** 1.35, E.in[2] * k ** 1.35, 0] : [...back[0], 120], 1); }
    for (let k = 0; k < n; k++) { const u = R(), v = R(), e = Math.abs(u - 0.5) * 2, tip = E.tip && s > 0 && v > 0.5 - (u - 0.5) * 0.35 + (R() - 0.5) * 0.12; let col = inside ? (R() < 0.5 ? E.rim : E.tuft) : tip ? [[212, 138, 74], [196, 118, 58], [226, 162, 100]][(R() * 3) | 0] : back[(R() * 3) | 0]; if (inside && e < 0.7 && R() < 0.8) continue; const t = 0.85 + R() * 0.3, x = b[0] + u * b[2], y = b[1] + v * b[3], d = inside ? (0.5 - u) * 26 : (R() - 0.5) * 6; P.hair(x, y, x + d, y + 12 + R() * 14, 1.3, [...col.map((q) => q * t), inside || tip ? 0 : 110], inside ? 0.6 : 0.9, b); } }
  P.fill(); return P.texture();
}

/** One ear: a cupped leaf that is a little rounder on the outside. Which = 1 inside, -1 back. */
function realEar(E, s, which) {
  const nu = 14, nv = 12, pos = [], uv = [], idx = [], b = PIC.ear(which > 0 ? (s > 0 ? 2 : 3) : s > 0 ? 0 : 1);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = (i / nu) * 2 - 1, v = j / nv, w = E.w * Math.pow(Math.max(0, 1 - Math.pow(v, 1.75)), 0.72) * (u * s > 0 ? 1.05 : 0.95), x = u * w + s * 0.004 * v, low = smooth(0.1, 1, u * s) * (1 - v) ** 2.5, y = v * E.h - Math.abs(u) ** 3 * 0.004 * (1 - v) - low * 0.013, z = -low * 0.012 - (1 - u * u) * 0.0225 * (1 - v * 0.7) - v * 0.007 - (which < 0 ? 0.0016 : 0) * (1 - Math.abs(u) ** 4);
    pos.push(x, y, z); uv.push((b[0] + (x / EAR[0] + 0.5) * b[2]) / PIC.w, (b[1] + clamp(y / EAR[1], 0.01, 0.99) * b[3]) / PIC.h);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, c = a + nu + 1; which > 0 ? idx.push(a, a + 1, c, a + 1, c + 1, c) : idx.push(a, c, a + 1, a + 1, c, c + 1); }
  const g = new THREE.BufferGeometry(), n = pos.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const lay = [], pelt = []; for (let i = 0; i < n; i++) { const v = pos[i * 3 + 1] / E.h; lay.push(0, 0.0045, 0); pelt.push(lerp(0.0055, 0.0022, smooth(0, 0.5, v)), 0, lerp(0.6, 1, smooth(0, 0.3, v)), 0); } g.setAttribute('lay', new THREE.Float32BufferAttribute(lay, 3)); g.setAttribute('pelt', new THREE.Float32BufferAttribute(pelt, 4)); return g;
}
const earUV = (i) => { const b = PIC.ear(i); return `vec2 coatUV(vec3 p, vec3 n, float part, float j){ return ${box(b)}.xy + clamp(vec2(p.x/${EAR[0].toFixed(3)} + .5, p.y/${EAR[1].toFixed(3)}), .02, .98) * ${box(b)}.zw; }`; };

/** Single long hairs (whiskers, ear tufts): bent, tapering, three-sided. hairs: [[from, bend, to, radius], ...] */
function longHairs(hairs, n = 9) {
  const pos = [], nor = [], idx = [], thin = [], P = new THREE.Vector3(), T = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), up = new THREE.Vector3(0.13, 1, 0.21).normalize();
  for (const [a, m, b, r] of hairs) { const first = pos.length / 3; for (let i = 0; i <= n; i++) { const t = i / n, q = 1 - t; for (const [k, c] of [['x', 0], ['y', 1], ['z', 2]]) { P[k] = a[c] * q * q + m[c] * 2 * t * q + b[c] * t * t; T[k] = (m[c] - a[c]) * q + (b[c] - m[c]) * t; } T.normalize(); A.crossVectors(T, up).normalize(); B.crossVectors(T, A); for (let j = 0; j < 3; j++) { const e = (j / 3) * TAU, x = A.x * Math.cos(e) + B.x * Math.sin(e), y = A.y * Math.cos(e) + B.y * Math.sin(e), z = A.z * Math.cos(e) + B.z * Math.sin(e), w = r * Math.pow(1 - t * 0.94, 0.8); pos.push(P.x + x * w, P.y + y * w, P.z + z * w); nor.push(x, y, z); thin.push(1 - t * 0.85); } if (i) for (let j = 0; j < 3; j++) { const p = first + (i - 1) * 3 + j, o = first + (i - 1) * 3 + ((j + 1) % 3); idx.push(p, p + 3, o, o, p + 3, o + 3); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('thin', new THREE.Float32BufferAttribute(thin, 1)); g.setIndex(idx); return g;
}
/** From far away a hair is drawn a little thicker, or it would break up into dots. */
function hairMaterial(c, o) { const m = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...c.map((v) => v / 255), THREE.SRGBColorSpace), roughness: 0.6, emissive: new THREE.Color().setRGB(...c.map((v) => v / 255), THREE.SRGBColorSpace), emissiveIntensity: 0.16, ...o }); m.defines.SOFT_GLOW = ''; m.onBeforeCompile = (s) => { s.vertexShader = 'attribute float thin;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * thin * clamp(length((modelViewMatrix * vec4(position, 1.)).xyz) * .00024 - .0002, 0., .0006);'); }; m.customProgramCacheKey = () => 'longhair'; return m; }

/** Iris only: fine rays, darker toward the edge. The pupil, the lids and the depth are made in the shader. */
const irisTexture = (c, seed) => canvasTexture(256, 256, (g) => { const R = rng(seed), G = g.createRadialGradient(128, 128, 20, 128, 128, 126); c.forEach((q, i) => G.addColorStop([0, 0.42, 0.8, 1][i], q)); g.fillStyle = G; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 420; i++) { const a = R() * TAU, r = R.range(25, 70), l = R.range(18, 60); g.strokeStyle = R() < 0.5 ? `rgba(20,40,30,${R.range(0.08, 0.26)})` : `rgba(255,255,220,${R.range(0.08, 0.28)})`; g.lineWidth = R.range(0.6, 2.2); g.beginPath(); g.moveTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); g.lineTo(128 + Math.cos(a + 0.05) * (r + l), 128 + Math.sin(a + 0.05) * (r + l)); g.stroke(); } });
/** A wet eye behind two lids. `open` is shared by both eyes: 1 wide awake, 0 shut. `joy` 1 bends the closing lids upward, into a smile. */
function eyeMaterial(L, side, open, joy, iris, map) {
  const E = L.eyes, M = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.05, side * 0.33, 0))).elements.map((v) => v.toFixed(5)).join(), rgb = (c) => { const k = new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace); return `vec3(${k.r.toFixed(4)},${k.g.toFixed(4)},${k.b.toFixed(4)})`; }, m = new THREE.MeshStandardMaterial({ roughness: 0.06, envMapIntensity: 1.2 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uOpen = open; s.uniforms.uJoy = joy; s.uniforms.uIris = { value: iris }; s.uniforms.uCoat = { value: map };
    s.vertexShader = 'varying vec3 vE, vEye;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vE = position; transformed *= 1. - .09 * smoothstep(.68, .92, length(normalize(position).xy)); /* the rim sinks into the socket, so that fur closes around it */ vEye = (inverse(modelViewMatrix) * vec4(0.,0.,0.,1.)).xyz;');
    s.fragmentShader = `uniform float uOpen, uJoy; uniform sampler2D uIris, uCoat; varying vec3 vE, vEye; float wet; vec3 irisCol; ${COAT_UV}\n` + s.fragmentShader
      .replace('#include <color_fragment>', `{
        vec3 e = normalize(vE), vd = normalize(vE - vEye); float tl = ${(E.tilt * side).toFixed(3)} * (1. - 1.25*uJoy), c = cos(tl), k = sin(tl); vec2 q = mat2(c, -k, k, c) * e.xy; q.x *= ${side.toFixed(1)};
        // Almond: round above, flatter below, the inner corner drawn down toward the nose
        float x = clamp((q.x + .02) / .79, -1., 1.), b = 1. - x*x, up = .475 * pow(b, .60) - .02*x*x, lo = -.48 * pow(b, .70) - .10*smoothstep(-.3, -1., x), shut = mix(-.22*b - .05, .36*b - .30, uJoy); up = mix(shut, up, uOpen); lo = mix(shut, lo, min(1., uOpen*1.25));
        float d = min(up - q.y, q.y - lo), aa = fwidth(d) + .004; if (abs(q.x + .02) > .79) d = min(d, .79 - abs(q.x + .02)); wet = smoothstep(-aa, aa, d - .012);
        vec3 r = refract(vd, e, .75), o = e + r * ((.46 - e.z) / min(r.z, -.15)); vec2 i = o.xy + vec2(${(0.1 * side).toFixed(2)}, 0.); float ir = length(i) / .74; vec3 iris = texture2D(uIris, i / 1.52 + .5).rgb;
        iris *= mix(1., .16, smoothstep(.86, 1.02, ir)); iris *= .72 + .5*smoothstep(.45, -.5, i.y); float pu = length((mat2(c, -k, k, c) * i) / vec2(${E.pupil[0].toFixed(3)}, ${E.pupil[1].toFixed(3)})), pa = fwidth(pu) + .02; iris = mix(vec3(.004), iris, smoothstep(1. - pa, 1. + pa, pu));
        iris *= mix(.34, 1., smoothstep(0., .34, up - q.y)); irisCol = iris;
        vec3 rest = vec3(${[EYE[0] * side, EYE[1], EYE[2] + (E.z || 0)].join()}) + mat3(${M}) * vE, lid = textureLod(uCoat, coatUV(rest, e, 1., 0.), 1.).rgb * .82; lid = mix(${rgb(E.liner)}, lid, smoothstep(.05, .13 + .10*smoothstep(-.2, .4, q.y), -d));
        diffuseColor.rgb = mix(lid, iris, wet); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.85, .05, wet);')
      .replace('#include <emissivemap_fragment>', `{ vec3 R = reflect(-normalize(vViewPosition), normalize(vNormal)); totalEmissiveRadiance = wet * (irisCol * .10 + vec3(.95,.97,1.) * (smoothstep(.955, .985, dot(R, normalize(vec3(-.42,.62,.66)))) * .85 + smoothstep(.97, 1., dot(R, normalize(vec3(.5,-.35,.8)))) * .06)); }`);
  };
  m.customProgramCacheKey = () => 'cateye' + side + E.iris.join() + E.pupil.join(); return m;
}

/** Nose leather with two commas for nostrils. */
function noseGeometry(N) {
  const g = new THREE.SphereGeometry(1, 34, 26), p = g.attributes.position, col = [], A = new THREE.Color().setRGB(...N.color.map((v) => v / 255), THREE.SRGBColorSpace), B = new THREE.Color().setRGB(...N.rim.map((v) => v / 255), THREE.SRGBColorSpace), D = new THREE.Color(0.035, 0.012, 0.012), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(x), w = lerp(0.0026, 0.0079, smooth(-1, 0.3, y)), hx = ax - 0.6, hy = y + 0.3, n = smooth(0.5, 0.2, Math.hypot(hx * 1.3 + hy * 0.9, (hy * 0.85 - hx * 0.7) * 3.4)), slit = smooth(0.12, 0.02, ax) * smooth(0.1, -0.5, y); p.setXYZ(i, x * w * 0.92, y * 0.0048 + ax * ax * 0.0008 * smooth(-0.2, 0.5, y), Math.sign(z) * Math.pow(Math.abs(z), 0.6) * 0.0034 - n * 0.0012 - slit * 0.0009); c.copy(A).lerp(B, clamp(smooth(0.72, 0.4, z) + slit * 0.8)).lerp(D, n * 0.92); col.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}

/** Leg solver: a two-bone reach in the side-on plane, with the paw angle chosen by the pose. */
class Leg {
  constructor(J, side, name, front) {
    this.J = J; this.side = side; this.front = front; this.name = name;
    const seg = (a, b) => ({ l: Math.hypot(b[1] - a[1], b[2] - a[2]), a: Math.atan2(-(b[2] - a[2]), -(b[1] - a[1])) });
    this.s1 = seg(J.root, J.mid); this.s2 = seg(J.mid, J.ankle);
    this.f = [J.foot[1] - J.ankle[1], J.foot[2] - J.ankle[2]];
    this.y = J.foot[1]; this.z = J.foot[2]; this.pitch = 0; this.out = 0;
  }
  solve(b, parent) {
    const { J } = this, base = this.front ? CHEST : HIPS;
    const ry = J.root[1] - base[1], rz = J.root[2] - base[2], c = Math.cos(parent.a), s = Math.sin(parent.a);
    const hy = parent.y + ry * c - rz * s, hz = parent.z + ry * s + rz * c;
    const fc = Math.cos(this.pitch), fs = Math.sin(this.pitch);
    // Sitting up, her front legs were a finger's width too short for the ground: they may grow by up to a tenth, which nobody sees, so that the paws stand on it
    const oy = this.f[0] * fc - this.f[1] * fs, oz = this.f[0] * fs + this.f[1] * fc, full = this.s1.l + this.s2.l - 0.0015; let k = 1; if (this.front) for (let i = 0; i < 2; i++) k = clamp(Math.hypot(this.y - oy * k - hy, this.z - oz * k - hz) / full, 1, 1.1);
    const ay = this.y - oy * k, az = this.z - oz * k, a1 = this.s1.a, a2 = this.s2.a, l1 = this.s1.l * k, l2 = this.s2.l * k;
    const d = clamp(Math.hypot(ay - hy, az - hz), Math.abs(l1 - l2) + 0.004, l1 + l2 - 0.0015);
    const phi = Math.atan2(-(az - hz), -(ay - hy)), in1 = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    const t1 = phi + (this.front ? in1 : -in1);
    const ky = -Math.cos(t1) * l1, kz = -Math.sin(t1) * l1, ty = -Math.cos(phi) * d, tz = -Math.sin(phi) * d;
    const t2 = Math.atan2(-(tz - kz), -(ty - ky));
    const d1 = t1 - a1, d2 = t2 - a2, n = this.name, S = this.side > 0 ? 'L' : 'R';
    b[n + 'Upper' + S].rotation.set(d1 - parent.a, 0, this.out * this.side); b[n + 'Upper' + S].scale.setScalar(k);
    b[n + 'Lower' + S].rotation.x = d2 - d1;
    b[n + 'Foot' + S].rotation.x = this.pitch - d2;
  }
}

export const POSES = {
  //        bodyY  bodyZ  body   hips   chest  neck   head   tail   curl   front[y,z,pitch]     hind[y,z,pitch]
  stand:  [0.30, -0.03, 0.00, 0.00, 0.00, 0.00, 0.00, 0.55, 0.16, 0.02, 0.122, 0, 0.02, -0.192, 0],
  walk:   [0.295, -0.03, 0.00, 0.00, 0.00, 0.10, -0.06, 0.62, 0.20, 0.02, 0.122, 0, 0.02, -0.192, 0],
  run:    [0.275, -0.03, 0.02, 0.00, 0.00, 0.32, -0.28, 0.10, 0.03, 0.02, 0.13, 0, 0.02, -0.18, 0],
  stalk:  [0.185, -0.03, 0.04, -0.10, 0.00, 0.62, -0.55, -0.35, 0.02, 0.02, 0.15, 0, 0.02, -0.17, 0],
  cling:  [0.112, -0.03, 0.02, -0.04, -0.02, 0.44, -0.44, -0.30, 0.03, 0.018, 0.19, -0.2, 0.030, -0.13, -1.0], // flat on the back of something fast
  sit:    [0.225, -0.03, -0.80, 0.05, 0.10, 0.42, 0.25, -0.45, 0.10, 0.02, 0.085, 0, 0.018, -0.035, -1.0],
  loaf:   [0.086, -0.03, 0.00, 0.00, 0.00, 0.02, 0.05, -0.46, 0.075, 0.014, 0.135, -1.3, 0.020, -0.13, -1.0],
  sleep:  [0.086, -0.03, 0.00, 0.00, 0.05, 1.05, -0.35, -0.30, 0.00, 0.012, 0.185, -1.25, 0.018, -0.12, -1.0],
  belly:  [0.092, -0.03, 0.00, 0.00, 0.00, -0.22, 0.12, 0.42, 0.10, 0.03, 0.34, -1.35, 0.035, -0.33, 1.15],
  rise:   [0.31, -0.03, -0.38, 0.18, -0.12, 0.25, 0.10, -0.20, 0.10, 0.16, 0.27, -1.0, 0.03, -0.30, 0.9],
  fall:   [0.30, -0.03, 0.22, -0.14, 0.05, -0.20, 0.00, 0.75, 0.05, 0.03, 0.22, -0.5, 0.06, -0.22, 0.4],
  pounce: [0.30, -0.03, -0.10, 0.12, -0.10, 0.05, 0.00, 0.20, 0.05, 0.17, 0.36, -1.5, 0.08, -0.34, 1.0],
  hang:   [0.34, -0.06, -1.32, 0.10, -0.05, 0.30, 0.30, -0.70, 0.12, 0.72, 0.06, -2.4, 0.10, -0.12, 0.7],
  scratch:[0.33, -0.05, -0.95, 0.00, -0.05, 0.55, 0.10, 0.10, 0.10, 0.52, 0.24, -1.6, 0.02, -0.13, 0],
  // Up on her hind legs with both paws on something as high as her chest, and with her nose down to what lies there
  ledge:  [0.32, -0.05, -0.82, 0.00, -0.05, 0.42, 0.10, 0.05, 0.10, 0.425, 0.255, -1.5, 0.02, -0.14, 0],
  nibble: [0.32, -0.02, -0.76, 0.00, 0.02, 0.95, 0.30, 0.05, 0.10, 0.425, 0.255, -1.5, 0.02, -0.14, 0],
  // Without weight, see levels/ship/drift.js: her back a little round, and all four legs hang loose, half bent, with limp paws
  // Drinking: both front paws up on a low rim, and her nose down to the water behind it, see levels/beach/quests/well.js
  drink:  [0.262, -0.045, -0.10, 0.04, 0.40, 0.95, -0.30, -0.30, 0.12, 0.185, 0.175, -0.1, 0.02, -0.200, 0],
  // The same where there is no rim: down on her elbows at an edge, see levels/beach/pooltoys.js
  nose:   [0.30, -0.03, 0.00, 0.00, 0.00, 0.00, 0.00, 0.55, 0.16, 0.02, 0.122, 0, 0.02, -0.192, 0], // nose to nose with another one: standing, and `dip` says how low
  sip:    [0.205, -0.02, 0.27, 0.00, 0.08, 0.42, -0.10, -0.30, 0.12, 0.020, 0.130, 0, 0.02, -0.205, 0],
  // On her back in the dust, see levels/beach/open/dust.js. Whoever uses it turns the whole cat over: the back is round, the chin is on the chest so that the head lies on the ground, and the paws hang in the air
  roll:   [0.30, -0.03, -0.10, -0.42, 0.34, 0.62, -0.10, -0.16, 0.03, 0.150, 0.150, 1.25, 0.105, -0.120, 1.05],
  float:  [0.30, -0.03, -0.31, -0.52, 0.53, -0.20, 0.00, -0.28, 0.00, 0.115, 0.125, 1.05, 0.070, -0.125, 1.00],
};

/** How far she curls up asleep, and how far she wraps her tail around herself when she only rests (`rest`, `side`). `short` and `nod`: how far she draws her head in to her shoulders, resting and asleep */
export const CURL = { hips: 0.95, chest: 0.9, neck: 0.9, head: 0.6, roll: 0.5, tail: 0.52, nod: 0.25, rest: 0.5, side: 0.22, short: 0.4 };

/** How differently her four legs hang while she floats: higher, further forward, further out. In the order of `legs` */
const LIMP = [[0.02, 0.045, 0.2], [0.035, 0.055, 0.1], [-0.022, -0.05, 0.07], [-0.03, -0.045, 0.22]];

export class CatModel {
  /** look: 'cali' or 'tabby' (see cats.js), or 'ginger', the cat the game began with. */
  constructor({ shells = 14, look = 'ginger' } = {}) {
    const real = LOOKS[look] ? realCat(look) : null, built = real || catGeometry(); this.kind = real ? look : 'ginger'; this.real = real;
    const { mesh, bones, skeleton } = instantiate(built, real ? peltMaterial({ map: real.map, uv: COAT_UV, bare: !shells, sheen: real.L.sheen }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
    this.mesh = mesh; this.bones = bones;
    mesh.frustumCulled = false;
    if (shells) {
      const fur = real ? new THREE.SkinnedMesh((real['fur' + shells] ||= shellInstances(built.geo, shells)), peltMaterial({ map: real.map, uv: COAT_UV, layered: true, sheen: real.L.sheen })) : new THREE.SkinnedMesh(furShells(built.geo, shells), furMaterial({ length: 0.0135, density: 330, curl: 0.35 }));
      fur.bind(skeleton, mesh.bindMatrix); fur.frustumCulled = false; fur.receiveShadow = true;
      mesh.add(fur); this.fur = fur;
    }
    this.group = new THREE.Group();       // position and heading
    this.tilt = new THREE.Group();        // slope and lean
    this.tilt.scale.setScalar(CAT_SCALE);
    this.tilt.rotation.order = 'YXZ';
    this.group.add(this.tilt); this.tilt.add(mesh);
    // A soft shadow right underneath, darkest when lying down
    this.under = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.84).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: softDot(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); this.under.position.set(0, 0.012, -0.01); this.tilt.add(this.under);
    if (real) this.#realFace(real, shells); else this.#face();
    this.legs = [new Leg(HIND, 1, 'h', false), new Leg(FRONT, 1, 'f', true), new Leg(HIND, -1, 'h', false), new Leg(FRONT, -1, 'f', true)];
    this.p = POSES.stand.slice();
    this.phase = 0; this.time = 0; this.blink = 2; this.look = { yaw: 0, pitch: 0 }; this.lookT = { yaw: 0, pitch: 0 };
    this.swat = 0; this.swatSide = 1; this.press = null; /* the height at which a paw rests on something, instead of a tap in the air */ this.palm = null; /* how far in front of her it is laid down flat, instead of being held up */ this.cross = 0; /* how far that paw reaches over to her middle, in radians */ this.gait = 0; this.turn = 0; this.curl = 0; this.wiggle = 0; this.squash = 0; this.tuck = 0;
    this.eyesClosed = 0; this.purr = 0;
    this.worn = {}; // what it has on, by name, see core/outfit.js
  }

  #face() {
    const head = this.bones.head, o = (x, y, z) => [x - HEAD[0], y - HEAD[1], z - HEAD[2]];
    const eyeMat = new THREE.MeshStandardMaterial({ map: eyeTexture(), roughness: 0.06, envMapIntensity: 1.4 });
    const eg = new THREE.SphereGeometry(0.0195, 24, 16); eg.rotateY(-Math.PI / 2);
    this.eyes = [-1, 1].map((s) => {
      const e = new THREE.Mesh(eg, eyeMat); e.position.set(...o(s * 0.031, 0.467, 0.3325)); e.rotation.set(-0.08, s * 0.32, 0); head.add(e); return e;
    });
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 12, 8), new THREE.MeshStandardMaterial({ color: 0xd9857c, roughness: 0.35 }));
    nose.scale.set(1.25, 0.8, 0.8); nose.position.set(...o(0, 0.4475, 0.3705)); head.add(nose);
    const line = new THREE.MeshStandardMaterial({ color: 0x4a2418, roughness: 0.8 });
    for (const s of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.TorusGeometry(0.0085, 0.0011, 5, 10, Math.PI * 0.75), line);
      m.position.set(...o(s * 0.0085, 0.4315, 0.3665)); m.rotation.set(0.15, s * 0.35, Math.PI + (s < 0 ? 0.25 : 0.55)); head.add(m);
    }
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    this.ears = [-1, 1].map((s) => {
      const e = new THREE.Group();
      [earGeometry(true), earGeometry(false)].forEach((g) => { const m = new THREE.Mesh(g, mat); m.castShadow = true; e.add(m); });
      e.position.set(...o(s * 0.041, 0.497, 0.28)); e.rotation.set(-0.12, s * 0.4, -s * 0.3); head.add(e); return e;
    });
    const w = [];
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const y = 0.436 - i * 0.004, a = o(s * 0.018, y, 0.358), e = o(s * (0.098 - i * 0.006), y + 0.02 - i * 0.015, 0.335), m = o(s * 0.06, y + 0.012 - i * 0.006, 0.36);
      w.push(...a, ...m, ...m, ...e);
    }
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(w, 3));
    head.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 })));
  }

  /** Eyes behind lids, nose, ears with fur on their backs, tufts and whiskers. */
  #realFace(real, shells) {
    const { L, field } = real, head = this.bones.head, o = (x, y, z) => [x - HEAD[0], y - HEAD[1], z - HEAD[2]], R = rng(L.whiskers.l * 1e4), skin = (x, y) => { let z = 0.4; while (z > 0.25 && field(x, y, z) > 0) z -= 0.0008; return z; }; this.lids = { value: 1 }; this.joy = { value: 0 };
    const eg = (real.eyeGeo ||= new THREE.SphereGeometry(L.eyes.r, 36, 28)), iris = (real.iris ||= irisTexture(L.eyes.iris, 4)), other = L.eyes.iris2 ? (real.iris2 ||= irisTexture(L.eyes.iris2, 4)) : iris /* her right eye, if it has a color of its own */; this.eyes = [-1, 1].map((s) => { const e = new THREE.Mesh(eg, eyeMaterial(L, s, this.lids, this.joy, s < 0 ? other : iris, real.map)); e.position.set(...o(s * EYE[0], EYE[1], EYE[2] + (L.eyes.z || 0))); e.rotation.set(0.05, s * 0.33, 0); e.receiveShadow = true; head.add(e); return e; });
    const nose = new THREE.Mesh((real.noseGeo ||= noseGeometry(L.nose)), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42 })); nose.position.set(...o(...NOSE)); nose.position.z = skin(0, NOSE[1]) - HEAD[2] - 0.0002; nose.rotation.x = -0.32; head.add(nose);
    this.ears = [-1, 1].map((s) => {
      const e = new THREE.Group(), i = s > 0 ? 0 : 1, G = (real['ear' + s] ||= [realEar(L.ears, s, 1), realEar(L.ears, s, -1)]), add = (g, m) => { const q = new THREE.Mesh(g, m); e.add(q); return q; };
      add(G[0], new THREE.MeshStandardMaterial({ map: real.map, roughness: 0.75 })).receiveShadow = true; add(G[1], peltMaterial({ map: real.map, uv: earUV(i), bare: true, key: 'ear' + i })).castShadow = true; if (shells) add((G[2] ||= shellInstances(G[1], 6)), peltMaterial({ map: real.map, uv: earUV(i), layered: true, cell: 0.0013, key: 'ear' + i }));
      add((G[3] ||= longHairs(Array.from({ length: 54 }, (_, k) => { const t = (k % 27) / 26, y = 0.004 + t * L.ears.h * 0.5, x = -s * L.ears.w * (0.86 - t * 0.35) * (0.85 + R() * 0.2), l = lerp(0.03, 0.016, t) * (0.8 + R() * 0.5); return [[x, y, -0.006 + R() * 0.002], [x + s * l * 0.45, y + l * 0.35, 0.002 + R() * 0.004], [x + s * l * (0.75 + R() * 0.4), y + l * (0.5 + R() * 0.55), -0.002 + R() * 0.006], 0.00062]; }), 5)), hairMaterial(L.ears.tuft));
      // Hairs that stand out along the rim
      add((G[4] ||= longHairs(Array.from({ length: 150 }, (_, k) => { const v = 0.02 + (((k >> 1) + R()) / 76) * 0.97, u = (k & 1 ? 1 : -1) * 0.985, w = L.ears.w * Math.pow(Math.max(0, 1 - Math.pow(v, 1.75)), 0.72), x = u * w + s * 0.004 * v, y = v * L.ears.h, z = -v * 0.007 - 0.001, l = 0.0058 * (0.5 + R() * 0.9), g = (R() - 0.5) * 0.5; return [[x * 0.97, y, z], [x + u * l * (0.35 + g), y + l * 0.5, z + 0.0006], [x + u * l * (0.4 + g * 2), y + l * 1.1, z - R() * 0.002], 0.00042]; }), 3)), hairMaterial(L.ears.rim));
      e.position.set(...o(s * 0.0395, 0.4985, 0.276)); head.add(e); return e;
    });
    const W = [], w = L.whiskers; for (const s of [-1, 1]) { for (let i = 0; i < 9; i++) { const row = i % 3, c = (i / 3) | 0, x = 0.0125 + c * 0.0042, y = 0.4415 - row * 0.0046 - c * 0.0006, l = w.l * (0.74 + c * 0.14) * (0.88 + R() * 0.24), up = 0.24 - row * 0.2 + (R() - 0.5) * 0.12, z = skin(s * x, y) - 0.0006, f = 0.34 - c * 0.3; W.push([o(s * x, y, z), o(s * (x + l * 0.55), y + l * 0.55 * up, z + l * 0.55 * f), o(s * (x + l), y + l * up * 0.75 - w.droop * (0.7 + R() * 0.6), z + l * f * 0.45), 0.0004]); } for (let i = 0; i < 3; i++) { const x = 0.021 + i * 0.005, z = skin(s * x, 0.4885) - 0.001, l = w.l * (0.42 + R() * 0.14); W.push([o(s * x, 0.4885, z), o(s * (x + l * 0.12), 0.4885 + l * 0.6, z + l * 0.45), o(s * (x + l * (0.4 + i * 0.16)), 0.4885 + l * 1.02, z + l * 0.25), 0.0003]); } }
    head.add(new THREE.Mesh((real.whiskers ||= longHairs(W, 12)), hairMaterial([255, 255, 255], { roughness: 0.45 })));
  }

  /** Hold an object crosswise in the mouth, or drop it with null. */
  carry(o) { if (this.held) this.bones.head.remove(this.held); this.held = o; if (o) { o.position.set(0, -0.012, 0.118); o.rotation.set(0, 0, 0); this.bones.head.add(o); } }
  /** Snow sitting on the head and back. `dusted` runs down from 1 as it is shaken off. */
  #snow(dt) {
    if (!this.dusted && !this.caps) return; if (!this.caps) { const m = new THREE.MeshStandardMaterial({ color: 0xf2f6fc, roughness: 1 }), g = new THREE.IcosahedronGeometry(1, 2); this.caps = [];
      for (const [b, x, y, z, w, l, n] of [['head', 0, 0.082, 0.02, 0.03, 0.026, 11], ['head', 0, 0.022, 0.112, 0.004, 0.005, 2], ['chest', 0, 0.094, -0.01, 0.034, 0.065, 15], ['hips', 0, 0.09, -0.02, 0.036, 0.06, 15]]) for (let i = 0; i < n; i++) { const o = new THREE.Mesh(g, m), a = i * 2.4, q = Math.sqrt((i + 0.5) / n), r = 0.009 + ((i * 7) % 5) * 0.0024; o.position.set(x + Math.cos(a) * w * q, y - q * q * w * 0.45, z + Math.sin(a) * l * q); if (this.real) { const p = o.position, c = this.real.bones[b].pos; if (n < 3) p.z -= 0.012; let h = c[1] + p.y + 0.05; const low = h - 0.12; while (h > low && this.real.field(p.x, h, c[2] + p.z) > 0) h -= 0.002; p.y = h - c[1] + this.real.L.snow; } o.userData.r = n < 3 ? 0.008 : r * 1.4; o.castShadow = true; this.bones[b].add(o); this.caps.push(o); } }
    this.dusted = Math.max(0, (this.dusted || 0) - dt / 6); this.caps.forEach((o, i) => { const c = ((i * 13) % 37) / 50, k = smooth(c, c + 0.25, this.dusted), r = o.userData.r * k; o.visible = k > 0.01; o.scale.set(r, r * 0.8, r); });
  }
  /** Sky light on the cat, from 0 (indoors) to 1. */
  skylight(env, k) { if (!this.lit) { this.lit = []; this.group.traverse((o) => { if (o.material?.isMeshStandardMaterial && !this.lit.some((l) => l[0] === o.material)) { this.lit.push([o.material, o.material.envMapIntensity]); o.material.envMap ||= env; } }); } for (const [m, v] of this.lit) m.envMapIntensity = v * (0.36 + 0.74 * k); }

  /** Lying on her side or back: how far below the middle line of her feet, in metres, her lowest point is when the whole cat is turned by `a` around her length. From a few hundred points of her skin, whatever pose she is in. */
  lowest(a) {
    const m = this.mesh; if (!this.hull) {
      const g = m.geometry, P = g.attributes.position, I = g.attributes.skinIndex, W = g.attributes.skinWeight, N = m.skeleton.bones, best = new Map(); for (let i = 0; i < P.count; i++) { let k = 0; for (let j = 1; j < 4; j++) if (W.getComponent(i, j) > W.getComponent(i, k)) k = j; const n = I.getComponent(i, k); if (/^tail/.test(N[n].name)) continue; let e = best.get(n); if (!e) best.set(n, (e = Array.from({ length: 32 }, () => [-1e9, 0]))); const x = P.getX(i), y = P.getY(i), z = P.getZ(i); for (let j = 0; j < 32; j++) { const w = ((j >> 1) / 16) * TAU, d = x * Math.cos(w) + y * Math.sin(w) + (j & 1 ? 0.5 : -0.5) * z; if (d > e[j][0]) e[j] = [d, i]; } }
      this.hull = [...new Set([...best.values()].flatMap((e) => e.map((q) => q[1])))];
    }
    this.group.updateMatrixWorld(true); const s = Math.sin(a), c = Math.cos(a); let low = 1e9; for (const i of this.hull) { m.getVertexPosition(i, PT); const y = PT.x * s + PT.y * c; if (y < low) low = y; } return low * CAT_SCALE;
  }

  noseWorld(out) { return this.bones.head.localToWorld(out.set(0, 0.03, 0.125)); }
  startSwat() { if (this.swat <= 0.25) { this.swat = 1; this.swatSide *= -1; } }

  /**
   * s: { pose, speed (m/s), slope, lean, dt, grounded, turn }
   */
  update(dt, s) {
    this.time += dt; this.#snow(dt);
    const t = this.time, target = POSES[s.pose] || POSES.stand, P = this.p;
    const rate = { rise: 16, fall: 7, pounce: 20, sit: 5, sleep: 3, loaf: 4, hang: 12, scratch: 10, float: 3, roll: 7, drink: 6, sip: 6, nose: 6 }[s.pose] ?? 11;
    for (let i = 0; i < P.length; i++) P[i] = damp(P[i], target[i], rate, dt);
    const v = s.speed / CAT_SCALE, moving = s.grounded && ['stand', 'walk', 'run', 'stalk'].includes(s.pose);
    const run = smooth(4.2, 6, s.speed), trot = smooth(1.8, 3.6, s.speed);
    const spin = (this.spin = damp(this.spin || 0, moving ? s.spin || 0 : 0, 9, dt)), round = smooth(0.1, 0.8, Math.abs(spin)); // round on the spot, in radians a second: many small steps
    this.gait = damp(this.gait, moving ? Math.max(round, smooth(0.05, this.rub ? 0.3 : 0.7, s.speed)) : 0, 12, dt);
    const cad = lerp(lerp(lerp(1.25 + v * 0.35, 2.5, trot), 3.0, run) * (s.pose === 'stalk' ? 0.8 : 1), 1.25 + Math.abs(spin) * 0.3, round);
    if (moving) this.phase = (this.phase + cad * dt * Math.max(round, clamp(s.speed / 0.6))) % 1;
    const G = this.gait, ph = this.phase, duty = lerp(lerp(0.64, 0.5, trot), 0.32, run);
    const stride = Math.min(lerp(0.2, 0.36, run), (v * duty) / cad), lift = lerp(lerp(0.035, 0.05, trot), 0.085, run) * (1 + 0.15 * round);
    const offs = [0, lerp(lerp(0.25, 0.5, trot), 0.5, run), lerp(0.5, 0.12, run), lerp(lerp(0.75, 1, trot), 0.63, run)];

    let [by, bz, ba, ha, ca, na, hd, ta, tc] = P; if (this.real) { this.low = damp(this.low || 0, s.pose === 'sit' ? 1 : 0, 5, dt); na += this.low * 0.26; hd -= this.low * 0.27; } // sitting, a real cat carries its head low over the chest
    if (s.pose === 'roll' && this.fold) { const e = this.fold; ba *= 1 - e; ha *= 1 - e; ca *= 1 - e; na = lerp(na, 0.2, e); hd = lerp(hd, -0.05, e); }
    if (s.pose === 'drink' || s.pose === 'sip' || s.pose === 'nose') { const e = this.dip || 0; ca += e * 0.35; na += e * 0.65 + Math.sin(t * 23) * 0.022 * (this.sip || 0); hd -= e * 0.3; } // as far down as the water is, and the small nod of lapping
    // Against somebody's legs, see rub.js: a round back while her side goes past, and her tail straight up
    const rub = this.rub; if (rub) { this.rubs = rub; } const rk = (this.rk = damp(this.rk || 0, rub ? 1 : 0, 5, dt)), rq = rk > 0.01 ? this.rubs : null; if (rq) { const a = rq.arch * rk; by += a * 0.022; ha -= a * 0.36; ca += a * 0.34; na -= a * 0.06; hd -= a * 0.22; }
    na += round * 0.34; hd -= round * 0.06; // her nose goes round over the bed
    const wave = Math.sin(ph * TAU + 0.5);
    by += G * (Math.abs(Math.sin(ph * TAU * 2)) * lerp(0.006, 0.0, run) + run * (0.5 + 0.5 * Math.sin(ph * TAU - 0.6)) * 0.035);
    ba += G * run * wave * 0.13; ha += G * run * Math.sin(ph * TAU + 1.2) * -0.34; ca += G * run * Math.sin(ph * TAU + 1.2) * 0.2;
    na -= G * run * wave * 0.1;
    // Breathing, purring and settling
    const calm = 1 - G; by += calm * Math.sin(t * 2.1) * 0.0016 + this.purr * Math.sin(t * 70) * 0.0007;
    this.squash = damp(this.squash, 0, 9, dt); by -= this.squash * 0.09; na += this.squash * 0.3;
    by = Math.max(by, 0.082);

    const b = this.bones;
    b.body.position.set(0, by, bz); b.body.rotation.set(ba, 0, 0);
    this.turn = damp(this.turn, clamp(s.turn || 0, -1, 1), 14, dt);
    this.curl = damp(this.curl, s.pose === 'sleep' ? s.curl ?? 1 : 0, 2.5, dt); if (this.curl + this.tuck < 0.03) this.way = s.way || 1; const way = this.way || 1; // to which side: with 1 her head goes to her right
    this.tuck = damp(this.tuck, s.pose === 'loaf' ? 1 : 0, 3, dt); this.under.material.opacity = damp(this.under.material.opacity, s.grounded ? lerp(1, 0.45, smooth(0.1, 0.28, by)) * (s.pose === 'roll' ? 0 : 1) : 0, 12, dt); this.under.visible = this.under.material.opacity > 0.02;
    this.wiggle = damp(this.wiggle, s.wiggle ? 1 : 0, 8, dt);
    const walkSway = G * (1 - run) * Math.sin(ph * TAU) * 0.05;
    b.hips.rotation.set(ha, -this.turn * 0.36 + walkSway + way * (this.curl * CURL.hips + this.tuck * CURL.side) + this.wiggle * Math.sin(t * 17) * 0.13, 0);
    b.chest.rotation.set(ca, this.turn * 0.40 - walkSway - way * (this.curl * CURL.chest + this.tuck * CURL.side * 0.5), 0);

    const rot = (base, a) => { const y = base[1] - BODY[1], z = base[2] - BODY[2]; return { y: by + y * Math.cos(ba) - z * Math.sin(ba), z: bz + y * Math.sin(ba) + z * Math.cos(ba), a: ba + a }; };
    const pc = rot(CHEST, ca), phh = rot(HIPS, ha);
    this.swat = Math.max(0, this.swat - dt * 3.6);
    this.legs.forEach((L, i) => {
      const f = L.front, o = f ? 9 : 12;
      let y = P[o], z = P[o + 1], pitch = P[o + 2]; L.out = 0;
      const q = (ph + offs[i]) % 1;
      let gy, gz, gp;
      if (q < duty) { const u = q / duty; gz = lerp(stride, -stride, u) * 0.5; gy = 0; gp = smooth(0.7, 1, u) * 0.5; }
      else { const u = (q - duty) / (1 - duty); gz = lerp(-stride, stride, smooth(0, 1, u)) * 0.5; gy = Math.sin(u * Math.PI) * lift; gp = lerp(0.9, -0.15, u); }
      y += gy * G; z += gz * G; pitch += gp * G;
      // Turning, her front paws step over to one side and the hind paws to the other, so that each stays where it was put down
      if (round > 0.01) { // going round on the spot: a paw that is down stays where it is while her bent body goes round above it
        const u = q < duty ? q / duty - 0.5 : 0.5 - smooth(0, 1, (q - duty) / (1 - duty)), a = (spin * duty / cad) * u, B = (f ? b.chest : b.hips).rotation.y, c = Math.cos(B), n = Math.sin(B), z0 = (f ? CHEST : HIPS)[2], x = L.side * 0.045, zr = z - gz * G - z0, X = x * c + zr * n, Z = z0 - x * n + zr * c;
        const dx = X * (Math.cos(a) - 1) - Z * Math.sin(a), dz = X * Math.sin(a) + Z * (Math.cos(a) - 1) + gz; L.out += ((dx * c - dz * n) / L.J.root[1]) * L.side * G * round; z = lerp(z, z + (dx * n + dz * c - gz) * G, round);
      }
      else if (Math.abs(this.turn) > 0.02) { const u = q < duty ? 1 - (2 * q) / duty : (2 * (q - duty)) / (1 - duty) - 1; L.out += this.turn * G * (1 - run) * (f ? 0.42 : -0.34) * L.side * u; }
      if (s.pose === 'scratch' && f) { const k = Math.sin(t * 15 + (L.side > 0 ? 0 : Math.PI)); y += k * 0.06; z -= 0.01 * k; }
      if (s.pose === 'fall' || s.pose === 'rise') y += Math.sin(t * 6 + i * 2) * 0.008;
      if (s.pose === 'float') { const k = f ? this.paddle || 0 : 0, w = t * 3.1 + (L.side > 0 ? 0 : Math.PI), u = LIMP[i]; y += u[0] + Math.sin(t * (0.62 + i * 0.09) + i * 1.9) * 0.012 + (Math.max(0, Math.sin(w)) * 0.05 + 0.01) * k; z += u[1] + Math.sin(t * (0.5 + i * 0.08) + i * 2.6) * 0.016 + (Math.cos(w) * 0.055 + 0.03) * k; pitch += Math.sin(t * 0.7 + i * 1.3) * 0.18 - (0.3 + Math.cos(w) * 0.4) * k; L.out = u[2] + Math.sin(t * 0.44 + i * 2.2) * 0.06; }
      if (s.pose === 'roll') { const w = t * (3.1 + i * 0.37) + i * 1.7, k = 0.35 + 0.65 * Math.min(1, Math.abs(this.rock || 0)); y += Math.sin(w) * 0.022 * k; z += Math.cos(w * 0.8) * 0.026 * k; pitch += Math.sin(w + 0.9) * 0.25 * k; L.out = f ? 0.1 : 0.34 + Math.sin(w * 0.6) * 0.06; const e = this.fold || 0, q = POSES.loaf; y = lerp(y, by - q[0] + q[o] + 0.012, e); z = lerp(z, q[o + 1], e); pitch = lerp(pitch, q[o + 2], e); L.out *= 1 - e; }
      if (f && L.side === this.swatSide && this.swat > 0) {
        const u = 1 - this.swat, k = Math.sin(Math.min(1, u * 1.25) * Math.PI);
        y = lerp(y, this.press ?? 0.27 - u * 0.12, k); z = lerp(z, this.palm ?? 0.36, k); pitch = lerp(pitch, this.palm ? 0 : -1.5, k); L.out = this.palm ? -this.cross * k : -Math.sin(u * TAU) * 0.55 * k;
      }
      L.y = y; L.z = z; L.pitch = pitch; L.solve(b, f ? pc : phh);
    });

    // Head: look target, with a soft idle drift
    this.look.yaw = damp(this.look.yaw, clamp(this.lookT.yaw + (s.pose === 'drink' || s.pose === 'sip' ? 0.1 : 1) * calm * Math.sin(t * 0.37) * Math.sin(t * 0.83) * 0.5, -1.1, 1.1), 6, dt);
    this.look.pitch = damp(this.look.pitch, clamp(this.lookT.pitch, -0.7, 0.6), 6, dt);
    const awake = 1 - this.curl; this.neckX = na; { /* lying down she draws her head in to her shoulders */ const o = (this.headAt ||= b.head.position.clone()); b.head.position.copy(o).multiplyScalar(1 - CURL.short * this.tuck - CURL.nod * this.curl); }
    b.neck.rotation.set(na + this.look.pitch * 0.4 * awake, this.look.yaw * 0.45 * awake + this.turn * 0.24 - way * this.curl * CURL.neck, 0);
    b.head.rotation.set(hd + this.look.pitch * 0.6 * awake, this.look.yaw * 0.55 * awake + this.turn * 0.22 - way * this.curl * CURL.head, this.look.yaw * -0.12 + way * this.curl * CURL.roll);

    // Her cheek against the leg: she reaches for it, and then her head turns away from it as she goes on
    if (rq) { const h = rq.head * rk * rq.side; b.neck.rotation.y += h * 0.34; b.head.rotation.y += h * 0.20; b.head.rotation.z -= h * 0.42; b.neck.rotation.x += rq.head * rk * 0.12; b.chest.rotation.y -= rq.side * rq.arch * rk * 0.10; b.hips.rotation.y += rq.side * rq.arch * rk * 0.10; }

    // Rolling on her back she looks to the side she is rolling to. `rock`: -1 to 1
    this.over = damp(this.over || 0, s.pose === 'roll' ? 1 : 0, 7, dt); if (this.over > 0.01) { const r = clamp(this.rock || 0, -1, 1) * this.over; b.neck.rotation.y += r * 0.30; b.head.rotation.y += r * 0.42; b.head.rotation.z += r * 0.30; }

    // Tail: base angle plus a travelling wave
    const sway = lerp(0.12, 0.05, run) + (s.pose === 'stalk' ? 0.05 : 0);
    for (let i = 0; i < TAIL_N; i++) {
      const lag = t * lerp(1.7, 6, run) - i * 0.55;
      const tip = i / (TAIL_N - 1), down = s.pose === 'sit' ? 0.12 : 0;
      b['tail' + i].rotation.set((i === 0 ? ta - ba - ha : tc * (s.pose === 'stand' || s.pose === 'walk' ? (i > 4 ? -1.5 : 1.35) : 1) + down) + Math.sin(lag * 1.3) * 0.03,
        Math.sin(lag) * sway * (0.5 + tip) - this.turn * 0.12 + (s.pose === 'sit' ? 0.3 : 0) + way * (this.curl * CURL.tail + this.tuck * CURL.rest), 0);
    }
    // Straight up, with a hook at its end and a small tremble, and round the leg as she goes past
    if (rq) for (let i = 0; i < TAIL_N; i++) { const r = b['tail' + i].rotation, u = i / (TAIL_N - 1); r.x = lerp(r.x, [1.34 - ba - ha, 0.10, 0.05, 0.02, 0.16, 0.42, 0.50][i] + Math.sin(t * 34 - i) * 0.012 * u, rk); r.y = lerp(r.y, Math.sin(t * 1.3 - i * 0.5) * 0.06 - rq.side * rq.tail * [0.30, 0.16, 0.14, 0.12, 0.12, 0.14, 0.16][i], rk); }
    // Without weight it winds slowly, in a long S
    this.limp = damp(this.limp || 0, s.pose === 'float' ? 1 : 0, 2, dt); if (this.limp > 0.01) for (let i = 0; i < TAIL_N; i++) { const r = b['tail' + i].rotation, u = (i / (TAIL_N - 1)) * 5.6; r.x += this.limp * 0.3 * Math.sin(t * 0.5 - u + 0.6); r.y += this.limp * 0.22 * Math.sin(t * 0.37 - u * 0.8 + 2); }
    // Sitting or lying with her paws tucked in, she rests her tail on the ground: it comes down behind her and then lies there, and does not go through the floor
    const still = s.grounded && (s.pose === 'sit' || s.pose === 'loaf'); this.lies = damp(this.lies || 0, still ? 1 : 0, 6, dt); if (this.lies > 0.01) {
      const h = b.hips.rotation, dy = TAIL0[1] - HIPS[1], dz = TAIL0[2] - HIPS[2], G0 = 0.021; let y = phh.y + dy * Math.cos(phh.a) - dz * Math.sin(phh.a), yaw = h.y, pitch = ta; QA.setFromEuler(EU.set(ba + h.x, 0, 0)).multiply(QB.setFromEuler(EU.set(0, h.y, 0)));
      for (let i = 0; i < TAIL_N; i++) {
        const o = b['tail' + i], g = G0 + (i === TAIL_N - 1 ? 0.012 + 0.01 * Math.sin(t * 1.7) : 0), flat = Math.asin(clamp((g - y) / TAIL_L, -0.7, 0.7)); yaw += o.rotation.y; pitch = i ? pitch + tc : ta; if (s.pose === 'sit' || pitch < flat) pitch = flat;
        y += Math.sin(pitch) * TAIL_L; QB.setFromEuler(EU.set(pitch, yaw, 0, 'YXZ')); QC.copy(QA).invert().multiply(QB); QA.copy(QB); o.quaternion.slerp(QC, this.lies);
      }
    }

    // Eyes and ears
    this.blink -= dt; if (this.blink < -0.13) this.blink = 1.5 + Math.random() * 4;
    this.eyesClosed = damp(this.eyesClosed, s.pose === 'sleep' ? 1 : s.happy ? 0.72 : 0, 5, dt);
    const open = Math.max(0.05, Math.min(1 - this.eyesClosed, this.blink < 0 ? Math.abs(this.blink + 0.065) / 0.065 : 1));
    if (this.lids) { this.joy.value = damp(this.joy.value, s.happy ? 1 : 0, 6, dt); this.lids.value = open < 0.06 ? 0 : open * (1 - smooth(0.35, 0.95, this.joy.value)); } else this.eyes.forEach((e) => e.scale.set(1, open, lerp(0.8, 1, open)));
    const back = (s.pose === 'stalk' ? 0.35 : 0) + run * 0.35;
    this.ears.forEach((e, i) => { const sg = i ? 1 : -1; e.rotation.set(-0.12 - back * 0.8, sg * (0.4 + back * 0.6 + Math.max(0, Math.sin(t * 0.9 + i * 2.1) - 0.93) * 6), -sg * (0.3 + back * 0.4)); });

    this.tilt.rotation.x = damp(this.tilt.rotation.x, s.slope || 0, 10, dt);
    this.tilt.rotation.z = damp(this.tilt.rotation.z, s.lean || 0, 8, dt);
    if (this.cold > 0) { this.tilt.position.x = Math.sin(t * 74) * 0.0045 * this.cold; this.tilt.rotation.z += Math.sin(t * 61) * 0.012 * this.cold; }
    for (const k in this.worn) this.worn[k].move?.(dt, this, s);
  }
}
