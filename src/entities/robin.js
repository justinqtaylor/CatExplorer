import { lerp, smooth } from '../core/util.js';
import { BARE, Bird, both, DOWN, hex, legs, mix, n, SMALL } from './plume.js';
import { STONE } from './shorebirds.js';

// A European robin: round as a ball, olive brown above, an orange face and breast with a gray seam around it, a pale belly, a big dark eye, a thin bill and thin legs. Built like the birds in shorebirds.js, at 1.6 times its size: makeRobin() scales it down.

const ROBIN = (() => {
  const B = hex(0x6d5a40), D = hex(0x53432d), L = hex(0x8b7656), O = hex(0xb9531f), O2 = hex(0xcb7438), G = hex(0x98a0a2), W = hex(0xeee8dc), F = hex(0xc6ad87), K = hex(0x1d1713), Leg = hex(0x6a4936), E = [0.0206, 0.1200, 0.0848];
  const cape = [[0, 0.092, -0.084, 0.008, 0.004, 0.006, 0.008], [0, 0.091, -0.063, 0.021, 0.014, 0.018, 0.009], [0, 0.089, -0.037, 0.0365, 0.029, 0.034, 0.0095], [0, 0.088, -0.006, 0.0455, 0.0405, 0.046, 0.0095], [0, 0.091, 0.017, 0.0455, 0.0420, 0.047, 0.0085], [0, 0.098, 0.034, 0.0370, 0.0365, 0.040, 0.0075]], low = (t) => lerp(1.50, 1.72, smooth(0, 0.5, t)) - 0.45 * smooth(0.72, 1, t);
  const back = (x, z) => { const a = n(x * 260 + z * 140 + 3, z * 210); return { c: mix(B, D, a * 0.55), r: mix(B, L, 0.25 + 0.45 * n(x * 90, z * 90 + 5)) }; };
  /** How far in front of the edge of the orange: the edge runs from the belly up over the shoulder, behind the eye and over the forehead */
  const red = (y, z, v) => z - (0.008 + 0.72 * (y - 0.05) + 0.50 * Math.max(0, y - 0.09)) + (v - 0.5) * 0.008;
  return {
    pivot: [0, 0.086, 0], neck: [0, 0.099, 0.048], head: [0, 0.110, 0.062], eye: E, hip: [0.012, 0.055, -0.002], toe: 0.004, lean: 0.10, rest: 0.62, sits: { neck: 0.10, head: 0.16 },
    line: [[0, 0.087, -0.080, 0.004, 0.003, 0.004, 0.008], [0, 0.085, -0.060, 0.017, 0.013, 0.016, 0.0085], [0, 0.083, -0.036, 0.0335, 0.026, 0.035, 0.009], [0, 0.083, -0.006, 0.0425, 0.037, 0.048, 0.009], [0, 0.087, 0.022, 0.0430, 0.039, 0.050, 0.0085], [0, 0.096, 0.044, 0.0375, 0.0350, 0.044, 0.007], [0, 0.106, 0.057, 0.0305, 0.031, 0.033, 0.006], [0, 0.1135, 0.066, 0.0288, 0.0290, 0.0280, 0.005], [0, 0.1165, 0.080, 0.0255, 0.0255, 0.0245, 0.004], [0, 0.1155, 0.0935, 0.0165, 0.0165, 0.0165, 0.0035], [0, 0.1145, 0.1015, 0.0070, 0.0070, 0.0075, 0.003]],
    coat: (t, up, x, y, z) => {
      const v = n(x * 260 + 5, z * 260), g = n(x * 700 + 3, z * 700 + y * 500), q = red(y, z, v), on = smooth(-0.001, 0.003, q), seam = smooth(-0.009, -0.004, q) * smooth(0.070, 0.086, y) * 0.75, top = smooth(-0.15, 0.20, up + (v - 0.5) * 0.2);
      const under = mix(W, F, smooth(-0.75, -0.25, up) * 0.75 * smooth(0.03, -0.02, z)); let c = mix(under, mix(B, D, g * 0.45), Math.max(top, smooth(0.095, 0.105, y))); c = mix(c, G, seam); c = mix(c, mix(O, O2, g * 0.6), on);
      return [c, mix(c, on > 0.5 ? O2 : L, 0.35), t > 0.5 ? DOWN : SMALL];
    },
    hang: (t) => (t < 0.42 ? ['body', 1] : t < 0.58 ? ['body', 1 - smooth(0.42, 0.58, t), 'neck', smooth(0.42, 0.58, t)] : ['neck', 1 - smooth(0.58, 0.70, t), 'head', smooth(0.58, 0.70, t)]),
    more(M) {
      const H = ['head', 1]; M.loft([[0, 0.1140, 0.0985, 0.0046, 0.0044, 0.0046, 0.01], [0, 0.1135, 0.1055, 0.0031, 0.0031, 0.0032, 0.01], [0, 0.1128, 0.1130, 0.0019, 0.0019, 0.0020, 0.01], [0, 0.1120, 0.1185, 0.0004, 0.0004, 0.0004, 0.01]], 10, 3, () => [K, K, BARE], () => H); M.eye(E, 0.0046, [0.020, 0.012, 0.008], H); M.lid(E, 0.0052, O, ['lid', 1]);
      both((s, k) => {
        const Q = ['fold' + k, 1]; M.shell(cape, s, (t) => 0.20 + 0.2 * smooth(0.75, 1, t), low, 0.0045, (t, up, x, y, z) => { const q = back(x, z); return [q.c, q.r]; }, Q, 4, 10);
        M.row(s, { n: 7, a: [0.041, 0.072, -0.018], b: [0.024, 0.104, -0.034], da: [0.22, 0.06], db: [0.14, -0.10], l: [0.054, 0.060], w: 0.0155, up: 0.0007, col: () => [(t) => mix(mix(B, D, 0.6), L, smooth(0.90, 1, t) * 0.7), mix(B, L, 0.5), L] }, Q);
        M.row(s, { n: 5, a: [0.024, 0.080, -0.058], b: [0.015, 0.092, -0.056], da: [0.18, 0.06], db: [0.12, 0.02], l: [0.050, 0.034], w: 0.010, tip: 0.5, up: 0.0005, on: 0.7, col: () => [mix(D, K, 0.25), mix(D, K, 0.25), L] }, Q);
      });
      legs(M, this, [[0.058, 0.0056], [0.046, 0.0028, 0.0035], [0.037, 0.0021, 0.0060], [0.031, 0.0023, 0.0068], [0.0255, 0.0019, 0.0055], [0.012, 0.0018, 0.0018], [0.0045, 0.0021]], Leg, K, 0.020, false);
    },
    tail: { at: [0, 0.086, -0.064], n: 9, fan: 0.10, wide: 0.007, broad: 0.0125, drop: 0.05, long: (e) => 0.064 - 0.003 * e, col: () => [mix(B, D, 0.5), mix(B, D, 0.7), L] },
    wing: { ...STONE.wing, at: [0.026, 0.104, 0.024], elbow: 0.036, wrist: 0.075, chord: 0.036, arm: 0.040, broad: 0.0185, point: 0.07, sharp: 0.1, hand: (q) => 0.052 + 0.030 * Math.sin(Math.min(1, q * 1.2) * 1.7), lead: (t) => 0.016 * Math.sin(Math.PI * Math.min(1, t / 0.14) ** 0.95), cover: (t, q) => [mix(B, D, 0.4 * q), mix(F, W, 0.4)], quill: () => [mix(B, D, 0.7), mix(B, L, 0.5), mix(F, G, 0.5)] },
  };
})();

/** update(dt, s): like all the birds in shorebirds.js. bill: where the tip of its bill is, for whatever it carries */
export function makeRobin(size = 0.70) {
  const b = new Bird(ROBIN, 'robin', { reach: 0.26, far: 6, rate: 11, stride: 0.05, swing: 0.5, span: 0.17, arch: [0.10, -0.06, -0.08], beat: [0.85, 0.40, 0.34], legs: 0.5 }); b.group.scale.setScalar(size);
  b.bill = [0, 0.1115 - ROBIN.head[1], 0.1175 - ROBIN.head[2]]; return b;
}
