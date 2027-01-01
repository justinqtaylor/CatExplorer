import { clamp, lerp, smooth } from '../core/util.js';
import { BARE, Bird, both, DOWN, hex, legs, mix, n, SMALL } from './plume.js';
import { STONE, TERN } from './shorebirds.js';

// Two small birds that lay their eggs on the bare ground, both of them known to nest on Salt Cay: Wilson's plover and the least tern. They are built like the turnstone and the royal tern in shorebirds.js, with their own colors, bills and legs. They look toward +z, their feet stand at y = 0, sizes in meters.

const unit = (...a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
/** Wilson's plover: the color of dry sand above, white below, one broad dark band across the breast, a white collar, a heavy black bill and pinkish legs. */
const plover = (c = {}) => {
  const W = hex(0xf4f0e8), P = hex(0xe2dccf), S = c.S ?? hex(0x8f7a60), S2 = c.S2 ?? hex(0xa8947a), D = c.D ?? hex(0x6d5a45), K = c.K ?? hex(0x1b1613), B = c.B ?? hex(0x2e2119), O = c.O ?? hex(0xc79a8c), E = [0.0190, 0.1085, 0.0810];
  const cape = [[0, 0.087, -0.098, 0.008, 0.004, 0.006, 0.008], [0, 0.087, -0.074, 0.019, 0.012, 0.016, 0.009], [0, 0.084, -0.040, 0.0305, 0.024, 0.030, 0.0095], [0, 0.081, -0.004, 0.0375, 0.036, 0.042, 0.0095], [0, 0.083, 0.022, 0.0370, 0.038, 0.043, 0.0085], [0, 0.088, 0.040, 0.0310, 0.033, 0.036, 0.0075]], low = (t) => lerp(1.50, 1.74, smooth(0, 0.5, t)) - 0.40 * smooth(0.72, 1, t);
  const back = (x, z) => { const a = n(x * 260 + z * 140 + 3, z * 210); return { c: mix(S, D, a * 0.75), r: mix(S2, P, 0.25 + 0.4 * n(x * 90, z * 90 + 5)) }; };
  return {
    ...STONE, eye: E, hip: [0.011, 0.052, -0.002],
    // A thick neck and a round head: the same line, a little fuller in front
    line: STONE.line.map(([x, y, z, w, a, b, f], i) => [x, y + (i > 6 ? 0.0015 : 0), z - (i > 8 ? 0.004 : 0), w * (i > 4 ? 1.07 : 1), a * (i > 6 ? 1.10 : 1), b, f]),
    coat: (t, up, x, y, z) => {
      const v = n(x * 260 + 5, z * 260), g = n(x * 700 + 3, z * 700 + y * 500);
      if (t > 0.60) { // the head: a white brow and forehead, a dark line above that, sand on top, white throat
        const cap = smooth(0.1125, 0.1150, y + (v - 0.5) * 0.003 + (z - 0.07) * 0.02), brow = smooth(0.0045, 0.0025, Math.abs(y - 0.1125 - (0.082 - z) * 0.05)) * smooth(0.012, 0.016, Math.abs(x)), fore = smooth(0.0915, 0.0945, z) * smooth(0.099, 0.103, y), line = smooth(0.0855, 0.0885, z) * (1 - fore) * smooth(0.1140, 0.1165, y), side = smooth(0.0985, 0.1010, y) * smooth(0.090, 0.082, z), throat = smooth(0.1010, 0.0975, y);
        let c = mix(W, mix(S, D, g * 0.5), Math.max(cap, side * 0.85)); c = mix(c, K, line * 0.9); c = mix(c, W, Math.max(brow * 0.9, fore, throat)); return [c, mix(c, P, 0.4), DOWN];
      }
      const q = z * 0.8 + y * 0.6 + (v - 0.5) * 0.003, collar = smooth(0.0915, 0.0945, q), band = smooth(0.0700, 0.0730, q) * smooth(0.0935, 0.0910, q) * smooth(0.044, 0.052, y), on = smooth(0.10, 0.35, up + (v - 0.5) * 0.2) * (1 - collar);
      const c = mix(mix(W, mix(S, D, g * 0.6), on), mix(K, B, v), band * (1 - on * 0.85)); return [mix(c, W, collar * 0.9), mix(P, S2, on), SMALL];
    },
    more(M) {
      const H = ['head', 1]; M.loft([[0, 0.1015, 0.094, 0.0060, 0.0062, 0.0060, 0.01], [0, 0.1010, 0.102, 0.0046, 0.0052, 0.0050, 0.01], [0, 0.1005, 0.112, 0.0040, 0.0047, 0.0045, 0.01], [0, 0.0992, 0.119, 0.0025, 0.0030, 0.0032, 0.01], [0, 0.0978, 0.1235, 0.0004, 0.0005, 0.0005, 0.01]], 10, 3, () => [K, K, BARE], () => H); M.eye(E, 0.0036, [0.016, 0.010, 0.007], H); M.lid(E, 0.0042, S2, ['lid', 1]);
      both((s, k) => {
        const F = ['fold' + k, 1]; M.shell(cape, s, (t) => 0.22 + 0.2 * smooth(0.75, 1, t), low, 0.0045, (t, up, x, y, z) => { const q = back(x, z); return [q.c, q.r]; }, F, 4, 10);
        M.row(s, { n: 7, a: [0.036, 0.072, -0.018], b: [0.020, 0.100, -0.034], da: [0.20, 0.10], db: [0.12, -0.12], l: [0.060, 0.070], w: 0.0165, up: 0.0007, col: () => [(t) => mix(mix(S, D, 0.45), P, smooth(0.90, 1, t)), S2, P] }, F);
        M.row(s, { n: 5, a: [0.020, 0.079, -0.062], b: [0.013, 0.089, -0.060], da: [0.18, 0.06], db: [0.12, 0.02], l: [0.066, 0.040], w: 0.010, tip: 0.7, up: 0.0005, on: 0.7, col: () => [mix(D, K, 0.6), mix(D, K, 0.6), P] }, F);
      });
      legs(M, this, [[0.054, 0.0060], [0.042, 0.0034, 0.0035], [0.034, 0.0025, 0.0055], [0.0285, 0.0028, 0.0062], [0.0235, 0.0023, 0.0050], [0.011, 0.0021, 0.0018], [0.0045, 0.0024]], O, K, 0.019, false);
    },
    tail: { ...STONE.tail, col: () => [(t) => mix(S, D, smooth(0.2, 0.9, t)), K, W] },
    wing: { ...STONE.wing, cover: (t, q) => [mix(mix(S, D, 0.5 * q), W, smooth(0.80, 0.90, q) * 0.8), W], quill: () => [(t) => mix(W, mix(D, K, 0.5), smooth(0.10, 0.35, t)), mix(D, K, 0.5), W] },
  };
};
const PLOVER = plover();
/** A piping plover: as pale as dry sand, with a narrow black band and an orange bill; and one of its chicks, all down and legs */
const PIPING = plover({ S: hex(0xc9bda6), S2: hex(0xd6ccb8), D: hex(0xb3a58c), B: hex(0x3a332c), O: hex(0xe0922e) }), CHICK = plover({ S: hex(0xcfc2a8), S2: hex(0xdcd2bd), D: hex(0xa8987c), K: hex(0xcbbfa8), B: hex(0xc2b49a), O: hex(0xd79a4a) });


/** A least tern in its nesting dress: a black cap with a white wedge on the forehead, a yellow bill with a black point, pale gray above, white below, yellow legs. Half as long as a royal tern. */
const LEAST = (() => {
  const W = hex(0xf5f3ee), P = hex(0xdfe1e3), G = hex(0xb4bac0), D = hex(0x4c5159), K = hex(0x131417), Y = hex(0xeab02a), E = [0.0212, 0.2025, 0.1130], old = TERN.coat;
  return {
    ...TERN,
    coat: (t, up, x, y, z) => {
      const [c, e, k] = old(t, up, x, y, z); if (t < 0.60) return [c, e, k];
      const wedge = smooth(0.119, 0.124, z + Math.abs(x) * 0.10) * smooth(0.196, 0.199, y), cap = smooth(0.2005, 0.2035, y + smooth(0.100, 0.070, z) * 0.006 + n(x * 400, z * 300) * 0.001) * smooth(0.060, 0.072, z), lore = smooth(0.0030, 0.0018, Math.abs(y - 0.2015)) * smooth(0.112, 0.118, z), dark = clamp(Math.max(cap * (1 - wedge), lore)); return [mix(W, K, dark), mix(W, K, dark * 0.8), DOWN];
    },
    more(M) {
      const H = ['head', 1]; M.loft([[0, 0.1975, 0.137, 0.0070, 0.0076, 0.0072, 0.01], [0, 0.1968, 0.151, 0.0050, 0.0060, 0.0058, 0.01], [0, 0.1952, 0.171, 0.0034, 0.0046, 0.0046, 0.01], [0, 0.1930, 0.190, 0.0022, 0.0032, 0.0034, 0.01], [0, 0.1905, 0.204, 0.0005, 0.0007, 0.0007, 0.01]], 10, 3, (t) => { const c = mix(Y, K, smooth(0.74, 0.80, t)); return [c, c, BARE]; }, () => H); M.eye(E, 0.0040, [0.012, 0.009, 0.008], H);
      both((s, k) => { // folded wings, as on the royal tern: gray, and dark only at the points
        const F = ['fold' + k, 1], c = (t, up, x, y, z) => { const v = n(z * 60, y * 90), g = mix(G, P, 0.25 + v * 0.25); return [g, mix(g, W, 0.15)]; };
        M.loft([[s * 0.036, 0.158, 0.076, 0.003, 0.006, 0.006, 0.008], [s * 0.043, 0.150, 0.056, 0.0095, 0.022, 0.024, 0.009], [s * 0.046, 0.142, 0.020, 0.0120, 0.030, 0.034, 0.011], [s * 0.043, 0.132, -0.025, 0.0120, 0.029, 0.031, 0.013], [s * 0.035, 0.121, -0.070, 0.0100, 0.022, 0.024, 0.014], [s * 0.024, 0.112, -0.115, 0.0060, 0.012, 0.014, 0.014], [s * 0.016, 0.106, -0.150, 0.0015, 0.003, 0.003, 0.014]], 12, 3, c, () => F);
        for (let i = 0; i < (M.far ? 2 : 5); i++) M.feather([s * (0.031 - i * 0.002), 0.112 + i * 0.0035, -0.090], unit(-s * (0.17 + i * 0.012), -0.10 + i * 0.012, -1), unit(s * 0.7, 1, 0), 0.200 - i * 0.022, 0.017, mix(G, D, i < 2 ? 0.75 : 0.2), mix(G, D, i < 2 ? 0.9 : 0.3), P, F, { tip: 1, flip: -s, up: 0.0008 });
      });
      legs(M, this, [[0.080, 0.0065], [0.060, 0.0044, 0.0045], [0.050, 0.0038, 0.0075], [0.043, 0.0044, 0.0085], [0.036, 0.0034, 0.0070], [0.016, 0.0030, 0.0020], [0.0060, 0.0038]], Y, K, 0.027, true);
    },
    wing: { ...TERN.wing, cover: (t, q) => [mix(G, P, 0.35 + 0.25 * q), W], quill: (far, q) => (far ? [mix(G, K, q > 0.72 ? 0.85 : 0.1), mix(D, K, 0.3), mix(W, G, 0.3 * q)] : [mix(G, P, 0.5), W, W]) },
  };
})();

/** update(dt, s): like all the birds in shorebirds.js. */
export const makePlover = () => new Bird(PLOVER, 'wplover', { reach: 0.32, far: 7, rate: 7.0, stride: 0.055, swing: 0.60, span: 0.25, arch: [0.10, -0.06, -0.08], beat: [0.75, 0.35, 0.30], legs: 0.6 });
export const makePiping = () => new Bird(PIPING, 'pplover', { reach: 0.32, far: 7, rate: 7.0, stride: 0.055, swing: 0.60, span: 0.25, arch: [0.10, -0.06, -0.08], beat: [0.75, 0.35, 0.30], legs: 0.6 });
export function makePipingChick() { const b = new Bird(CHICK, 'pchick', { reach: 0.32, far: 7, rate: 8.0, stride: 0.055, swing: 0.75, span: 0.1, arch: [0.10, -0.06, -0.08], beat: [0.4, 0.2, 0.2], legs: 0.6 }); b.group.scale.setScalar(0.5); return b; }
/** Half the size of the model it is made of: scale 0.5 is built in. */
export function makeLeast() { const b = new Bird(LEAST, 'ltern', { reach: 0.75, far: 8, rate: 3.8, stride: 0.075, swing: 0.55, span: 0.6, arch: [0.16, -0.10, -0.12], beat: [0.70, 0.40, 0.34], legs: 0.6 }); b.group.scale.setScalar(0.5); return b; }
