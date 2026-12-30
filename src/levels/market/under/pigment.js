// What somebody painted on the plaster of the old rooms: a vine, a partridge, a peacock, and low down a cat. The colors are the ones that were at hand in a Roman province: red and yellow earth, green earth, soot, a little blue.
// All of it is drawn with a brush here, on one picture with four fields; tomb.js lays them on the walls and lets the plaster, the cracks and the years do the rest. Lengths are in centimeters, y from the top down.
import { lerp, noise2, rng } from '../../../core/util.js';

const RED = [138, 52, 30], ROSE = [168, 84, 58], OCHRE = [186, 132, 48], SAND = [196, 158, 98], GREEN = [96, 106, 62], DEEP = [66, 78, 48], BLUE = [72, 108, 122], DARK = [52, 36, 27], WINE = [98, 40, 46], PI = Math.PI;
const css = (c, a = 1) => `rgba(${c.map(Math.round).join()},${a})`, mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));

/** A line through all the points, as a hand would draw it */
const flow = (P, n = 10) => { const o = []; for (let i = 0; i + 1 < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const f = k / n; o.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f ** 3))); } } o.push(P.at(-1)); return o; };

class Brush {
  constructor(g, seed) { this.g = g; this.R = rng(seed); this.s = seed; }
  /** One stroke. It gets thinner toward its end, and the hairs of the brush leave streaks in it. w: how wide, at the start, in the middle, at the end */
  line(P, w, c, a = 0.85) {
    const g = this.g, q = flow(P), n = q.length, W = Array.isArray(w) ? w : [w * 0.7, w, w * 0.35], s = (this.s += 7.3), side = [[], []]; q.forEach((p, i) => { const e = q[Math.min(n - 1, i + 1)], b = q[Math.max(0, i - 1)], l = Math.hypot(e[0] - b[0], e[1] - b[1]) || 1, u = i / (n - 1), r = (u < 0.5 ? lerp(W[0], W[1], u * 2) : lerp(W[1], W[2], u * 2 - 1)) * (0.42 + 0.22 * noise2(i * 0.37 + s, s)), x = -(e[1] - b[1]) / l, y = (e[0] - b[0]) / l; side[0].push([p[0] + x * r, p[1] + y * r]); side[1].unshift([p[0] - x * r, p[1] - y * r]); });
    g.fillStyle = css(c, a); g.beginPath(); [...side[0], ...side[1]].forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fill(); return this;
  }
  /** A field of thin color, uneven as it dries */
  wash(P, c, a = 0.62, open = false) {
    const g = this.g, q = open ? P : flow([...P, P[0]], 9), x = q.map((p) => p[0]), y = q.map((p) => p[1]), x0 = Math.min(...x), x1 = Math.max(...x), y0 = Math.min(...y), y1 = Math.max(...y), way = new Path2D(); q.forEach((p, i) => { const k = (noise2(p[0] * 0.9 + this.s, p[1] * 0.9) - 0.5) * 0.5; if (i) way.lineTo(p[0] + k, p[1] + k); else way.moveTo(p[0] + k, p[1] + k); }); way.closePath();
    g.fillStyle = css(c, a); g.fill(way); g.save(); g.clip(way); const m = Math.min(140, 14 + (x1 - x0) * (y1 - y0) * 0.12); for (let i = 0; i < m; i++) { const r = 1 + this.R() * 3.4; g.fillStyle = css(mix(c, this.R() < 0.5 ? DARK : SAND, 0.35), 0.10); g.beginPath(); g.ellipse(lerp(x0, x1, this.R()), lerp(y0, y1, this.R()), r * 1.7, r * 0.7, this.R() * 3, 0, 7); g.fill(); } g.restore(); return this;
  }
  dot(x, y, r, c, a = 0.85) { const g = this.g; g.fillStyle = css(c, a); g.beginPath(); for (let i = 0; i < 14; i++) { const w = (i / 14) * PI * 2, k = r * (0.88 + 0.26 * noise2(i * 0.9 + x, y + this.s)); g[i ? 'lineTo' : 'moveTo'](x + Math.cos(w) * k, y + Math.sin(w) * k); } g.closePath(); g.fill(); return this; }
  /** A leaf of the vine: five points and the veins in it */
  leaf(x, y, r, turn, c = GREEN) {
    const at = (a, d) => [x + Math.cos(a + turn) * d * r, y + Math.sin(a + turn) * d * r], P = [[PI, 0.16], [PI * 0.74, 0.66], [2.0, 0.42], [1.25, 0.92], [0.62, 0.5], [0, 1.12], [-0.62, 0.5], [-1.25, 0.92], [-2.0, 0.42], [-PI * 0.74, 0.66]].map(([a, d]) => at(a, d * (0.92 + 0.16 * this.R())));
    this.wash(P, c, 0.72); for (const a of [0, 1.25, -1.25, 2.33, -2.33]) this.line([at(PI, 0.1), at(a, 0.4), at(a, a ? 0.72 : 0.95)], 0.34, DEEP, 0.7); this.line([...P, P[0]].slice(5, 9), 0.3, DEEP, 0.55); return this;
  }
  /** Grapes, hanging */
  grapes(x, y, k = 1) { const c = this.R() < 0.5 ? WINE : mix(WINE, BLUE, 0.35); this.line([[x, y - 3.6 * k], [x + 0.3, y - 1.6 * k], [x, y]], 0.5, DEEP); for (let j = 0; j < 5; j++) for (let i = 0; i < [3, 4, 3, 2, 1][j]; i++) { const X = x + (i - ([3, 4, 3, 2, 1][j] - 1) / 2) * 1.95 * k + (this.R() - 0.5) * 0.5, Y = y + j * 1.7 * k + (this.R() - 0.5) * 0.4; this.dot(X, Y, 1.12 * k, mix(c, DARK, this.R() * 0.3), 0.8); this.dot(X - 0.34 * k, Y - 0.36 * k, 0.3 * k, SAND, 0.65); } return this; }
  /** Roses lie scattered about in such rooms: a red spot, two strokes, a leaf */
  rose(x, y) { const a = this.R() * 6; this.dot(x, y, 1.15, ROSE, 0.75).dot(x + 0.2, y - 0.1, 0.5, RED, 0.8); this.line([[x + Math.cos(a) * 1.1, y + Math.sin(a) * 1.1], [x + Math.cos(a) * 2, y + Math.sin(a) * 2 + 0.2], [x + Math.cos(a + 0.2) * 3, y + Math.sin(a + 0.2) * 3]], 0.7, GREEN, 0.7); return this; }
}

function vine(b) {
  const S = [[4, 66], [12, 56], [24, 55], [33, 44], [46, 41], [56, 30], [69, 27], [78, 16], [92, 13]]; b.line(S, [1.7, 1.4, 0.8], mix(DARK, OCHRE, 0.3), 0.9); b.line(S.map(([x, y]) => [x + 0.5, y - 0.5]), [0.4, 0.4, 0.2], SAND, 0.5);
  const curl = (x, y, k, f) => b.line([[x, y], [x + 3 * f, y - 3 * k], [x + 7 * f, y - 3.4 * k], [x + 8.4 * f, y - 1 * k], [x + 6.8 * f, y + 0.5 * k], [x + 5.7 * f, y - 1 * k]], 0.45, DEEP, 0.8); curl(18, 56, 1, -1); curl(40, 42, 1.1, 1); curl(62, 28, 1, -1); curl(84, 14, 1.1, 1); curl(50, 38, -1.1, 1); curl(74, 21, -1.2, 1);
  for (const [x, y, r, a, d] of [[13, 45, 6.6, -1.9, 0], [27, 63, 6.4, 1.2, 1], [30, 34, 6.8, -2.0, 0], [47, 51, 6.2, 0.9, 1], [52, 19, 6.6, -1.8, 0], [71, 38, 6.4, 1.1, 1], [73, 8, 5.4, -2.2, 0], [87, 23, 5.6, 0.8, 1]]) { const q = S.reduce((m, p) => (Math.hypot(p[0] - x, p[1] - y) < Math.hypot(m[0] - x, m[1] - y) ? p : m)); b.line([q, [(q[0] + x) / 2 + 1, (q[1] + y) / 2], [x, y]], 0.5, DEEP, 0.8); b.leaf(x, y, r, a, d ? mix(GREEN, OCHRE, 0.25) : GREEN); }
  b.grapes(20, 41, 1.15); b.grapes(38, 51, 1.25); b.grapes(61, 37, 1.25); b.grapes(81, 26, 1.05); b.rose(8, 24); b.rose(39, 14); b.rose(60, 62); b.rose(86, 48); b.rose(66, 6);
}

function partridge(b) {
  const B = [[45, 21], [50, 27], [50, 36], [44, 43], [34, 45], [23, 41], [14, 38], [8, 39], [13, 33], [24, 26], [36, 22]]; b.wash(B, SAND, 0.75); b.wash([[45, 22], [49, 28], [48, 36], [42, 34], [38, 27]], mix(BLUE, SAND, 0.45), 0.6); b.wash([[36, 23], [24, 27], [13, 34], [20, 37], [32, 34], [38, 28]], mix(OCHRE, DARK, 0.3), 0.55);
  b.wash([[45, 21], [46, 14], [51, 11], [55, 13], [55, 17], [51, 22], [50, 26]], mix(SAND, ROSE, 0.2), 0.8); b.line([[47, 17], [50, 14.5], [54.6, 14.4]], 0.7, DARK, 0.8); b.line([[47, 18], [48, 22.5], [51.5, 24.4], [54.2, 20.5]], 1, DARK, 0.75); // the dark band round its throat
  b.wash([[54.6, 13], [59.4, 15.6], [55, 16.4]], RED, 0.9, true); b.dot(52.1, 14.3, 0.62, DARK, 0.95).dot(51.9, 14.1, 0.2, SAND, 1); for (let i = 0; i < 6; i++) { const x = 24 + i * 3.7; b.line([[x + 1.6, 31.6 + i * 0.3], [x, 36], [x - 0.6, 41.4 - Math.abs(i - 3) * 0.4]], 1.05, i % 2 ? DARK : RED, 0.72); }
  for (let i = 0; i < 5; i++) b.line([[33 - i * 2.4, 25.6 + i * 1.3], [28 - i * 2.4, 29 + i * 1.1], [21 - i * 2.2, 31.8 + i * 1.1]], 0.5, DARK, 0.5); for (const d of [0, 1.5, 3]) b.line([[17, 35.6 + d], [12, 36.4 + d], [6.4, 38 + d * 1.2]], 0.9, mix(RED, DARK, 0.3), 0.7); b.line([...B, B[0]].slice(2, 9), 0.45, DARK, 0.65); b.line([[45, 21], [36, 21.8], [24, 25.6], [13, 32.6]], 0.5, DARK, 0.65);
  for (const [x, f] of [[31, 28.4], [38, 40]]) { b.line([[x, 44], [x + 0.6, 49], [x - 0.2, 54.4]], [1.1, 0.8, 0.8], RED, 0.9); for (const d of [-3.2, 2.6, 4.2]) b.line([[x - 0.2, 54.2], [x + d * 0.6, 55], [x + d, 55.6]], 0.6, RED, 0.85); }
  b.line([[2, 57], [22, 56.4], [46, 57.2], [68, 56.5]], [1.1, 1.3, 1], OCHRE, 0.7); b.line([[2, 59.6], [30, 59.2], [68, 59.7]], [0.7, 0.8, 0.6], RED, 0.6); b.line([[69, 4], [66, 10], [62.5, 12], [61.6, 16]], 0.7, DEEP, 0.8); b.leaf(64, 8, 5, 2.5); b.grapes(62, 19, 1.05); b.rose(10, 14); b.rose(29, 9); b.rose(63, 44); b.rose(6, 50);
}

function peacock(b) {
  // The long tail first: feather by feather, with an eye at the end of each
  const T = []; for (let i = 0; i < 17; i++) { const u = i / 16, a = lerp(-0.13, 0.34, u), l = 46 + 6 * Math.sin(u * 9) - 7 * Math.abs(u - 0.5); T.push([a, l * (i % 2 ? 1 : 0.76)]); }
  b.wash([[36, 23], [54, 20], [74, 21], [92, 27], [93, 40], [80, 46], [58, 41], [40, 33]], mix(GREEN, BLUE, 0.35), 0.42); for (const [a, l] of T) { const e = [41 + Math.cos(a) * l, 27 + Math.sin(a) * l * 1.05 + l * l * 0.0016]; b.line([[40, 27], [41 + Math.cos(a) * l * 0.5, 26 + Math.sin(a) * l * 0.5], e], 0.55, DEEP, 0.75); for (let k = 0.34; k < 0.94; k += 0.12) { const x = lerp(41, e[0], k), y = lerp(27, e[1], k) - 0.6 * Math.sin(k * PI); b.line([[x, y], [x + 1.6, y - 1.1], [x + 3, y - 1.5]], 0.3, DEEP, 0.45).line([[x, y], [x + 1.6, y + 1.1], [x + 3, y + 1.5]], 0.3, DEEP, 0.45); } }
  for (const [a, l] of T) { const x = 41 + Math.cos(a) * l, y = 27 + Math.sin(a) * l * 1.05 + l * l * 0.0016; b.dot(x, y, 2.05, OCHRE, 0.85).dot(x + 0.2, y, 1.35, BLUE, 0.9).dot(x + 0.5, y, 0.66, DARK, 0.9); }
  const C = [[17.4, 8], [20.8, 9.6], [21.6, 15], [23.4, 20], [30, 21], [40, 24], [45, 28.6], [38, 34.4], [28, 37], [20.4, 33.4], [16.6, 26], [16.4, 17], [15.6, 11]]; b.wash(C, mix(BLUE, DEEP, 0.15), 0.86); b.wash([[27, 23], [38, 24.6], [47, 29], [38, 32.4], [29, 31]], OCHRE, 0.6); for (let j = 0; j < 4; j++) for (let i = 0; i < 6 - j; i++) b.line([[28.6 + i * 3 + j, 24.4 + j * 2 + i * 0.3], [30 + i * 3 + j, 25.6 + j * 2 + i * 0.3], [31.4 + i * 3 + j, 24.8 + j * 2 + i * 0.4]], 0.4, DARK, 0.6);
  b.line([...C, C[0]].slice(7, 14), 0.5, DARK, 0.7); b.line([[20.8, 9.6], [21.6, 15], [23.4, 20], [30, 21]], 0.45, DARK, 0.65); b.line([[17.6, 19], [18.6, 26], [22.6, 32]], 0.7, mix(BLUE, SAND, 0.6), 0.55); b.wash([[15.9, 8.8], [12.2, 10.9], [16, 11.2]], OCHRE, 0.95, true); b.dot(18.2, 9.3, 0.95, SAND, 0.9).dot(18.1, 9.3, 0.5, DARK, 1);
  for (const [x, y] of [[17.6, 2.2], [19.8, 1.7], [22, 2.2], [23.8, 3.6]]) b.line([[18.8, 7.6], [(18.8 + x) / 2 + 0.3, (7.6 + y) / 2], [x, y]], 0.3, DARK, 0.8).dot(x, y, 0.66, BLUE, 0.9); for (const x of [28, 34]) { b.line([[x, 36], [x + 0.6, 43], [x - 0.4, 50.4]], [1.3, 0.8, 0.8], mix(OCHRE, DARK, 0.35), 0.9); for (const d of [-3.6, 2.8, 4.6]) b.line([[x - 0.4, 50.2], [x + d * 0.6, 51.2], [x + d, 51.8]], 0.6, mix(OCHRE, DARK, 0.35), 0.85); }
  b.line([[2, 53.4], [32, 52.8], [64, 53.6], [94, 53]], [1.2, 1.4, 1], RED, 0.75); b.line([[2, 56], [40, 55.6], [94, 56]], [0.6, 0.7, 0.5], OCHRE, 0.7); b.rose(6, 20); b.rose(9, 40); b.rose(48, 9); b.rose(66, 12); b.rose(85, 13); b.rose(52, 47); b.rose(74, 50);
}

function cat(b) {
  // She sits there as cats sit, with her tail round her feet, and looks at whoever is looking
  const fur = mix(OCHRE, SAND, 0.4), H = [16, 12.4]; b.line([[29, 34.6], [36, 35.4], [41, 32], [41.4, 26.6], [39, 24]], [2.6, 2.5, 1.7], fur, 0.9); for (const [x, y, u, v] of [[36.4, 33.6, 36.8, 36.8], [39.2, 32.2, 41.4, 34.2], [40, 29.2, 42.6, 29.6], [39.6, 26.6, 41.6, 26]]) b.line([[x, y], [(x + u) / 2, (y + v) / 2 + 0.1], [u, v]], 0.8, DARK, 0.7);
  const B = [[13, 17], [20, 16], [27, 20.4], [32, 27], [32.6, 33.6], [28, 36.4], [20, 36.6], [13, 36.6], [12.6, 28], [11.8, 21]]; b.wash(B, fur, 0.86); b.wash([[13.4, 18.4], [17.6, 19], [17.4, 27], [15.6, 31], [13.4, 27]], [226, 208, 172], 0.7); b.wash([[9.6, 10], [10.4, 3.4], [14, 6.8], [18.2, 6.8], [21.8, 3.4], [22.6, 10], [21.6, 15.4], [16.2, 18.4], [10.8, 15.4]], fur, 0.92);
  b.wash([[11.2, 5.4], [11.4, 8.6], [13.2, 7.4]], ROSE, 0.6, true); b.wash([[21, 5.4], [20.8, 8.6], [19, 7.4]], ROSE, 0.6, true); b.wash([[13, 14.6], [16.2, 13.6], [19.4, 14.6], [18.2, 17.4], [14.2, 17.4]], [226, 208, 172], 0.75);
  for (const [P, w] of [[[[21.6, 17.6], [22.6, 21], [21.8, 24.4]], 0.9], [[[24.8, 19.4], [26, 23], [24.8, 27]], 0.9], [[[28, 22.6], [29, 26], [27.6, 29.6]], 0.9], [[[30.6, 26.6], [30.6, 29.8], [28.6, 32.4]], 0.8], [[[16.2, 6.8], [16.2, 8.2], [16.2, 9.6]], 0.6], [[[14.4, 7.2], [14.6, 8.4], [14.9, 9.4]], 0.5], [[[18, 7.2], [17.8, 8.4], [17.5, 9.4]], 0.5], [[[10.2, 12.4], [11.4, 13], [12.4, 13.2]], 0.45], [[[22.2, 12.4], [21, 13], [20, 13.2]], 0.45], [[[13, 22.4], [14.6, 23], [16.4, 22.6]], 0.5], [[[13, 26.4], [14.6, 27], [16.4, 26.6]], 0.5]]) b.line(P, w, DARK, 0.75);
  for (const s of [-1, 1]) { const x = H[0] + 0.2 + s * 2.75; b.wash([[x - 1.6, 11.7], [x, 10.6], [x + 1.6, 11.6], [x, 12.7]], [206, 178, 84], 1); b.dot(x, 11.65, 0.56, DARK, 1); b.line([[x - 1.8, 11.9], [x, 10.4], [x + 1.8, 11.6]], 0.42, DARK, 0.9); for (const d of [-0.5, 0.4, 1.2]) b.line([[H[0] + 0.2 + s * 2.4, 15.2 + d * 0.3], [H[0] + s * 6, 14.6 + d], [H[0] + s * 9, 14.7 + d * 1.9]], 0.18, DARK, 0.6); }
  b.wash([[15.4, 13.7], [17, 13.7], [16.2, 14.8]], RED, 0.95, true); b.line([[14.2, 16], [15.4, 16.1], [16.2, 14.9], [17, 16.1], [18.2, 16]], 0.3, DARK, 0.8); b.line([[27, 36], [22.6, 33], [23, 28.4], [27, 26.6]], 0.55, DARK, 0.65); b.line([[17.4, 22], [18, 29], [17.6, 36]], 0.45, DARK, 0.6); b.line([[13.4, 24], [13.2, 30], [13.2, 36.4]], 0.45, DARK, 0.6); for (const x of [13, 18.6]) b.line([[x - 1.2, 36.4], [x + 0.6, 37], [x + 2.8, 36.4]], 0.7, DARK, 0.7); b.line([[20, 16.2], [27, 20.4], [32, 27], [32.6, 33.6], [28.4, 36.5]], 0.5, DARK, 0.7);
  b.line([[2, 38.6], [20, 38.2], [44, 38.7]], [0.8, 1, 0.7], RED, 0.7);
}

/** Where they are, in the frame of the hut: the wall, from where to where along it (as one stands in front of it, from left to right), and the height of the lower edge over the floor. w, h: how large. flip: the other way round, so that she does not sit in front of its head */
export const FIELDS = { vine: { wall: 'B', from: 0.44, w: 0.95, h: 0.72, y: 0.16, draw: vine }, partridge: { wall: 'L', from: -8.62, w: 0.70, h: 0.62, y: 0.14, draw: partridge }, peacock: { wall: 'R', from: -6.42, w: 0.96, h: 0.58, y: 0.30, flip: true, draw: peacock }, cat: { wall: 'E', from: -10.76, w: 0.46, h: 0.40, y: 0.06, draw: cat } };
/** All four on one canvas, two by two. n: how many dots across */
export function paint(n) {
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); Object.values(FIELDS).forEach((f, i) => { g.save(); g.translate(((i % 2) * n) / 2, (i >> 1) * n / 2); g.beginPath(); g.rect(0, 0, n / 2, n / 2); g.clip(); if (f.flip) { g.translate(n / 2, 0); g.scale(-1, 1); } g.scale(n / 2 / (f.w * 100), n / 2 / (f.h * 100)); f.draw(new Brush(g, 11 + i * 17)); g.restore(); }); return c;
}
