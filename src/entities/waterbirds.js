import { clamp, damp, lerp, smooth } from '../core/util.js';
import { BARE, BONES, both, DOWN, EDGE, HAIR, hex, legs, mix, n, rig, SMALL, spread, wing } from './plume.js';

// Bigger birds of the sea around Salt Cay, after the photos: laughing gull, American oystercatcher, brown pelican and frigatebird. They look toward +z, their feet stand at y = 0, sizes in meters.

/** Head and neck follow the body up to a, the neck up to b, the rest is head. */
const hang = (a, b, c) => (t) => (t < a ? ['body', 1] : t < b ? ['body', 1 - smooth(a, b, t), 'neck', smooth(a, b, t)] : ['neck', 1 - smooth(b, c, t), 'head', smooth(b, c, t)]);
/** The feathers of a tail. */
export function fan(M, T) { for (let i = 0, N = M.far ? 3 : T.n; i < N; i++) { const e = (i / (N - 1)) * 2 - 1, a = e * T.fan, d = [Math.sin(a), -Math.sin(T.drop) * Math.cos(a), -Math.cos(T.drop) * Math.cos(a)]; M.feather([T.at[0] + e * T.wide, T.at[1] - Math.abs(e) * 0.003, T.at[2]], d, [Math.cos(a), 0, Math.sin(a)], T.long(Math.abs(e)), T.broad * (M.far ? 2.2 : 1), ...T.col(e), [T.bone || 'tail', 1], { tip: T.tip || 0, bars: T.bars || 0, flip: 1, up: 0.0008 * Math.sign(e) }); } }
/** The hip stays where it is while the body tips over by x. */
export const tip = (b, S, x, up = 0) => { const c = Math.cos(x), s = Math.sin(x), y = S.hip[1] - S.pivot[1], z = S.hip[2] - S.pivot[2]; b.body.rotation.x = x; b.body.position.set(0, S.hip[1] - (y * c - z * s) + up, S.hip[2] - (y * s + z * c)); };

// ---- Laughing gull ----
/** c: other colors, for other gulls. H hood, HK its darker feathers, G back, Gl its lighter feathers, R and Rd the bill, M1 inside of it, leg, iris */
const gull = (c = {}) => {
  const W = c.W ?? hex(0xf2f0eb), P = c.P ?? hex(0xd6d8da), G = c.G ?? hex(0x686c73), Gl = c.Gl ?? hex(0x7d8188), K = hex(0x121215), H = c.H ?? hex(0x1c1b1e), R = c.R ?? hex(0x5a1612), Rd = c.Rd ?? hex(0x2c0d0c), M1 = c.M1 ?? hex(0xb43a20), E = [0.0388, 0.4145, 0.1500], HK = c.HK ?? K, bd = ['body', 1], hd = ['head', 1];
  const cape = [[0, 0.262, -0.255, 0.026, 0.012, 0.014, 0.019], [0, 0.262, -0.205, 0.050, 0.030, 0.034, 0.022], [0, 0.262, -0.130, 0.074, 0.060, 0.064, 0.024], [0, 0.266, -0.040, 0.0885, 0.077, 0.086, 0.024], [0, 0.274, 0.035, 0.0890, 0.080, 0.090, 0.021], [0, 0.290, 0.085, 0.0750, 0.067, 0.084, 0.018], [0, 0.305, 0.110, 0.0610, 0.050, 0.070, 0.016]];
  const S = {
    pivot: [0, 0.235, 0], neck: [0, 0.300, 0.085], head: [0, 0.385, 0.118], jaw: [0, 0.4025, 0.168], eye: E, hip: [0.036, 0.170, 0.006], toe: 0.006, lean: 0.22,
    line: [[0, 0.224, -0.262, 0.012, 0.009, 0.010, 0.020], [0, 0.222, -0.220, 0.036, 0.022, 0.028, 0.022], [0, 0.227, -0.140, 0.064, 0.050, 0.052, 0.025], [0, 0.241, -0.050, 0.083, 0.082, 0.087, 0.025], [0, 0.257, 0.030, 0.085, 0.092, 0.106, 0.023], [0, 0.286, 0.083, 0.074, 0.076, 0.096, 0.020], [0, 0.326, 0.106, 0.057, 0.056, 0.070, 0.015], [0, 0.358, 0.114, 0.048, 0.047, 0.0490, 0.010], [0, 0.386, 0.119, 0.0465, 0.048, 0.0460, 0.007], [0, 0.4060, 0.140, 0.0440, 0.0445, 0.0430, 0.007], [0, 0.4060, 0.171, 0.0290, 0.0285, 0.0270, 0.006], [0, 0.4030, 0.187, 0.0120, 0.0120, 0.0130, 0.006]],
    make(M) {
      M.loft(S.line, 30, 6, (t, up, x, y, z) => { const v = n(x * 90, z * 90 + y * 50); if (y + 0.10 * (z - 0.12) > 0.367) return [mix(H, HK, v * 0.6), c.H ? HK : hex(0x2d2a2c), DOWN]; const back = smooth(0.35, 0.60, up) * smooth(0.52, 0.44, t + (1 - up) * 0.10) * smooth(-0.200, -0.170, z); return [mix(W, G, back), mix(mix(W, P, 0.35), Gl, back), t > 0.60 ? DOWN : SMALL]; }, hang(0.42, 0.64, 0.74));
      if (!M.far) M.coat(S.line, (t, up, x, y, z) => { const e = y + 0.10 * (z - 0.12) - 0.367; return e < -0.002 || e > 0.010 ? null : { base: 0.0004, l: 0.015, w: 0.012, c: mix(H, HK, 0.5), r: H, pat: EDGE, kind: HAIR, lift: 0.0012, soft: 0.95 }; }, hang(0.42, 0.64, 0.74), { step: 0.45, gap: 0.55, seed: 2 });
      // Bill: two halves, dark red outside, bright inside
      M.loft([[0, 0.4070, 0.176, 0.0118, 0.0110, 0.0030, 0.01], [0, 0.4070, 0.197, 0.0088, 0.0088, 0.0026, 0.01], [0, 0.4058, 0.223, 0.0064, 0.0072, 0.0026, 0.01], [0, 0.4015, 0.242, 0.0046, 0.0062, 0.0036, 0.01], [0, 0.3925, 0.2505, 0.0006, 0.0008, 0.0008, 0.01]], 12, 3, (t, up) => [up < -0.55 ? M1 : mix(R, Rd, smooth(0.2, 0.9, up) * 0.6 + smooth(0.55, 0.9, t) * 0.6), R, BARE], () => hd);
      M.loft([[0, 0.4030, 0.172, 0.0112, 0.0034, 0.0100, 0.01], [0, 0.4025, 0.200, 0.0082, 0.0032, 0.0074, 0.01], [0, 0.4010, 0.226, 0.0058, 0.0030, 0.0078, 0.01], [0, 0.3980, 0.2400, 0.0008, 0.0008, 0.0010, 0.01]], 12, 3, (t, up) => [up > 0.55 ? M1 : mix(R, Rd, smooth(0.6, 0.9, t) * 0.7), R, BARE], () => ['jaw', 1]);
      M.eye(E, 0.0072, c.iris ?? [0.020, 0.012, 0.010], hd); M.lid(E, 0.0082, c.H ?? hex(0x2a2628), ['lid', 1]); M.ring([E[0] + 0.0022, E[1], E[2] + 0.0015], 0.0094, 0.0016, (a) => (Math.abs(Math.cos(a)) > 0.42 && Math.sin(a) < 0.80 ? hex(0xf4f2ee) : H), hd);
      both((s, k) => {
        const F = ['fold' + k, 1], low = (t) => lerp(1.72, 2.12, smooth(0.0, 0.45, t)) - 0.55 * smooth(0.75, 1, t), top = (t) => 0.30 + 0.25 * smooth(0.7, 1, t); M.shell(cape, s, top, low, 0.012, (t, up, x, y, z) => { const v = n(z * 60, y * 90); return [mix(G, Gl, v * 0.5), mix(Gl, P, 0.25)]; }, F);
        M.row(s, { n: 8, a: [0.084, 0.240, -0.040], b: [0.058, 0.300, -0.090], da: [0.20, 0.16], db: [0.10, -0.12], l: [0.150, 0.165], w: 0.044, col: () => [(t) => mix(mix(G, Gl, 0.3), W, smooth(0.93, 0.975, t)), W, W] }, F);
        M.row(s, { n: 7, a: [0.052, 0.226, -0.165], b: [0.036, 0.262, -0.160], da: [0.20, 0.06], db: [0.14, 0.03], l: [0.225, 0.120], w: 0.030, tip: 0.8, up: 0.0014, on: 0.7, col: (q) => [(t) => mix(K, W, smooth(0.985, 1, t) * (q > 0.25 ? 0.7 : 0.2)), K, hex(0x55565a)] }, F);
      });
      if (!M.far) M.coat(cape, (t, up, x, y, z, side) => { const g = Math.acos(clamp(up, -1, 1)); if (g < 0.34 || g > lerp(1.66, 2.02, smooth(0.0, 0.45, t)) - 0.55 * smooth(0.75, 1, t)) return null; const c = mix(G, Gl, n(z * 50 + 3, y * 60) * 0.6); return { l: 0.034 + 0.012 * smooth(0.6, 0, t), w: 0.026, c, r: mix(Gl, P, 0.22), pat: EDGE, lift: 0.003, soft: 0.8, W: ['fold' + (side > 0 ? 'l' : 'r'), 1] }; }, () => bd, { step: 0.62, gap: 0.80, seed: 4 });
      legs(M, S, [[0.176, 0.0170], [0.150, 0.0105, 0.004], [0.108, 0.0062, 0.010], [0.090, 0.0060, 0.013], [0.080, 0.0076, 0.0135], [0.066, 0.0056, 0.011], [0.030, 0.0052, 0.004], [0.0105, 0.0068]], c.leg ?? hex(0x4a1a16), c.leg ?? K, 0.056, true); wing(M, S); fan(M, S.tail); return M;
    },
    tail: { at: [0, 0.224, -0.225], n: 12, fan: 0.17, wide: 0.022, broad: 0.034, drop: -0.06, long: (e) => 0.118 - 0.006 * e, col: () => [W, W, P] },
    wing: { at: [0.056, 0.306, 0.070], elbow: 0.155, wrist: 0.315, chord: 0.118, arm: 0.120, size: 0.024, NS: 17, broad: 0.054, point: 0.10, sharp: 0.62, dark: true, bars: 0, curve: -0.08, lead: (t) => 0.082 * Math.sin(Math.PI * clamp(t / 0.56) ** 0.95), hand: (q) => 0.180 + 0.100 * q, cover: (t, q) => { const o = smooth(0.30, 0.40, t); return [mix(mix(G, Gl, 0.2 + 0.5 * q), K, o * 0.75), mix(W, G, o * 0.55)]; }, quill: (far, q) => (far ? [(t) => mix(mix(G, K, 0.35 + 0.65 * smooth(0, 0.35, q)), K, smooth(0.1, 0.45, t)), K, mix(hex(0x9a9ca0), K, smooth(0.1, 0.8, q))] : [(t) => mix(mix(G, Gl, 0.4), W, smooth(0.88, 0.96, t)), W, W]) },
  };
  return S;
};
const GULL = gull();
/** The big gray one of every harbor, and the one with the black back: both with a white head, a yellow bill and pink legs */
const HERRING = gull({ H: hex(0xf3f1ec), HK: hex(0xdcdad4), G: hex(0x9da3a8), Gl: hex(0xaeb3b7), R: hex(0xd9a52c), Rd: hex(0xc08a22), leg: hex(0xc99a8e), iris: [0.50, 0.42, 0.16] }), BLACKBACK = gull({ H: hex(0xf4f2ee), HK: hex(0xdddbd6), G: hex(0x2b2c2f), Gl: hex(0x3a3b3e), R: hex(0xd9a52c), Rd: hex(0xc08a22), leg: hex(0xc79f95), iris: [0.34, 0.28, 0.14] });
/** A herring gull in its first year: brown all over, with a dark bill and dark eyes */
const YOUNG = gull({ W: hex(0xb5a693), P: hex(0x84725e), H: hex(0xb9ab99), HK: hex(0x8d7c69), G: hex(0x85735e), Gl: hex(0xb3a088), R: hex(0x2c2623), Rd: hex(0x171314), leg: hex(0xb8978a), iris: [0.05, 0.032, 0.022] });

const GLIDE = { arch: [0.20, -0.16, -0.12], beat: [0.55, 0.32, 0.28] };
/** A laughing gull: black hood, dark red bill, gray back, and sure of itself. */
export function makeGull(kind) {
  const S = kind === 'herring' ? HERRING : kind === 'black' ? BLACKBACK : kind === 'young' ? YOUNG : GULL, { group, b } = rig(kind ? 'gull_' + kind : 'gull', BONES(S), S.make, { mid: 0.25, reach: 0.80, near: 9 }); let ph = Math.random() * 9, t = Math.random() * 60, open = 0, yaw = 0, air = 0, hit = 0;
  const me = { group, bones: b, get look() { return yaw; },
    /** s: { yaw, pitch: where the head points, cry: 0..1, wings: 0..1, fast: beats, walk, dip: bows forward, turn: how quickly the head follows, legs: they trail behind in the air } */
    pose(dt, s) {
      t += dt; ph += dt * (s.fast || 9); open = damp(open, s.wings || 0, 9, dt); yaw = damp(yaw, s.yaw || 0, s.turn || 7, dt); air = s.legs ? 1 : damp(air, 0, 9, dt); hit = damp(hit, smooth(1.5, 6, s.fast || 9), 3, dt); const w = s.walk || 0, g = 1 - air, bob = Math.sin(ph * 0.24) * 0.02, cry = s.cry || 0, dip = s.dip || 0, lean = dip * 0.45 - cry * 0.06 + bob * 0.5 * g + air * S.lean;
      tip(b, S, lean, -Math.sin(ph) * hit * 0.02 * air); b.body.rotation.z = Math.sin(ph * 0.8) * 0.04 * w; b.neck.rotation.set(dip * 0.62 - cry * 0.26 + air * 0.62, yaw * 0.45, 0); b.head.rotation.set((s.pitch || 0) - cry * 0.24 + bob - dip * 0.35 - air * 0.82, yaw * 0.62, 0); b.jaw.rotation.x = cry * (0.42 + Math.sin(ph * 3) * 0.1); b.tail.rotation.x = -cry * 0.1; b.tail.scale.x = 1 + 0.8 * open;
      both((q, k) => { const a = Math.sin(ph * 0.8) * q * 0.45 * w, up = Math.max(0, Math.cos(ph * 0.8) * q) * w; b['leg' + k].rotation.set(lerp(a - lean, 1.42 - lean, air), 0, 0); b['leg' + k].position.y = S.hip[1] - S.pivot[1] + up * 0.014 + air * 0.03; b['foot' + k].rotation.x = lerp(-a + up * 0.5, 0.95, air); b['leg' + k].scale.setScalar(1 - 0.25 * air); }); spread(b, GLIDE, open, 0.16 + 0.84 * hit, ph, t, g * 0.22);
    } };
  me.pose(0, { v: 0 }); return me;
}

// ---- American oystercatcher ----
const OYSTER = (() => {
  const W = hex(0xf0ede6), P = hex(0xd8d3c9), B = hex(0x5a4636), Bl = hex(0x7d6652), D = hex(0x2b211b), K = hex(0x141315), Kl = hex(0x232124), O = hex(0xd8371a), Oy = hex(0xe88a2c), L = hex(0xd9b0a4), E = [0.0262, 0.3000, 0.1130], hd = ['head', 1];
  const cape = [[0, 0.200, -0.165, 0.014, 0.008, 0.010, 0.013], [0, 0.200, -0.130, 0.032, 0.020, 0.026, 0.015], [0, 0.200, -0.075, 0.050, 0.038, 0.044, 0.016], [0, 0.202, -0.015, 0.0590, 0.047, 0.057, 0.016], [0, 0.207, 0.030, 0.0580, 0.047, 0.058, 0.014], [0, 0.216, 0.062, 0.0480, 0.038, 0.050, 0.012], [0, 0.224, 0.080, 0.0370, 0.028, 0.038, 0.011]], hang3 = hang(0.44, 0.64, 0.75);
  const S = {
    pivot: [0, 0.185, 0], neck: [0, 0.224, 0.068], head: [0, 0.281, 0.092], jaw: [0, 0.290, 0.126], eye: E, hip: [0.026, 0.142, 0.002], hock: [0.074, -0.011], toe: 0.004, lean: 0.20,
    line: [[0, 0.180, -0.158, 0.007, 0.005, 0.006, 0.013], [0, 0.178, -0.128, 0.025, 0.015, 0.019, 0.015], [0, 0.179, -0.080, 0.043, 0.034, 0.037, 0.017], [0, 0.184, -0.025, 0.055, 0.051, 0.055, 0.017], [0, 0.193, 0.026, 0.056, 0.054, 0.061, 0.016], [0, 0.210, 0.060, 0.049, 0.046, 0.055, 0.013], [0, 0.235, 0.078, 0.0390, 0.037, 0.043, 0.010], [0, 0.259, 0.087, 0.0335, 0.032, 0.034, 0.007], [0, 0.280, 0.093, 0.0325, 0.033, 0.0320, 0.005], [0, 0.2965, 0.1075, 0.0310, 0.0315, 0.0295, 0.005], [0, 0.2965, 0.1250, 0.0225, 0.0210, 0.0205, 0.005], [0, 0.2945, 0.1370, 0.0100, 0.0100, 0.0110, 0.005]],
    make(M) {
      const coal = (y, z, v) => y + 0.42 * z + v; M.loft(S.line, 26, 5, (t, up, x, y, z) => { const v = n(x * 130, z * 130 + y * 60); if (coal(y, z, 0) > 0.254) return [mix(K, Kl, v * 0.7), hex(0x343136), t > 0.62 ? DOWN : SMALL]; const back = smooth(0.30, 0.55, up) * smooth(-0.085, -0.065, z); return [mix(W, mix(B, D, 0.35), back), mix(mix(W, P, 0.4), Bl, back), SMALL]; }, hang3);
      if (!M.far) M.coat(S.line, (t, up, x, y, z) => { const e = coal(y, z, 0) - 0.254; return e < -0.002 || e > 0.016 || t < 0.35 ? null : { base: 0.0003, l: 0.012, w: 0.010, c: K, r: Kl, pat: EDGE, kind: HAIR, lift: 0.0008, soft: 0.95 }; }, hang3, { step: 0.40, gap: 0.55, seed: 5 });
      // The bill: long, straight and flat from side to side, like a knife
      const tint = (t) => mix(O, Oy, smooth(0.55, 1, t) * 0.8); M.loft([[0, 0.2960, 0.128, 0.0074, 0.0072, 0.0022, 0.01], [0, 0.2950, 0.145, 0.0058, 0.0062, 0.0022, 0.01], [0, 0.2915, 0.175, 0.0044, 0.0052, 0.0022, 0.01], [0, 0.2875, 0.208, 0.0034, 0.0046, 0.0022, 0.01], [0, 0.2850, 0.2270, 0.0010, 0.0024, 0.0016, 0.01]], 10, 3, (t) => [tint(t), O, BARE], () => hd); M.loft([[0, 0.2925, 0.126, 0.0066, 0.0024, 0.0066, 0.01], [0, 0.2915, 0.145, 0.0052, 0.0022, 0.0056, 0.01], [0, 0.2885, 0.178, 0.0040, 0.0020, 0.0052, 0.01], [0, 0.2845, 0.212, 0.0030, 0.0018, 0.0040, 0.01], [0, 0.2830, 0.2240, 0.0008, 0.0010, 0.0014, 0.01]], 10, 3, (t) => [tint(t), O, BARE], () => ['jaw', 1]);
      M.eye(E, 0.0052, hex(0xf0b21c), hd); M.lid(E, 0.0060, K, ['lid', 1]); M.ring([E[0] + 0.0016, E[1], E[2] + 0.001], 0.0061, 0.0013, hex(0xd84a14), hd);
      both((s, k) => {
        const F = ['fold' + k, 1], low = (t) => lerp(1.50, 1.92, smooth(0.0, 0.45, t)) - 0.35 * smooth(0.8, 1, t), top = (t) => 0.22 + 0.25 * smooth(0.75, 1, t); M.shell(cape, s, top, low, 0.007, (t, up, x, y, z) => { const v = n(z * 110, y * 140); return [mix(B, D, v * 0.55), mix(B, Bl, 0.8)]; }, F);
        M.row(s, { n: 7, a: [0.056, 0.178, -0.040], b: [0.036, 0.215, -0.060], da: [0.16, 0.12], db: [0.10, -0.10], l: [0.092, 0.112], w: 0.027, col: (q) => [q < 0.18 ? mix(W, B, 0.15) : mix(B, D, 0.3), mix(B, Bl, 0.5), Bl] }, F);
        M.row(s, { n: 5, a: [0.034, 0.186, -0.105], b: [0.022, 0.204, -0.100], da: [0.18, 0.03], db: [0.13, -0.02], l: [0.108, 0.070], w: 0.018, tip: 0.6, up: 0.0008, on: 0.7, col: () => [K, D, Bl] }, F);
      });
      if (!M.far) M.coat(cape, (t, up, x, y, z, side) => { const g = Math.acos(clamp(up, -1, 1)); if (g > lerp(1.45, 1.84, smooth(0.0, 0.45, t)) - 0.35 * smooth(0.8, 1, t) || (g < 0.35 && z < -0.070)) return null; const v = n(z * 90 + 3, y * 100); return { base: 0.004, l: 0.026 + 0.012 * smooth(0.6, 0, t), w: 0.017, c: mix(B, D, v * 0.6), r: mix(B, Bl, 0.4 + 0.6 * n(z * 140, x * 140)), pat: EDGE, lift: 0.0025, soft: 0.8, W: g < 0.35 ? ['body', 1] : ['fold' + (side > 0 ? 'l' : 'r'), 1] }; }, () => ['body', 1], { step: 0.60, gap: 0.78, seed: 7 });
      legs(M, S, [[0.146, 0.0125], [0.122, 0.0072, 0.004], [0.090, 0.0050, 0.011], [0.074, 0.0066, 0.0135], [0.060, 0.0050, 0.0115], [0.024, 0.0046, 0.004], [0.0085, 0.0058]], L, hex(0x6d5850), 0.040, false); wing(M, S); fan(M, S.tail); return M;
    },
    tail: { at: [0, 0.180, -0.130], n: 12, fan: 0.17, wide: 0.014, broad: 0.024, drop: -0.02, long: (e) => 0.066 - 0.004 * e, col: () => [(t) => mix(W, D, smooth(0.20, 0.45, t)), D, P] },
    wing: { at: [0.036, 0.222, 0.044], elbow: 0.105, wrist: 0.212, chord: 0.080, arm: 0.080, size: 0.016, NS: 15, broad: 0.036, point: 0.14, sharp: 0.45, dark: true, bars: 0, curve: -0.06, lead: (t) => 0.052 * Math.sin(Math.PI * clamp(t / 0.38) ** 0.95), hand: (q) => 0.118 + 0.050 * q, cover: (t, q) => [mix(mix(B, D, 0.25 + 0.3 * q), W, smooth(0.70, 0.78, q) * smooth(0.25, 0.20, t)), W], quill: (far, q) => (far ? [(t) => mix(D, W, smooth(0.10, 0.18, t) * smooth(0.55, 0.45, t) * smooth(0.55, 0.30, q)), D, mix(W, hex(0x8d8177), 0.45 + 0.4 * q)] : [(t) => mix(W, D, smooth(0.60, 0.70, t + 0.25 * smooth(0.7, 0, q) * 0.6)), D, W]) },
  };
  return S;
})();
const ROW = { arch: [0.12, -0.10, -0.08], beat: [0.72, 0.36, 0.30] };
/** An American oystercatcher: black head, brown back, white below, and a long bill the color of a traffic light. */
export function makeOyster() {
  const S = OYSTER, { group, b } = rig('oyster', BONES(S), S.make, { mid: 0.19, reach: 0.55, near: 8 }); group.scale.setScalar(1.12); let ph = Math.random() * 9, t = Math.random() * 60, open = 0, look = 0, probe = 0, air = 0;
  const me = { group, bones: b,
    /** s: { v, fly: 0..1, probe: bill in the sand, cry: 0..1, yaw } */
    pose(dt, s) {
      const w = clamp(s.v * 1.6), fly = s.fly || 0, cry = s.cry || 0; t += dt; ph += dt * (fly ? 15 : 2 + s.v * 11); open = damp(open, fly ? 1 : 0, 9, dt); air = damp(air, fly, 7, dt); look = damp(look, s.yaw || 0, 7, dt); probe = damp(probe, s.probe ? 0.9 + Math.sin(ph * 4) * 0.12 : 0, 9, dt); const lean = probe * 0.80 + cry * 0.16 + air * S.lean;
      tip(b, S, lean, -Math.sin(ph) * 0.012 * air); b.body.rotation.z = Math.sin(ph) * 0.03 * w * (1 - air); b.neck.rotation.set(probe * 0.92 + cry * 0.62 + air * 0.62, look * 0.4, 0); b.head.rotation.set(probe * 0.02 - cry * 0.22 - air * 0.80, look * 0.6, 0); b.jaw.rotation.x = cry * (0.16 + 0.10 * Math.sin(ph * 6)); b.tail.scale.x = 1 + 0.7 * open;
      both((q, k) => { const a = Math.sin(ph) * q, up = Math.max(0, Math.cos(ph) * q) * w, l1 = -a * 0.50 * w - up * 0.30, l2 = up * 0.95; b['leg' + k].rotation.x = lerp(l1 - lean, 1.38 - lean, air); b['shin' + k].rotation.x = lerp(l2, 0.15, air); b['foot' + k].rotation.x = lerp(-l1 - l2 + up * 0.6, 0.95, air); }); spread(b, ROW, open, 1, ph, t);
    } };
  me.pose(0, { v: 0 }); return me;
}

// ---- Brown pelican, always in the air ----
const PELICAN = (() => {
  const W = hex(0xf0ead9), Y = hex(0xe0b45c), Ch = hex(0x5a2a18), Br = hex(0x4d4138), Gy = hex(0x9a9186), Bl = hex(0x33291f), K = hex(0x191512), E = [0.0345, 0.1880, 0.2830], hd = ['head', 1], hang2 = (t) => (t < 0.46 ? ['body', 1] : t < 0.64 ? ['body', 1 - smooth(0.46, 0.64, t), 'neck', smooth(0.46, 0.64, t)] : ['neck', 1 - smooth(0.64, 0.76, t), 'head', smooth(0.64, 0.76, t)]);
  return {
    pivot: [0, 0, 0], neck: [0, 0.060, 0.170], head: [0, 0.160, 0.215], eye: E, hip: [0.05, -0.05, -0.12], toe: 0.01, lean: 0,
    line: [[0, 0.000, -0.300, 0.022, 0.012, 0.012, 0.030], [0, 0.000, -0.255, 0.052, 0.030, 0.034, 0.034], [0, 0.000, -0.160, 0.086, 0.062, 0.070, 0.038], [0, 0.000, -0.040, 0.108, 0.086, 0.096, 0.040], [0, 0.006, 0.080, 0.105, 0.088, 0.098, 0.038], [0, 0.034, 0.160, 0.080, 0.074, 0.084, 0.032], [0, 0.080, 0.192, 0.060, 0.058, 0.068, 0.024], [0, 0.126, 0.203, 0.050, 0.050, 0.054, 0.018], [0, 0.164, 0.222, 0.0460, 0.0480, 0.0460, 0.013], [0, 0.179, 0.254, 0.0430, 0.0420, 0.0400, 0.011], [0, 0.176, 0.288, 0.0330, 0.0320, 0.0330, 0.010], [0, 0.171, 0.316, 0.0200, 0.0200, 0.0220, 0.010]],
    make(M) {
      M.loft(this.line, 22, 4, (t, up, x, y, z) => { const v = n(x * 60, z * 60), line = smooth(0.40, 0.62, n(x * 130 + y * 60, z * 14)); if (t > 0.70) return [mix(W, Y, smooth(0.35, 0.9, up) * smooth(0.225, 0.26, z) * 0.8), W, DOWN]; if (t > 0.52) { const nape = smooth(-0.15, 0.25, up); return [mix(W, Ch, Math.max(nape, smooth(0.60, 0.53, t) * smooth(-0.55, -0.85, up))), mix(W, mix(Ch, hex(0x8a4a2c), 0.6), nape), DOWN]; } const low = smooth(-0.15, -0.5, up); return [mix(mix(Br, Gy, line * 0.6), Bl, low * 0.85), mix(mix(Br, Gy, 0.7), Br, low), SMALL]; }, hang2);
      M.loft([[0, 0.1720, 0.302, 0.0250, 0.0200, 0.0040, 0.01], [0, 0.1610, 0.350, 0.0185, 0.0125, 0.0040, 0.01], [0, 0.1410, 0.450, 0.0150, 0.0080, 0.0035, 0.01], [0, 0.1225, 0.555, 0.0155, 0.0070, 0.0035, 0.01], [0, 0.1150, 0.592, 0.0110, 0.0068, 0.0060, 0.01], [0, 0.1040, 0.602, 0.0020, 0.0020, 0.0030, 0.01]], 12, 3, (t, up) => [mix(mix(hex(0xb9ab8e), hex(0x7c7466), n(t * 14, up * 3) * 0.7), hex(0xd08a3a), smooth(0.86, 0.97, t) * 0.7), K, BARE], () => hd);
      M.loft([[0, 0.1560, 0.262, 0.0200, 0.0050, 0.0240, 0.01], [0, 0.1580, 0.310, 0.0225, 0.0050, 0.0400, 0.01], [0, 0.1500, 0.365, 0.0180, 0.0045, 0.0380, 0.01], [0, 0.1320, 0.460, 0.0125, 0.0040, 0.0230, 0.01], [0, 0.1150, 0.560, 0.0075, 0.0030, 0.0085, 0.01], [0, 0.1100, 0.590, 0.0010, 0.0010, 0.0015, 0.01]], 12, 3, (t, up) => [mix(hex(0x4a463d), hex(0x2e2c29), n(t * 9, up * 4)), K, BARE], () => hd);
      M.eye(E, 0.0080, hex(0xd9d3bd), hd); M.lid(E, 0.0092, hex(0x5a5a5e), ['lid', 1]); M.ring([E[0] + 0.0015, E[1], E[2]], 0.0100, 0.0022, hex(0x5c5e66), hd);
      if (!M.far) for (let i = 0; i < 26; i++) { const a = n(i * 5.1, 3) * 2 - 1, u = n(i * 2.7, 8), c = u > 0.4 ? Ch : W; M.feather([a * 0.036, 0.205 - Math.abs(a) * 0.012 - u * 0.055, 0.186 - u * 0.022], [a * 0.35, -0.35 - u * 0.5, -1], [1, 0, 0.3 * a], 0.040, 0.009, c, c, c, ['neck', 0.5, 'head', 0.5], { tip: 1, sag: 0.008 }); }
      wing(M, this); fan(M, this.tail); return M;
    },
    tail: { at: [0, 0.004, -0.275], n: 12, fan: 0.34, wide: 0.036, broad: 0.042, drop: -0.02, long: (e) => 0.145 - 0.030 * e, col: () => [Br, mix(Br, Gy, 0.3), mix(Br, Gy, 0.4)] },
    wing: { at: [0.060, 0.058, 0.080], elbow: 0.30, wrist: 0.570, chord: 0.170, arm: 0.215, size: 0.036, NS: 20, broad: 0.070, point: 0.10, sharp: 0.30, dark: true, bars: 0, curve: -0.02, lead: (t) => 0.060 + 0.085 * Math.sin(Math.PI * clamp(t / 0.92) ** 1.1) - 0.035 * Math.sin(Math.PI * clamp(t / 0.57)), hand: (q) => 0.235 + 0.100 * Math.sin(Math.min(1, q * 1.15) * Math.PI * 0.55), cover: (t, q) => { const v = n(t * 70, q * 11); return [mix(mix(Br, Gy, 0.35 + v * 0.5), K, smooth(0.52, 0.66, t) * 0.7), mix(mix(Br, Gy, 0.25), hex(0x8c7550), 0.45)]; }, quill: (far, q) => (far ? [mix(K, Br, 0.25), K, mix(Br, hex(0x7a6440), 0.5)] : [mix(Br, Gy, 0.25), mix(Br, K, 0.4), mix(Br, hex(0x7a6440), 0.4)]) },
  };
})();
const BROAD = { arch: [0.14, -0.10, -0.10], beat: [0.44, 0.26, 0.24] };
/** Wings that are always open. sweep: how far they are laid back for a dive. */
const sail = (b, o, a, ph, t, lift, sweep) => { spread(b, o, 1, a, ph, t, lift); if (sweep > 0.001) both((s, k) => { b['arm' + k].rotation.y += s * sweep * 1.05; b['fore' + k].rotation.y -= s * sweep * 0.55; b['hand' + k].rotation.y += s * sweep * 1.0; }); };
/** A brown pelican, always in the air. `pose(dt, s)`: s.dive 0..1 folds it into an arrow, s.beat flaps. */
export function makePelican() {
  const { group, b } = rig('pelican', BONES(PELICAN), (M) => PELICAN.make(M), { mid: 0, reach: 1.25, near: 16 }); let ph = Math.random() * 9, t = Math.random() * 60, dive = 0, beat = 0; group.traverse((o) => { o.castShadow = false; });
  const me = { group, pose(dt, s) { t += dt; ph += dt * 6.4; dive = damp(dive, s.dive || 0, 7, dt); beat = damp(beat, s.beat || 0, 3, dt); b.neck.rotation.x = dive * 0.85; b.head.rotation.x = 0.06 + dive * -0.55; b.body.position.y = -Math.sin(ph) * 0.02 * beat * (1 - dive); b.tail.scale.x = 1 - dive * 0.4; sail(b, BROAD, Math.max(0.05, beat) * (1 - dive), ph, t, dive * 0.12, dive); } }; me.pose(0, {}); return me;
}

// ---- Magnificent frigatebird, always in the air ----
const FRIGATE = (() => {
  const K = hex(0x15151a), Kb = hex(0x1f2029), Kg = hex(0x2b2d3c), Br = hex(0x2f2a28), R = hex(0xa81c14), Gy = hex(0x8d9096), E = [0.0300, 0.0500, 0.2960], hd = ['head', 1], hang2 = (t) => (t < 0.58 ? ['body', 1] : ['body', 1 - smooth(0.58, 0.74, t), 'head', smooth(0.58, 0.74, t)]);
  return {
    pivot: [0, 0, 0], neck: [0, 0.018, 0.150], head: [0, 0.035, 0.240], eye: E, hip: [0.03, -0.03, -0.06], toe: 0.01, lean: 0, bones: [['taill', 'body', [0.012, 0, -0.21]], ['tailr', 'body', [-0.012, 0, -0.21]]],
    line: [[0, 0.000, -0.270, 0.012, 0.008, 0.008, 0.022], [0, 0.000, -0.220, 0.034, 0.022, 0.024, 0.025], [0, -0.002, -0.130, 0.055, 0.044, 0.048, 0.028], [0, -0.003, -0.020, 0.074, 0.062, 0.068, 0.028], [0, 0.000, 0.090, 0.074, 0.062, 0.070, 0.026], [0, 0.010, 0.165, 0.055, 0.050, 0.056, 0.022], [0, 0.026, 0.220, 0.040, 0.038, 0.042, 0.016], [0, 0.039, 0.262, 0.0365, 0.034, 0.035, 0.011], [0, 0.043, 0.297, 0.0320, 0.028, 0.029, 0.010], [0, 0.041, 0.322, 0.0190, 0.018, 0.019, 0.009], [0, 0.039, 0.335, 0.0110, 0.011, 0.012, 0.009]],
    make(M) {
      M.loft(this.line, 20, 4, (t, up, x, y, z) => { const v = n(x * 90, z * 90); return [mix(K, Kb, v), mix(Kb, Kg, 0.4 + 0.6 * smooth(0.1, 0.7, up)), t > 0.7 ? DOWN : SMALL]; }, hang2);
      M.loft([[0, 0.0400, 0.322, 0.0130, 0.0125, 0.0125, 0.01], [0, 0.0385, 0.350, 0.0098, 0.0094, 0.0094, 0.01], [0, 0.0335, 0.400, 0.0078, 0.0072, 0.0076, 0.01], [0, 0.0320, 0.430, 0.0078, 0.0080, 0.0084, 0.01], [0, 0.0230, 0.4460, 0.0050, 0.0058, 0.0058, 0.01], [0, 0.0100, 0.4470, 0.0006, 0.0008, 0.0008, 0.01]], 10, 3, (t, up) => [mix(Gy, hex(0x5f6168), Math.abs(up + 0.05) < 0.2 ? 0.8 : 0), K, BARE], () => hd);
      // The red skin of the throat, folded away
      M.loft([[0, -0.026, 0.215, 0.010, 0.010, 0.012, 0.01], [0, -0.012, 0.255, 0.0220, 0.0180, 0.0240, 0.01], [0, 0.006, 0.300, 0.0170, 0.0140, 0.0180, 0.01], [0, 0.026, 0.345, 0.0050, 0.0050, 0.0050, 0.01]], 10, 3, () => [R, R, BARE], () => hd); M.eye(E, 0.0072, [0.012, 0.010, 0.010], hd); M.lid(E, 0.0082, K, ['lid', 1]);
      wing(M, this); both((s, k) => { for (let i = 0, N = M.far ? 3 : 6; i < N; i++) { const q = i / (N - 1), a = 0.02 + q * 0.10; M.feather([s * (0.006 + q * 0.018), 0.002 - q * 0.002, -0.215], [s * Math.sin(a), 0, -Math.cos(a)], [Math.cos(a), 0, s * Math.sin(a)], 0.115 + 0.235 * q ** 1.6, 0.034, K, K, Kb, ['tail' + k, 1], { tip: 0.85, flip: 1, up: 0.0010 }); } }); return M;
    },
    tail: { at: [0, 0, -0.21] },
    wing: { at: [0.030, 0.045, 0.060], elbow: 0.250, wrist: 0.510, chord: 0.118, arm: 0.120, size: 0.030, NS: 19, broad: 0.058, point: 0.50, sharp: 0.85, dark: true, bars: 0, curve: -0.05, lead: (t) => 0.030 + 0.190 * smooth(0.02, 0.50, t) - 0.150 * smooth(0.50, 0.78, t), hand: (q) => 0.200 + 0.290 * q, cover: (t, q) => [mix(mix(K, Br, 0.6 * smooth(0.3, 0.6, q)), Kb, n(t * 60, q * 9)), mix(K, Br, 0.4)], quill: () => [K, K, mix(K, Br, 0.5)] },
  };
})();
const CROOK = { arch: [0.30, -0.34, -0.10], beat: [0.44, 0.26, 0.24] };
/** A magnificent frigatebird, always in the air: black all over, long crooked wings, a tail like an open pair of scissors, a hooked bill and a red throat. `pose(dt, s)`: s.beat flaps, s.open spreads the tail. */
export function makeFrigate() {
  const { group, b } = rig('frigate', BONES(FRIGATE), (M) => FRIGATE.make(M), { mid: 0, reach: 1.25, near: 16 }); let ph = Math.random() * 9, t = Math.random() * 60, beat = 0, open = 0.2;
  const me = { group, pose(dt, s) { t += dt; ph += dt * 4.4; beat = damp(beat, s.beat || 0, 3, dt); open = damp(open, s.open ?? 0.2, 3, dt); sail(b, CROOK, Math.max(0.05, beat), ph, t, 0, 0); b.body.position.y = -Math.sin(ph) * 0.02 * beat; b.taill.rotation.y = -open * 0.34; b.tailr.rotation.y = open * 0.34; b.head.rotation.x = 0.12; } }; me.pose(0, {}); return me;
}
