import { clamp, damp, lerp, noise2, smooth } from '../core/util.js';
import { BARE, both, BONES, DOWN, EDGE, hex, mix, n, rig, SMALL, spread, STRIPE, wing } from './plume.js';
import { fan, tip } from './waterbirds.js';

// Birds on long legs in the salt ponds, after the photos: egrets and herons. They look toward +z, their feet stand at y = 0. size 1 is a great egret, one meter tall.

const W = hex(0xf5f3ee), P = hex(0xe8e5dd), K = hex(0x141315), G = hex(0x6f7883), Gl = hex(0x98a1a9), S1 = hex(0x3a4048), Tn = hex(0x9a7a68), Tl = hex(0xbfa390), Ru = hex(0x74432f), Rl = hex(0x9a6a50), Sl = hex(0x565e69), white = { body: () => [W, P], neck: () => [W, P], cover: () => [W, W], quill: () => [W, W, W], thigh: [W, P] };
/** body, neck: the plumage, (part, up, x, y, z, noise) to [color, edge]. bill: above, below, tip. thick: how full the neck is, short: how long. plumes: long thin feathers [on the breast, on the nape, on the back] */
export const HERONS = {
  great: { ...white, size: 1, bill: [hex(0xe9a21c), hex(0xf0b02a), hex(0xd98d18)], lore: hex(0xc9b84a), eye: hex(0xf0d24a), leg: hex(0x1a191a), foot: hex(0x1a191a), thick: 1, plumes: [0, 0, 0] },
  snowy: { ...white, size: 0.66, bill: [K, hex(0x2a2724), K], lore: hex(0xf0b91e), eye: hex(0xf2cf3c), leg: hex(0x1b1a1b), foot: hex(0xe5b41e), thick: 1.10, plumes: [10, 9, 0] },
  cattle: { ...white, size: 0.52, neck: (t, up, x, y, z, v) => [mix(W, hex(0xe9cf9f), t > 14.5 ? smooth(0.2, 0.8, up) * 0.7 : 0.05), P], bill: [hex(0xe0a22c), hex(0xe8ae38), hex(0xd99a2a)], lore: hex(0xdcae40), eye: hex(0xf0cf4a), leg: hex(0x5b5636), foot: hex(0x3a3826), thick: 1.55, short: 0.72, plumes: [0, 0, 0] },
  reddish: {
    size: 0.80, body: (t, up, x, y, z, v) => [mix(Sl, S1, v * 0.5), mix(Sl, Gl, 0.35)], neck: (t, up, x, y, z, v) => [mix(Ru, hex(0x553024), v * 0.6), Rl], cover: (t, q, v) => [mix(Sl, S1, 0.2 + v * 0.4), hex(0x8b929a)], quill: () => [S1, mix(S1, Sl, 0.5), hex(0x7b828a)], thigh: [Sl, Gl], bill: [hex(0xd98f8a), hex(0xe0a09a), K], lore: hex(0xb98a94), eye: hex(0xf1e7c8), leg: hex(0x3f4a5a), foot: hex(0x2f3742), thick: 1.42, plumes: [14, 12, 8], long: Rl, back: hex(0x8d8a90), shaggy: true,
  },
  blue: {
    size: 1.26, thick: 1.15, plumes: [16, 0, 10], long: hex(0xcfccc6), back: hex(0xa9b0b6), bill: [hex(0x4a4a4c), hex(0xd99a30), hex(0xb58a3a)], lore: hex(0x5f676a), eye: hex(0xf2c62a), leg: hex(0x7a6a50), foot: hex(0x5b4f3f), thigh: [hex(0x8c5f48), hex(0xa87f66)], crown: true,
    body: (t, up, x, y, z, v) => { const low = smooth(-0.35, -0.7, up), k = low * smooth(0.35, 0.65, n(x * 160, z * 24)); return [mix(mix(mix(G, S1, v * 0.35), W, low * 0.8), K, k * 0.8), mix(Gl, W, low * 0.6)]; },
    neck: (t, up, x, y, z, v) => { const front = smooth(-0.55, -0.85, up), dash = front * smooth(0.50, 0.62, noise2(x * 260 + 40, y * 70 + 9)); const c = mix(mix(Tn, mix(Tn, G, 0.4), v * 0.5), W, front * 0.85), cheek = Math.max(smooth(13.2, 14.6, t) * smooth(0.75, 0.2, up), smooth(14, 15, t)), band = smooth(0.26, 0.40, up + (v - 0.5) * 0.1) * smooth(11.6, 13.0, t + (v - 0.5)) * Math.max(smooth(0.005, 0.0085, Math.abs(x)), smooth(0.200, 0.186, z)); return [mix(mix(c, W, cheek), K, band), mix(mix(mix(Tl, W, front), K, t > 14 ? 0 : dash), K, band)]; },
    cover: (t, q, v) => [mix(mix(G, Gl, 0.15 + v * 0.3), S1, smooth(0.36, 0.44, t) * 0.8), mix(G, Gl, 0.6)], quill: (far, q) => [mix(S1, K, far ? 0.6 : 0.3), mix(S1, K, 0.4), mix(G, S1, 0.4)],
  },
};

// The neck as eight short pieces, so that it bends like a hose and not like a folding rule. J: where each begins in the shape it is built in
const PATH = [[0.545, 0.090], [0.582, 0.122], [0.650, 0.166], [0.720, 0.194], [0.790, 0.191], [0.860, 0.172], [0.920, 0.173], [0.963, 0.186], [0.985, 0.200]], N = 8;
const J = (() => { const at = [], l = [0]; for (let i = 1; i < PATH.length - 2; i++) for (let j = 0; j < 12; j++) { const t = j / 12, f = (k) => { const a = PATH[i - 1][k], b = PATH[i][k], c = PATH[i + 1][k], d = PATH[i + 2][k]; return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3); }; at.push([f(0), f(1)]); } at.push(PATH[PATH.length - 2]); for (let i = 1; i < at.length; i++) l.push(l[i - 1] + Math.hypot(at[i][0] - at[i - 1][0], at[i][1] - at[i - 1][1])); return Array.from({ length: N + 1 }, (_, k) => { const s = (k / N) * l[l.length - 1]; let i = 1; while (i < l.length - 1 && l[i] < s) i++; const f = (s - l[i - 1]) / (l[i] - l[i - 1]); return [lerp(at[i - 1][0], at[i][0], f), lerp(at[i - 1][1], at[i][1], f)]; }); })();
const LEAN = Array.from({ length: N }, (_, i) => Math.atan2(J[i + 1][1] - J[i][1], J[i + 1][0] - J[i][0])), CH = ['body', ...Array.from({ length: N }, (_, i) => 'k' + i), 'head'];
/** The shapes of a neck: the lower, middle and upper part and the head, each by its angle from upright, forward is positive. */
const NECK = { tall: [0.34, -0.12, 0.04, 0], rest: [0.95, -0.85, 0.12, 0.05], hunch: [1.05, -1.95, 0.75, 0.10], peer: [1.05, 0.30, 0.75, 0.55], strike: [1.75, 1.95, 2.1, 1.95], fly: [1.30, -1.85, 1.40, 0.06] };

const spec = (H) => {
  const f = H.thick, NR = [0.040, 0.034, 0.0275, 0.0235, 0.0215, 0.0205, 0.0195, 0.0190, 0.0195], last = 18, hang = (t) => { const u = clamp(t * last - 5.5, 0, 9), i = Math.min(8, u | 0), a = u - i; return a < 0.001 ? [CH[i], 1] : [CH[i], 1 - a, CH[i + 1], a]; };
  const body = [[0, 0.427, -0.232, 0.009, 0.007, 0.007, 0.024], [0, 0.437, -0.195, 0.028, 0.020, 0.022, 0.027], [0, 0.460, -0.120, 0.053, 0.042, 0.046, 0.030], [0, 0.487, -0.040, 0.070, 0.061, 0.067, 0.031], [0, 0.515, 0.036, 0.072, 0.062, 0.072, 0.029], [0, 0.548, 0.088, 0.056, 0.050, 0.058, 0.024]], line = [...body, ...J.map(([y, z], i) => [0, y, z, NR[i] * lerp(f, 1, smooth(5, 8, i)), NR[i] * lerp(f, 1, smooth(5, 8, i)), NR[i] * lerp(f, 1, smooth(5, 8, i)), 0.018 - i * 0.0012]), [0, 0.9790, 0.204, 0.0205, 0.0195, 0.0185, 0.007], [0, 0.9785, 0.224, 0.0162, 0.0145, 0.0140, 0.006], [0, 0.9765, 0.240, 0.0098, 0.0098, 0.0102, 0.005], [0, 0.9755, 0.246, 0.0050, 0.0050, 0.0050, 0.005]];
  const cape = [[0, 0.428, -0.262, 0.016, 0.010, 0.014, 0.022], [0, 0.440, -0.212, 0.037, 0.023, 0.034, 0.026], [0, 0.463, -0.128, 0.061, 0.046, 0.063, 0.030], [0, 0.490, -0.040, 0.0760, 0.065, 0.080, 0.031], [0, 0.519, 0.032, 0.0770, 0.065, 0.082, 0.028], [0, 0.545, 0.078, 0.0630, 0.053, 0.066, 0.023], [0, 0.560, 0.098, 0.0460, 0.037, 0.048, 0.019]], low = (t) => lerp(1.62, 2.10, smooth(0.0, 0.5, t)) - 0.55 * smooth(0.75, 1, t), hd = ['head', 1], E = [0.0168, 0.9835, 0.2140];
  return {
    pivot: [0, 0.50, 0], neck: [0, 0.58, 0.12], head: [0, 0.97, 0.19], eye: E, hip: [0.034, 0.425, -0.018], hock: [0.238, -0.045], toe: 0.018, lean: 0.42, bones: J.slice(0, N).map(([y, z], i) => ['k' + i, i ? 'k' + (i - 1) : 'body', [0, y, z]]),
    make(M) {
      const S = this, coat = H.shaggy || H.crown || H.plumes[1]; M.loft(line, 22, 4, (t, up, x, y, z) => { const i = t * last, v = n(x * 80, z * 80 + y * 80); const [c0, e0] = i < 5.6 ? H.body(i, up, x, y, z, v) : H.neck(i, up, x, y, z, v), lore = smooth(0.216, 0.226, z) * smooth(0.011, 0.007, Math.abs(y - 0.9785)) * (i > 15 ? 1 : 0), c = mix(c0, H.lore, lore), e = mix(e0, H.lore, lore); return [c, e, i > 7 ? DOWN : SMALL]; }, hang);
      // The bill is a dagger, darker above, with a line where it opens
      M.loft([[0, 0.9770, 0.235, 0.0094, 0.0096, 0.0094, 0.01], [0, 0.9760, 0.258, 0.0070, 0.0078, 0.0076, 0.01], [0, 0.9725, 0.300, 0.0044, 0.0052, 0.0050, 0.01], [0, 0.9690, 0.328, 0.0024, 0.0030, 0.0030, 0.01], [0, 0.9662, 0.3455, 0.0005, 0.0006, 0.0006, 0.01]], 12, 3, (t, up) => { const c = mix(H.bill[up > 0 ? 0 : 1], H.bill[2], smooth(0.55, 0.72, t)); return [Math.abs(up + 0.02) < 0.2 ? c.map((v) => v * 0.45) : c, c, BARE]; }, () => hd);
      M.eye(E, 0.0050, H.eye, hd); M.lid(E, 0.0057, mix(H.neck(16, 0, 0.02, 0.98, 0.2, 0.5)[0], K, 0.25), ['lid', 1]); M.ring([E[0] + 0.0010, E[1], E[2]], 0.0058, 0.0009, H.lore, hd);
      if (!M.far && coat) M.coat(line, (t, up, x, y, z) => { const i = t * last; if (i < 6 || i > (H.shaggy ? 15 : 14.2) || (!H.shaggy && !H.crown)) return null; const v = n(x * 90 + 7, y * 90), [c, e] = H.neck(i, up, x, y, z, v); return { base: 0, l: H.shaggy ? 0.036 : 0.034, w: H.shaggy ? 0.0085 : 0.0068, c, r: e, pat: H.shaggy || up > -0.5 ? EDGE : STRIPE, lift: H.shaggy ? 0.0055 : 0.002, soft: 0.6, twist: (v - 0.5) * (H.shaggy ? 0.5 : 0.3) }; }, hang, { step: 0.75, gap: 0.62, seed: 3 });
      // Long thin feathers: down from the lower neck, from the nape, and over the back
      const long = H.long || W, far = M.far ? 0.4 : 1; for (let i = 0, k = H.plumes[0] * far | 0; i < k; i++) { const a = (i / (k - 1)) * 2 - 1, r = n(i * 3.7, 5); M.feather([a * 0.030, 0.572 - Math.abs(a) * 0.010 + r * 0.02, 0.150 - Math.abs(a) * 0.022 + r * 0.006], [a * 0.12, -0.92, -0.10 - r * 0.25], [1, 0, 0.1 * a], 0.105 + r * 0.05, 0.0075, long, mix(long, W, 0.3), long, ['body', 0.5, 'k0', 0.5], { tip: 1, sag: 0.004, flip: 1 }); }
      for (let i = 0, k = H.plumes[1] * far | 0; i < k; i++) { const a = n(i * 5.1, 3) * 2 - 1, u = n(i * 2.7, 8), c = mix(H.neck(14, 1, 0, 0.98, 0.18, u)[0], W, 0.15); M.feather([a * 0.010, 0.991 - u * 0.016, 0.182 - u * 0.006], [a * 0.35, -0.45 - u * 0.4, -1], [1, 0, 0.3 * a], 0.032 + 0.022 * n(i, 5), 0.0044, c, c, c, hd, { tip: 1, sag: 0.010, up: 0.0007 }); }
      if (H.crown) for (let i = 0; i < (M.far ? 1 : 4); i++) M.feather([(i - 1.5) * 0.0035, 0.983 - (i % 2) * 0.003, 0.176], [(i - 1.5) * 0.05, -0.72, -1], [1, 0, 0], 0.085 - (i % 3) * 0.02, 0.0030, K, K, K, hd, { tip: 1, sag: 0.022, up: 0.0006 });
      for (let i = 0, k = H.plumes[2] * far | 0; i < k; i++) { const a = (i / (k - 1)) * 2 - 1; M.feather([a * 0.050, 0.572 - Math.abs(a) * 0.020, 0.010 - n(i, 4) * 0.03], [a * 0.10, -0.36, -1], [1, 0.1 * -a, 0], 0.20 + 0.05 * n(i, 9), 0.0095, H.back, mix(H.back, W, 0.2), H.back, ['body', 1], { tip: 1, sag: 0.016 }); }
      both((s, k) => {
        const Fk = ['fold' + k, 1], top = (t) => 0.20 + 0.25 * smooth(0.75, 1, t); M.shell(cape, s, top, low, 0.008, (t, up, x, y, z) => { const v = n(z * 60, y * 80), [c] = H.cover(0.1, 0.4, v); return [H.crown && t > 0.90 && up < 0.3 ? hex(0x8a5236) : c, H.body(3, 1, x, y, z, v)[1]]; }, Fk);
        M.row(s, { n: 9, a: [0.073, 0.440, -0.050], b: [0.034, 0.520, -0.080], da: [0.12, -0.10], db: [0.10, -0.44], l: [0.170, 0.205], w: 0.044, col: (q) => H.quill(0, 1 - q) }, Fk);
        M.row(s, { n: 5, a: [0.044, 0.422, -0.155], b: [0.028, 0.448, -0.160], da: [0.14, -0.02], db: [0.12, -0.16], l: [0.125, 0.115], w: 0.030, on: 0.7, col: () => H.quill(1, 0.5) }, Fk);
        // Trousers, shin, foot
        const L = ['leg' + k, 1], X = s * S.hip[0]; M.loft([[X, 0.338, -0.028, 0.0105, 0.011, 0.011, 0.012], [X, 0.372, -0.026, 0.0175, 0.021, 0.021, 0.014], [X, 0.410, -0.020, 0.0250, 0.031, 0.031, 0.016], [X, 0.445, -0.008, 0.0250, 0.034, 0.034, 0.018]], 12, 3, () => [H.thigh[0], H.thigh[1], DOWN], () => L);
        const g = H.leg, gd = g.map((v) => v * 0.55), y1 = S.hock[0], z1 = S.hock[1], foot = ['foot' + k, 1]; M.shin([[X, 0.352, -0.027, 0.0092], [X, 0.310, -0.035, 0.0078], [X, 0.262, -0.043, 0.0080], [X, y1, z1, 0.0104]], [0, 0, 1], 0.0085, g, gd, L); M.shin([[X, y1 + 0.004, z1, 0.0102], [X, 0.216, -0.042, 0.0084], [X, 0.120, -0.022, 0.0064], [X, 0.034, -0.004, 0.0064], [X, 0.012, 0, 0.0078], [X, 0.004, 0.001, 0.0060]], [0, 0, 1], 0.0085, [g, g, g, mix(g, H.foot, 0.6), H.foot, H.foot], gd, ['shin' + k, 1]);
        for (const [a, l, z0] of [[-0.62, 0.066, 0.002], [0, 0.082, 0.004], [0.62, 0.068, 0.002], [Math.PI + s * 0.25, 0.046, -0.003]]) { const sx = Math.sin(a), cz = Math.cos(a), at = (r, h, q) => [X + sx * r, h, z0 + cz * r, q]; M.stick([at(0, 0.0075, 0.0058), at(l * 0.35, 0.0048, 0.0042), at(l * 0.72, 0.0036, 0.0034), at(l * 0.94, 0.0030, 0.0028), at(l * 1.12, 0.0006, 0.0004)], [H.foot, H.foot, H.foot, H.foot, K], foot, M.far ? 3 : 6); }
      });
      if (!M.far) M.coat(cape, (t, up, x, y, z, side) => { const g = Math.acos(clamp(up, -1, 1)); if (g > low(t) - 0.08 || (g < 0.22 && z < -0.17)) return null; const v = n(z * 55 + 3, y * 70), [c] = H.cover(0.1, 0.4, v); return { base: 0.004, l: 0.046 + 0.016 * smooth(0.6, 0, t), w: 0.028, c, r: mix(c, H.body(3, 1, x, y, z, v)[1], 0.75), pat: EDGE, lift: 0.004, soft: 0.8, W: g < 0.30 ? ['body', 1] : ['fold' + (side > 0 ? 'l' : 'r'), 1] }; }, () => ['body', 1], { step: 0.66, gap: 0.80, seed: 6 });
      wing(M, S); fan(M, S.tail); return M;
    },
    tail: { at: [0, 0.434, -0.200], n: 8, fan: 0.14, wide: 0.018, broad: 0.034, drop: 0.12, long: (e) => 0.092 - 0.006 * e, col: () => H.quill(0, 0.5) },
    wing: { at: [0.042, 0.560, 0.072], elbow: 0.200, wrist: 0.400, chord: 0.165, arm: 0.200, size: 0.030, NS: 17, broad: 0.066, point: 0.22, sharp: 0.1, dark: true, bars: 0, curve: -0.03, lead: (t) => 0.105 * Math.sin(Math.PI * clamp(t / 0.72) ** 0.9), hand: (q) => 0.215 + 0.055 * Math.sin(Math.min(1, q * 1.2) * Math.PI * 0.6) - 0.045 * q, cover: (t, q) => H.cover(t, q, n(t * 60, q * 9)), quill: H.quill },
  };
};
const SLOW = { arch: [0.14, -0.16, -0.12], beat: [0.62, 0.36, 0.32] }, made = {};

export function makeHeron(kind) {
  const H = HERONS[kind], S = (made[kind] ||= spec(H)), { group, b } = rig('heron' + kind, BONES(S), (M) => S.make(M), { mid: 0.55, reach: 1.05, near: 9 }); group.scale.setScalar(H.size); const now = [...NECK.rest], hipY = b.legl.position.y; let ph = Math.random() * 9, t = Math.random() * 60, open = 0, look = 0, lean = 0, lift = 0.2, fold = 0, kick = 0;
  // The head hangs on the last piece of the neck, whatever is built around it
  b.k7.add(b.head); b.head.position.set(0, 0.97 - J[N - 1][0], 0.19 - J[N - 1][1]); if (H.short) for (const k of CH.slice(2)) b[k].position.multiplyScalar(H.short);
  const me = { group, bones: b, size: H.size, get look() { return look; },
    /** s: { v: speed, neck: name of a shape, quick: how fast the neck moves, yaw: head turn, wings: 0..1 open, beat: 1 flying, raise: wings held up, fly: 0..1 legs back, stir: 0..1 one foot shakes } */
    pose(dt, s) {
      const w = clamp(s.v * 1.1), fly = s.fly || 0; t += dt; ph += dt * (s.beat ? 5.4 / Math.sqrt(H.size) : 1.2 + s.v * 5.2 / H.size); open = damp(open, s.wings || 0, 6, dt); look = damp(look, s.yaw || 0, 6, dt); lift = damp(lift, s.raise || 0, 6, dt); fold = damp(fold, fly, 3.5, dt); kick = damp(kick, s.stir || 0, 8, dt); const T = NECK[s.neck || 'rest'], bob = s.beat ? 0 : Math.sin(ph) * 0.09 * w; for (let i = 0; i < 4; i++) now[i] = damp(now[i], T[i] + (i === 0 ? bob : i === 3 ? 0 : -bob), s.quick || 5, dt);
      const strike = s.neck === 'strike' ? 1 : 0; lean = damp(lean, fly * 0.42 + strike * 0.55 + (s.neck === 'peer' ? 0.22 : 0) + (s.lean || 0), strike ? 14 : 5, dt); tip(b, S, lean, (s.beat ? Math.sin(ph + 2.4) * 0.03 : 0) - w * 0.004 * Math.cos(ph * 2)); b.body.rotation.z = Math.sin(ph) * 0.03 * w * (1 - fly);
      let acc = lean; for (let i = 0; i < N; i++) { const u = ((i + 0.5) / N) * 3 - 0.5, a = u < 0 ? now[0] : u > 2 ? now[2] : u < 1 ? lerp(now[0], now[1], smooth(-0.12, 1.12, u)) : lerp(now[1], now[2], smooth(-0.12, 1.12, u - 1)), r = a - LEAN[i] - acc; b['k' + i].rotation.set(r, i > 4 ? look * 0.13 : 0, 0); acc += r; } b.head.rotation.set(now[3] - acc, look * 0.6, 0);
      both((q, k) => { const o = q > 0 ? 0 : Math.PI, a = Math.sin(ph + o) * w, up = Math.max(0, Math.cos(ph + o)) * w, st = q > 0 ? kick : 0, l1 = -a * 0.46 - up * 0.34 - st * 0.22, l2 = up * 1.05 + st * (0.24 + Math.sin(ph * 19) * 0.16); b['leg' + k].rotation.x = lerp(l1 - lean, 1.40 - lean, fold); b['leg' + k].position.y = hipY + up * 0.012; b['shin' + k].rotation.x = lerp(l2, 0.12, fold); b['foot' + k].rotation.x = lerp(-l1 - l2 + up * 0.7, 1.15, fold); });
      spread(b, SLOW, open, s.beat ? 1 : 0.06, ph, t, s.beat ? 0 : lift);
    } };
  me.pose(0, { v: 0 }); return me;
}
/** The stocky white egret that walks beside the cattle and rides on them. */
export const makeCattleEgret = () => makeHeron('cattle');
