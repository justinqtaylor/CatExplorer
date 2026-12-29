import * as THREE from 'three';
import { shared } from '../world/materials.js';
import { clamp, damp, lerp, smooth } from '../core/util.js';
import { BARE, birdShade, both, DOWN, EDGE, FLESH, FLUFF, HAIR, hex, LACE, mix, Mold, n, plumage, SMALL, SPOT, STRIPE, wing } from './plume.js';

// Hens and a rooster after the ones that walk about on Salt Cay: slim, long-legged, half wild. Every feather that can be seen from one meter is a real one; from farther off a light body takes over.
// The bones body, neck, l and r are the ones that levels turn. What follows from them (knees, flat toes, a level head, the reach down to the ground, blinking) is worked out just before drawing.

const cache = {}, once = (k, f) => (cache[k] ||= f()), dir = (x, y, z) => new THREE.Vector3(x, y, z).normalize().toArray();
const W = hex(0xf0ede5), K = hex(0x14110f), RED = hex(0xb51f1a), CORN = hex(0x8d6d3a);

/** The coats. Each part of the body: [color, second color, marking]. */
const COATS = [
  { // golden brown, black drops on the breast
    bib: true, breast: [hex(0xa47d5a), hex(0x17110e), SPOT], hackle: [hex(0xa86a3c), hex(0x1a120e), STRIPE], back: [hex(0x1d1613), hex(0xa5713d), LACE], wing: [hex(0x86552f), hex(0x1a1310), SPOT], quill: [hex(0x2c1f17), hex(0x6b4427)], tail: [hex(0x15110f), hex(0x1e1713)], thigh: [hex(0x2a1f19), hex(0x5a4029), EDGE], fluff: [hex(0x3a2b21), hex(0x6a5038)],
    crown: hex(0x6b4526), under: hex(0x2c1f17), leg: hex(0xa88f7c), seam: hex(0x5b463a), claw: hex(0xb48f45), face: hex(0xa65a4c), ear: hex(0xcf9a8c), bill: [hex(0x3a322d), hex(0x1b1715)], iris: [0.30, 0.10, 0.015],
  },
  { // white with a streaked collar and a black tail
    breast: [W, hex(0xd8d3c6), EDGE], hackle: [hex(0xf0ece2), hex(0x35302c), STRIPE], back: [W, hex(0xd2ccbf), EDGE], wing: [W, hex(0xcdc7ba), EDGE], quill: [hex(0xe9e5da), hex(0x8f8980)], tail: [hex(0x191614), hex(0x2b2622)], thigh: [W, hex(0xd8d3c6), EDGE], fluff: [hex(0xdcd7cb), hex(0xf4f1ea)],
    crown: hex(0xe9e4d8), under: hex(0xc9c3b6), leg: hex(0xcf9f86), seam: hex(0x96685a), claw: hex(0xd9c1a4), face: hex(0xb8433a), ear: hex(0xd0665c), bill: [hex(0xc3ab8c), hex(0xd9cbb2)], iris: [0.42, 0.13, 0.02],
  },
  { // black, the collar and breast finely edged in white
    breast: [hex(0x171514), hex(0x67625a), LACE], hackle: [hex(0x151313), hex(0x8a857b), LACE], back: [hex(0x151314), hex(0x2f2b29), EDGE], wing: [hex(0x161415), hex(0x35302d), EDGE], quill: [hex(0x141213), hex(0x211e1d)], tail: [hex(0x121112), hex(0x1b1a1c)], thigh: [hex(0x171514), hex(0x2c2826), EDGE], fluff: [hex(0x1b1817), hex(0x3a3532)],
    crown: hex(0x181514), under: hex(0x151313), leg: hex(0x46413c), seam: hex(0x1d1a18), claw: hex(0x8a7a62), face: hex(0x7c221e), ear: hex(0x9a4a42), bill: [hex(0x2b2724), hex(0x151312)], iris: [0.26, 0.085, 0.015],
  },
  { // buff, the neck golden, the tail black: she walks up and down the green stair of Pirates Hideaway with her chicks
    breast: [hex(0xdcb98a), hex(0xc39a66), EDGE], hackle: [hex(0xd89c50), hex(0xb87a38), STRIPE], back: [hex(0xd9b27c), hex(0xb98c58), EDGE], wing: [hex(0xdab588), hex(0xb48a5c), EDGE], quill: [hex(0xcba676), hex(0x6e5036)], tail: [hex(0x12100f), hex(0x1f1b19)], thigh: [hex(0xdfc39a), hex(0xc7a274), EDGE], fluff: [hex(0xd2b184), hex(0xeedcb8)],
    crown: hex(0xd59a50), under: hex(0xa98458), leg: hex(0xc99a5e), seam: hex(0x7d5a34), claw: hex(0xcdb088), face: hex(0xc0392d), ear: hex(0xd28a78), bill: [hex(0xc9a878), hex(0xe0cba4)], iris: [0.42, 0.13, 0.02],
  },
];

const HEN = {
  scale: 1.15, sink: 0.044, body: [0, 0.2, 0], hip: [0.036, 0.178, -0.012], hock: [0.034, 0.086, -0.032], foot: [0.034, 0.009, 0.002], ctrl: [0.035, 0.14, 0], neck: [0, 0.262, 0.080], throat: [0, 0.322, 0.106], head: [0, 0.364, 0.113], tail: [0, 0.264, -0.112], wing: [0.052, 0.262, 0.045],
  // From tail to bill: x, y, z, half width, half height above and below, size of the feathers
  line: [[0, 0.268, -0.152, 0.010, 0.010, 0.010, 0.020], [0, 0.256, -0.122, 0.032, 0.026, 0.030, 0.024], [0, 0.241, -0.084, 0.050, 0.038, 0.048, 0.028], [0, 0.229, -0.040, 0.0635, 0.048, 0.063, 0.031], [0, 0.226, 0.005, 0.0690, 0.054, 0.071, 0.032], [0, 0.233, 0.046, 0.0640, 0.054, 0.072, 0.030], [0, 0.253, 0.077, 0.0510, 0.046, 0.060, 0.026], [0, 0.282, 0.094, 0.0350, 0.033, 0.040, 0.024], [0, 0.313, 0.103, 0.0250, 0.024, 0.028, 0.021], [0, 0.342, 0.108, 0.0195, 0.0190, 0.0220, 0.017], [0, 0.365, 0.113, 0.0175, 0.0175, 0.0190, 0.013], [0, 0.3785, 0.124, 0.0165, 0.0165, 0.0180, 0.010], [0, 0.3795, 0.138, 0.0142, 0.0135, 0.0155, 0.007], [0, 0.3765, 0.149, 0.0088, 0.0090, 0.0100, 0.006], [0, 0.3745, 0.155, 0.0050, 0.0055, 0.0060, 0.006]],
  bend: [0.36, 0.50, 0.58, 0.66, 0.70, 0.78], eye: [0.0134, 0.3835, 0.1345, 0.0044], face: [0.3790, 0.1370, 0.0135, 0.0150], comb: { n: 6, h: 0.0145, thick: 0.0024, a: [0.3825, 0.1530], b: [0.3965, 0.1170], lean: 0.16 }, wattle: [0.0070, 0.3715, 0.1420, 0.0135, 0.0058], ear: [0.0150, 0.3735, 0.1235, 0.0045],
  bill: [[0.3770, 0.1480, 0.0066], [0.3768, 0.1550, 0.0054], [0.3745, 0.1625, 0.0034], [0.3700, 0.1675, 0.0006]], toe: 0.046, shank: 0.0050, plume: 0.125, fan: [7, 0.52, 0.037],
};
const FOWLBONES = (S) => { const list = [['trunk', null, S.body], ['neck', 'trunk', S.neck], ['throat', 'neck', S.throat], ['head', 'throat', S.head], ['lid', 'head', [0, S.eye[1], S.eye[2]]], ['jaw', 'head', [0, S.bill[0][0] - 0.002, S.bill[0][1] - 0.012]], ['tail', 'trunk', S.tail]]; both((s, k) => list.push(['w' + k, 'trunk', [s * S.wing[0], S.wing[1], S.wing[2]]], ['thigh' + k, 'trunk', [s * S.hip[0], S.hip[1], S.hip[2]]], ['shank' + k, 'thigh' + k, [s * S.hock[0], S.hock[1], S.hock[2]]], ['foot' + k, 'shank' + k, [s * S.foot[0], S.foot[1], S.foot[2]]])); const O = S.open; if (O) both((s, k) => list.push(['arm' + k, 'trunk', [s * O.at[0], O.at[1], O.at[2]]], ['fore' + k, 'arm' + k, [s * (O.at[0] + O.elbow), O.at[1], O.at[2] + O.lead(O.elbow)]], ['hand' + k, 'fore' + k, [s * (O.at[0] + O.wrist), O.at[1], O.at[2] + O.lead(O.wrist)]])); return list; };

function build(S, C, far) {
  const M = new Mold(FOWLBONES(S).map((b) => b[0]), far), B = S.bend, H = ['head', 1], hang = (t) => (t < B[1] ? ['trunk', 1 - smooth(B[0], B[1], t), 'neck', smooth(B[0], B[1], t)] : t < B[3] ? ['neck', 1 - smooth(B[2], B[3], t), 'throat', smooth(B[2], B[3], t)] : ['throat', 1 - smooth(B[4], B[5], t), 'head', smooth(B[4], B[5], t)]);
  const [fy, fz, fh, fl] = S.face, bare = (y, z, v = 0) => 1 - Math.hypot((y - fy - (z - fz) * 0.10) / fh, (z - fz) / fl) + (v - 0.5) * 0.22, bird = B[5] - 0.02;
  // Skin, dark between the feathers; the naked face
  const thin = (L, by, end = L.length) => (far ? L : L.map((r, i) => (i < end ? [r[0], r[1], r[2], ...[3, 4, 5].map((k) => Math.max(0.001, r[k] - Math.min(by, r[k] * 0.18))), r[6]] : r)));
  M.loft(thin(S.line, 0.0045, S.line.length - 4), far ? 24 : 26, far ? 6 : 5, (t, up, x, y, z) => {
    const v = n(x * 320 + 7, z * 320 + y * 200); if (t > bird - 0.04) { const b = bare(y, z, v); if (b > 0) return [mix(C.face, RED, smooth(0.3, 0.9, v) * 0.35), C.face, FLESH]; return [mix(C.under, C.crown, 0.5 + 0.4 * v), C.under, FLESH]; }
    if (!far) return [C.under, mix(C.under, C.fluff[1], 0.3), DOWN]; const q = t > B[1] ? (up > -0.25 ? C.hackle : C.breast) : up > 0.35 ? C.back : up < -0.8 && t < 0.3 ? [...C.fluff, FLUFF] : C.breast, d = q[2] === SPOT || q[2] === STRIPE ? 0.42 * smooth(0.45, 0.6, v) + 0.16 : 0.12; return [mix(q[0], q[1], d), q[1], SMALL];
  }, hang);
  if (!far) M.coat(S.line, (t, up, x, y, z, side) => {
    if (t > 0.985) return null; if (t > bird - 0.02) { if (bare(y, z) > -0.25 || z > fz + fl * 0.72) return null; return { l: 0.011, w: 0.0062, c: C.crown, r: mix(C.crown, C.hackle[1], 0.7), pat: EDGE, lift: 0.0012 }; }
    if (t > B[1] - 0.02) { const f = smooth(B[1] - 0.02, bird, t), front = smooth(-0.1, -0.55, up); if (front > 0.5) return C.bib && f > 0.30 + 0.35 * n(x * 90, y * 90) ? { l: lerp(0.030, 0.018, f), w: lerp(0.020, 0.014, f), c: mix(C.breast[1], C.crown, 0.35), r: C.breast[0], pat: LACE, lift: 0.0025 } : { l: lerp(0.030, 0.018, f), w: lerp(0.020, 0.014, f), c: mix(C.breast[0], C.hackle[0], f * 0.7), r: C.breast[1], pat: C.breast[2], lift: 0.003 }; return { l: lerp(0.066, 0.024, f ** 0.8), w: lerp(0.0150, 0.0110, f), c: mix(C.hackle[0], C.crown, smooth(0.5, 1, f) * 0.6), r: mix(C.hackle[1], C.hackle[0], smooth(0.35, 0.9, f) * 0.75), pat: C.hackle[2], lift: lerp(0.006, 0.0015, f) }; }
    if (up < -0.62 && t < 0.30) return { l: 0.036, w: 0.026, c: mix(C.fluff[0], C.fluff[1], n(x * 90, z * 90)), r: C.fluff[1], pat: FLUFF, lift: 0.006, hang: 0.25 }; if (S.saddle && t < 0.26 && up > -0.25) return { l: lerp(0.052, 0.088, smooth(0.26, 0.08, t)), w: 0.0165, c: mix(S.saddle[0], C.back[0], smooth(0.14, 0.26, t) * 0.8), r: S.saddle[1], pat: STRIPE, lift: 0.007, hang: 0.16 * smooth(0.5, 0.0, up) }; if (up > 0.30) { const r = smooth(0.18, 0.05, t); return { l: lerp(0.034, 0.045, r), w: lerp(0.021, 0.017, r), c: mix(C.back[0], C.tail[0], r * 0.8), r: C.back[1], pat: C.back[2], lift: 0.004 }; }
    return { l: 0.034, w: 0.0235, c: mix(C.breast[0], C.under, smooth(-0.35, -0.9, up) * 0.45), r: C.breast[1], pat: C.breast[2], lift: 0.0045 };
  }, hang, { step: 0.52, gap: 0.66 });
  // Bill, comb, wattles, eyes
  const P = S.bill, up1 = P.map(([y, z, r], i) => [0, y + r * 0.35, z, r * 0.88, r, r * 0.55, 0.001]), low = P.slice(0, 3).map(([y, z, r]) => [0, y - r * 0.42, z - 0.002, r * 0.66, r * 0.35, r * 0.5, 0.001]); low.push([0, P[2][0] - 0.0012, P[2][1] + 0.001, 0.0004, 0.0004, 0.0004, 0.001]); const horn = (t) => [mix(C.bill[1], C.bill[0], smooth(0.2, 1, t)), K, BARE]; M.loft(up1, 12, 4, (t) => horn(1 - t * 0.6), () => H); M.loft(low, 10, 3, (t) => horn(0.9 - t * 0.6), () => ['jaw', 1]);
  crest(M, S.comb, H); const [wx, wy, wz, wl, wr] = S.wattle, lobe = (c, d = 1) => (t, u, x, y, z) => [c.map((v) => v * (0.82 + 0.3 * n(y * 700, z * 700)) * d), RED, FLESH];
  both((s) => {
    M.loft([[0, 0, 0.05], [0.10, -0.10, 0.62], [0.35, -0.38, 0.92], [0.45, -0.72, 1], [0.35, -0.94, 0.62], [0.28, -1.0, 0.04]].map(([o, y, r]) => [s * (wx + o * 0.004), wy + y * wl, wz + 0.002 + r * 0.001, wr * r, wr * r * 0.36, wr * r * 0.36, 0.001]).map((q) => [q[0], q[1], q[2], q[3] * 0.42, q[4] * 2.5, q[5] * 2.5, q[6]]), 9, 3, lobe(RED), () => H);
    const [ex, ey, ez, er] = S.ear; M.loft([[-0.0, 1.0, 0.05], [0, 0.6, 0.75], [0, 0, 1], [0, -0.7, 0.75], [0, -1.15, 0.05]].map(([o, y, r]) => [s * ex, ey + y * er * 1.2, ez, er * r * 0.42, er * r * 0.9, er * r * 0.9, 0.001]), 8, 2, lobe(C.ear), () => H);
  });
  const [ex, ey, ez, er] = S.eye; M.eye([ex, ey, ez], er, C.iris, H); M.ring([ex + er * 0.42, ey, ez + er * 0.12], er * 0.98, er * 0.21, C.face.map((v) => v * 0.75), H); M.lid([ex, ey, ez], er * 1.05, mix(C.face, hex(0xb58a78), 0.4), ['lid', 1]);
  both((s, k) => {
    // Folded wing: small feathers over it, the long ones lying along the lower edge
    const F = ['w' + k, 1], [ax, ay, az] = S.wing, L = S.wingspan || 1, line = [[-0.024, -0.052, -0.176, 0.002, 0.004, 0.004, 0.028], [-0.016, -0.043, -0.140, 0.0075, 0.017, 0.018, 0.028], [-0.002, -0.034, -0.090, 0.0125, 0.029, 0.030, 0.027], [0.008, -0.025, -0.040, 0.0150, 0.036, 0.037, 0.024], [0.009, -0.016, 0.002, 0.0135, 0.034, 0.035, 0.021], [0.003, -0.008, 0.028, 0.0085, 0.022, 0.023, 0.019], [-0.006, -0.004, 0.042, 0.002, 0.004, 0.004, 0.019]].map(([x, y, z, ...r]) => [s * (ax + x), ay + y * L, az + z * L, r[0], r[1] * L, r[2] * L, r[3]]);
    M.loft(thin(line, 0.003), 12, 3, (t, up, x, y, z) => { const v = n(z * 160, y * 160); return far ? [mix(C.wing[0], C.wing[1], C.wing[2] === SPOT ? 0.25 + 0.5 * v : 0.12), C.wing[1], SMALL] : [C.under, C.quill[1], DOWN]; }, () => F);
    if (!far) M.coat(line, (t, up, x, y, z, side) => (side * s < -0.25 ? null : { l: lerp(0.040, 0.024, t), w: lerp(0.026, 0.018, t), ...(C.bib && n(x * 170 + 3, z * 170) > 0.50 ? { c: C.back[0], r: C.back[1], pat: LACE } : { c: C.shoulder && t > 0.55 ? C.shoulder : C.bar && t > 0.28 && t < 0.52 ? C.bar : C.wing[0], r: C.wing[1], pat: C.wing[2] }), lift: 0.0035 }), () => F, { seed: s + 4, step: 0.55, gap: 0.72 });
    for (let i = 0; i < (far ? 3 : 8); i++) { const q = i / (far ? 2 : 7), c = mix(C.quill[0], C.quill[1], 0.15 + 0.35 * n(i, 3)); M.feather([s * (ax + 0.020 - q * 0.006), ay - (0.062 - q * 0.026) * L, az - (0.030 + q * 0.012) * L], dir(-s * (0.17 + q * 0.03), 0.20 - q * 0.10, -1), dir(s * 0.34, 1, 0), (0.128 + q * 0.012) * L, far ? 0.034 : 0.024, c, mix(c, C.quill[1], 0.5), C.quill[1], F, { flip: -s, up: 0.0012 }); }
    for (let i = 0; i < (far ? 1 : 4); i++) M.feather([s * (ax + 0.010 - i * 0.002), ay - (0.058 - i * 0.004) * L, az - 0.095 * L], dir(-s * (0.20 + i * 0.02), 0.13 + i * 0.03, -1), dir(s * 0.5, 1, 0), (0.092 - i * 0.008) * L, 0.016, C.quill[0], C.quill[0], C.quill[1], F, { flip: -s, up: 0.001 });
    // Thigh, shin, toes
    const [hx, hy, hz] = S.hip, [kx, ky, kz] = S.hock, [tx, ty, tz] = S.foot, T = ['thigh' + k, 1], at = (f, r) => [s * lerp(kx, hx, f), lerp(ky, hy, f), lerp(kz, hz, f) + Math.sin(f * Math.PI) * 0.004, r, r * 1.15, r * 1.15, lerp(0.016, 0.027, f)], G = S.thick || 1, leg = [at(0.02, 0.0062), at(0.16, 0.0088), at(0.38, 0.0150 * G), at(0.66, 0.0245 * G), at(0.95, 0.0310 * G), at(1.2, 0.0260 * G)];
    M.loft(thin(leg, 0.0025), 11, 3, () => (far ? [mix(C.thigh[0], C.thigh[1], 0.3), C.thigh[1], SMALL] : [C.under, C.thigh[1], DOWN]), () => T); if (!far) M.coat(leg, (t) => ({ l: lerp(0.016, 0.034, t), w: lerp(0.0085, 0.022, t), c: C.thigh[0], r: C.thigh[1], pat: t < 0.35 ? FLUFF : C.thigh[2], lift: 0.003 }), () => T, { seed: s + 9, step: 0.6, gap: 0.75 });
    const Q = ['shank' + k, 1], r = S.shank, x = s * tx; M.shin([[s * kx, ky + 0.010, kz - 0.001, r * 0.9], [s * kx, ky, kz, r * 1.22], [s * lerp(kx, tx, 0.14), lerp(ky, ty, 0.14), lerp(kz, tz, 0.12), r * 1.05], [s * lerp(kx, tx, 0.45), lerp(ky, ty, 0.45), lerp(kz, tz, 0.44), r * 0.92], [s * lerp(kx, tx, 0.78), lerp(ky, ty, 0.78), lerp(kz, tz, 0.80), r * 0.98], [x, ty, tz, r * 1.2]], [0, 0.2, 1], 0.0052, C.leg, C.seam, Q);
    const Z = ['foot' + k, 1], toe = (a, l, r0, lift = 0) => { const d = [Math.sin(a) * s, Math.cos(a)], p = (f, y, q) => [x + d[0] * l * f, y, tz + d[1] * l * f, q]; M.shin([p(0.0, ty, r0 * 1.15), p(0.18, r0 * 1.35 + lift, r0 * 1.05), p(0.42, r0 * 1.02 + lift * 0.6, r0 * 0.92), p(0.66, r0 * 1.0, r0 * 0.88), p(0.9, r0 * 0.86, r0 * 0.70), p(1.0, r0 * 0.85, r0 * 0.34)], [0, 1, 0.01], 0.0040, C.leg, C.seam, Z, 7); M.stick([p(0.94, r0 * 0.95, r0 * 0.46), p(1.08, r0 * 0.98, r0 * 0.36), p(1.20, r0 * 0.52, r0 * 0.20), p(1.27, 0.0003, r0 * 0.05)], C.claw, Z, far ? 3 : 5); };
    toe(-0.50, S.toe * 0.82, r * 0.80); toe(0.02, S.toe, r * 0.84); toe(0.62, S.toe * 0.84, r * 0.78); toe(2.75, S.toe * 0.42, r * 0.66, 0.002);
    if (S.spur) M.stick([[s * (kx - 0.002), lerp(ky, ty, 0.62), lerp(kz, tz, 0.62), r * 0.5], [s * (kx - 0.005), lerp(ky, ty, 0.60), lerp(kz, tz, 0.62) - 0.011, r * 0.36], [s * (kx - 0.007), lerp(ky, ty, 0.54), lerp(kz, tz, 0.62) - 0.020, r * 0.06]], CORN, Q);
  });
  if (S.open) wing(M, { lean: 0, wing: S.open }); S.rear(M, S, C, far); return M.geo();
}
/** A single comb: one row of points on a thin fleshy blade that follows the crown. */
function crest(M, { n: N, h, thick, a, b, lean }, w) {
  const X = M.far ? N * 2 : N * 6, at = [], cy = (a[0] + b[0]) / 2 + 0.006, cz = (a[1] + b[1]) / 2; for (let i = 0; i <= X; i++) {
    const t = i / X, saw = 1 - Math.abs(((t * N) % 1) * 2 - 1), env = Math.sin(Math.PI * (0.10 + 0.80 * t)) ** 0.7 * (t > 0.86 ? 1 - (t - 0.86) * 2.5 : 1), y = lerp(a[0], b[0], t) + Math.sin(t * Math.PI) * 0.006, z = lerp(a[1], b[1], t), tall = h * env * (0.68 + 0.32 * saw), d = [lerp(0.92, 0.80, t), lerp(0.40, -0.60, t)];
    for (const s of [1, -1]) at.push([0, 0.45, 0.8, 1].map((e) => { const q = thick * (1 - e * e * 0.92) * (0.75 + 0.25 * saw), bow = lean * h * e * e, r = RED.map((v) => v * (0.72 + 0.5 * n(i * 0.7, e * 5)) * (e < 0.1 ? 0.7 : 1)); return M.v(s * q + bow, y - 0.003 + d[0] * (tall + 0.003) * e, z + d[1] * tall * e, r, RED, [FLESH, z * 1000, y * 1000 + e * 9, 0], w); }));
  }
  for (let i = 0; i < X; i++) for (const s of [0, 1]) for (let j = 0; j < 3; j++) { const p = at[i * 2 + s], q = at[i * 2 + 2 + s]; s ? M.ix.push(p[j], p[j + 1], q[j], q[j], p[j + 1], q[j + 1]) : M.ix.push(p[j], q[j], p[j + 1], q[j], q[j + 1], p[j + 1]); }
}
/** A hen's tail: two rows of feathers that stand like a roof, and the small ones over their roots. */
HEN.rear = (M, S, C, far) => {
  const T = ['tail', 1], [, y, z] = S.tail, [m, rise, wide] = S.fan, line = [[0, y + 0.052, z - 0.088, 0.004, 0.006, 0.006, 0.024], [0, y + 0.034, z - 0.058, 0.0125, 0.022, 0.020, 0.026], [0, y + 0.010, z - 0.020, 0.0235, 0.027, 0.026, 0.028], [0, y - 0.018, z + 0.026, 0.0300, 0.022, 0.030, 0.028]]; M.loft(line, 12, 3, () => [mix(C.tail[0], C.back[0], 0.4), C.tail[1], far ? SMALL : DOWN], () => T);
  both((s) => { for (let i = 0; i < (far ? 4 : m); i++) { const q = i / ((far ? 4 : m) - 1); M.feather([s * (0.003 + q * 0.013), y + 0.020 - q * 0.026, z - 0.020], dir(s * (0.02 + q * 0.19), rise - q * 0.33, -1), dir(s * (0.42 + q * 0.12), 1, rise * 0.8), S.plume * (1 - q * 0.22) * (0.96 + 0.08 * n(i, 8)), wide * (far ? 1.6 : 1), C.tail[0], mix(C.tail[0], C.tail[1], 0.6), C.tail[1], T, { flip: -s, up: 0.0014 }); } });
  if (!far) M.coat(line, (t, up) => ({ l: lerp(0.050, 0.036, t), w: 0.021, c: mix(C.tail[0], C.back[0], smooth(0.3, 0.9, t)), r: mix(C.tail[1], C.back[1], smooth(0.25, 0.7, t)), pat: t > 0.4 ? C.back[2] : EDGE, lift: 0.004 }), () => T, { seed: 21, step: 0.5, gap: 0.7 });
};

/** Bones, two bodies, and what follows from the way the bones are turned. */
class Fowl {
  constructor(S, name, coat, scale) {
    const { body, ctrl } = S, list = [], b = {}, group = (this.group = new THREE.Group()), F = FOWLBONES(S), B = (this.bones = { body: new THREE.Object3D(), neck: null, l: new THREE.Object3D(), r: new THREE.Object3D() }); this.S = S; this.b = b; B.body.position.set(...body); group.add(B.body); both((s, k) => { const q = s > 0 ? B.l : B.r; q.position.set(s * ctrl[0], ctrl[1] - body[1], ctrl[2] - body[2]); B.body.add(q); });
    for (const [q, up, at] of F) { const o = (b[q] = new THREE.Bone()), p = up ? F.find((k) => k[0] === up)[2] : body; o.position.set(at[0] - p[0], at[1] - p[1], at[2] - p[2]); (up ? b[up] : B.body).add(o); list.push(o); } B.neck = b.neck; this.neck0 = b.neck.position.clone(); this.last = { l: 0, r: 0, t: 0 }; this.up = { l: 0, r: 0 }; this.air = 0; this.blink = Math.random() * 5; this.off = Math.random() * 60; this.look = 0;
    group.updateMatrixWorld(true); const skeleton = new THREE.Skeleton(list), I = new THREE.Matrix4(), skin = (far) => { const m = new THREE.SkinnedMesh(once(name + (far ? 'far' : ''), () => build(S, coat, far)), plumage()); m.bind(skeleton, I); m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.25, -0.02), 0.42); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = birdShade(); group.add(m); return m; }; this.far = skin(true); this.make = () => skin(false); this.near = shared.low ? null : skin(false); group.scale.setScalar(scale);
    const A = S.hip, H = S.hock, Z = S.foot; this.l1 = Math.hypot(A[1] - H[1], A[2] - H[2]); this.l2 = Math.hypot(H[1] - Z[1], H[2] - Z[2]); this.a1 = Math.atan2(H[2] - A[2], H[1] - A[1]); this.a2 = Math.atan2(Z[2] - H[2], Z[1] - H[1]); const me = this, plain = THREE.Object3D.prototype.updateMatrixWorld; group.updateMatrixWorld = function (f) { me.#settle(); plain.call(this, f); };
  }
  #settle() {
    const { S, b, bones: B, group: g } = this, t = shared.uTime.value + this.off, dt = clamp(t - this.last.t, 0, 0.1), th0 = B.body.rotation.x, jab = clamp((th0 + b.neck.rotation.x - 0.25) / 1.1), all = th0 + jab * 0.3, more = (all > 0 ? 0.70 * (1 - Math.exp(-all / 0.5)) : all) - th0; this.last.t = t;
    if (dt) { const p = g.position, c = shared.uCat.value, d = Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z), close = !shared.low && d < (this.near?.visible ? 7 : 6.2); if (close && !this.near) this.near = this.make(); if (this.near) this.near.visible = close; this.far.visible = !close; this.blink -= dt; if (this.blink < -0.11) this.blink = 1.2 + Math.random() * 5; }
    // The trunk tips over with the bill, the neck stretches down, and the head looks along the ground instead of into her own breast
    b.trunk.rotation.x = more; b.trunk.position.y = -jab * S.sink; b.throat.rotation.x = jab * 0.80; b.head.rotation.x = -clamp(th0 + b.neck.rotation.x, -0.4, 0.4) * 0.55 * (1 - jab) - jab * 0.95 + (this.nod || 0); b.lid.scale.set(this.blink < 0 ? 1 : 0.72, 1, 1); b.neck.position.z = this.neck0.z + (1 - jab) * b.neck.rotation.x * 0.05 + jab * 0.012; b.neck.position.y = this.neck0.y - jab * 0.018; b.jaw.rotation.x = this.gape || 0; b.tail.rotation.x = -(th0 + more) * 0.30 + (this.wag || 0);
    // Legs: the hip goes with the trunk, the toes stay flat, the free foot is lifted while it swings to the front
    const th = th0 + more, c = Math.cos(th), s = Math.sin(th), y0 = S.hip[1] - S.body[1], z0 = S.hip[2] - S.body[2], hy = B.body.position.y - jab * S.sink + y0 * c - z0 * s, hz = B.body.position.z + y0 * s + z0 * c, reach = S.ctrl[1];
    for (const k of ['l', 'r']) {
      const a = B[k].rotation.x + (S.stand || 0) * 0; if (dt) { const v = (a - this.last[k]) / dt; this.last[k] = a; this.up[k] = damp(this.up[k], clamp(-v * 0.35) * smooth(0.02, 0.2, Math.abs(v)), 22, dt); }
      const lift = this.up[k] * reach * 0.24, fy = lerp(S.foot[1] + lift, hy - (this.l1 + this.l2) * 0.80, this.air), fz = lerp(S.foot[2] - Math.sin(a) * reach, hz - 0.035, this.air), dy = fy - hy, dz = fz - hz, d = clamp(Math.hypot(dy, dz), Math.abs(this.l1 - this.l2) + 0.004, this.l1 + this.l2 - 0.0005), to = Math.atan2(dz, dy), inner = Math.acos(clamp((this.l1 ** 2 + d * d - this.l2 ** 2) / (2 * this.l1 * d), -1, 1));
      const A1 = to + inner, ky = Math.cos(A1) * this.l1, kz = Math.sin(A1) * this.l1, A2 = Math.atan2(Math.sin(to) * d - kz, Math.cos(to) * d - ky), w = (x) => Math.atan2(Math.sin(x), Math.cos(x)); b['thigh' + k].rotation.x = w(A1 - this.a1 - th); b['shank' + k].rotation.x = w(A2 - this.a2 - (A1 - this.a1)); b['foot' + k].rotation.x = w(-(A2 - this.a2)) + this.up[k] * 0.75 + this.air * 0.9;
    }
  }
}

/** A hen. tone: 0 golden brown with black drops, 1 white with a streaked collar, 2 black. Levels turn the bones body, neck, l and r. */
export function makeHen(tone) { const { group, bones, b } = new Fowl(HEN, 'hen' + tone, COATS[tone], HEN.scale); return { group, bones, wings: [b.wl, b.wr] }; }

// ---- The rooster ----

const ROOSTER = {
  scale: 1.12, sink: 0.050, body: [0, 0.235, 0], hip: [0.039, 0.218, -0.014], hock: [0.037, 0.106, -0.040], foot: [0.037, 0.0105, 0.003], ctrl: [0.037, 0.185, -0.005], neck: [0, 0.312, 0.088], throat: [0, 0.380, 0.115], head: [0, 0.427, 0.123], tail: [0, 0.312, -0.112], wing: [0.057, 0.310, 0.050], wingspan: 1.12, thick: 1.12,
  line: [[0, 0.322, -0.152, 0.012, 0.012, 0.012, 0.024], [0, 0.305, -0.121, 0.034, 0.030, 0.034, 0.028], [0, 0.286, -0.080, 0.052, 0.042, 0.054, 0.031], [0, 0.273, -0.035, 0.0660, 0.052, 0.068, 0.033], [0, 0.270, 0.012, 0.0730, 0.058, 0.077, 0.034], [0, 0.281, 0.056, 0.0690, 0.058, 0.079, 0.032], [0, 0.305, 0.088, 0.0560, 0.052, 0.065, 0.029], [0, 0.337, 0.105, 0.0430, 0.042, 0.048, 0.027], [0, 0.370, 0.114, 0.0335, 0.034, 0.036, 0.024], [0, 0.402, 0.118, 0.0265, 0.027, 0.029, 0.019], [0, 0.428, 0.123, 0.0215, 0.0215, 0.0230, 0.014], [0, 0.443, 0.134, 0.0195, 0.0190, 0.0205, 0.010], [0, 0.444, 0.149, 0.0160, 0.0150, 0.0175, 0.008], [0, 0.4405, 0.161, 0.0095, 0.0095, 0.0110, 0.007], [0, 0.438, 0.167, 0.0055, 0.0060, 0.0065, 0.006]],
  bend: [0.36, 0.50, 0.58, 0.66, 0.70, 0.78], eye: [0.0150, 0.4490, 0.1450, 0.0047], face: [0.4430, 0.1475, 0.0165, 0.0180], comb: { n: 6, h: 0.036, thick: 0.0036, a: [0.4465, 0.1665], b: [0.4640, 0.1090], lean: 0.05 }, wattle: [0.0085, 0.4320, 0.1520, 0.034, 0.0100], ear: [0.0172, 0.4370, 0.1330, 0.0060],
  bill: [[0.4405, 0.1600, 0.0074], [0.4402, 0.1685, 0.0060], [0.4375, 0.1775, 0.0038], [0.4320, 0.1835, 0.0006]], toe: 0.057, shank: 0.0060, spur: true, saddle: [hex(0xb0602a), hex(0x6a2c12)],
  open: { at: [0.050, 0.312, 0.045], elbow: 0.080, wrist: 0.165, chord: 0.078, arm: 0.098, size: 0.020, NS: 11, broad: 0.034, point: 0.30, sharp: 0, bars: 0, lead: (t) => 0.034 * Math.sin(Math.PI * clamp(t / 0.27) ** 0.9), hand: (q) => 0.105 + 0.045 * Math.sin(q * Math.PI * 0.8), cover: (t, q) => [q < 0.45 ? hex(0x6b1d10) : q < 0.75 ? hex(0x0f3129) : hex(0x7a3d1d), hex(0x2c221d)], quill: (far, q) => (far ? [hex(0x201a17), hex(0x15110f), hex(0x3a322c)] : [hex(0x8c4a22), hex(0x5a2c16), hex(0x3a2c22)]) },
  // Sickles in arches, one behind the other, and the stiff feathers they hide
  rear(M, S, C, far) {
    const T = ['tail', 1], [, y, z] = S.tail, line = [[0, y + 0.060, z - 0.070, 0.004, 0.006, 0.006, 0.026], [0, y + 0.040, z - 0.046, 0.0135, 0.026, 0.022, 0.028], [0, y + 0.014, z - 0.016, 0.0255, 0.032, 0.028, 0.030], [0, y - 0.016, z + 0.030, 0.0320, 0.024, 0.032, 0.030]]; M.loft(line, 12, 3, () => [mix(C.tail[0], S.saddle[0], 0.2), C.tail[1], far ? SMALL : DOWN], () => T);
    const arch = (x, l, up, y0, w, drop = 1.0) => M.sickle((t) => [x * (0.35 + 1.0 * t), y0 + 4 * up * t * (1 - drop * t), z - 0.020 - l * (t - 0.10 * t ** 4)], (t) => w * (0.45 + 0.55 * smooth(0, 0.3, t)) * (t > 0.70 ? Math.sqrt(Math.max(0.02, 1 - ((t - 0.70) / 0.30) ** 2)) : 1), mix(C.tail[1], hex(0x14362f), n(x * 900, l * 99) * 0.45), C.tail[0], T);
    both((s) => { for (let i = 0; i < (far ? 2 : 6); i++) { const q = i / (far ? 1 : 5); M.feather([s * (0.004 + q * 0.012), y + 0.030 - q * 0.030, z - 0.030], dir(s * (0.03 + q * 0.14), 0.85 - q * 0.55, -1), dir(s * 0.45, 1, 0.6), 0.150 - q * 0.02, far ? 0.05 : 0.034, C.tail[0], C.tail[0], C.tail[1], T, { flip: -s, up: 0.0014, bars: 0 }); }
      const A = [[0.010, 0.300, 0.182, 0.034, 0.034, 1.00], [0.018, 0.290, 0.160, 0.032, 0.033, 1.01], [0.025, 0.274, 0.137, 0.027, 0.031, 1.03], [0.032, 0.254, 0.115, 0.021, 0.029, 1.05], [0.038, 0.230, 0.092, 0.015, 0.027, 1.09], [0.043, 0.202, 0.069, 0.008, 0.024, 1.14], [0.047, 0.170, 0.045, 0.000, 0.021, 1.25]]; (far ? [A[0], A[2], A[3], A[5]] : A).forEach(([x, l, up, dy, w, d], i) => arch(s * x + (s < 0 ? 0.004 : 0), l * (0.95 + 0.1 * n(i, s + 3)), up, y + dy, w * (far ? 1.4 : 1), d)); });
    if (!far) M.coat(line, (t, up) => ({ l: lerp(0.050, 0.070, t), w: lerp(0.022, 0.0175, t), c: t < 0.45 ? C.tail[1] : S.saddle[0], r: t < 0.45 ? C.tail[0] : S.saddle[1], pat: t < 0.45 ? EDGE : STRIPE, lift: 0.007 }), () => T, { seed: 21, step: 0.45, gap: 0.6 });
  },
};
const COCK = {
  breast: [hex(0x191512), hex(0x2e2722), EDGE], hackle: [hex(0xd08a36), hex(0x55240f), STRIPE], back: [hex(0x7c2412), hex(0x4a140b), EDGE], wing: [hex(0x6d2413), hex(0x35110b), EDGE], shoulder: hex(0x7d2010), bar: hex(0x0e1c1b), quill: [hex(0x70371b), hex(0xa45f30)], tail: [hex(0x090b0c), hex(0x0c1816)], thigh: [hex(0x1b1613), hex(0x33291f), EDGE], fluff: [hex(0x1f1a17), hex(0x3a3029)],
  crown: hex(0xb04d1a), under: hex(0x2a1710), leg: hex(0xb39a63), seam: hex(0x6d5a34), claw: hex(0xa08a5c), face: hex(0xb3342b), ear: hex(0xc9564a), bill: [hex(0xb09467), hex(0x6a5138)], iris: [0.50, 0.17, 0.02],
};
/** A rooster of the old kind: gold round the neck, dark red shoulders, a black breast and a green-black tail in arches. */
export function makeRooster() {
  const f = new Fowl(ROOSTER, 'rooster', COCK, ROOSTER.scale), { group, bones: B, b } = f; let ph = 0, crow = 0, peck = 0, flap = 0, t = Math.random() * 9; B.body.rotation.order = 'YXZ';
  return { group, bones: B,
    /** s: { v, crow: 0..1, peck, flap } */
    pose(dt, s) {
      const w = clamp(s.v * 1.4); t += dt; ph += dt * (2 + s.v * 7.5); crow = damp(crow, s.crow || 0, 7, dt); peck = damp(peck, s.peck ? 1 : 0, 6, dt); flap = damp(flap, s.flap || 0, 10, dt); const jab = peck * (0.80 + Math.max(0, Math.sin(t * 9)) * 0.28), step = (ph / Math.PI) % 1; B.l.rotation.x = Math.sin(ph) * 0.62 * w; B.r.rotation.x = -B.l.rotation.x;
      // He crows with the neck drawn up long, the bill wide open and the tail held low
      B.body.rotation.x = jab * 0.52 - crow * 0.30 - flap * 0.12; B.body.position.y = 0.235 + Math.abs(Math.sin(ph)) * 0.008 * w + crow * 0.006; B.neck.rotation.set(jab * 1.12 - crow * 0.02 + (step < 0.5 ? step : 1 - step) * 0.34 * w, (Math.sin(t * 0.9) > 0.6 ? 0.35 : Math.sin(t * 0.6) < -0.7 ? -0.35 : 0) * (1 - crow), 0, 'YXZ'); b.neck.scale.setScalar(1 + crow * 0.10); f.nod = -crow * 0.42; f.gape = crow * 0.55 * (0.8 + 0.2 * Math.sin(t * 31)); f.wag = -crow * 0.25 + Math.sin(ph * 2) * 0.03 * w;
      // Wings: folded, or open and beating
      const o = smooth(0.12, 0.7, flap), q = t * 30, up = Math.sin(q); f.air = damp(f.air, s.flap > 0.9 && !s.crow ? 1 : 0, 8, dt); for (const [e, k] of [[1, 'l'], [-1, 'r']]) { b['w' + k].scale.setScalar(Math.max(0.001, 1 - o)); b['arm' + k].scale.setScalar(Math.max(0.001, o)); b['arm' + k].rotation.set(0.15, e * (0.25 - 0.2 * Math.cos(q)), e * (0.25 + up * 0.85)); b['fore' + k].rotation.set(0, -e * 0.25, e * (0.05 + Math.sin(q - 0.7) * 0.35)); b['hand' + k].rotation.set(0, e * 0.2, e * Math.sin(q - 1.3) * 0.4); }
    } };
}

// ---- Chicks ----

const CHICK = [[0, 0.066, -0.052, 0.004, 0.004, 0.004, 0.012], [0, 0.0605, -0.044, 0.0145, 0.0125, 0.0145, 0.014], [0, 0.0555, -0.028, 0.0250, 0.0220, 0.0240, 0.015], [0, 0.0535, -0.008, 0.0300, 0.0275, 0.0285, 0.015], [0, 0.0570, 0.009, 0.0285, 0.0270, 0.0295, 0.015], [0, 0.0685, 0.0185, 0.0235, 0.0220, 0.0255, 0.013], [0, 0.0800, 0.0205, 0.0195, 0.0185, 0.0205, 0.012], [0, 0.0910, 0.0215, 0.0195, 0.0185, 0.0195, 0.011], [0, 0.0970, 0.0290, 0.0183, 0.0168, 0.0180, 0.010], [0, 0.0960, 0.0390, 0.0140, 0.0125, 0.0140, 0.009], [0, 0.0938, 0.0465, 0.0070, 0.0062, 0.0074, 0.007], [0, 0.0930, 0.0500, 0.0025, 0.0025, 0.0030, 0.006]];
const CHICKBONES = [['body', null, [0, 0.05, 0]], ['head', 'body', [0, 0.074, 0.016]], ['lid', 'head', [0, 0.0985, 0.036]], ['wl', 'body', [0.026, 0.064, 0.008]], ['wr', 'body', [-0.026, 0.064, 0.008]], ['l', 'body', [0.013, 0.030, 0]], ['r', 'body', [-0.013, 0.030, 0]], ['footl', 'l', [0.013, 0.0042, 0.001]], ['footr', 'r', [-0.013, 0.0042, 0.001]]];
/** How the down is colored. `wing`: how much of the dark color there is on the wings, from two random numbers. With a `bib` it is pale from the bill down over the belly, and there is a pale spot at the back of the head. */
const DOWNS = [
  { buff: 0xdca763, pale: 0xf3dcaa, dark: 0x6b4a30, leg: 0xd98a55, seam: 0xa85e35, bill: 0xdc9a68, wing: (v, w) => smooth(0.58, 0.8, w) * 0.6 },
  { buff: 0xdca763, pale: 0xf3dcaa, dark: 0x55371f, leg: 0xd98a55, seam: 0xa85e35, bill: 0xdc9a68, stripes: 1, wing: (v) => 0.12 + 0.3 * v },
  { buff: 0x1d1a19, pale: 0xefdfae, dark: 0x100e0e, leg: 0x4d4741, seam: 0x231f1c, bill: 0x4a4038, bib: 1 },
  { buff: 0x6a4327, pale: 0xa9794a, dark: 0x2b1a10, leg: 0x9a6a45, seam: 0x5e3b22, bill: 0x8a6248, stripes: 1, wing: (v) => 0.25 + 0.4 * v },
  { buff: 0xbfa986, pale: 0xf6f1e6, dark: 0x4a3d2e, leg: 0xb99a8c, seam: 0xa85e35, bill: 0xdc9a68, stripes: 1, wing: (v) => 0.12 + 0.3 * v }, // a plover's, for nestbirds.js
  { buff: 0xdca65e, pale: 0xf0d6a2, dark: 0x5b4028, leg: 0xd98f4e, seam: 0xa85e35, bill: 0xdcae7c, wing: (v) => 0.5 + 0.3 * v, size: 1.6, grown: { c: 0x5a4330, r: 0xe6cfa4, long: 0x4a3626, edge: 0xd9bd8e } },
  { buff: 0x1b1817, pale: 0x2f2a27, dark: 0x0f0d0d, leg: 0x4a423b, seam: 0x231f1c, bill: 0x3a332d, ring: 0x3d352f, wing: (v) => 0.5 * v, size: 1.6, grown: { c: 0x191615, r: 0x322c29, long: 0x121010, edge: 0x2a2523 } },
];
/** Down, hair by hair in small tufts, over a body like an egg. kind: 0 buff with a few dark smudges, 1 with dark stripes along the back, 2 black with a pale belly and face, 3 brown all over with darker stripes, 4 a plover's, the color of sand, 5 and 6 a few weeks old, with the first real feathers on back and wings: 5 has a yellow head, 6 is black. */
function chick(kind, far) {
  const D = DOWNS[kind], striped = !!D.stripes, Q = D.grown && Object.fromEntries(Object.entries(D.grown).map(([k, v]) => [k, hex(v)]));
  const M = new Mold(CHICKBONES.map((b) => b[0]), far), H = ['head', 1], buff = hex(D.buff), pale = hex(D.pale), dark = hex(D.dark), leg = hex(D.leg), seam = hex(D.seam), bill = hex(D.bill), hang = (t) => (t < 0.40 ? ['body', 1] : ['body', 1 - smooth(0.40, 0.58, t), 'head', smooth(0.40, 0.58, t)]);
  const tint = (t, up, x, y, z) => { const v = n(x * 130 + 5, z * 110 + y * 40), a = Math.abs(x); if (D.bib) { const low = smooth(0.12, -0.28, up + (v - 0.5) * 0.35), face = t > 0.58 ? smooth(0.031, 0.037, z + (v - 0.5) * 0.006) * smooth(0.1035, 0.098, y) : 0, spot = t > 0.5 ? smooth(0.0095, 0.006, Math.hypot(a, (y - 0.105) * 0.9, (z - 0.012) * 0.8)) : 0; return mix(mix(buff, dark, v * 0.6), pale, Math.max(low, face, spot)); }
    const top = smooth(-0.2, 0.7, up), back = t < 0.48 ? (striped ? smooth(0.0085, 0.004, Math.abs(a - 0.012)) * smooth(0.35, 0.7, up) : smooth(0.52, 0.72, v) * smooth(0.1, 0.6, up)) : 0, crown = t > 0.56 && z < 0.036 ? (striped ? smooth(0.007, 0.003, a) * smooth(0.6, 0.85, up) : smooth(0.60, 0.78, v) * smooth(0.55, 0.9, up)) * smooth(0.036, 0.029, z) : 0, line = t > 0.6 && z < 0.031 ? smooth(0.0032, 0.001, Math.abs(y - 0.098)) * 0.8 : 0; return mix(mix(pale, buff, top * 0.85 + 0.1), dark, Math.max(back, crown, line) * 0.85); };
  M.loft(CHICK.map(([x, y, z, a, b, c, d], i) => [x, y, z, a * 0.91, b * 0.91, c * 0.91, d]), 18, 4, (t, up, x, y, z) => { const c = tint(t, up, x, y, z); return [c.map((v) => v * 0.8), c, DOWN]; }, hang);
  M.coat(CHICK, (t, up, x, y, z) => { if (t > 0.95) return null; const a = Math.abs(x), eye = Math.hypot(y - 0.0985, z - 0.036), c = tint(t, up, x, y, z); if (t > 0.6 && eye < 0.0058 && a > 0.008) return null; if (Q && t < 0.44 && up > 0.12) { const v = n(x * 300, z * 300); return { l: 0.0165, w: 0.0115, c: mix(Q.c, D.bib ? Q.c : buff, v * 0.35), r: Q.r, pat: EDGE, lift: 0.0028 }; } const face = smooth(0.60, 0.88, t), l = lerp(0.0165, 0.0075, face) * (up < -0.5 && t < 0.4 ? 1.15 : 1); return { kind: HAIR, l, w: l * (far ? 1.7 : 1.05), c, r: mix(c, pale, 0.45), pat: n(x * 900, z * 900 + y * 500), lift: lerp(0.0062, 0.0020, face), soft: 0.9 }; }, hang, far ? { step: 0.62, gap: 1.15 } : { step: 0.34, gap: 0.62 });
  // A short bill, dark eyes in a pale rim
  M.loft([[0, 0.0940, 0.0455, 0.0050, 0.0046, 0.0022, 0.001], [0, 0.0934, 0.0510, 0.0038, 0.0036, 0.0016, 0.001], [0, 0.0918, 0.0560, 0.0022, 0.0022, 0.0012, 0.001], [0, 0.0893, 0.0592, 0.0004, 0.0004, 0.0004, 0.001]], 10, 3, (t) => [mix(bill, hex(0xe8c6a0), smooth(0.6, 1, t)), bill, BARE], () => H); M.loft([[0, 0.0923, 0.0455, 0.0042, 0.0012, 0.0024, 0.001], [0, 0.0919, 0.0510, 0.0029, 0.0010, 0.0018, 0.001], [0, 0.0908, 0.0560, 0.0005, 0.0004, 0.0004, 0.001]], 8, 3, () => [bill.map((v) => v * 0.8), bill, BARE], () => H);
  const E = [0.0148, 0.0985, 0.0365]; M.eye(E, 0.0034, [0.05, 0.028, 0.012], H); M.ring([E[0] + 0.0014, E[1], E[2] + 0.0004], 0.0034, 0.0007, hex(D.ring || 0xc9a684), H); M.lid(E, 0.00355, hex(D.ring || 0xd9b48a), ['lid', 1]);
  both((s, k) => {
    const F = ['w' + k, 1], w = [[s * 0.0275, 0.0520, -0.030, 0.001, 0.0015, 0.0015, 0.012], [s * 0.0300, 0.0545, -0.022, 0.0032, 0.0060, 0.0060, 0.012], [s * 0.0305, 0.0590, -0.008, 0.0046, 0.0095, 0.0095, 0.012], [s * 0.0285, 0.0635, 0.006, 0.0040, 0.0075, 0.0075, 0.011], [s * 0.0250, 0.0660, 0.014, 0.001, 0.002, 0.002, 0.010]], c = (x, y, z) => (D.bib ? mix(mix(buff, dark, n(x * 200, z * 200) * 0.6), pale, smooth(-0.014, -0.024, z)) : mix(mix(buff, pale, 0.25), dark, D.wing(n(x * 200, z * 200), n(x * 160 + 3, z * 160))));
    M.loft(w, 9, 3, (t, up, x, y, z) => [c(x, y, z).map((v) => v * 0.8), buff, DOWN], () => F); M.coat(w, (t, up, x, y, z, side) => (side * s < -0.3 ? null : Q ? { l: 0.0150, w: 0.0110, c: mix(Q.c, Q.r, n(x * 260, z * 260) * 0.25), r: Q.r, pat: EDGE, lift: 0.0024 } : { kind: HAIR, l: 0.0125, w: 0.012 * (far ? 1.6 : 1), c: c(x, y, z), r: pale, pat: n(z * 900, y * 700), lift: 0.0035, soft: 0.9 }), () => F, far ? { step: 0.7, gap: 1.2, seed: 3 } : { step: 0.36, gap: 0.62, seed: 3 });
    if (Q) for (let i = 0, N = far ? 3 : 6; i < N; i++) { const q = i / (N - 1); M.feather([s * (0.0325 - q * 0.004), 0.0500 + q * 0.0110, -0.004 - q * 0.004], dir(-s * (0.10 + q * 0.10), 0.02 + q * 0.03, -1), dir(s * 0.5, 1, 0), 0.050 - q * 0.004, far ? 0.0150 : 0.0100, Q.long, mix(Q.long, Q.edge, 0.3), Q.edge, F, { flip: -s, up: 0.0008 }); }
    const x = s * 0.013, L = [k, 1], Z = ['foot' + k, 1], th = [[x, 0.0190, -0.0015, 0.0036, 0.0036, 0.0036, 0.008], [x, 0.0250, -0.001, 0.0070, 0.0070, 0.0070, 0.010], [x, 0.0330, 0, 0.0110, 0.0110, 0.0110, 0.011], [x, 0.0420, 0, 0.0100, 0.0100, 0.0100, 0.011]]; if (!far) M.coat(th, (t) => (t > 0.8 ? null : { kind: HAIR, l: lerp(0.007, 0.012, t), w: 0.010, c: mix(pale, buff, 0.25), r: pale, pat: n(t * 90, s * 7), lift: 0.002, soft: 0.9 }), () => L, { step: 0.4, gap: 0.7, seed: 8 }); M.loft(th, 8, 2, () => [mix(pale, buff, 0.4).map((v) => v * 0.8), pale, DOWN], () => L);
    M.shin([[x, 0.0240, -0.0020, 0.0024], [x, 0.0185, -0.0026, 0.0025], [x, 0.0110, -0.0010, 0.0021], [x, 0.0042, 0.0010, 0.0026]], [0, 0.2, 1], 0.0028, leg, seam, L, 7); for (const [a, l] of [[-0.55, 0.0135], [0.02, 0.0165], [0.6, 0.0135], [2.8, 0.0070]]) { const d = [Math.sin(a) * s, Math.cos(a)], p = (f, y, q) => [x + d[0] * l * f, y, 0.001 + d[1] * l * f, q]; M.shin([p(0, 0.0038, 0.0024), p(0.25, 0.0026, 0.0021), p(0.7, 0.0018, 0.0016), p(1, 0.0014, 0.0008)], [0, 1, 0.01], 0.0022, leg, seam, Z, 6); if (!far) M.stick([p(0.95, 0.0016, 0.0009), p(1.12, 0.0013, 0.0006), p(1.25, 0.0002, 0.0001)], hex(0xe0b48c), Z, 4); }
  });
  if (Q) for (let i = 0; i < 5; i++) { const e = (i - 2) / 2; M.feather([e * 0.006, 0.0645 - Math.abs(e) * 0.002, -0.040], dir(e * 0.28, 0.30, -1), dir(e * 0.9, 1, 0), 0.026, 0.0090, Q.long, Q.long, Q.edge, ['body', 1], { up: 0.0006 }); }
  return M.geo();
}
/** A chick, a few days old. kind: 0 buff, 1 striped, 2 black with a pale belly, 3 brown, 4 a plover's. 5 and 6 are a few weeks old and larger: yellow with brown wings, and black. */
export function makeChick(kind) {
  const group = new THREE.Group(), bones = {}, list = []; for (const [k, up, at] of CHICKBONES) { const b = (bones[k] = new THREE.Bone()), p = up ? CHICKBONES.find((q) => q[0] === up)[2] : [0, 0, 0]; b.position.set(at[0] - p[0], at[1] - p[1], at[2] - p[2]); (up ? bones[up] : group).add(b); list.push(b); } group.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(list), I = new THREE.Matrix4(), skin = (away) => { const m = new THREE.SkinnedMesh(once('chick' + kind + away, () => chick(kind, away)), plumage()); m.bind(skeleton, I); m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.06, 0), 0.10); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = birdShade(); group.add(m); return m; }, away = skin(true); let close = shared.low ? null : skin(false), blink = Math.random() * 3, ph = Math.random() * 9, sq = 0; const K = DOWNS[kind].size || 1.3; group.scale.setScalar(K);
  return { group, bones, squash() { sq = 1; },
    /** s: { v: speed, flap: 0..1, peck: 0..1, look: head turn, tilt } */
    pose(dt, s) {
      const w = Math.min(1, s.v * 1.5), b = bones, c = shared.uCat.value, p = group.position, near = !shared.low && Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z) < (close?.visible ? 5 : 4.4); if (near && !close) close = skin(false); if (close) close.visible = near; away.visible = !near; ph += dt * (3 + s.v * 13); const k = Math.sin(ph * 1.6), tip = (s.peck || 0) * 0.85 + w * 0.1;
      b.body.rotation.set(tip, 0, k * 0.1 * w); b.body.position.y = 0.05 + Math.abs(k) * 0.005 * w - (s.peck || 0) * 0.004; b.head.rotation.set((s.peck || 0) * 0.5 - w * 0.1, s.look || 0, s.tilt || 0, 'YXZ'); for (const [q, o] of [['l', 1], ['r', -1]]) { const a = k * o * 0.75 * w; b[q].rotation.x = a - tip; b['foot' + q].rotation.x = -a * 0.8; b[q].position.y = -0.020 + Math.max(0, -Math.cos(ph * 1.6) * o) * 0.006 * w; }
      const fl = (s.flap || 0) * (0.7 + Math.sin(ph * 5 + s.v) * 0.6) + w * 0.12; b.wl.rotation.z = fl * 1.25; b.wr.rotation.z = -fl * 1.25; sq = damp(sq, 0, 10, dt); group.scale.set(K * (1 + sq * 0.2), K * (1 - sq * 0.28), K * (1 + sq * 0.2)); blink -= dt; if (blink < -0.1) blink = 1 + Math.random() * 3; b.lid.scale.x = blink < 0 ? 1 : 0.7;
    } };
}
