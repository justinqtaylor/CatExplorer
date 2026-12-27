import * as THREE from 'three';
import { smooth } from '../core/util.js';
import { BARE, Bird, both, DOWN, hex, legs, mix, n, SMALL } from './plume.js';

// An Atlantic puffin in summer, as they stand on the cliffs of the west of Ireland. Built like the birds of Salt Cay (plume.js): it looks toward +z, its feet stand at y = 0, sizes in meters.

const PUFFIN = (() => {
  const K = hex(0x15161a), Kb = hex(0x2a2826), W = hex(0xf3f1ec), P = hex(0xdfe0e0), Gr = hex(0x9ea3a8), O = hex(0xe2541c), Y = hex(0xe9c565), Sl = hex(0x46566b), R = hex(0xd23a16), E = [0.0246, 0.2130, 0.0630];
  return {
    pivot: [0, 0.108, -0.010], neck: [0, 0.160, 0.024], head: [0, 0.186, 0.036], eye: E, hip: [0.021, 0.056, -0.012], toe: 0.004, lean: 0.84, rest: 0.84,
    line: [[0, 0.060, -0.078, 0.004, 0.003, 0.004, 0.009], [0, 0.070, -0.062, 0.022, 0.014, 0.020, 0.010], [0, 0.088, -0.040, 0.040, 0.032, 0.038, 0.011], [0, 0.112, -0.014, 0.049, 0.043, 0.048, 0.011], [0, 0.138, 0.010, 0.049, 0.044, 0.048, 0.010], [0, 0.162, 0.026, 0.041, 0.037, 0.041, 0.009], [0, 0.182, 0.034, 0.0335, 0.0315, 0.0335, 0.007], [0, 0.200, 0.042, 0.0315, 0.0300, 0.0305, 0.005], [0, 0.2085, 0.056, 0.0285, 0.0275, 0.0285, 0.004], [0, 0.2065, 0.070, 0.0205, 0.0215, 0.0225, 0.004], [0, 0.2045, 0.079, 0.0110, 0.0160, 0.0165, 0.003], [0, 0.2040, 0.084, 0.0050, 0.0100, 0.0100, 0.003]],
    coat: (t, up, x, y, z) => {
      const v = n(x * 220 + 3, z * 220 + y * 180); if (t > 0.56) { // a pale face between a black cap and a black neck
        const cap = smooth(0.62, 0.80, up + (v - 0.5) * 0.12) * smooth(0.081, 0.070, z), nape = smooth(0.034, 0.026, z + (v - 0.5) * 0.004), crease = smooth(0.0032, 0.0012, Math.abs(y - 0.2115 + (0.060 - z) * 0.22)) * smooth(0.058, 0.052, z) * 0.35, d = Math.max(cap, nape, crease), low = smooth(0.40, 0.75, -up); return [mix(mix(P, W, 0.25 + 0.4 * (1 - low)), K, d), mix(W, K, d), DOWN];
      }
      const collar = smooth(0.405, 0.435, t + (v - 0.5) * 0.02), back = smooth(-0.02, 0.18, up + (v - 0.5) * 0.16), d = Math.max(collar, back); return [mix(W, mix(K, Kb, v * 0.5), d), mix(W, Kb, d), SMALL];
    },
    hang: (t) => (t < 0.38 ? ['body', 1] : t < 0.52 ? ['body', 1 - smooth(0.38, 0.52, t), 'neck', smooth(0.38, 0.52, t)] : ['neck', 1 - smooth(0.52, 0.62, t), 'head', smooth(0.52, 0.62, t)]),
    more(M) {
      const H = ['head', 1];
      // The bill: high and narrow, slate at the root, a yellow line, then red with two grooves
      M.loft([[0, 0.2045, 0.0745, 0.0100, 0.0180, 0.0172, 0.01], [0, 0.2045, 0.0850, 0.0080, 0.0178, 0.0160, 0.01], [0, 0.2035, 0.0980, 0.0060, 0.0150, 0.0128, 0.01], [0, 0.2000, 0.1100, 0.0040, 0.0095, 0.0085, 0.01], [0, 0.1950, 0.1190, 0.0010, 0.0016, 0.0020, 0.01]], 14, 7, (t, up) => {
        const s = t + Math.abs(up) * 0.03, line = (a, w) => smooth(w, w * 0.4, Math.abs(s - a)); let c = s < 0.36 ? Sl : mix(O, R, smooth(0.4, 0.9, s)); c = mix(c, Y, Math.max(line(0.05, 0.05), line(0.375, 0.035), line(0.60, 0.018) * 0.55, line(0.78, 0.016) * 0.55)); const gap = Math.abs(up + 0.12) < 0.12 && t > 0.05 ? 0.45 : 1; return [c.map((v) => v * gap), c, BARE];
      }, () => H);
      both((s) => M.loft([[s * 0.0095, 0.1945, 0.0730, 0.0006, 0.0006, 0.0006, 0.01], [s * 0.0112, 0.1942, 0.0762, 0.0034, 0.0044, 0.0044, 0.01], [s * 0.0100, 0.1938, 0.0800, 0.0008, 0.0010, 0.0010, 0.01]], 8, 3, () => [hex(0xf0a21e), Y, BARE], () => H)); // the little yellow rose in the corner of the mouth
      M.ring(E, 0.0046, 0.00085, R, H); M.eye(E, 0.0038, [0.045, 0.030, 0.022], H); M.lid(E, 0.0043, P, ['lid', 1]);
      both((s) => M.feather([s * 0.0262, 0.2175, 0.0640], [s * -0.10, 1, -0.35], [0, 0.35, 1], 0.0085, 0.0070, Sl, Sl, Sl, H, { tip: 1, flip: s, up: 0.0006 })); // the dark point over the eye
      both((s, k) => {
        const F = ['fold' + k, 1]; M.loft([[s * 0.036, 0.166, 0.024, 0.003, 0.006, 0.006, 0.009], [s * 0.0455, 0.152, 0.011, 0.0085, 0.020, 0.021, 0.010], [s * 0.0485, 0.128, -0.010, 0.0100, 0.026, 0.026, 0.011], [s * 0.0445, 0.104, -0.032, 0.0095, 0.023, 0.022, 0.012], [s * 0.0345, 0.082, -0.054, 0.0075, 0.015, 0.015, 0.013], [s * 0.0210, 0.066, -0.076, 0.003, 0.005, 0.005, 0.013]], 12, 3, (t, up, x, y, z) => { const v = n(z * 90, y * 90); return [mix(K, Kb, v * 0.7), mix(Kb, Gr, 0.12)]; }, () => F);
        for (let i = 0; i < (M.far ? 1 : 5); i++) M.feather([s * (0.0435 - i * 0.0035), 0.098 - i * 0.002, -0.036 - i * 0.003], new THREE.Vector3(-s * (0.20 + i * 0.03), -0.86 + i * 0.03, -0.92).normalize().toArray(), new THREE.Vector3(s * 0.9, 0.3, -0.3).normalize().toArray(), 0.066 - i * 0.006, 0.0165, mix(K, Kb, 0.4), Kb, Gr, F, { tip: 0.6, flip: -s, up: 0.0009 });
      });
      legs(M, this, [[0.082, 0.0095], [0.056, 0.0072, 0.0005], [0.042, 0.0050, 0.0020], [0.026, 0.0042, 0.0040], [0.013, 0.0042, 0.0020], [0.0058, 0.0040]], O, K, 0.031, true);
    },
    tail: { at: [0, 0.064, -0.068], n: 8, fan: 0.22, wide: 0.011, broad: 0.015, drop: 0.72, long: (e) => 0.036 - 0.005 * e, col: () => [K, Kb, Gr] },
    wing: { at: [0.036, 0.156, 0.018], elbow: 0.070, wrist: 0.145, chord: 0.046, arm: 0.046, size: 0.010, NS: 12, broad: 0.019, point: 0.15, sharp: 0.45, dark: true, bars: 0, curve: -0.06, lead: (t) => 0.020 * Math.sin(Math.PI * Math.min(1, Math.max(0, t / 0.25)) ** 0.95), hand: (q) => 0.076 + 0.050 * q, cover: (t, q) => [mix(K, Kb, 0.4 * q), mix(Gr, K, 0.25)], quill: () => [K, mix(K, Kb, 0.5), Gr] },
  };
})();

export function makePuffin() { const b = new Bird(PUFFIN, 'puffin', { reach: 0.34, far: 9, rate: 7.2, stride: 0.050, swing: 0.62, span: 0.28, arch: [0.10, -0.06, -0.06], beat: [0.85, 0.38, 0.32], legs: 0.7 }); b.group.scale.setScalar(1.24); return b; }
/** Where fish hang in its bill, measured from the head bone. */
export const BILL = new THREE.Vector3(0, 0.198 - PUFFIN.head[1], 0.100 - PUFFIN.head[2]);
