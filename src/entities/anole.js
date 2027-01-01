import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, smooth, wrapAngle } from '../core/util.js';
import { CAT_SCALE } from './catModel.js';
import { both, hex, mix, nearShade, rig, through } from './plume.js';
import { legBones, limb, stand, tube } from './crabs.js';
import { BARE, FAN, GRAINED, HEAD, lid, ownHide, wide } from './reptiles.js';

// A silver key anole, Anolis scriptus, the lizard of Salt Cay's walls and trees: slender, with a long head, a tail much longer than its body, pads under its toes, and a throat fan that only the males have, yellow at the root and orange at the edge.
// This is an old male, and a good deal bigger than life, so that he can be seen on his stone. When it is cold or frightened it turns dark brown. It looks toward +z and stands at y = 0. From the snout to the root of the tail it is 20 cm long here, times SIZE.

const TAIL = 26, LINK = 0.0122, ROOT = -0.074, END = ROOT - TAIL * LINK;
const ARMS = [{ hip: [0.0105, 0.0295, 0.040], az: 0.12, a: 0.0275, l: 0.0290, r: 0.0360 }, { hip: [0.0095, 0.0275, -0.058], az: 0.62, a: 0.0390, l: 0.0400, r: 0.0470 }];
const C = { back: hex(0x8a7a5e), flank: hex(0x9d8c6e), low: hex(0xd6cdb8), dark: hex(0x43352a), head: hex(0x9a7552), rust: hex(0xa8653f), lip: hex(0xc9c0ab), leg: hex(0x93805f), toe: hex(0x9b8259), claw: hex(0x2c2418), mouth: hex(0xb8565c), eye: hex(0x9a7a3a), ring: hex(0xd9cba6), fan: hex(0xf0b42c), edge: hex(0xe8621a), dot: hex(0xfbeeb4) };
const FANAT = [0, 0.0335, 0.0790];
const bones = () => { const B = [['body', null, [0, 0.030, 0]], ['rump', 'body', [0, 0.029, -0.018]], ['neck', 'body', [0, 0.035, 0.050]], ['head', 'neck', [0, 0.0405, 0.068]], ['jaw', 'head', [0, 0.0385, 0.073]], ['lid', 'head', [0, 0.0478, 0.0920]], ['fan', 'head', FANAT], ...legBones(ARMS).map(([k, up, at]) => [k, up === 'body' && k[3] === '1' ? 'rump' : up, at])]; ARMS.forEach((L, i) => both((s, k) => B.push([`toe${i}${k}`, `shin${i}${k}`, limb(L, s).foot]))); for (let i = 0; i < TAIL; i++) B.push(['t' + i, i ? 't' + (i - 1) : 'rump', [0, 0.0285, ROOT - i * LINK]]); return B; };

function anole(M) {
  const far = M.far, L = []; // from the tip of the tail to the neck: [x, y, z, half width, up, down, size of a scale]
  for (let i = 0, k = far ? 8 : 16; i <= k; i++) { const t = i / k, r = lerp(0.0007, 0.0084, t ** 1.25); L.push([0, 0.0285, lerp(END, ROOT - 0.004, t), r * 0.92, r * 1.06, r, lerp(0.0008, 0.0012, t)]); }
  L.push([0, 0.0285, -0.066, 0.0098, 0.0096, 0.0098, 0.0012], [0, 0.0288, -0.052, 0.0124, 0.0110, 0.0118, 0.0011], [0, 0.0294, -0.032, 0.0144, 0.0124, 0.0138, 0.0011], [0, 0.0300, -0.008, 0.0156, 0.0132, 0.0150, 0.0011], [0, 0.0303, 0.014, 0.0152, 0.0130, 0.0148, 0.0011], [0, 0.0312, 0.034, 0.0134, 0.0122, 0.0136, 0.0010], [0, 0.0340, 0.049, 0.0110, 0.0110, 0.0118, 0.0010], [0, 0.0376, 0.061, 0.0106, 0.0106, 0.0106, 0.0010], [0, 0.0402, 0.071, 0.0118, 0.0104, 0.0098, 0.0010]);
  const W = (z) => { if (z < ROOT + LINK * 0.5) { const q = (ROOT - z) / LINK + 0.5, j = clamp(Math.floor(q), 0, TAIL - 1), f = smooth(0, 1, q - j); return j ? ['t' + (j - 1), 1 - f, 't' + j, f] : ['rump', 1 - f, 't0', f]; } const a = smooth(0.006, -0.042, z), f = smooth(0.032, 0.058, z), g = smooth(0.058, 0.073, z); return z < 0.006 ? ['body', 1 - a, 'rump', a] : z < 0.058 ? ['body', 1 - f, 'neck', f] : ['neck', 1 - g, 'head', g]; };
  const N = L.length - 1, Z = (t) => { const R = t * N, i = Math.min(N - 1, Math.floor(R)); return lerp(L[i][2], L[i + 1][2], R - i); };
  M.loft(L, 28, 4, (t, c, x, y, z) => { const low = smooth(-0.10, -0.70, c), top = smooth(0.15, 0.8, c), T = smooth(-0.066, -0.100, z), body = mix(mix(C.flank, C.back, smooth(-0.1, 0.55, c)), C.low, low); return [mix(body, C.rust, smooth(0.036, 0.066, z) * top * 0.45), C.dark, GRAINED, (1 - low) * (T > 0 ? lerp(0.90, 0.96, T) : smooth(-0.05, 0.5, c) * smooth(0.058, 0.040, z) * 0.92)]; }, (t) => W(Z(t)));

  // The skull, and under it a jaw that can open. The line where they meet is the mouth
  const H = ['head', 1], J = ['jaw', 1], plates = (rows, k, m, col, w, size) => { const from = M.q.length / 4; M.loft(rows, k, m, col, w); for (let i = from; i < M.q.length / 4; i++) M.q[i * 4 + 1] = size(M.p[i * 3 + 2]); };
  const F = [[0, 0.0418, 0.0680, 0.0114, 0.0100, 0.0052, 1], [0, 0.0424, 0.0765, 0.0140, 0.0110, 0.0052, 1], [0, 0.0423, 0.0850, 0.0146, 0.0113, 0.0046, 1], [0, 0.0417, 0.0935, 0.0128, 0.0104, 0.0038, 1], [0, 0.0410, 0.1015, 0.0103, 0.0082, 0.0034, 1], [0, 0.0404, 0.1090, 0.0083, 0.0062, 0.0030, 1], [0, 0.0400, 0.1155, 0.0066, 0.0048, 0.0027, 1], [0, 0.0397, 0.1210, 0.0046, 0.0034, 0.0022, 1], [0, 0.0395, 0.1240, 0.0020, 0.0016, 0.0012, 1], [0, 0.0394, 0.1244, 0.0002, 0.0002, 0.0002, 1]];
  plates(F, 28, 3, (t, c, x, y, z) => { const crown = smooth(0.35, 0.9, c), mask = smooth(0.0030, 0.0008, Math.abs(y - 0.0462)) * smooth(0.090, 0.082, z); return [mix(mix(C.lip, C.head, smooth(-0.3, 0.35, c)), C.rust, crown * 0.35), C.dark, HEAD, -0.15 + mask * 0.40]; }, () => H, (z) => lerp(0.0019, 0.0027, smooth(0.088, 0.112, z)));
  const U = [[0, 0.0380, 0.0700, 0.0108, 0.0050, 0.0072, 1], [0, 0.0382, 0.0785, 0.0134, 0.0042, 0.0080, 1], [0, 0.0381, 0.0865, 0.0136, 0.0030, 0.0070, 1], [0, 0.0379, 0.0945, 0.0117, 0.0024, 0.0056, 1], [0, 0.0377, 0.1025, 0.0094, 0.0020, 0.0046, 1], [0, 0.0375, 0.1100, 0.0075, 0.0019, 0.0037, 1], [0, 0.0374, 0.1160, 0.0058, 0.0017, 0.0028, 1], [0, 0.0373, 0.1208, 0.0036, 0.0014, 0.0018, 1], [0, 0.0372, 0.1226, 0.0002, 0.0002, 0.0002, 1]];
  plates(U, 26, 3, (t, c) => [mix(C.lip, C.low, smooth(-0.3, -0.9, c)), C.dark, HEAD, -0.10 - smooth(-0.4, -0.9, c) * 0.15], () => J, (z) => lerp(0.0020, 0.0024, smooth(0.090, 0.112, z)));
  if (!far) {
    // Inside of the mouth: a pink floor with the tongue on it
    M.loft([[0, 0.0391, 0.078, 0.0096, 0.0010, 0.0026, 1], [0, 0.0391, 0.088, 0.0112, 0.0014, 0.0026, 1], [0, 0.0387, 0.099, 0.0088, 0.0016, 0.0024, 1], [0, 0.0383, 0.110, 0.0062, 0.0012, 0.0018, 1], [0, 0.0380, 0.1175, 0.0026, 0.0006, 0.0010, 1]], 14, 2, () => [C.mouth, C.mouth, BARE], () => J);
    // The ear, a dark hole behind the corner of the mouth, and the nostrils
    both((s) => { M.stick([[s * (wide(F, 0.0720, 0.0418) - 0.0016), 0.0418, 0.0720, 0.0004], [s * (wide(F, 0.0720, 0.0418) + 0.0002), 0.0417, 0.0724, 0.0021], [s * (wide(F, 0.0720, 0.0418) + 0.0005), 0.0416, 0.0727, 0.0006]], mix(C.dark, [0.01, 0.01, 0.01], 0.75), H, 8); M.stick([[s * 0.0036, 0.0420, 0.1176, 0.0010], [s * 0.0046, 0.0424, 0.1182, 0.0007]], [0.012, 0.010, 0.008], H, 6); });
  }
  const e = [0.0092, 0.0476, 0.0918]; M.eye(e, 0.0041, C.eye, H, 14); lid(M, e, 0.0042, 0.86, 1.9, -2.0, 1.9, mix(C.ring, C.head, 0.20), [HEAD, 0.0010, 0, -0.6], H); lid(M, e, 0.0042, 0.94, 1.9, 1.7, 4.4, C.ring, [HEAD, 0.0010, 0, -0.6], H); M.lid(e, 0.0045, mix(C.head, C.ring, 0.5), ['lid', 1]);

  // The throat fan: a thin skin from the chin to the breast. Its bone folds it up against the throat
  { const nu = far ? 8 : 26, nv = far ? 3 : 12, at = []; for (let j = 0; j <= nv; j++) { const v = j / nv; at.push(Array.from({ length: nu + 1 }, (_, i) => { const u = i / nu, z = lerp(0.1060, 0.0500, u), y = lerp(0.0350, 0.0262, smooth(0.25, 1, u)), deep = 0.0400 * Math.max(0, Math.sin(Math.PI * u ** 0.86)) ** 0.62, d = v * deep, fold = far ? 0 : Math.sin(u * 40) * 0.00035 * v; return M.v(fold, y - d, z + d * 0.10 - v * (u - 0.5) * 0.004, mix(C.fan, C.edge, smooth(0.35, 1, v)), C.dot, [FAN, u * 19, v * deep / 0.0031, v], ['fan', 1]); })); } for (let j = 1; j <= nv; j++) for (let i = 0; i < nu; i++) { const a = at[j - 1][i], b = at[j - 1][i + 1], c = at[j][i], d = at[j][i + 1]; M.ix.push(a, b, c, b, d, c); } }

  ARMS.forEach((Q, i) => both((s, k) => {
    const q = limb(Q, s), A = 'leg' + i + k, B = 'shin' + i + k, T = ['toe' + i + k, 1], f = i ? 1.32 : 1, P = (u, r) => [...mix(q.hip, q.knee, u), r * f, r * f * 0.92], S = (u, r) => [...mix(q.knee, q.foot, u), r * f, r * f], row = [P(-0.22, 0.0046), P(0.06, 0.0060), P(0.42, 0.0059), P(0.8, 0.0042), [q.knee[0], q.knee[1] + 0.0004, q.knee[2], 0.0037 * f, 0.0037 * f], S(0.22, 0.0042), S(0.5, 0.0033), S(0.78, 0.0022), S(0.94, 0.0017), S(1.0, 0.0016)];
    tube(M, row, [0, 0, 1], (t) => [mix(C.leg, C.toe, smooth(0.72, 1, t) * 0.7), C.dark, GRAINED, 0, 1.002 + smooth(0.1, 0.8, Math.sin(t * 30)) * 0.75, 0], (t) => { const g = smooth(0.42, 0.60, t); return [A, 1 - g, B, g]; }, 12, 3, 0.0011);
    // Five long toes, each with a pad in the middle and a thin end with a claw. On the hind foot the fourth is by far the longest
    const o = q.foot, ys = 0.0014, toes = i ? [[-0.80, 0.012], [-0.35, 0.019], [0.05, 0.0265], [0.38, 0.0330], [1.05, 0.0175]] : [[-0.95, 0.0105], [-0.45, 0.0150], [0.0, 0.0185], [0.45, 0.0180], [1.0, 0.0125]], turn = i ? 0.35 : 0.25; M.stick([[o[0], 0.0030, o[2] - 0.0030, 0.0014 * f], [o[0], 0.0024, o[2] + 0.0004, 0.0022 * f], [o[0] + s * 0.001, 0.0018, o[2] + 0.0046, 0.0020 * f], [o[0] + s * 0.0014, 0.0014, o[2] + 0.0070, 0.0009]], mix(C.toe, C.leg, 0.45), T, far ? 4 : 8);
    toes.forEach(([a, l], j) => { if (far && j % 2) return; const g = a * 0.8 + turn, d = [s * Math.sin(g), Math.cos(g)], p = [o[0] + d[0] * 0.003, o[2] + 0.0020 + d[1] * 0.003], pt = (u, y, r) => [p[0] + d[0] * l * u, y, p[1] + d[1] * l * u, r]; M.stick([pt(0, ys + 0.0003, 0.0011), pt(0.30, ys, 0.0010), pt(0.46, ys, 0.0017), pt(0.62, ys, 0.0019), pt(0.74, ys, 0.0011), pt(0.94, ys - 0.0002, 0.0007), pt(1.05, 0.0004, 0.0001)], [mix(C.toe, C.leg, 0.4), j % 2 ? C.toe : mix(C.toe, C.dark, 0.4), C.toe, C.toe, mix(C.toe, C.dark, 0.35), mix(C.toe, C.dark, 0.5), C.claw], T, far ? 3 : 7); });
  }));
  return M;
}

const inv = new THREE.Quaternion(), BOB = [[0, 0.24], [0.30, 0.24], [0.98, 0.22], [1.30, 0.22], [1.62, 0.22]];
/** What one says to another: two quick bobs, then the throat fan opens and it bobs three times more. t seconds after it has begun, LONG in all. */
export const LONG = 2.6;
export const nod = (t) => { let k = 0; for (const [a, l] of BOB) if (t > a && t < a + l) k = Math.sin(((t - a) / l) * Math.PI); return k; };
/** How far open the throat fan is, t seconds after it has begun. */
export const fan = (t) => (t < 0 ? 0 : smooth(0.55, 0.80, t) * smooth(2.5, 2.1, t));
export function makeAnole() {
  const { group, b } = rig('anole', bones(), anole, { mid: 0.04, reach: 0.44, near: 6, mat: ownHide, shade: nearShade }), K = { cling: 0, flat: 0, look: 0, tilt: 0, bend: 0, curl: 0, gape: 0, show: 0 }; let ph = Math.random() * 9, breath = Math.random() * 9, wink = 2, dark = null;
  const me = { group, b,
    /** s: { v: speed, look and tilt: where the head turns, up is more, nod: 0..1 a bob down, fan: 0..1 throat fan open, gape: 0..1 mouth open, flat: 0..1 lies on its belly, cling: 0..1 holds on to something round, bend: how the hind part is turned against the front, curl: the tail to one side, doze: eyes closed, dark: 0..1 how dark its skin is } */
    pose(dt, s) {
      const v = s.v || 0, size = group.scale.x || 1, w = clamp(v * 2.2), step = 0.015 + 0.018 * clamp(v * 0.7), quick = Math.min(38, (v * Math.PI) / (2 * step * size)); ph += dt * quick; breath += dt * 2.3; for (const [k, r] of [['cling', 7], ['flat', 4], ['look', 9], ['tilt', 7], ['bend', 14], ['curl', 3], ['gape', 14]]) K[k] = damp(K[k], s[k] || 0, r, dt); const n = s.nod || 0, open = s.fan || 0; K.show = damp(K.show, open > 0 || n > 0 ? 1 : 0, 7, dt); const { cling, flat, look, tilt, bend, curl, gape, show } = K, low = Math.max(cling, flat * (1 - w)) * (1 - show * 0.35), air = Math.sin(breath);
      dark = dark === null ? s.dark || 0 : damp(dark, s.dark || 0, 0.9, dt); ownHide().color.setRGB(lerp(1, 0.27, dark), lerp(1, 0.20, dark), lerp(1, 0.16, dark));
      const sway = Math.sin(ph) * w, turn = sway * 0.19, lie = flat * (1 - w) * (1 - cling) * (1 - show), up = (1 - w) * (1 - low), y = -low * 0.0118 - up * 0.0072 - lie * 0.0018 + air * 0.0004 * (1 - w) - n * 0.0058, lean = -up * 0.24 - low * 0.02 - show * 0.12 + n * 0.20; b.body.position.y = 0.030 + y; b.body.rotation.set(lean, turn, 0); b.body.scale.set(1 + air * 0.010, 1, 1); b.rump.rotation.set(-lean * 0.85, -turn * 1.5 + bend, 0);
      b.neck.rotation.set(-0.16 - (1 - w) * 0.06 - tilt * 0.55 - show * 0.10 + n * 0.10, look * 0.5 - sway * 0.10, 0); b.head.rotation.set(0.20 - tilt * 0.45 + show * 0.16 + n * 0.10, look * 0.6, look * -0.10); b.jaw.rotation.x = gape * 0.55; b.fan.scale.set(1, Math.max(0.02, open), 1); b.fan.rotation.x = (1 - open) * -0.25; if ((wink -= dt) < -0.12) wink = 1.5 + Math.random() * 6; b.lid.scale.x = s.doze || wink < 0 ? 1 : 0.72;
      ARMS.forEach((L, i) => both((d, k) => { const q = (L['at' + k] ||= limb(L, d)), a = ph + (i ? Math.PI : 0) + (d > 0 ? 0 : Math.PI), lift = Math.max(0, Math.sin(a)) * 0.010 * w, x0 = q.foot[0] + d * (cling * -0.002 + lie * 0.010), z0 = q.foot[2] - Math.cos(a) * step * w + lie * (i ? -0.014 : 0.006), yaw = i ? turn - turn * 1.5 + bend : turn, c = Math.cos(yaw), m = Math.sin(yaw), tip = i ? lean * 0.15 : lean; stand(b, i, k, L, x0 * c - z0 * m, lift - y + (i ? tip * (z0 + 0.018) - Math.sin(lean) * 0.018 : tip * z0 * 0.95) - cling * 0.0085, z0 * c + x0 * m); const T = b[`toe${i}${k}`]; inv.copy(b[`leg${i}${k}`].quaternion).multiply(b[`shin${i}${k}`].quaternion).invert(); T.quaternion.copy(inv); T.rotateZ(-d * cling * 0.55); T.rotateX(-tip + lift * 34); }));
      // The tail comes down to the ground and lies there, or follows her back
      for (let i = 0; i < TAIL; i++) { const u = i / (TAIL - 1), free = 1 - low; b['t' + i].rotation.set(free * (i < 6 ? -0.032 : i < 14 ? 0.026 : 0) + low * (i < 4 ? -0.050 : i < 10 ? 0.030 : 0), Math.sin(ph - i * 0.30) * 0.085 * w + curl * lerp(0.02, 0.10, u) + Math.sin(breath * 0.31 + i * 0.22) * 0.006 * (1 - w), 0); }
    } };
  me.pose(0, {}); return me;
}

const V = THREE.Vector3, tmp = new V(), tmp2 = new V(), F = new V(), U = new V(), S = new V(), m4 = new THREE.Matrix4(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), probe = { pos: new V() }, rnd = (a, b) => a + (b - a) * Math.random(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const SIZE = 1.1, UP = new V(0, 1, 0), FORE = 0.050, HIND = -0.080, MID = -0.008, WARM = ['farm', 'beach', 'town', 'race'];

/**
 * The anole that has made friends with the cat. It rides on her back, holding on to her fur, wherever she goes. Where it is warm it climbs down when she sits for a while,
 * and lies in the sun next to her until she walks on. Where it is cold it stays up there and turns dark. It can be sent home and called again, see core/buddies.js.
 * `mode`: 'ride', 'down' and 'up' (climbing), 'bask', 'chase' (running after her), 'bye' (running off), or 'free', then somebody else moves it: see levels/beach/anole.js.
 */
export class Anole {
  constructor(game) {
    this.game = game; const m = (this.body = makeAnole()), g = (this.group = m.group); g.scale.setScalar(SIZE); g.visible = false; game.level.scene.add(g); this.pos = new V(); this.yaw = 0; this.v = 0; this.on = false; this.mode = 'free'; this.t = 0; this.nodT = -1; this.next = 8; this.glance = 0; this.look = 0; this.tilt = 0; this.seat = { p: new V(), q: new THREE.Quaternion(), bend: 0 }; this.from = { p: new V(), q: new THREE.Quaternion() }; this.n = new V(0, 1, 0); this.how = {}; this.side = 1; this.scare = 0;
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
  /** For a scene with somebody else, see pairs.js: meanwhile that says where he is and how he looks. ride(): he is back on her. down(): he is somewhere else, and comes after her */
  /** `by(dt, h)`: who moves him meanwhile, if that is not done from outside */
  lend(by = null) { this.mode = 'lent'; this.t = 0; this.nodT = -1; this.by = by; }
  ride() { this.mode = 'ride'; this.t = 9; this.wait = 6; }
  down() { this.mode = 'chase'; this.t = 0; this.late = 0; this.v = 0; this.yaw = this.game.player.yaw; }
  /** Where he sits when he is on her: { p, q } */
  back(p) { return this.#back(p); }
  /** A loud noise */
  startle(loud = 1) { this.scare = Math.max(this.scare, 0.5 + loud * 0.5); }
  /** Shows its throat fan, as they do to say who they are. */
  bow() { if (this.nodT < 0) this.nodT = 0; }

  /** Where it sits: on her back, along the spine from the hips to the shoulders. The skin there is measured on the cat it rides on. */
  #back(p) {
    const m = p.model, B = m.bones, s = this.seat; if (this.fit !== m) { this.fit = m; const f = m.real?.field, top = (z) => { let y = f ? 0.5 : 0.392; if (f) while (y > 0.25 && f(0, y, z) > 0) y -= 0.001; return y; }; this.rest = [[B.chest, FORE], [B.chest, MID], [B.hips, MID], [B.hips, HIND]].map(([b, z]) => [b, new V(0, top(z) - 0.3 + (f ? 0.011 : 0.005), z - (b === B.chest ? 0.04 : -0.1))]); }
    B.chest.updateWorldMatrix(true, false); B.hips.updateWorldMatrix(true, false); const [a, b, c, d] = this.rest.map(([k, v], i) => (this.pts ||= [new V(), new V(), new V(), new V()])[i].copy(v).applyMatrix4(k.matrixWorld)); F.copy(a).sub(d).normalize(); s.p.copy(b).add(c).multiplyScalar(0.5);
    U.setFromMatrixColumn(B.chest.matrixWorld, 1).normalize().add(tmp.setFromMatrixColumn(B.hips.matrixWorld, 1).normalize()); U.addScaledVector(F, -U.dot(F)).normalize(); S.crossVectors(U, F); m4.makeBasis(S, U, F); s.q.setFromRotationMatrix(m4); s.p.addScaledVector(U, clamp(tmp.copy(a).sub(s.p).dot(U) * 0.65, -0.03, 0.03)); // her back bends in and out as she gallops
    tmp.setFromMatrixColumn(B.chest.matrixWorld, 2); tmp2.setFromMatrixColumn(B.hips.matrixWorld, 2); const yaw = (v) => Math.atan2(v.dot(S), v.dot(F)); s.bend = clamp(wrapAngle(yaw(tmp2) - yaw(tmp)) * 0.6, -0.5, 0.5); return s;
  }
  #wet(x, y, z) { const q = probe.pos.set(x, y, z); return y < 0 || this.game.level.soak?.depth(probe) > 0.02; }
  /** Dry, level, open ground next to her. */
  #spot(p) { const L = this.game.level, ph = L.physics, near = this.game.buddies.pack; for (const r of [0.42, 0.55, 0.7]) for (const a of [1.35, -1.35, 1.9, -1.9, 0.8, -0.8]) { const s = a * this.side, x = p.pos.x + Math.sin(p.yaw + s) * r, z = p.pos.z + Math.cos(p.yaw + s) * r, g = ph.ground(x, z, p.pos.y + 0.12).y; if (Math.abs(g - p.pos.y) > 0.14 || this.#wet(x, g, z) || ph.solid(x, g + 0.12, z, 0.12) || near.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.25)) continue; const u = Math.abs(ph.ground(x + 0.1, z, g + 0.1).y - ph.ground(x - 0.1, z, g + 0.1).y), v = Math.abs(ph.ground(x, z + 0.1, g + 0.1).y - ph.ground(x, z - 0.1, g + 0.1).y); if (Math.max(u, v) > 0.09) continue; return new V(x, g, z); } return null; }
  /** Somewhere on the ground outside the picture, not far from her. */
  #behind(p) { const G = this.game, ph = G.level.physics, c = G.camera, a0 = Math.atan2(c.position.x - p.pos.x, c.position.z - p.pos.z); for (const d of [7, 5, 4]) for (const a of [0, 0.5, -0.5, 1, -1]) { const x = p.pos.x + Math.sin(a0 + a) * d, z = p.pos.z + Math.cos(a0 + a) * d, g = ph.ground(x, z, p.pos.y + 0.8).y; if (Math.abs(g - p.pos.y) > 0.9 || this.#wet(x, g, z) || ph.solid(x, g + 0.15, z, 0.15) || !this.unseen(tmp.set(x, g, z))) continue; this.pos.set(x, g, z); this.yaw = a0 + a + Math.PI; this.v = 0; return true; } return false; }
  unseen(q) { const c = this.game.camera; c.updateMatrixWorld(); const s = tmp2.copy(q); s.y += 0.08; const far = s.distanceTo(c.position); s.applyMatrix4(c.matrixWorldInverse); const h = -s.z * Math.tan((c.fov * Math.PI) / 360); return far > 26 || s.z > 0.3 || Math.abs(s.x) > h * c.aspect + 0.35 || Math.abs(s.y) > h + 0.35; }

  /** A step over the ground toward q. Gives back whether it got on. */
  walk(q, v, dt) {
    const P = this.pos, x = P.x, z = P.z, d = flat(P, q), s = Math.min(v * dt, d); this.v = damp(this.v, v, 10, dt); if (d < 0.005) return false; const to = Math.atan2(q.x - x, q.z - z); this.yaw = dampAngle(this.yaw, to, 13, dt); const k = clamp(1.25 - Math.abs(wrapAngle(to - this.yaw)) * 0.8, 0.1, 1); P.x += ((q.x - x) / d) * s * k; P.z += ((q.z - z) / d) * s * k; const ph = this.game.level.physics; if (!this.ghost) ph.resolve(P, 0.06, 0.12, 0.22); const g = ph.ground(P.x, P.z, P.y + 0.3).y; if (P.y - g > 1.2) { P.x = x; P.z = z; return false; } P.y = damp(P.y, g, 20, dt); return d - flat(P, q) > s * 0.2;
  }
  /** Stands or lies where it is, along the slope. s as for the body. `floor(x, z, y)`: how high the ground is that can be seen, if that is not the ground she walks on. */
  stand(dt, s, floor) {
    const ph = this.game.level.physics, P = this.pos, H = floor || ((x, z, y) => ph.ground(x, z, y + 0.16).y), a = Math.sin(this.yaw), b = Math.cos(this.yaw), l = 0.08, w = 0.05, k = (v) => clamp(v - P.y, -0.1, 0.1), f = k(H(P.x + a * l, P.z + b * l, P.y)), h = k(H(P.x - a * l, P.z - b * l, P.y)), r = k(H(P.x + b * w, P.z - a * w, P.y)), e = k(H(P.x - b * w, P.z + a * w, P.y));
    F.set(a * 2 * l, f - h, b * 2 * l).normalize(); S.set(b * 2 * w, r - e, -a * 2 * w).normalize(); U.crossVectors(F, S).normalize(); this.n.lerp(U, 1 - Math.exp(-12 * dt)).normalize(); F.set(a, 0, b); F.addScaledVector(this.n, -F.dot(this.n)).normalize(); S.crossVectors(this.n, F); this.group.quaternion.setFromRotationMatrix(m4.makeBasis(S, this.n, F)); this.group.position.set(P.x, P.y + clamp((f + h) * 0.25, -0.02, 0.02), P.z); this.group.visible = true; this.body.pose(dt, s);
  }
  #climb(to) { this.mode = to ? 'down' : 'up'; this.t = 0; this.then = null; this.from.p.copy(this.group.position); this.from.q.copy(this.group.quaternion); if (to) { this.pos.copy(to); const p = this.game.player, a = Math.atan2(to.x - p.pos.x, to.z - p.pos.z); this.yaw = a + clamp(wrapAngle(p.yaw - a), -0.7, 0.7); this.n.copy(UP); this.v = 0; } this.game.audio.hiss({ f0: 2300, f1: 1500, t: 0.09, g: 0.018, q: 0.8 }); this.game.audio.hiss({ f0: 2000, f1: 1400, t: 0.08, g: 0.014, q: 0.8, delay: 0.22 }); }

  update(dt) {
    const G = this.game, p = G.player, g = this.group, M = this.mode, h = this.how; if (M === 'free') return; if (G.state === 'title' || G.state === 'choose' || G.state === 'loading' || !p.model) { g.visible = false; if (!this.on) this.mode = 'free'; else this.mode = 'ride'; return; }
    this.t += dt; if (this.nodT >= 0 && (this.nodT += dt) > LONG) this.nodT = -1; const calm = p.speed < 0.3 && p.grounded; h.v = 0; h.cling = h.flat = h.bend = h.curl = h.gape = 0; h.doze = false; h.nod = this.nodT >= 0 ? nod(this.nodT) : 0; h.fan = fan(this.nodT); this.scare = Math.max(0, this.scare - dt / 6); h.dark = Math.max(this.scare, WARM.includes(G.level.id) ? 0 : 0.85 * (1 - (G.level.indoors?.(p.pos) || 0)));
    if (G.state === 'play' && G.input.hit('meow') && flat(this.pos, p.pos) < 25) this.answer = 0.6; if (this.answer > 0 && (this.answer -= dt) <= 0) this.bow(); if (calm && M !== 'chase' && (this.next -= dt) < 0) { this.next = rnd(14, 34); this.bow(); }
    if ((this.glance -= dt) < 0) { this.glance = rnd(1.2, 4.5); this.look = rnd(-1, 1) * (calm ? 0.9 : 0.35); this.tilt = rnd(-0.2, 0.35); } h.look = this.look; h.tilt = this.tilt; if (M === 'lent') { this.by?.(dt, h); return; }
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
  #sunny(p) { const G = this.game, L = G.level; return G.state === 'play' && !p.host && p.grounded && p.idle > 6.5 && p.model.group.visible && WARM.includes(L.id) && (L.indoors?.(p.pos) || 0) < 0.1; }
}
