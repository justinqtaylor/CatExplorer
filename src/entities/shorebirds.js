import * as THREE from 'three';
import { shared } from '../world/materials.js';
import { clamp, lerp, smooth } from '../core/util.js';
import { BARE, Bird, both, DOWN, EDGE, hex, LACE, legs, mix, n, SMALL } from './plume.js';

// Birds of the shore of Salt Cay, after the photos: royal terns, which rest in a group, a ruddy turnstone and an osprey. They look toward +z, their feet stand at y = 0, sizes in meters.


/** Black, gray and white of a royal tern outside the season: white forehead, a black shaggy crest behind the eye. */
const TERN = (() => {
  const W = hex(0xf1efea), P = hex(0xd9dadb), Gr = hex(0xaeb4ba), D = hex(0x5d636b), K = hex(0x15161a), O = hex(0xe4631f), E = [0.0208, 0.2030, 0.1140];
  return {
    pivot: [0, 0.115, 0], neck: [0, 0.146, 0.066], head: [0, 0.182, 0.089], hip: [0.017, 0.075, 0.006], toe: 0.004, lean: 0.26, rest: 0.26,
    line: [[0, 0.092, -0.150, 0.004, 0.003, 0.003, 0.010], [0, 0.097, -0.120, 0.020, 0.012, 0.015, 0.012], [0, 0.104, -0.075, 0.037, 0.026, 0.033, 0.013], [0, 0.112, -0.025, 0.047, 0.040, 0.046, 0.013], [0, 0.123, 0.025, 0.048, 0.045, 0.049, 0.012], [0, 0.141, 0.060, 0.0425, 0.039, 0.045, 0.010], [0, 0.162, 0.077, 0.0340, 0.030, 0.036, 0.007], [0, 0.181, 0.086, 0.0265, 0.024, 0.0275, 0.005], [0, 0.1955, 0.096, 0.0235, 0.0245, 0.0225, 0.004], [0, 0.2005, 0.114, 0.0215, 0.0205, 0.0195, 0.004], [0, 0.1985, 0.131, 0.0150, 0.0135, 0.0140, 0.003], [0, 0.1965, 0.143, 0.0080, 0.0080, 0.0085, 0.003]],
    coat: (t, up, x, y, z) => { const side = Math.abs(x), back = smooth(0.35, 0.8, up) * smooth(0.60, 0.42, t), cap = smooth(0.004, -0.005, z - 0.1155 + (y - 0.203) * 0.5 + n(x * 400, y * 300) * 0.006) * smooth(0.187, 0.194, y + n(z * 300, x * 300) * 0.006), streak = smooth(0.209, 0.218, y) * smooth(0.130, 0.110, z) * 0.7, dark = Math.max(cap, streak * n(x * 700, z * 90)), c = mix(mix(W, Gr, back * 0.9), K, dark); return [c, mix(mix(W, P, back), K, dark * 0.75), t > 0.52 ? DOWN : SMALL]; },
    hang: (t) => (t < 0.42 ? ['body', 1] : t < 0.62 ? ['body', 1 - smooth(0.42, 0.62, t), 'neck', smooth(0.42, 0.62, t)] : ['neck', 1 - smooth(0.62, 0.74, t), 'head', smooth(0.62, 0.74, t)]),
    more(M) {
      const H = ['head', 1]; M.loft([[0, 0.1975, 0.137, 0.0074, 0.0080, 0.0076, 0.01], [0, 0.1970, 0.151, 0.0060, 0.0072, 0.0070, 0.01], [0, 0.1958, 0.171, 0.0042, 0.0058, 0.0060, 0.01], [0, 0.1930, 0.190, 0.0028, 0.0044, 0.0046, 0.01], [0, 0.1895, 0.206, 0.0006, 0.0008, 0.0008, 0.01]], 10, 3, (t, up) => [mix(O, hex(0xf0a050), smooth(0.6, 1, t) * 0.6).map((v) => v * (Math.abs(up + 0.05) < 0.17 ? 0.45 : 1)), O, BARE], () => H); M.eye(E, 0.0040, [0.012, 0.009, 0.008], H);
      for (let i = 0; i < (M.far ? 5 : 60); i++) { const a = n(i * 7.1, 3) * 2 - 1, u = n(i * 3.3, 9), x = a * 0.016, d = new THREE.Vector3(a * 0.30 + (n(i, 21) - 0.5) * 0.3, 0.42 - u * 0.85, -1).normalize(); M.feather([x, 0.2175 - Math.abs(a) * 0.007 - u * 0.017, 0.100 - u * 0.020 - (1 - u) * 0.004], d.toArray(), [Math.cos(a * 1.1), Math.sin(a * 1.1) * -1, 0], 0.012 + 0.016 * n(i, 5) * (1 - u * 0.4), 0.0050, K, K, K, H, { tip: 1, sag: 0.002 }); }
      both((s, k) => { // Folded wings: a shield, long feathers that lie over each other, and the dark tips crossed over the tail
        const F = ['fold' + k, 1], c = (t, up, x, y, z) => { const v = n(z * 60, y * 90); const g = mix(Gr, P, 0.35 + v * 0.25 + smooth(0.3, 0.9, up) * 0.1); return [g, mix(g, W, 0.12)]; };
        M.loft([[s * 0.036, 0.158, 0.076, 0.003, 0.006, 0.006, 0.008], [s * 0.043, 0.150, 0.056, 0.0095, 0.022, 0.024, 0.009], [s * 0.046, 0.142, 0.020, 0.0120, 0.030, 0.034, 0.011], [s * 0.043, 0.132, -0.025, 0.0120, 0.029, 0.031, 0.013], [s * 0.035, 0.121, -0.070, 0.0100, 0.022, 0.024, 0.014], [s * 0.024, 0.112, -0.115, 0.0060, 0.012, 0.014, 0.014], [s * 0.016, 0.106, -0.150, 0.0015, 0.003, 0.003, 0.014]], 12, 3, c, () => F);
        const Q = [[0.043, 0.116, -0.010, 0.128, 0.17], [0.045, 0.124, -0.015, 0.140, 0.11], [0.044, 0.133, -0.022, 0.142, 0.05], [0.039, 0.143, -0.030, 0.135, 0.00], [0.031, 0.151, -0.035, 0.125, -0.04]]; (M.far ? [Q[1], Q[3]] : Q).forEach(([x, y, z, l, up], i) => M.feather([s * x * 1.10, y, z], new THREE.Vector3(-s * (0.10 + x), up - 0.27, -1).normalize().toArray(), new THREE.Vector3(s * 0.35, 1, 0).normalize().toArray(), l, 0.026, mix(Gr, P, 0.3), mix(Gr, P, 0.55), W, F, { flip: -s, up: 0.001 }));
        for (let i = 0; i < (M.far ? 2 : 6); i++) M.feather([s * (0.031 - i * 0.002), 0.112 + i * 0.0035, -0.090], new THREE.Vector3(-s * (0.17 + i * 0.012), -0.10 + i * 0.012, -1).normalize().toArray(), new THREE.Vector3(s * 0.7, 1, 0).normalize().toArray(), 0.205 - i * 0.022, 0.017, mix(Gr, D, 0.4), mix(D, K, 0.25), P, F, { tip: 1, flip: -s, up: 0.0008 });
      });
      legs(M, this, [[0.080, 0.0065], [0.060, 0.0044, 0.0045], [0.050, 0.0038, 0.0075], [0.043, 0.0044, 0.0085], [0.036, 0.0034, 0.0070], [0.016, 0.0030, 0.0020], [0.0060, 0.0038]], K, K, 0.027, true);
    },
    tail: { at: [0, 0.097, -0.128], n: 10, fan: 0.16, wide: 0.010, broad: 0.018, drop: 0.10, tip: 1, long: (e) => 0.095 + 0.045 * e, col: () => [W, P, W] },
    wing: { at: [0.036, 0.152, 0.048], elbow: 0.13, wrist: 0.265, chord: 0.062, arm: 0.075, size: 0.012, NS: 16, broad: 0.030, point: 0.10, sharp: 0.62, bars: 0, curve: -0.10, lead: (t) => 0.050 * Math.sin(Math.PI * clamp(t / 0.46) ** 0.95), hand: (q) => 0.115 + 0.165 * q, cover: (t, q) => [mix(Gr, P, 0.35 + 0.25 * q), W], quill: (far, q) => (far ? [mix(Gr, D, 0.2 + 0.4 * q), mix(D, K, 0.2), mix(W, Gr, 0.4 * q)] : [mix(Gr, P, 0.5), W, W]) },
  };
})();

/** A ruddy turnstone: a plump, low bird with a black bib, a speckled head, black feathers with rusty and pale edges on its back, white below, orange legs. */
const STONE = (() => {
  const W = hex(0xf0ede6), P = hex(0xdedad0), B = hex(0x2b211a), Br = hex(0x54412f), Bu = hex(0xc2ad8c), Ru = hex(0xa8602e), K = hex(0x16110f), O = hex(0xdb6320), E = [0.0178, 0.1068, 0.0850], bd = ['body', 1];
  const cape = [[0, 0.087, -0.098, 0.008, 0.004, 0.006, 0.008], [0, 0.087, -0.074, 0.019, 0.012, 0.016, 0.009], [0, 0.084, -0.040, 0.0305, 0.024, 0.030, 0.0095], [0, 0.081, -0.004, 0.0375, 0.036, 0.042, 0.0095], [0, 0.083, 0.022, 0.0370, 0.038, 0.043, 0.0085], [0, 0.088, 0.040, 0.0310, 0.033, 0.036, 0.0075]], low = (t) => lerp(1.50, 1.74, smooth(0, 0.5, t)) - 0.40 * smooth(0.72, 1, t);
  const bib = (y, z, v) => smooth(-0.003, 0.003, z - 0.033 - 0.016 * smooth(0.062, 0.040, y) + (v - 0.5) * 0.008), hang = (t) => (t < 0.44 ? bd : t < 0.62 ? ['body', 1 - smooth(0.44, 0.62, t), 'neck', smooth(0.44, 0.62, t)] : ['neck', 1 - smooth(0.62, 0.74, t), 'head', smooth(0.62, 0.74, t)]);
  const quill = (x, z) => { const a = n(x * 330 + z * 170 + 3, z * 260), d = n(z * 420, x * 380 + 7); return { c: d > 0.76 ? mix(Ru, B, 0.35) : mix(mix(B, Br, 0.35), K, a * 0.8), r: d > 0.76 ? Bu : d > 0.50 ? Ru : d > 0.18 ? Bu : Br }; };
  return {
    pivot: [0, 0.078, 0], neck: [0, 0.090, 0.050], head: [0, 0.099, 0.068], eye: E, hip: [0.011, 0.045, -0.002], toe: 0.004, lean: 0.12, rest: 0.12,
    line: [[0, 0.084, -0.088, 0.004, 0.003, 0.004, 0.008], [0, 0.082, -0.066, 0.014, 0.010, 0.014, 0.0085], [0, 0.079, -0.038, 0.026, 0.021, 0.028, 0.009], [0, 0.077, -0.006, 0.0335, 0.033, 0.040, 0.009], [0, 0.0785, 0.024, 0.0345, 0.036, 0.042, 0.0085], [0, 0.086, 0.048, 0.0310, 0.032, 0.036, 0.007], [0, 0.095, 0.061, 0.0255, 0.026, 0.028, 0.005], [0, 0.1020, 0.069, 0.0220, 0.0230, 0.0225, 0.004], [0, 0.1045, 0.083, 0.0185, 0.0190, 0.0180, 0.0035], [0, 0.1025, 0.095, 0.0110, 0.0110, 0.0115, 0.003], [0, 0.1010, 0.103, 0.0050, 0.0050, 0.0055, 0.003]],
    coat: (t, up, x, y, z) => { const v = n(x * 260 + 5, z * 260), g = n(x * 700 + 3, z * 700 + y * 500), chin = smooth(-0.45, -0.85, up) * smooth(0.080, 0.090, z); if (t > 0.56) { const pale = Math.max(chin, smooth(0.0065, 0.003, Math.hypot(z - 0.099, (y - 0.103) * 0.8)) * 0.3, smooth(0.62, 0.82, g) * 0.45); return [mix(mix(K, B, v), W, pale), mix(mix(Br, Bu, 0.35), W, chin), DOWN]; } const back = smooth(0.20, 0.45, up + (v - 0.5) * 0.2), dark = Math.max(back, bib(y, z, v)); return [mix(W, mix(B, K, 0.6), dark), mix(P, mix(Br, K, back > 0.5 ? 0 : 0.7), dark), SMALL]; },
    hang,
    more(M) {
      const H = ['head', 1]; M.loft([[0, 0.1015, 0.098, 0.0052, 0.0050, 0.0052, 0.01], [0, 0.1005, 0.107, 0.0034, 0.0036, 0.0037, 0.01], [0, 0.0990, 0.118, 0.0020, 0.0021, 0.0022, 0.01], [0, 0.0985, 0.127, 0.0004, 0.0005, 0.0005, 0.01]], 10, 3, () => [K, K, BARE], () => H); M.eye(E, 0.0028, [0.020, 0.011, 0.007], H); M.lid(E, 0.0033, B, ['lid', 1]);
      // Speckled head and black bib, feather by feather
      if (!M.far) M.coat(this.line, (t, up, x, y, z) => { if (z > 0.095 || t < 0.30 || Math.hypot(z - E[2], y - E[1]) < 0.0062) return null; const v = n(x * 260 + 5, z * 260), g = n(x * 620 + 9, z * 620 + y * 480); if (t > 0.56) return up < -0.5 && z > 0.080 ? null : { base: 0.0002, l: 0.0085, w: 0.0050, c: mix(K, B, v), r: g > 0.60 ? mix(Bu, W, 0.5) : Br, pat: EDGE, lift: 0.0004, soft: 0.9 }; return bib(y, z, v) < 0.5 ? null : { base: 0.0002, l: 0.012, w: 0.0085, c: K, r: mix(K, Br, 0.4), pat: EDGE, lift: 0.0006, soft: 0.9 }; }, hang, { step: 0.75, gap: 0.62, seed: 3 });
      both((s, k) => {
        const F = ['fold' + k, 1]; M.shell(cape, s, (t) => 0.22 + 0.2 * smooth(0.75, 1, t), low, 0.0045, (t, up, x, y, z) => { const q = quill(x, z); return [q.c, q.r]; }, F, 4, 10);
        M.row(s, { n: 7, a: [0.036, 0.072, -0.018], b: [0.020, 0.100, -0.034], da: [0.20, 0.10], db: [0.12, -0.12], l: [0.060, 0.070], w: 0.0165, up: 0.0007, col: (q) => [(t) => mix(mix(B, K, 0.4), q < 0.35 ? W : Bu, smooth(0.93, 1, t)), Bu, Bu] }, F);
        M.row(s, { n: 5, a: [0.020, 0.079, -0.062], b: [0.013, 0.089, -0.060], da: [0.18, 0.06], db: [0.12, 0.02], l: [0.066, 0.040], w: 0.010, tip: 0.7, up: 0.0005, on: 0.7, col: () => [K, K, Bu] }, F);
      });
      if (!M.far) M.coat(cape, (t, up, x, y, z, side) => { const g = Math.acos(clamp(up, -1, 1)); if (g > low(t) - 0.06 || (g < 0.30 && z < -0.05)) return null; const q = quill(x, z); return { base: 0.0025, l: 0.0165 + 0.010 * smooth(0.6, 0, t), w: 0.0115, c: q.c, r: q.r, pat: q.r === Ru ? LACE : EDGE, lift: 0.0018, soft: 0.75, W: g < 0.35 ? bd : ['fold' + (side > 0 ? 'l' : 'r'), 1] }; }, () => bd, { step: 0.72, gap: 0.76, seed: 9 });
      legs(M, this, [[0.047, 0.0066], [0.037, 0.0038, 0.0035], [0.031, 0.0027, 0.0065], [0.0265, 0.0031, 0.0075], [0.0225, 0.0025, 0.0062], [0.011, 0.0022, 0.0018], [0.0045, 0.0026]], O, K, 0.021, false);
    },
    tail: { at: [0, 0.083, -0.070], n: 9, fan: 0.17, wide: 0.009, broad: 0.0145, drop: 0.02, long: (e) => 0.044 - 0.003 * e, col: () => [(t) => mix(W, K, smooth(0.25, 0.45, t)), K, W] },
    wing: { at: [0.022, 0.100, 0.028], elbow: 0.05, wrist: 0.105, chord: 0.036, arm: 0.042, size: 0.009, NS: 12, broad: 0.0175, point: 0.14, sharp: 0.55, dark: true, bars: 0, curve: -0.08, lead: (t) => 0.022 * Math.sin(Math.PI * clamp(t / 0.19) ** 0.95), hand: (q) => 0.060 + 0.050 * q, cover: (t, q) => [mix(mix(B, Br, 0.5 * q), W, Math.max(smooth(0.68, 0.76, q), smooth(0.022, 0.012, t) * smooth(0.2, 0.4, q)) * smooth(0.125, 0.105, t)), W], quill: (far, q) => [(t) => mix(W, K, far ? smooth(0.05, 0.25, t + q * 0.3) : smooth(0.40, 0.55, t)), K, mix(W, Bu, 0.15)] },
  };
})();

/** An osprey: chocolate above, white below with bars under the quills, a white head with a dark band through a yellow eye. Long crooked wings. */
const OSPREY = (() => {
  const W = hex(0xf0ebe0), B = hex(0x3a2a1e), Br = hex(0x5f4835), Bu = hex(0xa98f70), K = hex(0x15110f), Gy = hex(0xa9b0ae), E = [0.0260, 0.2080, 0.2500];
  return {
    pivot: [0, 0.170, 0], neck: [0, 0.182, 0.120], head: [0, 0.196, 0.185], hip: [0.035, 0.125, -0.035], toe: 0.008, lean: 0, rest: 0.90, sits: { neck: 0.34, head: 0.12 },
    line: [[0, 0.170, -0.225, 0.006, 0.005, 0.005, 0.020], [0, 0.170, -0.185, 0.030, 0.020, 0.024, 0.022], [0, 0.168, -0.120, 0.053, 0.038, 0.046, 0.024], [0, 0.167, -0.040, 0.068, 0.056, 0.064, 0.025], [0, 0.170, 0.040, 0.071, 0.060, 0.068, 0.024], [0, 0.178, 0.105, 0.060, 0.052, 0.058, 0.020], [0, 0.188, 0.155, 0.045, 0.040, 0.044, 0.014], [0, 0.197, 0.192, 0.0365, 0.034, 0.036, 0.010], [0, 0.204, 0.225, 0.0345, 0.032, 0.033, 0.008], [0, 0.204, 0.253, 0.0280, 0.025, 0.026, 0.007], [0, 0.201, 0.270, 0.0170, 0.015, 0.017, 0.006], [0, 0.199, 0.279, 0.0090, 0.010, 0.011, 0.006]],
    coat: (t, up, x, y, z) => { const v = n(x * 90, z * 90), a = Math.abs(x), back = smooth(0.0, 0.25, up + (v - 0.5) * 0.25); if (t > 0.62) { const band = smooth(0.0165, 0.0085, Math.abs(y - 0.205 - (z - 0.25) * 0.10) + (v - 0.5) * 0.006) * smooth(0.010, 0.018, a) * smooth(0.268, 0.258, z), nape = smooth(0.226, 0.19, z) * back * 0.75, crown = smooth(0.7, 0.95, up) * smooth(0.45, 0.75, v) * 0.5, d = Math.max(band, nape, crown); return [mix(W, B, d), mix(W, Br, d * 0.8), DOWN]; } const bib = smooth(0.42, 0.50, t) * smooth(0.60, 0.53, t) * smooth(0.45, 0.75, v) * (1 - back) * 0.55, d = Math.max(back, bib); return [mix(W, mix(B, Br, v * 0.5), d), mix(W, Bu, d * 0.55), SMALL]; },
    hang: (t) => (t < 0.42 ? ['body', 1] : t < 0.60 ? ['body', 1 - smooth(0.42, 0.60, t), 'neck', smooth(0.42, 0.60, t)] : ['neck', 1 - smooth(0.60, 0.74, t), 'head', smooth(0.60, 0.74, t)]),
    more(M) {
      const H = ['head', 1]; M.loft([[0, 0.2010, 0.272, 0.0105, 0.0120, 0.0110, 0.01], [0, 0.2030, 0.284, 0.0088, 0.0105, 0.0100, 0.01], [0, 0.2010, 0.296, 0.0070, 0.0085, 0.0070, 0.01], [0, 0.1935, 0.305, 0.0046, 0.0055, 0.0045, 0.01], [0, 0.1825, 0.3065, 0.0022, 0.0028, 0.0028, 0.01], [0, 0.1740, 0.3035, 0.0004, 0.0005, 0.0005, 0.01]], 10, 3, (t) => [mix(Gy.map((v) => v * 0.45), K, smooth(0.05, 0.3, t)), K, BARE], () => H); M.eye(E, 0.0062, [0.62, 0.36, 0.02], H);
      both((s) => { for (const [y, z, l] of [[0.2145, 0.2545, 0.020]]) M.feather([s * 0.0215, y, z + 0.006], [s * 0.18, 0.10, -1], [s, -0.35, 0], l, 0.012, B, B, B, H, { flip: s }); }); // brow
      for (let i = 0; i < (M.far ? 4 : 18); i++) { const a = n(i * 5.1, 3) * 2 - 1, u = n(i * 2.3, 8), d = new THREE.Vector3(a * 0.6, -0.02 + u * 0.16, -1).normalize(); M.feather([a * 0.026, 0.2275 - Math.abs(a) * 0.012 - u * 0.004, 0.196 - u * 0.03], d.toArray(), [Math.cos(a), -0.6 * Math.sin(a), 0], 0.034, 0.012, mix(W, B, u * 0.8), mix(W, Br, u * 0.8), W, H, { tip: 1, sag: 0.010 }); }
      both((s, k) => {
        const F = ['fold' + k, 1]; M.loft([[s * 0.052, 0.200, 0.135, 0.005, 0.010, 0.010, 0.016], [s * 0.066, 0.196, 0.105, 0.016, 0.034, 0.036, 0.020], [s * 0.072, 0.192, 0.040, 0.020, 0.046, 0.050, 0.024], [s * 0.066, 0.188, -0.040, 0.020, 0.043, 0.047, 0.028], [s * 0.052, 0.184, -0.120, 0.016, 0.033, 0.036, 0.030], [s * 0.036, 0.182, -0.190, 0.010, 0.018, 0.020, 0.030], [s * 0.024, 0.181, -0.235, 0.002, 0.004, 0.004, 0.030]], 13, 3, (t, up, x, y, z) => [mix(B, Br, n(z * 70, y * 70) * 0.7), mix(Br, Bu, 0.6)], () => F);
        for (let i = 0; i < (M.far ? 3 : 7); i++) M.feather([s * (0.078 - i * 0.006), 0.160 + i * 0.011, -0.030 - i * 0.004], new THREE.Vector3(-s * 0.12, 0.05 - i * 0.012, -1).normalize().toArray(), new THREE.Vector3(s * 0.35, 1, 0).normalize().toArray(), 0.235 - i * 0.006, 0.042, mix(B, Br, 0.3), mix(B, Br, 0.5), Bu, F, { flip: -s, up: 0.0016 });
        for (let i = 0; i < (M.far ? 2 : 6); i++) M.feather([s * (0.048 - i * 0.004), 0.166 + i * 0.006, -0.150], new THREE.Vector3(-s * 0.13, 0.05 + i * 0.008, -1).normalize().toArray(), new THREE.Vector3(s * 0.7, 1, 0).normalize().toArray(), 0.260 - i * 0.028, 0.034, K, K, Bu, F, { flip: -s, up: 0.0012, tip: 0.6 });
        // White trousers
        M.loft([[s * 0.034, 0.140, -0.030, 0.026, 0.026, 0.026, 0.014], [s * 0.036, 0.110, -0.038, 0.023, 0.026, 0.026, 0.014], [s * 0.036, 0.080, -0.040, 0.016, 0.019, 0.019, 0.012], [s * 0.035, 0.056, -0.037, 0.0095, 0.011, 0.011, 0.010]], 9, 3, () => [W, mix(W, Bu, 0.25), DOWN], () => ['leg' + k, 1]);
      });
      legs(M, this, [[0.075, 0.0090], [0.060, 0.0085], [0.040, 0.0078], [0.022, 0.0080], [0.012, 0.0095]], Gy, K, 0.052, false, true);
    },
    tail: { at: [0, 0.172, -0.190], n: 11, fan: 0.20, wide: 0.020, broad: 0.040, drop: 0.02, bars: 1.9, long: (e) => 0.205 - 0.012 * e, col: () => [mix(B, Br, 0.4), mix(B, Br, 0.6), W] },
    wing: { at: [0.050, 0.202, 0.085], elbow: 0.165, wrist: 0.360, chord: 0.115, arm: 0.175, size: 0.026, NS: 17, broad: 0.052, point: 0.17, sharp: 0, bars: 1.55, curve: 0.02, lead: (t) => 0.020 + 0.080 * smooth(0.02, 0.36, t) - 0.060 * smooth(0.36, 0.50, t), hand: (q) => 0.215 + 0.165 * Math.sin(Math.min(1, q * 1.25) * Math.PI * 0.56) - 0.05 * smooth(0.8, 1, q), cover: (t, q) => { const wrist = smooth(0.075, 0.035, Math.hypot(t - 0.375, (q - 0.45) * 0.10)); return [mix(B, Br, 0.25 + 0.5 * n(t * 80, q * 9)), mix(W, B, Math.max(wrist, smooth(0.82, 1, q) * 0.55))]; }, quill: (far, q) => (far ? [mix(B, K, 0.5), K, mix(mix(W, Bu, 0.35), B, smooth(0.5, 1, q) * 0.25)] : [B, mix(B, Br, 0.4), mix(W, Bu, 0.45)]) },
  };
})();

export const makeTern = () => new Bird(TERN, 'tern', { reach: 0.75, far: 12, rate: 2.6, stride: 0.075, swing: 0.55, span: 0.6, arch: [0.16, -0.10, -0.12], beat: [0.62, 0.34, 0.30], legs: 0.6 });
export const makeTurnstone = () => new Bird(STONE, 'turnstone', { reach: 0.32, far: 7, rate: 6.5, stride: 0.050, swing: 0.60, span: 0.25, arch: [0.10, -0.06, -0.08], beat: [0.75, 0.35, 0.30], legs: 0.6 });
/** pose(dt, s): s.fly 0 sits upright, 1 is in the air; s.beat: how hard it beats its wings; s.yaw: where it looks. */
export function makeOsprey() { const b = new Bird(OSPREY, 'ospreybody', { reach: 1.05, far: 30, rate: 2.3, stride: 0.12, swing: 0.4, span: 0.8, arch: [0.30, -0.30, -0.26], beat: [0.50, 0.32, 0.28], legs: 0.75, reachy: 0.02 }); return { group: b.group, pose(dt, s) { b.update(dt, { fly: s.fly, flap: s.beat, look: s.yaw }); b.detail(shared.uCat.value.distanceTo(b.group.position)); } }; }
/** For birds that are built like these two, see nestbirds.js. */
export { STONE, TERN };
