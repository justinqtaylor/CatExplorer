import { clamp, lerp, noise2, smooth } from '../core/util.js';
import { FACES, LOOKS, lines } from './cats.js';
import { COLS, LETTERS, PLACES, ROWS, hex, tidy } from '../studio/recipe.js';

/**
 * The player's own cat: a recipe (studio/recipe.js) turned into the same kind of entry that Cali and Tabby have in cats.js.
 * One coat function for every cat there is: ground color, pattern, patches of a second color, marks, and white on top.
 */

const TAU = Math.PI * 2, ring = (v, step) => Math.cos((v / step) * TAU), eye = (h) => Math.hypot(h.a - 28, (h.ay - 9.5) * 1.12), light = (c) => (c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15) / 255, mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
/** Five hairs of one color: no coat is one flat shade. Pale fur varies less than dark fur. */
const hairs = (c) => { const s = lerp(0.2, 0.06, light(c)), warm = [c[0] * 1.03, c[1], c[2] * 0.95]; return [warm, c.map((v) => v * (1 - s * 0.6)), c.map((v) => v * (1 + s * 0.55) + 3), c.map((v) => v * (1 - s * 1.25)), c]; };
const pick = (l, r) => l[Math.min(l.length - 1, (r * l.length) | 0)], set = (o, c, k, band = 20) => { o[0] = Math.min(252, c[0] * k); o[1] = Math.min(252, c[1] * k); o[2] = Math.min(252, c[2] * k); o[3] = band; }, mixIn = (o, c, t, band = o[3]) => { t = clamp(t); for (let i = 0; i < 3; i++) o[i] = lerp(o[i], c[i], t); o[3] = lerp(o[3], band, t); };

// ---- Patterns. In meters along the body (nose +, tail -) and down from the spine; on the head in degrees ----

/** The broad swirls of a classic tabby: a target on the flank, lines along the back, a butterfly over the shoulders. */
const swirls = lines([
  [[[-0.018, 0.086], [-0.055, 0.07], [-0.1, 0.077], [-0.125, 0.105], [-0.112, 0.142], [-0.066, 0.157], [-0.022, 0.146], [0.002, 0.115], [-0.018, 0.086]], 0.0085], [[[-0.045, 0.113], [-0.084, 0.114]], 0.0125], [[[0.05, 0.027], [-0.04, 0.03], [-0.13, 0.034], [-0.2, 0.034]], 0.008, 0.01],
  [[[0.02, 0.056], [-0.06, 0.047], [-0.135, 0.06], [-0.158, 0.1], [-0.15, 0.155]], 0.006, 0.0105], [[[0.19, 0.052], [0.135, 0.06], [0.1, 0.088], [0.086, 0.135]], 0.0095, 0.0125], [[[0.185, 0.085], [0.145, 0.095], [0.118, 0.122], [0.108, 0.17]], 0.0085, 0.0115], [[[0.066, 0.05], [0.045, 0.085], [0.04, 0.145]], 0.0085, 0.011], [[[-0.178, 0.065], [-0.196, 0.1], [-0.19, 0.16]], 0.009, 0.011], [[[0.21, 0.036], [0.17, 0.028], [0.1, 0.03]], 0.0065],
]);
/** On every face with stripes: the M on the forehead, lines back over the skull, and from the corner of the eye across the cheek. Mirrored, so only one side is written down. */
const mask = lines([[[[5.5, 31], [7, 46], [6, 66], [8, 98], [8, 128]], 1.8, 3.2], [[[14.5, 28], [16, 44], [16, 66], [18, 104]], 2.1, 3.1], [[[24, 31], [27.5, 47], [30, 70]], 1.6, 2.7], [[[42, 9], [56, 4.5], [72, -3], [90, -9]], 1.7, 3.1], [[[39, -6], [53, -11.5], [70, -19], [88, -27]], 1.3, 3], [[[43, 17], [59, 20.5], [78, 18], [98, 12]], 1.2, 2.7], [[[16.5, 16], [14.5, 9], [14, 3]], 1.4, 0.9], [[[45, 40], [62, 44], [85, 40]], 1.9, 3.3], [[[0, 78], [0, 104], [0, 130]], 1.9, 2.8]]);
/** Distance to the nearest of many loosely scattered points, in units of their spacing. */
const luck = (i, j, k) => { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
const scatter = (u, v, seed) => { const i = Math.floor(u), j = Math.floor(v); let best = 9; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const x = i + a, y = j + b, d = Math.hypot(u - x - 0.5 - (luck(x, y, seed) - 0.5) * 0.55 - (y & 1) * 0.5, v - y - 0.5 - (luck(x, y, seed + 9) - 0.5) * 0.45); if (d < best) best = d; } return best; };

const STRIPED = new Set(['mackerel', 'classic', 'spotted', 'rosettes', 'ticked']);
const LEG = { none: 0, toes: 0.022, paws: 0.045, socks: 0.1, whole: 0.3 }, SIDE = { none: 1, belly: 0.192, low: 0.15, half: 0.1, most: 0.045, all: -1 }, SIZE = { small: 0.55, medium: 1, large: 1.7 };

/** @param R a tidy recipe */
function coatOf(R) {
  const C = Object.fromEntries(['coat', 'dark', 'light', 'patch', 'white'].map((k) => [k, hairs(R[k])])), rust = hairs(mix(R.patch, [R.patch[0] * 0.72, R.patch[1] * 0.58, R.patch[2] * 0.44], 0.75)), tabby = STRIPED.has(R.pattern), points = R.pattern === 'colorpoint', mixed = R.pattern === 'tortoiseshell' || R.pattern === 'calico', bold = R.contrast;
  // The hairs of a gray or brown tabby are banded one by one; ginger, plain and pale fur hardly is
  const red = clamp((R.coat[0] - R.coat[2] - 45) / 60), agouti = R.pattern === 'ticked' ? 225 : tabby ? lerp(185, 60, red) : 25, S1 = R.seed * 3.71, slow = (z, s, f, k) => noise2(z * f + 60 + k + S1, s * f + 60 + k * 1.7) * 2 - 1, want = R.pattern === 'calico' ? 13 : 24;
  const marks = R.marks.map((m, i) => ({ ...PLACES[m.at], ...m, i, k: SIZE[m.size], hairs: C[m.color], on: (side) => m.side === 'both' || m.side === 'middle' || (m.side === 'left' ? side > 0 : side < 0) }));

  /** Orange among the black, or whatever the two colors are: true where this hair belongs to the second one. */
  const second = (h) => {
    const s = h.s; let m = R.pattern === 'calico' ? slow(h.z * 0.9, s, want, h.side * 7) * 1.25 + h.w2 * 0.12 : h.w1 * 0.62 + slow(h.z, s, want, 3) * 0.6 + h.fine * 0.4 + (h.r1 - 0.5) * 0.55; if (h.part > 0.5) m = noise2(h.ax * 0.045 + 30 + S1, h.ay * 0.05 + 30) * 2 - 1 + (R.pattern === 'calico' ? 0 : h.fine * 0.35 + (h.r1 - 0.5) * 0.5) + (h.side > 0 === R.seed % 2 > 0 ? 0.22 : -0.22);
    return m * 0.62 + 0.5 > 1 - lerp(0.16, 0.84, R.share);
  };
  /** Stripes, swirls or spots: how dark this hair is, 0..1 */
  const pattern = (h) => {
    const { S, z, r1, r3 } = h, y = h.p[1];
    if (h.part > 0.5) { const w = mask(h.a + h.fine * 1.4 + (r1 - 0.5) * 2.4, h.ay + h.w3 * 1.6 + (r3 - 0.5) * 3.5, 5); return w > 0 ? (R.pattern === 'ticked' ? 0.6 : 1) : 0; }
    if (h.tail > 0) return ring(z + h.w1 * 0.004 + (r1 - 0.5) * 0.008 + 0.012, 0.047) > (R.pattern === 'ticked' ? 0.75 : 0.18) + smooth(0.02, 0.05, S) * 0.5 || h.tail > 0.87 ? 1 : 0;
    if (h.leg && y < 0.21) return ring(y + h.w1 * 0.003 + (r3 - 0.5) * 0.005, 0.026) > (R.pattern === 'ticked' ? 0.75 : 0.3) && h.out > -0.25 ? 0.9 : 0;
    if (S < 0.011 + h.w3 * 0.004 && z < 0.2) return R.pattern === 'ticked' ? 0.45 : 0.9; if (R.pattern === 'ticked') return 0;
    const zz = z + h.w1 * 0.007 + h.fine * 0.002 + (r1 - 0.5) * 0.007, SS = S + h.w2 * 0.005 + (r3 - 0.5) * 0.005;
    if (R.pattern === 'classic') return swirls(zz, SS, 0.02) > 0 ? 1 : 0; const low = smooth(0.13, 0.2, S);
    if (R.pattern === 'mackerel') return S > 0.02 && S < 0.205 && ring(zz + S * 0.085 + slow(z, h.s, 9, 5) * 0.02, 0.0385) > 0.22 + slow(z, h.s, 17, 2) * 0.42 + low * 0.45 + (h.spots > 0.64 ? 0.6 : 0) ? 1 : 0;
    const big = R.pattern === 'rosettes', d = scatter(zz / (big ? 0.054 : 0.039), SS / (big ? 0.042 : 0.033), h.side * 5 + R.seed) + h.w3 * 0.03 + h.fine * 0.03; if (!big) return d < 0.3 - low * 0.04 ? 1 : 0; return d > 0.23 && d < 0.4 && noise2(z * 60 + 11, h.s * 60 + 90) > 0.3 ? 1 : d <= 0.23 ? 0.3 : 0;
  };

  /** Which color the player's own map of patches has here. Uneven edges, and a side nobody has seen looks like the other one with its patches moved about. */
  const laid = (h) => {
    const M = h.side > 0 ? R.left || R.right : R.right || R.left; if (!M) return null; const seen = h.side > 0 ? R.left : R.right, shift = seen ? 0 : 1.6, k = h.side * 7, u = ((0.205 - h.z) / 0.43) * COLS + slow(h.z, h.s, 21, k) * 0.75 + h.w3 * 0.22 + h.fine * 0.1 + (h.r1 - 0.5) * 0.16 + shift, v = (h.S / 0.185) * ROWS + slow(h.z, h.s, 21, k + 30) * 0.5 + h.fine * 0.08 + (h.r3 - 0.5) * 0.14;
    const i = Math.floor(clamp(u, 0, COLS * 2 - 0.01)); return LETTERS[M[Math.floor(clamp(v, 0, ROWS - 0.01))][i < COLS ? i : 2 * COLS - 1 - i]];
  };
  return (h, o) => {
    const { r1, r2, r3, S, z, a, ay } = h, y = h.p[1], tone = 0.88 + r2 * 0.24, head = h.part > 0.5, x = Math.abs(h.p[0]), white = () => set(o, pick(C.white, r1), 0.95 + r2 * 0.08, 0), of = (k) => set(o, pick(C[k], r1), k === 'white' ? 0.95 + r2 * 0.08 : tone, k === 'white' ? 0 : 30);
    const place = head || h.tail > 0 || (h.leg && y < 0.2) ? null : laid(h); set(o, pick(C.coat, r1), tone * (1 + h.w3 * 0.05), agouti); const under = head ? 0 : h.tail > 0 ? smooth(0.03, 0.055, S) * 0.4 : h.leg && y < 0.21 ? (h.out < -0.1 ? 0.5 : 0) : smooth(0.13, 0.2, S + h.w2 * 0.008);
    if (points) {
      // The cold parts are the dark ones: face, ears, feet and tail
      let k = head ? smooth(47, 27, Math.hypot(a * 0.92, (ay + 1) * 0.95) + h.w1 * 4 + (r1 - 0.5) * 6) : h.tail > 0 ? smooth(0.0, 0.16, h.tail) : h.leg ? smooth(0.17, 0.07, y + (r1 - 0.5) * 0.02) : smooth(0.05, 0.0, S) * 0.16 + smooth(-0.1, -0.21, z) * 0.12; mixIn(o, pick(C.dark, r2), k * lerp(0.6, 1, bold) * (0.9 + r3 * 0.1), 25); if (!head) mixIn(o, pick(C.light, r1), under * 0.6 * (1 - k));
    } else if (place ? place === 'patch' : mixed && second(h)) { set(o, pick(C.patch, r1), tone, 30); if (pattern(h) > 0.5 && !head) mixIn(o, pick(rust, r2), 0.4); if (head && mask(a, ay, 5) > 0) mixIn(o, pick(rust, r2), 0.45); mixIn(o, pick(C.light, r1), under * 0.35); }
    else {
      if (tabby) {
        const soft = lerp(0.35, 1, bold), t = pattern(h); mixIn(o, pick(C.light, r1), under * 0.72, 10); mixIn(o, pick(C.dark, r1), t * soft * (1 - under * 0.35), 30); if (!head && !h.tail && !h.leg) mixIn(o, pick(C.dark, r2), smooth(0.034, 0.008, S) * 0.28 * soft);
        if (head) { const pad = Math.hypot(a - 8, (ay + 13) * 1.05); mixIn(o, pick(C.light, r1), smooth(20, 15.5, eye(h) + (r2 - 0.5) * 4) * 0.72, 20); mixIn(o, pick(C.light, r1), smooth(16, 9, pad + (r1 - 0.5) * 4) * 0.85, 5); mixIn(o, pick(C.light, r1), smooth(-20, -40, ay) * 0.7, 20); if (a < 7 && ay < 22 && ay > -4) mixIn(o, mix(R.coat, R.nose, 0.35), 0.3 * smooth(7, 3, a)); }
      } else { mixIn(o, pick(C.light, r1), under * 0.3); if (!head && !h.leg) mixIn(o, pick(C.dark, r2), smooth(0.04, 0.008, S) * 0.18); if (head) mixIn(o, pick(C.light, r2), smooth(18, 14, eye(h)) * 0.22); if (h.tail > 0 || (!h.leg && !head)) mixIn(o, pick(C.dark, r2), Math.max(0, ring(z + h.w1 * 0.01, 0.05)) * 0.07); }
    }
    if (head && eye(h) < 14.5) mixIn(o, R.coat, smooth(14.5, 10.5, eye(h)) * 0.35);
    // White, from below
    if (head) {
      const w = a + (r1 - 0.5) * 2.2 + h.w1 * 1.8 + (h.side > 0 ? 0.8 : -0.6), chin = Math.hypot(a * 0.62, ay + 21) + (r2 - 0.5) * 3 < 8.5, pads = Math.hypot(a - 7, (ay + 14) * 1.02) + (r1 - 0.5) * 3 < 13.5 || (ay < -14 && ay > -46 && a < 20 + h.w1 * 4);
      if (R.face === 'chin' ? chin : R.face === 'muzzle' ? pads || chin : R.face === 'blaze' ? pads || chin || (ay < 46 && w < lerp(2.2, 9, smooth(24, -10, ay)) && ay > -20) : R.face === 'half' ? (ay < 34 && w < lerp(2.6, 36, smooth(28, -16, ay))) || ay < -21 - a * 0.08 : R.face === 'most' ? ay < 48 + h.w1 * 9 - a * 0.12 + (r1 - 0.5) * 4 || w < 6 : false) white(); if (R.chest && ay < -34 - a * 0.06 + h.w1 * 4 && a < 105) white(); if (R.body === 'all' && R.face === 'most' && a > 80) white();
    } else if (h.tail > 0) { if ((R.tip && h.tail > 0.86 + (r1 - 0.5) * 0.06) || (R.body === 'all' && R.face === 'most' && R.tip)) white(); }
    else {
      const top = SIDE[R.body] + h.w1 * 0.013 + h.w2 * 0.009 + slow(z, h.s, 11, 9) * (R.body === 'half' || R.body === 'most' ? 0.03 : 0.012) + (r1 - 0.5) * 0.008, inner = h.out < -0.15 + (r1 - 0.5) * 0.4, limb = h.leg && y < 0.235, up = LEG[h.leg === 'f' ? R.front : R.hind] || 0;
      if (place) { if (place === 'white' || (inner && S > 0.15 && R.body !== 'none') || (S > 0.198 + h.w1 * 0.008 && R.body !== 'none')) white(); else if (place === 'dark' || place === 'light') of(place); }
      else if (limb ? up > 0 && y < up + h.w1 * up * 0.18 + (r3 - 0.5) * 0.012 : R.body !== 'none' && (S > top || (inner && S > 0.15))) white(); if (limb && up >= 0.3 && y >= 0.2) white();
      if (R.chest && z > 0.1 && (h.n[2] > -0.1 || y > 0.35) && S > 0.07 && x < lerp(0.034, 0.05, smooth(0.24, 0.35, y)) + h.w2 * 0.006 + (r1 - 0.5) * 0.008) white();
    }
    // Marks, with uneven edges
    for (const m of marks) {
      if (!m.on(h.side)) continue; let d = 9; const rough = h.w1 * 0.22 + h.fine * 0.1 + (r3 - 0.5) * 0.14;
      if (head) { if (!m.head) continue; const c = m.side === 'middle' ? 0 : m.head[0], r = (m.at === 'nose' ? 6.5 : m.at === 'chin' ? 8 : m.at === 'eye' ? 15 : 11.5) * m.k; d = Math.hypot(a - (m.side === 'middle' || m.side === 'both' ? c : Math.max(c, m.at === 'nose' || m.at === 'forehead' || m.at === 'chin' ? r * 0.55 : 0)), (ay - m.head[1]) * 0.95) / r; }
      else if (m.tail !== undefined) { if (h.tail > 0) d = Math.abs(h.tail - m.tail) / (0.12 * m.k); } else if (m.leg) { if (h.leg === m.leg[0] && y < 0.21) d = Math.abs(y - m.leg[1]) / (0.032 * m.k); } else if (m.chest) { if (z > 0.1 && h.n[2] > 0.05) d = Math.hypot(h.p[0], y - m.chest[1]) / (0.04 * m.k); } else if (m.body && !h.tail && !(h.leg && y < 0.17)) d = Math.hypot((z - m.body[0]) / 1.25, S - m.body[1]) / (0.043 * m.k);
      if (d + rough < 1) of(m.color);
    }
  };
}

// ---- Shape ----

/** Between a lean short-haired cat and a round one, like the two real ones in cats.js. */
function shapeOf(R) {
  const b = { slim: 0, medium: 0.45, stout: 1 }[R.build], f = { short: 0, medium: 0.5, long: 1 }[R.fur], n = { narrow: 0, medium: 0.5, round: 1 }[R.head], t = clamp(b * 0.8 + f * 0.3), ruff = f * 0.0105;
  const body = { chest: lerp(-0.0062, 0.0072, b) + f * 0.002, waist: lerp(-0.0085, 0.0095, b) + f * 0.002, hips: lerp(-0.007, 0.0088, b) + f * 0.002, wide: [lerp(0.96, 0.97, b), lerp(0.99, 1.01, b), lerp(0.97, 1.0, b)], thigh: lerp(0.42, 0.62, t), neck: lerp(-0.0058, 0.0075, b) + ruff, leg: lerp(-0.0014, 0.003, b) + f * 0.0012, tail: lerp(-0.002, 0.002, b) + f * 0.009, head: lerp(-0.0014, 0.0016, n), cheek: lerp(-0.0032, 0.0052, n) + f * 0.001, pouch: b > 0.7 ? 1 : 0 };
  const w = clamp((body.neck + 0.0065) / 0.016 + f * 0.25, 0, 1.25); return { f, body, collar: [lerp(0.97, 1.2, w), lerp(1.02, 1.12, w), lerp(0.98, 1.225, w)], scarf: lerp(1, 1.2, w), snow: lerp(0.001, 0.004, w), fur: lerp(0.0064, 0.0195, f), lay: lerp(0.0094, 0.0235, f), tailFur: lerp(1.15, 1.6, f), sheen: lerp(0.032, 0.048, f) };
}

/** The entry for LOOKS. */
export function lookOf(recipe) {
  const R = tidy(recipe), s = shapeOf(R), dark = light(R.coat) < 0.22, points = R.pattern === 'colorpoint', around = R.face === 'most' ? R.white : points ? R.dark : R.coat, soft = points ? mix(R.dark, R.light, 0.45) : R.face === 'none' || R.face === 'chin' ? R.light : R.white, back = (k) => { const c = R.body === 'all' && R.face === 'most' && k === 'coat' && R.pattern === 'solid' ? R.white : points && k === 'coat' ? R.dark : R[k]; return [c, c.map((v) => v * 0.84), c.map((v) => Math.min(250, v * 1.12 + 2))]; }, E = { small: [0.066, 0.0325], medium: [0.0725, 0.0338], large: [0.081, 0.0362] }[R.ears.size];
  const iris = (c) => [mix(c, [250, 242, 170], 0.42), c.map((v) => Math.min(255, v * 1.03)), c.map((v) => v * 0.7), c.map((v) => v * 0.3)].map(hex), flesh = points ? mix(R.dark, [196, 140, 128], 0.4) : dark && R.face === 'none' ? mix(R.nose, [150, 104, 96], 0.5) : mix(R.nose, [226, 164, 152], 0.6);
  return {
    coat: coatOf(R), base: [...mix(R.coat, R.dark, STRIPED.has(R.pattern) ? 0.25 : 0), 60], fur: s.fur, lay: s.lay, tailFur: s.tailFur, sheen: s.sheen, body: s.body, collar: s.collar, scarf: s.scarf, snow: s.snow,
    eyes: { r: 0.0191, z: 0.0012 + Math.max(0, s.body.cheek) * 0.4, iris: iris(R.eyes[0]), iris2: iris(R.eyes[1]), pupil: [0.22, 0.37], tilt: 0.14, lid: mix(around, R.dark, 0.12), pale: mix(around, soft, dark && R.face !== 'most' ? 0.25 : 0.6), liner: light(around) > 0.8 ? [150, 108, 100] : [36, 28, 26] },
    nose: { color: R.nose, rim: R.nose.map((v) => v * (light(R.nose) > 0.45 ? 0.88 : 0.62)) }, mouth: mix([104, 74, 68], R.dark, 0.2), ears: { h: E[0], w: E[1], in: flesh, rim: mix(dark || points ? mix(R.dark, soft, 0.3) : soft, flesh, 0.25), back: back('coat'), backL: back(R.ears.left), backR: back(R.ears.right), tuft: soft, tip: 0 }, whiskers: { l: lerp(0.08, 0.108, s.f), droop: lerp(0.013, 0.03, s.f) },
  };
}

// ---- Portrait, 64 x 60 like the ones in cats.js ----

const HEAD = 'M8 6l13 10h22L56 6v28c0 13-11 22-24 22S8 47 8 34z';
export function faceOf(recipe) {
  const R = tidy(recipe), c = (k) => hex(R[k]), points = R.pattern === 'colorpoint', mixed = R.pattern === 'tortoiseshell' || R.pattern === 'calico', dark = light(R.coat) < 0.24, line = (d, k, w) => `<path d="${d}" fill="none" stroke="${k}" stroke-width="${w}" stroke-linecap="round"/>`, ear = (k) => (k === 'coat' && points ? c('dark') : c(k)), whiteEar = R.body === 'all' && R.face === 'most' && R.pattern === 'solid';
  const base = R.face === 'most' ? c('white') : c('coat'), stripes = STRIPED.has(R.pattern), pinks = hex(mix(R.nose, [234, 178, 166], 0.6)), flip = R.seed % 2 ? 1 : -1, clip = `<clipPath id="own-face"><path d="${HEAD}"/></clipPath>`; let s = `${clip}<path d="${HEAD}" fill="${base}"/><g clip-path="url(#own-face)">`;
  if (R.face === 'most' && !whiteEar) s += `<path d="M6 4h52v17q-12-4-19 0-7-5-14 0-8-4-19 0z" fill="${c('coat')}"/>`; if (mixed) s += `<path d="${flip > 0 ? 'M32 4h26v36q-9 3-14-4-9-3-9-12z' : 'M32 4H6v36q9 3 14-4 9-3 9-12z'}" fill="${c('patch')}"/>`; if (points) s += `<ellipse cx="32" cy="35" rx="16" ry="17" fill="${c('dark')}" opacity=".85"/>`;
  if (stripes) s += line('M22.5 17.5c1 2 1.2 4 .9 6.2M28.4 16.9c.6 2.2.7 4.2.4 6.4M35.6 16.9c-.6 2.2-.7 4.2-.4 6.4M41.5 17.5c-1 2-1.2 4-.9 6.2M9.2 30.5c2.6.2 4.3.7 5.8 1.7M9.4 37c3-.6 5.2-.5 7.2.2M54.8 30.5c-2.6.2-4.3.7-5.8 1.7M54.6 37c-3-.6-5.2-.5-7.2.2', hex(mix(R.coat, R.dark, lerp(0.5, 1, R.contrast))), 2.1);
  const pale = stripes ? c('light') : hex(mix(R.coat, R.light, 0.35)); s += { none: `<ellipse cx="32" cy="45" rx="11.5" ry="8.5" fill="${points ? c('dark') : pale}"/>`, chin: `<ellipse cx="32" cy="45" rx="11.5" ry="8.5" fill="${points ? c('dark') : pale}"/><ellipse cx="32" cy="52" rx="7" ry="4" fill="${c('white')}"/>`, muzzle: `<ellipse cx="32" cy="46" rx="12" ry="10" fill="${c('white')}"/>`, blaze: `<path d="M30.4 17h3.2l2.6 19c5 1.200 8 5 8 10 0 6-5 11-12.200 11S19.800 52 19.800 46c0-5 3-8.800 8-10z" fill="${c('white')}"/>`, half: `<path d="M32 17c1.600 9 5 14 16 22v20H16V39c11-8 14.400-13 16-22z" fill="${c('white')}"/>`, most: '' }[R.face];
  const at = { forehead: [0, 19], eye: [11, 31], temple: [15, 20], cheek: [18, 41], nose: [0, 33], muzzle: [6, 44], chin: [0, 52] }; for (const m of R.marks) { const p = at[m.at]; if (!p) continue; const r = { small: 3, medium: 5.5, large: 9 }[m.size] * (m.at === 'nose' ? 0.7 : 1); for (const q of m.side === 'both' ? [1, -1] : [m.side === 'left' ? 1 : m.side === 'right' ? -1 : 0]) s += `<ellipse cx="${32 + q * Math.max(p[0], q ? r * 0.55 : 0)}" cy="${p[1]}" rx="${r}" ry="${r * 0.92}" fill="${c(m.color)}"/>`; }
  /* seen from in front, the left ear of the cat is on the right */ s += `</g><path d="M8 6l13 10-13 9z" fill="${whiteEar ? c('white') : ear(R.ears.right)}"/><path d="M56 6L43 16l13 9z" fill="${whiteEar ? c('white') : ear(R.ears.left)}"/><path d="M12 12l7 6-7 6zM52 12l-7 6 7 6z" fill="${pinks}"/>`;
  const ink = dark || points ? hex(mix(R.coat, [250, 240, 225], 0.55)) : hex(mix(R.dark, [58, 38, 28], 0.6)), low = R.face === 'none' && (dark || points) ? ink : '#5d463c'; return `${s}<g id="eyes" data-look="${hex(R.eyes[1])},${hex(R.eyes[0])},${ink}"></g><path d="M29 38h6l-3 3.5z" fill="${hex(R.nose)}"${light(R.nose) < 0.3 ? ' stroke="#8a7a74" stroke-width=".5"' : ''}/><path id="mouth" fill="none" stroke="${low}" stroke-width="1.8" stroke-linecap="round"/>`;
}

/** Puts a cat into the game under a name of its own; the same name again replaces it. */
export function putOwn(key, recipe) { LOOKS[key] = lookOf(recipe); FACES[key] = faceOf(recipe); }
