import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, smooth, wrapAngle } from '../core/util.js';
import { CAT_SCALE } from './catModel.js';
import { both, hex, mix, nearShade, rig, through } from './plume.js';
import { legBones, limb, stand, tube } from './crabs.js';
import { BARE, GRAINED, HEAD, hide, lid, wide } from './reptiles.js';

// A young Turks and Caicos rock iguana, Cyclura carinata, the largest animal that is at home on these islands and nowhere else: sage green, with a comb of pale spines, loose skin under the throat, stout legs and a rust brown tail with rings of small spines. It looks toward +z and stands at y = 0. From the snout to the root of the tail it is 20 cm long.

const TAIL = 22, LINK = 0.0098, ROOT = -0.078, END = ROOT - TAIL * LINK;
const ARMS = [{ hip: [0.0165, 0.0385, 0.044], az: 0.14, a: 0.0330, l: 0.0350, r: 0.0440 }, { hip: [0.0155, 0.0360, -0.058], az: 0.46, a: 0.0400, l: 0.0420, r: 0.0510 }];
const C = { back: hex(0x8b9a7c), flank: hex(0xabbb98), low: hex(0xccd4b6), dark: hex(0x5f664c), saddle: hex(0x584d3a), head: hex(0xa3b096), mint: hex(0xa9cdbb), tail: hex(0xb18a5e), tail2: hex(0x77543a), leg: hex(0x82906f), toe: hex(0xa08f52), claw: hex(0x2c2418), spine: hex(0xcfe3d2), spine2: hex(0x8fb4a2), mouth: hex(0xb8565c), eye: hex(0x9a7a4a) };
const bones = () => { const B = [['body', null, [0, 0.038, 0]], ['rump', 'body', [0, 0.037, -0.018]], ['neck', 'body', [0, 0.046, 0.056]], ['head', 'neck', [0, 0.050, 0.078]], ['jaw', 'head', [0, 0.0465, 0.083]], ['lid', 'head', [0, 0.0560, 0.0985]], ...legBones(ARMS).map(([k, up, at]) => [k, up === 'body' && k[3] === '1' ? 'rump' : up, at])]; ARMS.forEach((L, i) => both((s, k) => B.push([`toe${i}${k}`, `shin${i}${k}`, limb(L, s).foot]))); for (let i = 0; i < TAIL; i++) B.push(['t' + i, i ? 't' + (i - 1) : 'rump', [0, 0.0365, ROOT - i * LINK]]); return B; };

function iguana(M) {
  const far = M.far, L = []; // from the tip of the tail to the neck: [x, y, z, half width, up, down, size of a scale]
  for (let i = 0, k = far ? 8 : 14; i <= k; i++) { const t = i / k, r = lerp(0.0011, 0.0150, t ** 1.12); L.push([0, 0.0365, lerp(END, ROOT - 0.004, t), r * 0.96, r * 1.06, r, lerp(0.0010, 0.0017, t)]); }
  L.push([0, 0.0365, -0.070, 0.0168, 0.0172, 0.0170, 0.0016], [0, 0.0372, -0.054, 0.0208, 0.0190, 0.0194, 0.0015], [0, 0.0378, -0.032, 0.0240, 0.0206, 0.0220, 0.0015], [0, 0.0382, -0.005, 0.0266, 0.0216, 0.0242, 0.0015], [0, 0.0394, 0.020, 0.0252, 0.0210, 0.0232, 0.0015], [0, 0.0416, 0.041, 0.0208, 0.0194, 0.0208, 0.0014], [0, 0.0448, 0.057, 0.0168, 0.0176, 0.0184, 0.0014], [0, 0.0482, 0.070, 0.0154, 0.0164, 0.0166, 0.0014], [0, 0.0500, 0.081, 0.0150, 0.0150, 0.0140, 0.0014]);
  const W = (z) => { if (z < ROOT + LINK * 0.5) { const q = (ROOT - z) / LINK + 0.5, j = clamp(Math.floor(q), 0, TAIL - 1), f = smooth(0, 1, q - j); return j ? ['t' + (j - 1), 1 - f, 't' + j, f] : ['rump', 1 - f, 't0', f]; } const a = smooth(0.006, -0.042, z), f = smooth(0.034, 0.064, z), g = smooth(0.066, 0.082, z); return z < 0.006 ? ['body', 1 - a, 'rump', a] : z < 0.065 ? ['body', 1 - f, 'neck', f] : ['neck', 1 - g, 'head', g]; };
  const N = L.length - 1, Z = (t) => { const R = t * N, i = Math.min(N - 1, Math.floor(R)); return lerp(L[i][2], L[i + 1][2], R - i); };
  M.loft(L, 30, 4, (t, c, x, y, z) => { const low = smooth(-0.05, -0.75, c), top = smooth(0.55, 0.95, c), T = smooth(-0.066, -0.118, z), body = mix(mix(C.flank, C.back, smooth(-0.1, 0.55, c)), C.low, low), saddle = top * smooth(0.050, 0.036, z) * smooth(-0.066, -0.048, z); return [mix(mix(body, C.saddle, saddle * 0.75), mix(C.tail, C.low, low * 0.35), T * 0.95), mix(C.dark, C.tail2, T), GRAINED, T > 0.02 ? T : -smooth(0.048, 0.060, z) * smooth(0.5, 0.0, c)]; }, (t) => W(Z(t)));

  // The skull, and under it a jaw that can open. The line where they meet is the mouth
  const H = ['head', 1], J = ['jaw', 1], plates = (rows, k, m, col, w, size) => { const from = M.q.length / 4; M.loft(rows, k, m, col, w); for (let i = from; i < M.q.length / 4; i++) M.q[i * 4 + 1] = size(M.p[i * 3 + 2]); };
  const F = [[0, 0.0505, 0.0725, 0.0146, 0.0136, 0.0070, 1], [0, 0.0502, 0.0820, 0.0176, 0.0156, 0.0072, 1], [0, 0.0495, 0.0915, 0.0176, 0.0160, 0.0058, 1], [0, 0.0485, 0.1005, 0.0152, 0.0150, 0.0044, 1], [0, 0.0476, 0.1090, 0.0124, 0.0122, 0.0036, 1], [0, 0.0470, 0.1165, 0.0103, 0.0100, 0.0032, 1], [0, 0.0466, 0.1225, 0.0082, 0.0084, 0.0030, 1], [0, 0.0462, 0.1268, 0.0052, 0.0058, 0.0026, 1], [0, 0.0459, 0.1290, 0.0020, 0.0024, 0.0014, 1], [0, 0.0458, 0.1293, 0.0002, 0.0002, 0.0002, 1]];
  plates(F, 30, 3, (t, c, x, y, z) => { const crown = smooth(0.5, 0.9, c); return [mix(mix(C.head, C.mint, 0.35), C.back, crown * 0.35), mix(C.dark, C.head, 0.35), HEAD, -0.10]; }, () => H, (z) => lerp(0.0026, 0.0041, smooth(0.088, 0.118, z)));
  const U = [[0, 0.0452, 0.0740, 0.0142, 0.0060, 0.0100, 1], [0, 0.0450, 0.0835, 0.0170, 0.0050, 0.0116, 1], [0, 0.0447, 0.0930, 0.0162, 0.0034, 0.0104, 1], [0, 0.0445, 0.1020, 0.0136, 0.0026, 0.0082, 1], [0, 0.0443, 0.1105, 0.0110, 0.0022, 0.0066, 1], [0, 0.0441, 0.1180, 0.0088, 0.0020, 0.0052, 1], [0, 0.0439, 0.1235, 0.0064, 0.0018, 0.0038, 1], [0, 0.0438, 0.1268, 0.0032, 0.0012, 0.0020, 1], [0, 0.0437, 0.1277, 0.0002, 0.0002, 0.0002, 1]];
  plates(U, 28, 3, (t, c) => [mix(C.mint, C.low, smooth(-0.3, -0.9, c) * 0.6), mix(C.head, C.dark, 0.35), HEAD, -0.14], () => J, (z) => lerp(0.0030, 0.0036, smooth(0.090, 0.112, z)));
  if (!far) {
    // Inside of the mouth: a pink floor with the tongue on it, and a dark palate
    M.loft([[0, 0.0462, 0.080, 0.0120, 0.0012, 0.0030, 1], [0, 0.0462, 0.092, 0.0138, 0.0016, 0.0030, 1], [0, 0.0458, 0.104, 0.0110, 0.0020, 0.0030, 1], [0, 0.0453, 0.116, 0.0074, 0.0014, 0.0020, 1], [0, 0.0449, 0.1225, 0.0030, 0.0006, 0.0010, 1]], 14, 2, () => [C.mouth, C.mouth, BARE], () => J);
    // Full cheeks, the ear behind them, nostrils
    both((s) => { tube(M, [[s * 0.0110, 0.0432, 0.0745, 0.0020, 0.0030], [s * 0.0128, 0.0432, 0.0785, 0.0066, 0.0050], [s * 0.0135, 0.0434, 0.0840, 0.0080, 0.0060], [s * 0.0130, 0.0436, 0.0895, 0.0064, 0.0050], [s * 0.0118, 0.0438, 0.0935, 0.0020, 0.0024]], [0, 1, 0], () => [mix(C.mint, C.low, 0.35), mix(C.head, C.dark, 0.3), HEAD, 0.0042, 0, -0.14], J, 14, 3); M.stick([[s * 0.0140, 0.0528, 0.0772, 0.0004], [s * 0.0158, 0.0526, 0.0776, 0.0027], [s * 0.0163, 0.0525, 0.0779, 0.0008]], mix(C.dark, [0.01, 0.01, 0.01], 0.6), H, 8); M.stick([[s * 0.0052, 0.0512, 0.1226, 0.0014], [s * 0.0066, 0.0516, 0.1234, 0.0010]], [0.012, 0.010, 0.008], H, 6); });
  }
  const e = [0.0122, 0.0556, 0.0975]; M.eye(e, 0.0047, C.eye, H, 14); lid(M, e, 0.0048, 0.92, 1.9, -2.0, 1.9, mix(C.head, C.dark, 0.25), [HEAD, 0.0014, 0, -0.1], H); lid(M, e, 0.0048, 1.00, 1.9, 1.7, 4.4, mix(C.mint, C.head, 0.4), [HEAD, 0.0014, 0, -0.1], H); M.lid(e, 0.0051, mix(C.head, C.mint, 0.3), ['lid', 1]);

  // Loose skin under the throat
  M.loft([[0, 0.0392, 0.1130, 0.0026, 0.0040, 0.0006, 0.0014], [0, 0.0380, 0.1030, 0.0032, 0.0050, 0.0066, 0.0014], [0, 0.0362, 0.0915, 0.0036, 0.0060, 0.0118, 0.0014], [0, 0.0345, 0.0790, 0.0042, 0.0070, 0.0126, 0.0014], [0, 0.0330, 0.0670, 0.0048, 0.0070, 0.0088, 0.0014], [0, 0.0312, 0.0560, 0.0044, 0.0060, 0.0030, 0.0014], [0, 0.0300, 0.0500, 0.0020, 0.0040, 0.0006, 0.0014]].reverse(), far ? 8 : 14, 3, (t, c, x, y, z) => [mix(C.mint, C.low, 0.35), C.head, GRAINED, -0.45], (t) => { const z = lerp(0.050, 0.113, t), g = smooth(0.066, 0.092, z), f = smooth(0.046, 0.062, z); return z < 0.066 ? ['body', 1 - f, 'neck', f] : ['neck', 1 - g, 'jaw', g]; });

  // The comb: a low ridge along the neck and one along the back, on it a row of spines that bend backwards, and small ones down the tail
  const R = through(L, 8), top = (z) => { const r = R.reduce((a, b) => (Math.abs(b[2] - z) < Math.abs(a[2] - z) ? b : a)); return r[1] + r[4]; }, high = (z) => (z > 0.052 ? 0.0046 * smooth(0.090, 0.080, z) * smooth(0.052, 0.060, z) : z > -0.050 ? 0.0052 * smooth(0.046, 0.032, z) * smooth(-0.050, -0.030, z) : 0);
  for (const [a, b] of [[0.0895, 0.0525], [0.0455, -0.0495]]) { const n = 9; M.loft(Array.from({ length: n + 1 }, (_, i) => { const z = lerp(b, a, i / n); return [0, top(z) - 0.0030, z, 0.0030, 0.0032 + high(z), 0.002, 0.0013]; }), far ? 6 : 10, 2, () => [mix(C.saddle, C.back, 0.30), C.dark, GRAINED, 0], (t) => W(lerp(b, a, t))); }
  const spine = (z, h) => { const y = top(z) + high(z) - 0.0006, r = 0.0010 + h * 0.06, w = W(z); if (far) { const a = M.v(0, y, z + r * 1.4, C.spine2, C.spine2, [BARE, 0, 0, 0], w), b = M.v(0, y, z - r * 1.4, C.spine2, C.spine2, [BARE, 0, 0, 0], w), d = M.v(0, y + h, z - h * 0.55, C.spine, C.spine, [BARE, 0, 0, 0], w); M.ix.push(a, b, d); return; } M.stick([[0, y - 0.0012, z, r], [0, y + h * 0.35, z - h * 0.07, r * 0.92], [0, y + h * 0.72, z - h * 0.26, r * 0.60], [0, y + h, z - h * 0.56, 0.00008]], [mix(C.spine2, C.back, 0.4), C.spine2, mix(C.spine2, C.spine, 0.7), C.spine], w, 5); }, step = far ? 2 : 1;
  for (let i = 0; i < 12; i += step) { const u = i / 11; spine(lerp(0.0875, 0.0560, u), 0.0100 * Math.sin(Math.PI * (0.16 + u * 0.72)) ** 0.8); } for (let i = 0; i < 32; i += step) { const u = i / 31; spine(lerp(0.0425, -0.0470, u), 0.0112 * Math.sin(Math.PI * (0.12 + u * 0.78)) ** 0.7); } for (let i = 0; i < 46; i += step) { const u = i / 45; spine(lerp(-0.074, END + 0.03, u), lerp(0.0042, 0.0012, u ** 0.7)); }

  ARMS.forEach((Q, i) => both((s, k) => {
    const q = limb(Q, s), A = 'leg' + i + k, B = 'shin' + i + k, T = ['toe' + i + k, 1], f = i ? 1.26 : 1, P = (u, r) => [...mix(q.hip, q.knee, u), r * f, r * f * 0.94], S = (u, r) => [...mix(q.knee, q.foot, u), r * f, r * f], row = [P(-0.22, 0.0070), P(0.06, 0.0090), P(0.42, 0.0088), P(0.8, 0.0068), [q.knee[0], q.knee[1] + 0.0006, q.knee[2], 0.0060 * f, 0.0060 * f], S(0.22, 0.0062), S(0.5, 0.0046), S(0.78, 0.0034), S(0.94, 0.0029), S(1.0, 0.0028)];
    tube(M, row, [0, 0, 1], (t) => [mix(mix(C.leg, C.flank, 0.35), C.toe, smooth(0.72, 1, t) * 0.7), C.dark, GRAINED, 0, 0, 0], (t) => { const g = smooth(0.42, 0.60, t); return [A, 1 - g, B, g]; }, 14, 3, 0.0015);
    // Five toes with claws. On the hind foot the fourth is by far the longest
    const o = q.foot, ys = 0.0020, toes = i ? [[-0.75, 0.013], [-0.32, 0.019], [0.05, 0.026], [0.40, 0.0315], [1.05, 0.017]] : [[-0.95, 0.0110], [-0.45, 0.0155], [0.0, 0.0185], [0.45, 0.0180], [1.0, 0.0130]], turn = i ? 0.35 : 0.25; M.stick([[o[0], 0.0044, o[2] - 0.0044, 0.0022 * f], [o[0], 0.0036, o[2] + 0.0004, 0.0036 * f], [o[0] + s * 0.001, 0.0026, o[2] + 0.0062, 0.0031 * f], [o[0] + s * 0.0016, 0.0020, o[2] + 0.0098, 0.0014]], mix(C.toe, C.leg, 0.45), T, far ? 4 : 8);
    toes.forEach(([a, l], j) => { if (far && j % 2) return; const g = a * 0.8 + turn, d = [s * Math.sin(g), Math.cos(g)], p = [o[0] + d[0] * 0.004, o[2] + 0.0026 + d[1] * 0.004], at = (u, y, r) => [p[0] + d[0] * u, y, p[1] + d[1] * u, r]; M.stick([at(0, ys + 0.0006, 0.0018), at(l * 0.45, ys + 0.0012, 0.0015), at(l * 0.85, ys - 0.0002, 0.0012), at(l, 0.0017, 0.0009), at(l + 0.0040, 0.0003, 0.0001)], [mix(C.toe, C.leg, 0.4), mix(C.toe, C.leg, 0.2), C.toe, C.claw, C.claw], T, far ? 3 : 6); });
  }));
  return M;
}

const inv = new THREE.Quaternion(), BOB = [[0, 0.32], [0.42, 0.18], [0.66, 0.18], [1.15, 0.32], [1.57, 0.18], [1.81, 0.18]];
/** How far down the head is, t seconds after it has begun to nod: once, twice, once, twice, as they do. */
export const nod = (t) => { let k = 0; for (const [a, l] of BOB) if (t > a && t < a + l) k = Math.sin(((t - a) / l) * Math.PI); return k; };
export function makeIguana() {
  const { group, b } = rig('iguana', bones(), iguana, { mid: 0.05, reach: 0.40, near: 6, mat: hide, shade: nearShade }), K = { cling: 0, flat: 0, look: 0, tilt: 0, bend: 0, curl: 0, gape: 0 }; let ph = Math.random() * 9, breath = Math.random() * 9, wink = 2;
  const me = { group, b,
    /** s: { v: speed, look and tilt: where the head turns, up is more, nod: 0..1 head down, gape: 0..1 mouth open, flat: 0..1 lies on its belly, cling: 0..1 holds on to something round, bend: how the hind part is turned against the front, curl: the tail to one side, doze: eyes closed } */
    pose(dt, s) {
      const v = s.v || 0, size = group.scale.x || 1, w = clamp(v * 2.2), step = 0.016 + 0.020 * clamp(v * 0.7), quick = Math.min(34, (v * Math.PI) / (2 * step * size)); ph += dt * quick; breath += dt * 1.9; for (const [k, r] of [['cling', 7], ['flat', 4], ['look', 6], ['tilt', 5], ['bend', 14], ['curl', 3], ['gape', 14]]) K[k] = damp(K[k], s[k] || 0, r, dt); const { cling, flat, look, tilt, bend, curl, gape } = K, low = Math.max(cling, flat * (1 - w)), air = Math.sin(breath), n = s.nod || 0;
      const sway = Math.sin(ph) * w, turn = sway * 0.17, lie = flat * (1 - w) * (1 - cling), y = -low * 0.0125 - lie * 0.0032 + air * 0.0005 * (1 - w) + n * 0.002, lean = -(1 - w) * (1 - low) * 0.13 - low * 0.02; b.body.position.y = 0.038 + y; b.body.rotation.set(lean, turn, 0); b.body.scale.set(1 + air * 0.008, 1, 1); b.rump.rotation.set(-lean * 0.8, -turn * 1.5 + bend, 0);
      b.neck.rotation.set(-0.16 - (1 - w) * 0.10 - tilt * 0.55 + n * 0.20, look * 0.5 - sway * 0.10, 0); b.head.rotation.set(0.20 - tilt * 0.45 + n * 0.24, look * 0.55, look * -0.10); b.jaw.rotation.x = gape * 0.55; if ((wink -= dt) < -0.12) wink = 1.5 + Math.random() * 6; b.lid.scale.x = s.doze || wink < 0 ? 1 : 0.72;
      ARMS.forEach((L, i) => both((d, k) => { const q = (L['at' + k] ||= limb(L, d)), a = ph + (i ? Math.PI : 0) + (d > 0 ? 0 : Math.PI), lift = Math.max(0, Math.sin(a)) * 0.012 * w, x0 = q.foot[0] + d * (cling * -0.002 + lie * 0.014), z0 = q.foot[2] - Math.cos(a) * step * w + lie * (i ? -0.016 : 0.007), yaw = i ? turn - turn * 1.5 + bend : turn, c = Math.cos(yaw), m = Math.sin(yaw), tip = i ? 0 : lean; stand(b, i, k, L, x0 * c - z0 * m, lift - y + tip * z0 * 0.95 - cling * 0.0125, z0 * c + x0 * m); const T = b[`toe${i}${k}`]; inv.copy(b[`leg${i}${k}`].quaternion).multiply(b[`shin${i}${k}`].quaternion).invert(); T.quaternion.copy(inv); T.rotateZ(-d * cling * 0.62); T.rotateX(-tip + lift * 34); }));
      for (let i = 0; i < TAIL; i++) { const u = i / (TAIL - 1); b['t' + i].rotation.set((i < 5 ? 0.022 + low * -0.012 : i < 11 ? -0.012 : 0) - cling * (i < 9 ? 0.045 : 0.015), Math.sin(ph - i * 0.30) * 0.085 * w + curl * lerp(0.03, 0.12, u) + Math.sin(breath * 0.31 + i * 0.22) * 0.006 * (1 - w), 0); }
    } };
  me.pose(0, {}); return me;
}

const V = THREE.Vector3, tmp = new V(), tmp2 = new V(), F = new V(), U = new V(), S = new V(), m4 = new THREE.Matrix4(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), probe = { pos: new V() }, rnd = (a, b) => a + (b - a) * Math.random(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const SIZE = 0.98, UP = new V(0, 1, 0), FORE = 0.055, HIND = -0.105, MID = -0.012, WARM = ['farm', 'beach'];

/**
 * The iguana that has made friends with the cat. It rides on her back, holding on to her fur, wherever she goes. Where it is warm it climbs down when she sits for a while,
 * and lies in the sun next to her until she walks on. It can be sent home and called again, see core/buddies.js.
 * `mode`: 'ride', 'down' and 'up' (climbing), 'bask', 'chase' (running after her), 'bye' (running off), or 'free', then somebody else moves it: see levels/beach/iguana.js.
 */
export class Iguana {
  constructor(game) {
    this.game = game; const m = (this.body = makeIguana()), g = (this.group = m.group); g.scale.setScalar(SIZE); g.visible = false; game.level.scene.add(g); this.pos = new V(); this.yaw = 0; this.v = 0; this.on = false; this.mode = 'free'; this.t = 0; this.nodT = -1; this.next = 8; this.glance = 0; this.look = 0; this.tilt = 0; this.seat = { p: new V(), q: new THREE.Quaternion(), bend: 0 }; this.from = { p: new V(), q: new THREE.Quaternion() }; this.n = new V(0, 1, 0); this.how = {}; this.side = 1;
  }
  /** At the start of a level: there it is, on her back. */
  join() { this.on = true; this.mode = 'ride'; this.t = 9; }
  /** Called in the middle of one: it comes running, from where it is or from behind the camera. */
  come() { this.on = true; const p = this.game.player, near = this.group.visible && flat(this.pos, p.pos) < 25; if (p.host || !(near || this.#behind(p))) { this.join(); return; } this.mode = 'chase'; this.t = 0; this.late = 0; this.group.visible = true; }
  /** Sent home: it climbs down and runs off. */
  leave() { this.on = false; const was = this.mode; if (!this.group.visible) { this.mode = 'free'; return; } if (was === 'ride' || was === 'up' || was === 'down') { const at = this.#spot(this.game.player); if (!at) { this.#gone(); return; } this.#climb(at); this.then = 'bye'; } else { this.mode = 'bye'; this.t = 0; } }
  /** From here on it goes with her: first it climbs up. */
  follow() { this.on = true; this.mode = 'chase'; this.t = 0; this.late = 0; }
  #gone() { this.mode = 'free'; this.group.visible = false; }
  /** The nod with which they say who they are. */
  bow() { if (this.nodT < 0) this.nodT = 0; }

  /** Where it sits: on her back, along the spine from the hips to the shoulders. The skin there is measured on the cat it rides on. */
  #back(p) {
    const m = p.model, B = m.bones, s = this.seat; if (this.fit !== m) { this.fit = m; const f = m.real?.field, top = (z) => { let y = f ? 0.5 : 0.392; if (f) while (y > 0.25 && f(0, y, z) > 0) y -= 0.001; return y; }; this.rest = [[B.chest, FORE], [B.chest, MID], [B.hips, MID], [B.hips, HIND]].map(([b, z]) => [b, new V(0, top(z) - 0.3 + 0.002, z - (b === B.chest ? 0.04 : -0.1))]); }
    B.chest.updateWorldMatrix(true, false); B.hips.updateWorldMatrix(true, false); const [a, b, c, d] = this.rest.map(([k, v], i) => (this.pts ||= [new V(), new V(), new V(), new V()])[i].copy(v).applyMatrix4(k.matrixWorld)); F.copy(a).sub(d).normalize(); s.p.copy(b).add(c).multiplyScalar(0.5);
    U.setFromMatrixColumn(B.chest.matrixWorld, 1).normalize().add(tmp.setFromMatrixColumn(B.hips.matrixWorld, 1).normalize()); U.addScaledVector(F, -U.dot(F)).normalize(); S.crossVectors(U, F); m4.makeBasis(S, U, F); s.q.setFromRotationMatrix(m4); s.p.addScaledVector(U, clamp(tmp.copy(a).sub(s.p).dot(U) * 0.65, -0.03, 0.03)); // her back bends in and out as she gallops
    tmp.setFromMatrixColumn(B.chest.matrixWorld, 2); tmp2.setFromMatrixColumn(B.hips.matrixWorld, 2); const yaw = (v) => Math.atan2(v.dot(S), v.dot(F)); s.bend = clamp(wrapAngle(yaw(tmp2) - yaw(tmp)) * 0.6, -0.5, 0.5); return s;
  }
  #wet(x, y, z) { const q = probe.pos.set(x, y, z); return y < 0 || this.game.level.soak?.depth(probe) > 0.02; }
  /** Dry, level, open ground next to her. */
  #spot(p) { const L = this.game.level, ph = L.physics, pup = this.game.pup; for (const r of [0.42, 0.55, 0.7]) for (const a of [1.35, -1.35, 1.9, -1.9, 0.8, -0.8]) { const s = a * this.side, x = p.pos.x + Math.sin(p.yaw + s) * r, z = p.pos.z + Math.cos(p.yaw + s) * r, g = ph.ground(x, z, p.pos.y + 0.12).y; if (Math.abs(g - p.pos.y) > 0.14 || this.#wet(x, g, z) || ph.solid(x, g + 0.12, z, 0.12) || (pup?.group.visible && flat(pup.pos, { x, z }) < 0.4)) continue; const u = Math.abs(ph.ground(x + 0.1, z, g + 0.1).y - ph.ground(x - 0.1, z, g + 0.1).y), v = Math.abs(ph.ground(x, z + 0.1, g + 0.1).y - ph.ground(x, z - 0.1, g + 0.1).y); if (Math.max(u, v) > 0.09) continue; return new V(x, g, z); } return null; }
  /** Somewhere on the ground outside the picture, not far from her. */
  #behind(p) { const G = this.game, ph = G.level.physics, c = G.camera, a0 = Math.atan2(c.position.x - p.pos.x, c.position.z - p.pos.z); for (const d of [7, 5, 4]) for (const a of [0, 0.5, -0.5, 1, -1]) { const x = p.pos.x + Math.sin(a0 + a) * d, z = p.pos.z + Math.cos(a0 + a) * d, g = ph.ground(x, z, p.pos.y + 0.8).y; if (Math.abs(g - p.pos.y) > 0.9 || this.#wet(x, g, z) || ph.solid(x, g + 0.15, z, 0.15) || !this.unseen(tmp.set(x, g, z))) continue; this.pos.set(x, g, z); this.yaw = a0 + a + Math.PI; this.v = 0; return true; } return false; }
  unseen(q) { const c = this.game.camera; c.updateMatrixWorld(); const s = tmp2.copy(q); s.y += 0.08; const far = s.distanceTo(c.position); s.applyMatrix4(c.matrixWorldInverse); const h = -s.z * Math.tan((c.fov * Math.PI) / 360); return far > 26 || s.z > 0.3 || Math.abs(s.x) > h * c.aspect + 0.35 || Math.abs(s.y) > h + 0.35; }

  /** A step over the ground toward q. Gives back whether it got on. */
  walk(q, v, dt) {
    const P = this.pos, x = P.x, z = P.z, d = flat(P, q), s = Math.min(v * dt, d); this.v = damp(this.v, v, 10, dt); if (d < 0.005) return false; const to = Math.atan2(q.x - x, q.z - z); this.yaw = dampAngle(this.yaw, to, 13, dt); const k = clamp(1.25 - Math.abs(wrapAngle(to - this.yaw)) * 0.8, 0.1, 1); P.x += ((q.x - x) / d) * s * k; P.z += ((q.z - z) / d) * s * k; const ph = this.game.level.physics; if (!this.ghost) ph.resolve(P, 0.08, 0.14, 0.22); const g = ph.ground(P.x, P.z, P.y + 0.3).y; if (P.y - g > 1.2) { P.x = x; P.z = z; return false; } P.y = damp(P.y, g, 20, dt); return d - flat(P, q) > s * 0.2;
  }
  /** Stands or lies where it is, along the slope. s as for the body. `floor(x, z, y)`: how high the ground is that can be seen, if that is not the ground she walks on. */
  stand(dt, s, floor) {
    const ph = this.game.level.physics, P = this.pos, H = floor || ((x, z, y) => ph.ground(x, z, y + 0.16).y), a = Math.sin(this.yaw), b = Math.cos(this.yaw), l = 0.075, w = 0.05, k = (v) => clamp(v - P.y, -0.1, 0.1), f = k(H(P.x + a * l, P.z + b * l, P.y)), h = k(H(P.x - a * l, P.z - b * l, P.y)), r = k(H(P.x + b * w, P.z - a * w, P.y)), e = k(H(P.x - b * w, P.z + a * w, P.y));
    F.set(a * 2 * l, f - h, b * 2 * l).normalize(); S.set(b * 2 * w, r - e, -a * 2 * w).normalize(); U.crossVectors(F, S).normalize(); this.n.lerp(U, 1 - Math.exp(-12 * dt)).normalize(); F.set(a, 0, b); F.addScaledVector(this.n, -F.dot(this.n)).normalize(); S.crossVectors(this.n, F); this.group.quaternion.setFromRotationMatrix(m4.makeBasis(S, this.n, F)); this.group.position.set(P.x, P.y + clamp((f + h) * 0.25, -0.02, 0.02), P.z); this.group.visible = true; this.body.pose(dt, s);
  }
  #climb(to) { this.mode = to ? 'down' : 'up'; this.t = 0; this.then = null; this.from.p.copy(this.group.position); this.from.q.copy(this.group.quaternion); if (to) { this.pos.copy(to); const p = this.game.player, a = Math.atan2(to.x - p.pos.x, to.z - p.pos.z); this.yaw = a + clamp(wrapAngle(p.yaw - a), -0.7, 0.7); this.n.copy(UP); this.v = 0; } this.game.audio.hiss({ f0: 2300, f1: 1500, t: 0.09, g: 0.018, q: 0.8 }); this.game.audio.hiss({ f0: 2000, f1: 1400, t: 0.08, g: 0.014, q: 0.8, delay: 0.22 }); }

  update(dt) {
    const G = this.game, p = G.player, g = this.group, M = this.mode, h = this.how; if (M === 'free') return; if (G.state === 'title' || G.state === 'choose' || G.state === 'loading' || !p.model) { g.visible = false; if (!this.on) this.mode = 'free'; else this.mode = 'ride'; return; }
    this.t += dt; if (this.nodT >= 0 && (this.nodT += dt) > 2.2) this.nodT = -1; const calm = p.speed < 0.3 && p.grounded; h.v = 0; h.cling = h.flat = h.bend = h.curl = h.gape = 0; h.doze = false; h.nod = this.nodT >= 0 ? nod(this.nodT) : 0;
    if (G.state === 'play' && G.input.hit('meow') && flat(this.pos, p.pos) < 25) this.answer = 0.6; if (this.answer > 0 && (this.answer -= dt) <= 0) this.bow(); if (calm && M !== 'chase' && (this.next -= dt) < 0) { this.next = rnd(14, 34); this.bow(); }
    if ((this.glance -= dt) < 0) { this.glance = rnd(1.2, 4.5); this.look = rnd(-1, 1) * (calm ? 0.9 : 0.35); this.tilt = rnd(-0.2, 0.35); } h.look = this.look; h.tilt = this.tilt;
    if (M === 'ride' || M === 'up' || M === 'down') {
      const s = this.#back(p), run = smooth(2, 7, p.speed); if (M !== 'down') this.pos.copy(p.pos); h.cling = 1; h.bend = s.bend; h.curl = -s.bend * 1.4 - clamp((p.turn || 0) * 0.12, -0.5, 0.5) * run; if (run > 0.4) { h.look *= 0.3; h.tilt = -0.15; }
      if (M === 'ride') { g.position.copy(s.p); g.quaternion.copy(s.q); this.body.pose(dt, h); g.visible = p.model.group.visible; if (this.wait > 0) this.wait -= dt; else if (this.#sunny(p)) { const at = this.#spot(p); this.wait = 3; if (at) { this.side = -this.side; this.#climb(at); } } return; }
      // Up her side, or down it: a short way round the ribs
      const u = clamp(this.t / (M === 'up' ? 0.42 : 0.85)), e = smooth(0, 1, u), v = 1 - e, up = M === 'up'; if (up) { g.position.lerpVectors(this.from.p, s.p, e); g.quaternion.slerpQuaternions(this.from.q, s.q, e); } else { qa.setFromAxisAngle(UP, this.yaw); qb.setFromAxisAngle(S.set(1, 0, 0), 0.95 * Math.sin(Math.PI * clamp(e * 1.15))); qa.multiply(qb); g.position.lerpVectors(this.from.p, this.pos, e); g.quaternion.slerpQuaternions(this.from.q, qa, smooth(0, 0.6, u)); }
      g.position.y += Math.sin(Math.PI * e) * (up ? 0.10 : 0.05); h.v = 0.8 * Math.sin(Math.PI * u); h.cling = up ? e : v; this.body.pose(dt, h); g.visible = p.model.group.visible || !up; if (u >= 1) { this.mode = up ? 'ride' : this.then || 'bask'; this.t = 0; this.then = null; this.wait = 6; } return;
    }
    if (M === 'bask') {
      const d = flat(this.pos, p.pos), want = p.yaw + this.side * -0.25; this.v = damp(this.v, 0, 8, dt); if (this.t > 0.3 && this.t < 3) this.yaw = dampAngle(this.yaw, want, 1.6, dt); h.v = this.t < 1.6 ? 0.15 : 0; h.flat = smooth(1.2, 2.4, this.t); h.doze = this.t > 9 && this.nodT < 0; if (h.doze) { h.look *= 0.2; h.tilt = -0.2; } h.curl = this.side * 0.35; this.stand(dt, h); if (!p.host && calm && p.idle > 0.4 && d < 1.3) return; if (!p.host && d < 0.62 && p.speed < 2.5) { if (d < 0.32 || p.speed > 0.6) this.#climb(null); return; } this.mode = 'chase'; this.t = 0; this.late = 0; return;
    }
    if (M === 'chase') {
      const host = p.host, d = flat(this.pos, p.pos), up = Math.abs(p.pos.y - this.pos.y), ok = this.walk(p.pos, clamp(Math.max(d * 3, p.speed * 1.5), 1.6, 11), dt); this.late = ok ? 0 : this.late + dt; h.v = this.v; h.look = 0; this.stand(dt, h);
      if (d < 0.40 && up < 0.5 && !host) { this.#climb(null); return; } if (host || this.t > 6 || this.late > 0.5 || up > 2 || !p.grounded && this.t > 3) { this.t = 9; this.mode = 'ride'; } return;
    }
    // Off it goes, away from her and out of the picture
    if (!this.to || this.t < dt * 1.5) { const a = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z), ph = G.level.physics; let best = null, far = 0; for (let i = 0; i < 12; i++) { const s = a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.4; let y = this.pos.y, l = 0; for (; l < 12; l += 0.4) { const x = this.pos.x + Math.sin(s) * l, z = this.pos.z + Math.cos(s) * l, k = ph.ground(x, z, y + 0.3).y; if (Math.abs(k - y) > 0.3 || this.#wet(x, k, z) || ph.solid(x, k + 0.12, z, 0.1)) break; y = k; } if (l - i * 0.4 > far) { far = l - i * 0.4; best = tmp.set(this.pos.x + Math.sin(s) * l, 0, this.pos.z + Math.cos(s) * l).clone(); } } this.to = best || this.pos.clone(); }
    const ok = this.walk(this.to, 5.5, dt); h.v = this.v; h.look = 0; this.stand(dt, h); if (this.unseen(this.pos) || (!ok && this.t > 0.6) || this.t > 5) { this.to = null; this.#gone(); }
  }
  /** Time to climb down: she has been sitting for a while, outdoors, where it is warm. */
  #sunny(p) { const G = this.game, L = G.level; return G.state === 'play' && !p.host && p.grounded && p.idle > 6.5 && p.model.group.visible && WARM.includes(L.id) && (L.indoors?.(p) ?? 0) < 0.1; }
}
