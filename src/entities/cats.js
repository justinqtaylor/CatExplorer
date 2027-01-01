import { clamp, lerp, smooth } from '../core/util.js';

/**
 * The cats you can play: two real ones, and the ginger one the game began with (drawn by catModel.js itself).
 *
 * A coat is a function that is asked for one hair at a time: coat(h, out) fills out with red, green, blue (0..255) and banding (0..255).
 * h: z along the body (nose +, tail -), S distance from the spine over the back and down the side and leg (spine 0, mid flank .125, belly .205, hock .315, paw .40),
 *    side +1 left / -1 right, s = S * side, p rest position, n normal, out = facing away from the body, part 0 body .. 1 head,
 *    ax, ay on the head: degrees from straight ahead, to the cat's left and up; a = |ax|,
 *    leg 'f' | 'h' | '', tail 0..1 (how far along), w1 w2 w3 slow noise -1..1, fine noise -1..1, r1 r2 r3 random 0..1
 */

/** Painted lines. Each is [points, width] in two coordinates; the result is how far inside the nearest line a spot is. */
export const lines = (list) => {
  const L = list.map(([p, w, w2 = w]) => { const m = Math.max(w, w2), u = p.map((q) => q[0]), v = p.map((q) => q[1]); return { p, w, w2, n: p.length - 1, b: [Math.min(...u) - m, Math.max(...u) + m, Math.min(...v) - m, Math.max(...v) + m] }; });
  return (x, y, pad) => {
    let best = -1e3; for (const l of L) { const b = l.b; if (x < b[0] - pad || x > b[1] + pad || y < b[2] - pad || y > b[3] + pad) continue; for (let i = 0; i < l.n; i++) { const [ax, ay] = l.p[i], dx = l.p[i + 1][0] - ax, dy = l.p[i + 1][1] - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)), d = lerp(l.w, l.w2, (i + t) / l.n) - Math.hypot(x - ax - dx * t, y - ay - dy * t); if (d > best) best = d; } } return best;
  };
};
const set = (o, c, k, band) => { o[0] = c[0] * k; o[1] = c[1] * k; o[2] = c[2] * k; o[3] = band; }, pick = (list, r) => list[Math.min(list.length - 1, (r * list.length) | 0)], mixIn = (o, c, t, band = o[3]) => { for (let i = 0; i < 3; i++) o[i] = lerp(o[i], c[i], t); o[3] = lerp(o[3], band, t); };
const eye = (h) => Math.hypot(h.a - 28, (h.ay - 9.5) * 1.12);

// ---- Cali: brown tabby with orange patches, and white below ----

const C = {
  tick: [[172, 152, 130], [148, 131, 113], [130, 117, 102], [99, 89, 80], [72, 64, 58], [160, 139, 117]], black: [[33, 28, 26], [44, 36, 31], [24, 21, 21], [56, 45, 37]],
  orange: [[222, 162, 108], [208, 144, 90], [233, 182, 130], [192, 126, 76], [216, 152, 98]], cream: [[232, 196, 156], [224, 180, 136], [240, 210, 176]], white: [[242, 237, 228], [233, 226, 215], [248, 244, 237], [225, 217, 205]],
};
const cali = {
  black: {
    1: lines([ // left side: long swirls that run back and down over the ribs and haunch
      [[[0.008, 0.066], [-0.045, 0.056], [-0.1, 0.066], [-0.16, 0.088]], 0.008, 0.011], [[[0.004, 0.098], [-0.03, 0.084], [-0.085, 0.09], [-0.135, 0.108], [-0.165, 0.135]], 0.008, 0.012], [[[0.0, 0.13], [-0.03, 0.114], [-0.075, 0.118], [-0.125, 0.14], [-0.15, 0.165]], 0.0085, 0.0125], [[[-0.006, 0.158], [-0.05, 0.146], [-0.1, 0.158], [-0.135, 0.185]], 0.006, 0.01], [[[-0.05, 0.056], [-0.075, 0.09]], 0.007], [[[-0.1, 0.09], [-0.12, 0.14]], 0.009],
      [[[0.05, 0.03], [0.0, 0.03], [-0.07, 0.028], [-0.14, 0.04]], 0.009, 0.012], [[[-0.17, 0.045], [-0.2, 0.05]], 0.008], [[[-0.175, 0.1], [-0.185, 0.13]], 0.005],
      // shoulder and neck
      [[[0.185, 0.055], [0.135, 0.062], [0.1, 0.09], [0.083, 0.135]], 0.009, 0.012], [[[0.185, 0.082], [0.145, 0.092], [0.118, 0.12], [0.107, 0.17]], 0.009, 0.0115], [[[0.18, 0.108], [0.155, 0.125], [0.14, 0.165]], 0.008, 0.01], [[[0.09, 0.05], [0.07, 0.075], [0.065, 0.11]], 0.008], [[[0.21, 0.04], [0.175, 0.03], [0.13, 0.034], [0.09, 0.03]], 0.0065], [[[0.225, 0.075], [0.2, 0.085], [0.18, 0.11]], 0.005], [[[0.1, 0.185], [0.075, 0.2]], 0.008]]),
    '-1': lines([ // right side: broader blotches
      [[[0.0, 0.06], [-0.05, 0.05], [-0.1, 0.062], [-0.14, 0.058]], 0.013, 0.018], [[[0.01, 0.1], [-0.03, 0.088], [-0.07, 0.1], [-0.1, 0.09]], 0.014, 0.021], [[[0.004, 0.135], [-0.04, 0.128], [-0.085, 0.14]], 0.011, 0.015], [[[-0.02, 0.16], [-0.06, 0.158], [-0.09, 0.168]], 0.007], [[[-0.09, 0.05], [-0.095, 0.1]], 0.012], [[[0.04, 0.03], [-0.02, 0.028], [-0.08, 0.03], [-0.13, 0.03]], 0.009, 0.013], [[[-0.17, 0.035], [-0.2, 0.05]], 0.009], [[[-0.16, 0.075], [-0.175, 0.085]], 0.007],
      [[[0.185, 0.05], [0.13, 0.06], [0.095, 0.085], [0.075, 0.12]], 0.009, 0.012], [[[0.185, 0.08], [0.14, 0.09], [0.114, 0.12], [0.102, 0.165]], 0.009, 0.0115], [[[0.175, 0.106], [0.152, 0.125], [0.138, 0.165]], 0.008, 0.01], [[[0.085, 0.045], [0.05, 0.05], [0.045, 0.09]], 0.008], [[[0.21, 0.036], [0.17, 0.028], [0.12, 0.032], [0.08, 0.025]], 0.0065], [[[0.225, 0.07], [0.2, 0.08], [0.18, 0.105]], 0.005]]),
  },
  orange: {
    1: lines([[[[0.05, 0.075], [0.02, 0.062], [-0.02, 0.045]], 0.013, 0.007], [[[0.022, 0.096], [-0.015, 0.075], [-0.05, 0.072]], 0.009, 0.004], [[[-0.215, 0.05], [-0.205, 0.11], [-0.2, 0.17], [-0.205, 0.22]], 0.02, 0.034], [[[0.08, 0.012], [0.05, 0.03]], 0.009], [[[-0.18, 0.02], [-0.21, 0.02]], 0.01]]),
    '-1': lines([[[[-0.15, 0.13], [-0.19, 0.12], [-0.205, 0.17], [-0.2, 0.22]], 0.034, 0.036], [[[-0.125, 0.16], [-0.14, 0.19]], 0.022], [[[-0.2, 0.05], [-0.21, 0.09]], 0.022], [[[0.05, 0.12], [0.025, 0.135], [0.0, 0.158]], 0.009, 0.006], [[[0.15, 0.13], [0.14, 0.17]], 0.008], [[[0.03, 0.03], [0.01, 0.035]], 0.007], [[[-0.17, 0.02], [-0.21, 0.02]], 0.01]]),
  },
  face: {
    blaze: lines([[[[-5, 62], [-6, 46], [-5, 32], [-2.5, 22]], 6, 5.5]]), cream: lines([[[[-12, 42], [-9, 31], [-4.5, 21]], 2.4, 3.2], [[[-1.5, 22], [-0.5, 10], [0, 0]], 4.4, 5.4]]), smudge: lines([[[[6.5, 7], [10, -1], [12, -6]], 2.6, 2], [[[-6, 6], [-9.5, -2]], 2.2, 1.6]]),
    white: lines([[[[8, -13], [9, -15]], 9.5], [[[-8, -13], [-9, -15]], 10], [[[0, -26], [0, -34]], 13, 24], [[[-14, -8], [-26, -9], [-36, -17]], 4.5, 6], [[[12, -14], [27, -23]], 6, 8]]),
    black: lines([[[[5, 34], [7, 48], [7, 70], [9, 100], [8, 125]], 2, 3.4], [[[14, 30], [16, 46], [17, 70], [19, 105]], 2.2, 3], [[[25, 32], [28, 48], [30, 70]], 1.6, 2.6], [[[-15, 30], [-17, 46], [-17, 72], [-18, 105]], 2, 3.2], [[[-25, 31], [-28, 48], [-31, 70]], 1.6, 2.6], [[[-1, 74], [0, 100], [0, 130]], 2.2, 3],
      [[[42, 9], [56, 5], [72, -2], [90, -8]], 1.8, 3.2], [[[38, -5], [52, -10], [70, -18], [88, -26]], 1.4, 3], [[[43, 17], [58, 20], [76, 18], [98, 12]], 1.2, 2.8], [[[-42, 9], [-56, 5], [-72, -2], [-90, -8]], 1.8, 3.2], [[[-41, -7], [-54, -12], [-70, -20], [-88, -28]], 1.2, 3], [[[-43, 17], [-58, 20], [-76, 18], [-98, 12]], 1.2, 2.8], [[[17, 17], [14.5, 10], [14, 4]], 1.5, 1], [[[-16.5, 16], [-14.5, 10]], 1.1, 0.8],
      [[[45, 40], [62, 44], [85, 40]], 2, 3.4], [[[-45, 40], [-62, 44], [-85, 40]], 2, 3.4]]),
  },
};
function caliCoat(h, o) {
  const { r1, r2, r3, S, side, z, ax, ay } = h, tone = 0.86 + r2 * 0.26;
  if (h.part > 0.5) {
    const F = cali.face, wx = ax + h.fine * 1.6 + (r1 - 0.5) * 2.6, wy = ay + h.w3 * 2 + (r3 - 0.5) * 4, e = eye(h), white = F.white(wx, wy, 5);
    set(o, pick(C.tick, r1), tone * 1.02, 190); if (F.black(wx + h.w3 * 1.5, wy, 5) > 0) set(o, pick(C.black, r1), tone, 30);
    mixIn(o, [206, 184, 154], smooth(20, 15.5, e + (r2 - 0.5) * 4) * 0.85, 60); if (e < 15) mixIn(o, pick(C.tick, r1), smooth(15, 11, e) * 0.5); // pale spectacles, darker lids
    if (F.blaze(wx, wy, 6) > 0) set(o, pick(C.orange, r1), tone * 1.06, 20); if (F.cream(wx, wy, 5) > 0) set(o, pick(C.cream, r1), 0.92 + r2 * 0.14, 0); if (F.smudge(wx, wy, 5) > 0) set(o, pick(C.orange, r1), tone * 1.08, 10);
    if (white > 0) { set(o, pick(C.white, r1), 0.95 + r2 * 0.09, 0); const px = h.a - 13, py = ay + 11 + px * 0.2; if (px > -4 && px < 9 && py < 3 && py > -8 && Math.hypot(((px + 40) % 4.2) - 2.1, ((py + 42) % 3.6) - 1.8) < 0.7) mixIn(o, [120, 96, 78], 0.7); }
    if (ay < -33 - h.a * 0.06 + (r1 - 0.5) * 6 + h.w1 * 4 && h.a < 105) set(o, pick(C.white, r1), 0.95 + r2 * 0.09, 0);
    if (h.a > 95 && ay < 10 && ay > -30 && side < 0 && h.w1 > 0.1) set(o, pick(C.white, r1), 0.97, 0); return;
  }
  const zz = z + h.w1 * 0.006 + h.fine * 0.003 + (r1 - 0.5) * 0.007, SS = S + h.w2 * 0.006 + h.fine * 0.0025 + (r3 - 0.5) * 0.006, tick = () => set(o, pick(C.tick, r1), tone * (1 - 0.1 * h.w3), 215), black = () => set(o, pick(C.black, r1), tone, 25), orange = (k = 1) => set(o, pick(C.orange, r1), tone * k, 15), white = () => set(o, pick(C.white, r1), 0.95 + r2 * 0.09, 0);
  if (h.tail > 0) { tick(); const u = Math.cos(((z + h.w1 * 0.004 + (r1 - 0.5) * 0.007 + 0.262) / 0.047) * 6.283), under = smooth(0.02, 0.05, S); if (h.tail < 0.42 && r3 > h.tail * 1.9 + 0.12) orange(0.86); if (u > 0.12 + under * 0.75 || h.tail > 0.8 + (r1 - 0.5) * 0.07 || S < 0.011 + r2 * 0.004) black(); return; }
  const y = h.p[1], x = Math.abs(h.p[0]), inner = h.out < -0.15 + (r1 - 0.5) * 0.4;
  if (h.leg === 'f') { tick(); if (Math.cos(((y + h.w1 * 0.003 + (r3 - 0.5) * 0.004 + 0.004) / 0.0205) * 6.283) > 0.22 - h.out * 0.15) black(); if (side < 0 && inner && y > 0.075 && r2 < 0.7) orange(1.08); if (y < 0.06 + (r1 - 0.5) * 0.012 + h.w2 * 0.004 || (h.out < -0.6 && y > 0.16)) white(); return; }
  if (h.leg === 'h' && y < 0.21) { white(); if (y > 0.062 + (r1 - 0.5) * 0.014 && y < 0.132 + h.w1 * 0.008 + (r3 - 0.5) * 0.016 - (h.n[2] > 0.3 ? 0.03 : 0)) orange(1.02); else if (y >= 0.13 && y > 0.2 - (h.n[2] < -0.2 ? 0.075 : 0) + (r1 - 0.5) * 0.02 && !inner) orange(); return; }
  tick(); const O = cali.orange[side](zz, SS, 0.02), B = cali.black[side](zz, SS, 0.02), spine = 0.008 + h.w3 * 0.005 - Math.abs(h.s - h.w1 * 0.005) + (r1 - 0.5) * 0.005;
  if (B > 0 || (spine > 0 && z < 0.2)) black(); if (O > 0) { orange(); if (z < -0.13 && h.spots > (side < 0 ? 0.32 : 0.5) + (r2 - 0.5) * 0.16 && S < 0.15) black(); }
  // White below: the belly, a wedge that climbs up behind the shoulder, and the bib
  const wedge = Math.exp(-(((zz - (side > 0 ? 0.034 : 0.03)) / (side > 0 ? 0.021 : 0.017)) ** 2)) * (side > 0 ? 0.088 : 0.05), low = lerp(0.166, 0.182, smooth(0.0, -0.12, z)) - wedge + smooth(0.055, 0.085, z) * 0.12;
  if (SS > low && h.leg !== 'f' && !(z < -0.17 && !inner && S < 0.24)) white();
  if ((h.leg === 'h' && inner) || (!h.leg && h.n[1] < -0.45 && S > 0.15) || (z > 0.1 && h.out < -0.05 && y > 0.21)) white(); if (z > 0.1) { const bib = lerp(0.033, 0.05, smooth(0.24, 0.35, y)) + (side < 0 ? 0.006 : 0) + smooth(0.36, 0.42, y) * 0.02 - x + h.w2 * 0.004 + (r1 - 0.5) * 0.008; if (bib > 0 && (h.n[2] > -0.1 || y > 0.35) && S > 0.07) white(); }
}

// ---- Tabby: blue-grey all over, with the ghost of stripes ----

const T = { grey: [[121, 118, 120], [107, 105, 109], [135, 132, 133], [94, 92, 96], [118, 113, 113]], dark: [[74, 72, 76], [63, 61, 65], [85, 82, 86]], pale: [[178, 175, 178], [166, 162, 165], [190, 187, 188]], white: [[238, 234, 229], [228, 223, 218], [246, 243, 238]] };
const tabby = {
  ghost: lines([[[[0.03, 0.05], [0.015, 0.1], [0.02, 0.16]], 0.007], [[[-0.01, 0.045], [-0.025, 0.1], [-0.015, 0.165]], 0.007], [[[-0.05, 0.045], [-0.068, 0.1], [-0.055, 0.165]], 0.007], [[[-0.09, 0.045], [-0.11, 0.1], [-0.1, 0.17]], 0.007], [[[-0.13, 0.05], [-0.152, 0.11], [-0.14, 0.18]], 0.007], [[[-0.17, 0.05], [-0.19, 0.11], [-0.185, 0.18]], 0.007], [[[0.18, 0.07], [0.14, 0.09], [0.11, 0.14]], 0.007], [[[0.19, 0.11], [0.16, 0.125], [0.14, 0.17]], 0.006], [[[0.12, 0.05], [0.085, 0.08], [0.07, 0.13]], 0.007]]),
  dark: lines([[[[6, 27], [7, 42], [6, 62], [7, 95]], 1.7, 3], [[[13.5, 27], [15, 42], [15, 64], [17, 95]], 2, 3.2], [[[23, 31], [26, 46], [29, 66]], 1.5, 2.6], [[[42, 8], [56, 3], [72, -4], [90, -10]], 1.5, 3], [[[40, -6], [54, -13], [72, -22]], 1.2, 2.6], [[[44, 18], [60, 21], [80, 18]], 1.2, 2.6], [[[16, 14], [14, 7], [13, 0]], 1.4, 1]]),
  pale: lines([[[[10, 24], [10.5, 38], [10.5, 54]], 1.5, 1.2], [[[19, 27], [20.5, 40], [21, 54]], 1.4, 1.2], [[[0, 26], [0, 44]], 1.3], [[[16, -5], [26, -9], [38, -7]], 2.6, 2]]),
};
export function tabbyCoat(h, o) {
  const { r1, r2, r3, S, z, ay, a } = h, tone = 0.87 + r2 * 0.24; set(o, pick(T.grey, r1), tone * (1 + h.w3 * 0.07) , 95);
  if (h.part > 0.5) {
    const wx = a + h.fine * 1.4 + (r1 - 0.5) * 2.4, wy = ay + (r3 - 0.5) * 4, e = eye(h); if (tabby.dark(wx, wy, 5) > 0) set(o, pick(T.dark, r1), tone, 40); else if (tabby.pale(wx, wy, 5) > 0) set(o, pick(T.pale, r1), tone, 30);
    mixIn(o, [152, 138, 134], smooth(7, 3, a) * smooth(24, 12, ay) * smooth(-6, 2, ay) * 0.5); mixIn(o, [214, 208, 204], smooth(19, 15, e + (r2 - 0.5) * 3) * (ay < 9 ? 0.8 : 0.5), 10); if (e < 15) mixIn(o, pick(T.grey, r1), smooth(15, 11, e) * 0.75);
    const pad = Math.hypot(a - 8, (ay + 13) * 1.05); mixIn(o, [212, 207, 204], smooth(15, 8, pad + (r1 - 0.5) * 4) * 0.8, 5); mixIn(o, pick(T.white, r1), smooth(9, 5, Math.hypot(a * 0.62, ay + 19.5) + (r2 - 0.5) * 3), 0); mixIn(o, [184, 180, 180], smooth(-22, -45, ay) * 0.7, 30); return;
  }
  const y = h.p[1], zz = z + h.w1 * 0.009 + (r1 - 0.5) * 0.012, SS = S + h.w2 * 0.008;
  if (h.tail > 0) { const u = Math.cos(((z + h.w1 * 0.006 + (r1 - 0.5) * 0.02) / 0.052) * 6.283); if (u > 0.35) mixIn(o, pick(T.dark, r2), 0.6); mixIn(o, pick(T.dark, r1), smooth(0.45, 1, h.tail) * 0.85); mixIn(o, pick(T.pale, r1), smooth(0.02, 0.05, S) * smooth(0.6, 0.2, h.tail) * 0.35); return; }
  if (h.leg && y < 0.2) { if (Math.cos(((y + h.w1 * 0.004 + (r1 - 0.5) * 0.008) / 0.026) * 6.283) > 0.45) mixIn(o, pick(T.dark, r2), 0.45); mixIn(o, pick(T.pale, r1), smooth(0.075, 0.03, y) * 0.62); if (h.out < 0) mixIn(o, pick(T.pale, r1), 0.3); return; }
  const g = tabby.ghost(zz, SS, 0.02); if (g > 0) mixIn(o, pick(T.dark, r2), 0.42 * smooth(0, 0.004, g)); mixIn(o, pick(T.dark, r1), smooth(0.03, 0.008, S + h.w1 * 0.006) * 0.55);
  // Paler and a little warmer toward the belly, with one white patch far back
  mixIn(o, [168, 158, 152], smooth(0.13, 0.2, SS) * 0.6, 40); if (h.leg !== 'h' && z < -0.03 && z > -0.13 && S > 0.186 + h.w2 * 0.008 + (r1 - 0.5) * 0.012 && h.n[1] < -0.35 + (r3 - 0.5) * 0.3 && Math.abs(h.p[0]) < 0.028 + h.w1 * 0.005) set(o, pick(T.white, r1), 0.97, 0); if (z > 0.13 && h.n[2] > 0.2) mixIn(o, pick(T.pale, r2), 0.35 * smooth(0.05, 0.02, Math.abs(h.p[0])));
}

/**
 * body: how much rounder than average each part is, in metres added to the radius; wide: width for height of chest, waist and hips (keep them nearly the same, or the cat gets a wasp waist); thigh: the same for the upper hind leg. fur: length of the coat on the back, in metres.
 */
export const LOOKS = {
  cali: {
    coat: caliCoat, base: [120, 104, 86, 150], fur: 0.0068, lay: 0.0098, tailFur: 1.25, sheen: 0.034, body: { chest: -0.004, waist: -0.004, hips: -0.004, wide: [0.96, 1.01, 0.98], thigh: 0.48, neck: -0.004, leg: -0.0005, tail: -0.001, head: -0.001, cheek: -0.002, pouch: 0 },
    eyes: { r: 0.0190, z: 0.0012, iris: ['#d3d79a', '#9fb98a', '#6d9a7c', '#2f4a3c'], pupil: [0.25, 0.37], tilt: 0.13, lid: [150, 128, 104], pale: [214, 194, 166], liner: [38, 28, 25] },
    nose: { color: [231, 162, 152], rim: [208, 128, 120] }, mouth: [112, 74, 66], ears: { h: 0.073, w: 0.0335, in: [205, 146, 134], rim: [214, 192, 170], back: [[92, 80, 70], [58, 50, 46], [120, 102, 84]], tuft: [236, 226, 214], tip: 1 }, whiskers: { l: 0.078, droop: 0.012 }, collar: [0.985, 1.03, 1.0], scarf: 1.0, snow: 0.001,
  },
  tabby: {
    coat: tabbyCoat, base: [113, 111, 114, 80], fur: 0.0115, lay: 0.0135, tailFur: 1.35, sheen: 0.045, body: { chest: 0.0065, waist: 0.0085, hips: 0.0085, wide: [0.96, 1.0, 1.0], thigh: 0.62, neck: 0.0095, leg: 0.0032, tail: 0.004, head: 0.0018, cheek: 0.0045, pouch: 1 },
    eyes: { r: 0.0194, z: 0.0036, iris: ['#e6e8a8', '#c6d69a', '#9dbd8c', '#44594a'], pupil: [0.29, 0.4], tilt: 0.15, lid: [132, 128, 132], pale: [216, 210, 206], liner: [40, 36, 40] },
    nose: { color: [164, 120, 111], rim: [94, 68, 67] }, mouth: [96, 80, 80], ears: { h: 0.069, w: 0.0345, in: [196, 160, 154], rim: [190, 186, 187], back: [[126, 122, 128], [104, 100, 107], [146, 142, 147]], tuft: [232, 228, 226], tip: 0 }, whiskers: { l: 0.112, droop: 0.034 }, collar: [1.2, 1.12, 1.225], scarf: 1.2, snow: 0.004,
  },
};

/** What goes inside <svg id="face" viewBox="0 0 64 60">. hud.js fills #eyes and bends #mouth to show the mood, so every portrait needs both. */
const HEAD = 'M8 6l13 10h22L56 6v28c0 13-11 22-24 22S8 47 8 34z', EARS = 'M12 12l7 6-7 6zM52 12l-7 6 7 6z', stripes = (d, c, w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`, mouth = (c) => `<path id="mouth" fill="none" stroke="${c}" stroke-width="1.8" stroke-linecap="round"/>`;
export const FACES = {
  cali: `<path d="${HEAD}" fill="#93806c"/><path d="M56 6l-8.6 6.6L56 17z" fill="#e2974f"/><path d="${EARS}" fill="#eab0a2"/>${stripes('M19.5 18.5c1.2 2 1.5 3.8 1.3 5.8M24 17.5c.6 1.6.7 3 .5 4.6M39.8 17.5c-.3 2.2 0 4 .7 5.8M44.6 18.5c0 2 .6 3.6 1.7 5.2M9.2 30.5c2.6.2 4.3.7 5.8 1.7M9.4 37c3-.6 5.2-.5 7.2.2M54.8 30.5c-2.6.2-4.3.7-5.8 1.7M54.6 37c-3-.6-5.2-.5-7.2.2', '#2e2621', 2.3)}
        <path d="M26.3 16h9.7c.6 5-.9 8.4-2.2 11.2L35 39h-6l.7-11.6C27.4 24.3 26.3 20.5 26.3 16z" fill="#f4dcbc"/><path d="M29.8 16H36c.6 5-.8 8.2-2.2 11-2.3-2.7-3.8-6.3-4-11z" fill="#e2974f"/><path d="M19.5 47c0-7 5.6-10.5 12.5-10.5S44.5 40 44.5 47c0 1.8-.6 3.9-1.5 5.7C39.7 54.9 36 56 32 56s-7.7-1.1-11-3.3c-.9-1.8-1.5-3.9-1.5-5.7z" fill="#fffaf1"/>
        <g id="eyes" style="filter:hue-rotate(42deg) saturate(.72) brightness(.94)"></g><path d="M29 38h6l-3 3.5z" fill="#e88f8a"/>${mouth('#6b4a3c')}`,
  tabby: `<path d="${HEAD}" fill="#85838c"/><path d="${EARS}" fill="#dcb9b2"/>${stripes('M22.5 18c.9 2 1.1 4 .8 6.2M28.4 16.9c.6 2.2.7 4.2.4 6.4M35.6 16.9c-.6 2.2-.7 4.2-.4 6.4M41.5 18c-.9 2-1.1 4-.8 6.2M9.2 30.5c2.6.2 4.3.7 5.8 1.7M9.4 37c3-.6 5.2-.5 7.2.2M54.8 30.5c-2.6.2-4.3.7-5.8 1.7M54.6 37c-3-.6-5.2-.5-7.2.2', '#5c5a64', 2)}${stripes('M25.6 17.5c.6 1.9.7 3.5.5 5.2M38.4 17.5c-.6 1.9-.7 3.5-.5 5.2', '#b9b6bb', 1.3)}
        <ellipse cx="32" cy="44.5" rx="12" ry="8.5" fill="#d9d5d4"/><ellipse cx="32" cy="47.5" rx="7.5" ry="6" fill="#fbf8f4"/>${stripes('M20 43.5L4.5 41M20 46L5.5 49M44 43.5L59.5 41M44 46L58.5 49', '#fff', 0.8)}
        <g id="eyes" style="filter:hue-rotate(20deg) saturate(.62) brightness(1.06)"></g><path d="M28.6 37.8h6.8L32 41.7z" fill="#9d665f" stroke="#6a4644" stroke-width=".7"/>${mouth('#57494d')}`,
  // The portrait the game began with
  ginger: `<path d="${HEAD}" fill="#e08a35"/><path d="${EARS}" fill="#f3b9a4"/><path d="M28 17h2v8h-2zM34 17h2v8h-2z" fill="#a4561b"/>
        <ellipse cx="32" cy="43" rx="12" ry="9" fill="#fff4e4"/><g id="eyes"></g><path d="M29 38h6l-3 3.5z" fill="#cf6f6f"/><path id="mouth" fill="none" stroke="#5a3018" stroke-width="1.8" stroke-linecap="round"/>`,
};
