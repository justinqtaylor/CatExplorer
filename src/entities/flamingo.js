import * as THREE from 'three';
import { patch, shared, translucency } from '../world/materials.js';
import { clamp, damp, lerp, noise2, smooth, TAU } from '../core/util.js';
import { once } from './animals.js';
import { mix } from './shore.js';

// The American flamingo, the reddest of them all: 1.3 m tall, a neck and legs longer than its body, a big bent bill, and black flight feathers that nobody sees until it opens its wings. It looks toward +z, its feet stand at y = 0.
// It is put together from rings of points round a few bent lines, one skinned mesh for the whole bird. At rest the mesh has a straight neck, straight legs and wings spread out flat; `pose` bends it into a bird.

const hex = (h) => new THREE.Color(h).toArray();
/** What they are dressed in. The grown ones are not all equally red, and the young ones stay gray and pale for two or three years, with brown specks on the wing. */
const DRESS = {
  red: { body: 0xe35540, back: 0xe8674f, streak: 0xf5a78f, belly: 0xea7c67, neck: 0xdd4d2b, head: 0xdc4c2a, wing: 0xe04a30, edge: 0xd4381f, wingtip: 0xf2977f, fly: 0x100e11, leg: 0xd47f7e, knee: 0xaa4645, bill: 0xf1ddba, mid: 0xe58a6c, eye: 0xf4de72 },
  coral: { body: 0xe8705a, back: 0xec866f, streak: 0xf7c2ae, belly: 0xee9682, neck: 0xe3582f, head: 0xe1532b, wing: 0xe66248, edge: 0xda4429, wingtip: 0xf6b5a0, fly: 0x121013, leg: 0xd68a88, knee: 0xae5450, bill: 0xf1e0c2, mid: 0xe59074, eye: 0xf4de72 },
  pink: { body: 0xea8670, back: 0xed9883, streak: 0xf8cbbb, belly: 0xf0a593, neck: 0xe46a44, head: 0xe2663f, wing: 0xe97a62, edge: 0xdf5437, wingtip: 0xf7c5b5, fly: 0x161316, leg: 0xd3918e, knee: 0xad605c, bill: 0xf0e0c8, mid: 0xe29c84, eye: 0xf0d874 },
  young: { body: 0xd6b3a8, back: 0xd2a89d, streak: 0xe9d5cc, belly: 0xe0c4ba, neck: 0xc9aa9e, head: 0xcca294, wing: 0xd2a89c, edge: 0xd8917c, wingtip: 0xe8d4cb, fly: 0x221a17, leg: 0x9c8780, knee: 0x7a645e, bill: 0xcdc6bb, mid: 0xc0b3a8, eye: 0xccbd88, speck: 0x4a3a30 },
};
export const DRESSES = Object.keys(DRESS);

// ---- Measures, in meters ----
const NECK = 9, BIT = 0.0735, BASE = [0, 0.795, 0.195], HEAD = [0, BASE[1] + NECK * BIT, BASE[2]], PIVOT = [0, 0.76, -0.02], HIP = [0.045, 0.70, -0.03], ANKLE = 0.335, FOOT = 0.022, L1 = HIP[1] - ANKLE, L2 = ANKLE - FOOT, WING = [0.075, 0.842, 0.105], LONG = 1.12, ELBOW = 0.23 * LONG, HAND = 0.44 * LONG;

/** A mesh in the making. Every corner knows its color and the bones it hangs on: w = [bone, weight, bone, weight]. */
class Mold {
  constructor(names) { this.names = names; this.p = []; this.c = []; this.f = []; this.si = []; this.sw = []; this.ix = []; }
  /** f: what covers it here, for the shader: 0 bare skin, 0.5 down as fine as fur, 1 small feathers in rows on the body, 3 the same on the wing. A long feather runs from 1.6 on its one edge to 2.4 on the other. */
  v(x, y, z, c, w, f = 0) { this.p.push(x, y, z); this.c.push(c[0], c[1], c[2]); this.f.push(f); const b = w[2] ? this.names.indexOf(w[2]) : 0; this.si.push(this.names.indexOf(w[0]), b, 0, 0); this.sw.push(w[1], w[2] ? w[3] : 0, 0, 0); return this.p.length / 3 - 1; }
  /** Skin over a row of rings: c middle, u and v its two half axes, w bones, col(x, y, z) color. */
  loft(rings, n, f) {
    const at = rings.map((r) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU + (r.turn || 0), s = Math.sin(a), k = Math.cos(a), x = r.c[0] + r.u[0] * s + r.v[0] * k, y = r.c[1] + r.u[1] * s + r.v[1] * k, z = r.c[2] + r.u[2] * s + r.v[2] * k; return this.v(x, y, z, r.col(x, y, z, k), r.w, f); }));
    for (let j = 1; j < at.length; j++) for (let i = 0; i < n; i++) { const a = at[j - 1][i], b = at[j - 1][(i + 1) % n], c = at[j][i], d = at[j][(i + 1) % n]; this.ix.push(a, b, c, b, d, c); }
  }
  /** One feather: from `o` along `d`, `s` is its side, both of length 1. Its one edge lies a little higher, so that it covers its neighbor. */
  feather(o, d, s, l, w, c0, c1, W, { cut = [0, 0.45, 0.9], up = 0.0035, sag = 0 } = {}) {
    let last = null; for (const t of cut) { const k = w * (t < 0.01 ? 0.36 : 0.5), c = mix(c0, c1, t), y = -sag * t * t, p = [1, -1].map((e) => this.v(o[0] + d[0] * l * t + s[0] * k * e, o[1] + d[1] * l * t + s[1] * k * e + up * e + y, o[2] + d[2] * l * t + s[2] * k * e, c, W, 2 + e * 0.4)); if (last) this.ix.push(last[0], last[1], p[0], last[1], p[1], p[0]); last = p; }
    const e = this.v(o[0] + d[0] * l, o[1] + d[1] * l - sag, o[2] + d[2] * l, c1, W, 2); this.ix.push(last[0], last[1], e);
  }
  geo() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('plume', new THREE.Float32BufferAttribute(this.f, 1)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4)); g.setIndex(this.ix); g.computeVertexNormals(); return g;
  }
}

const both = (f) => [1, -1].forEach((s) => f(s, s > 0 ? 'l' : 'r')), X = [1, 0, 0];
/** Bones: name, parent, where. */
const BONES = [['body', null, PIVOT], ...Array.from({ length: NECK }, (_, i) => ['n' + i, i ? 'n' + (i - 1) : 'body', [0, BASE[1] + i * BIT, BASE[2]]]), ['head', 'n' + (NECK - 1), HEAD]];
both((s, k) => BONES.push(['leg' + k, 'body', [s * HIP[0], HIP[1], HIP[2]]], ['shin' + k, 'leg' + k, [s * HIP[0], ANKLE, HIP[2]]], ['foot' + k, 'shin' + k, [s * HIP[0], FOOT, HIP[2]]], ['fold' + k, 'body', [s * 0.03, 0.80, 0.03]], ['arm' + k, 'body', [s * WING[0], WING[1], WING[2]]], ['fore' + k, 'arm' + k, [s * (WING[0] + ELBOW), WING[1], WING[2]]], ['hand' + k, 'fore' + k, [s * (WING[0] + HAND), WING[1], WING[2]]]));
const NAMES = BONES.map((b) => b[0]);

/** The whole bird in one of its dresses. `far`: a fifth of the triangles, and legs that still show at a distance. */
function mold(kind, far) {
  const K = Object.fromEntries(Object.entries(DRESS[kind]).map(([k, h]) => [k, hex(h)])), M = new Mold(NAMES), B = ['body', 1], n = (a, b, s = 1) => noise2(a * s + 40, b * s + 40);
  // Body: an egg with its thick end in front. Darker along the lower side of the back, pale and streaked on top
  const coat = (x, y, z) => { const up = smooth(0.74, 0.88, y); return mix(mix(K.belly, K.body, smooth(0.62, 0.74, y)), mix(K.back, K.streak, 0.2), up * smooth(0.16, 0.0, z) * 0.7); };
  const EGG = [[0.282, 0.788, 0.004, 0.004], [0.268, 0.787, 0.034, 0.037], [0.232, 0.781, 0.058, 0.064], [0.170, 0.769, 0.088, 0.098], [0.095, 0.762, 0.110, 0.121], [0.025, 0.761, 0.115, 0.126], [-0.045, 0.763, 0.111, 0.120], [-0.115, 0.764, 0.099, 0.106], [-0.180, 0.763, 0.081, 0.086], [-0.240, 0.758, 0.060, 0.062], [-0.290, 0.751, 0.036, 0.036], [-0.325, 0.744, 0.012, 0.012]];
  M.loft((far ? EGG.filter((_, i) => i % 2 === 1 || i === 0 || i === 11) : EGG).map(([z, y, a, b]) => ({ c: [0, y, z], u: [a, 0, 0], v: [0, b, 0], w: B, col: coat })), far ? 7 : 13, 1);
  // Neck: thick where it grows out of the breast, then the same all the way up
  const rn = (t) => 0.0208 + 0.042 * Math.exp(-t * 7.5) + 0.0050 * smooth(0.86, 1, t), hang = (f) => { const i = Math.min(NECK - 1, Math.floor(f)), q = f - i, low = q < 0.5; return low ? [(i ? 'n' + (i - 1) : 'body'), 0.5 - q, 'n' + i, 0.5 + q] : ['n' + i, 1.5 - q, i < NECK - 1 ? 'n' + (i + 1) : 'head', q - 0.5]; }, N = far ? 9 : 19, red = (x, y, z) => { const t = (y - BASE[1]) / (NECK * BIT); return mix(mix(K.body, K.neck, smooth(0.02, 0.3, t)), K.head, smooth(0.7, 1, t)).map((v) => v * (0.95 + 0.1 * n(x * 90 + z * 90, y * 30))); };
  M.loft(Array.from({ length: N + 1 }, (_, i) => { const t = i / N, r = rn(t); return { c: [0, BASE[1] + t * NECK * BIT, BASE[2]], u: [r * 0.95, 0, 0], v: [0, 0, r * 1.06], w: hang(t * NECK), col: red }; }), far ? 4 : 8, 0.5);
  // Head and bill in one: along a line that runs out of the skull and then bends down. z, y, how far it points down, half its height, half its width
  const [, hy, hz] = HEAD, BILL = [[-0.031, 0.006, 0, 0.004, 0.003], [-0.024, 0.009, 0, 0.0215, 0.0165], [-0.004, 0.013, 0, 0.0315, 0.0240], [0.020, 0.011, 0.08, 0.0305, 0.0235], [0.040, 0.005, 0.22, 0.0250, 0.0190], [0.053, 0.000, 0.24, 0.0225, 0.0165], [0.074, -0.006, 0.30, 0.0215, 0.0150], [0.093, -0.015, 0.55, 0.0210, 0.0145], [0.107, -0.029, 0.90, 0.0195, 0.0135], [0.1115, -0.036, 1.02, 0.0180, 0.0125], [0.120, -0.056, 1.20, 0.0130, 0.0095], [0.124, -0.076, 1.32, 0.0075, 0.0060], [0.125, -0.092, 1.40, 0.0015, 0.0015]], TIP = [0.03, 0.026, 0.03].map((v) => v * 0.5);
  M.loft((far ? BILL.filter((_, i) => [0, 2, 4, 7, 9, 12].includes(i)) : BILL).map(([z, y, a, h, w], i, l) => ({ c: [0, hy + y, hz + z], u: [w, 0, 0], v: [0, Math.cos(a) * h, Math.sin(a) * h], w: ['head', 1], col: () => (z < 0.045 ? mix(K.head, K.bill, smooth(0.034, 0.046, z) * 0.6) : z < 0.110 ? mix(K.bill, K.mid, smooth(0.052, 0.10, z)) : TIP) })), far ? 5 : 10, 0);
  if (!far) both((s) => { // Eyes: pale yellow round a black middle
    const E = [0.0232, 0.0195, 0.0125], ring = (r, o, c, k = 7) => Array.from({ length: k }, (_, i) => { const a = (i / k) * TAU; return M.v(s * (E[0] + o), hy + E[1] + Math.cos(a) * r, hz + E[2] + Math.sin(a) * r, c, ['head', 1]); }), black = [0.006, 0.006, 0.006], m = M.v(s * (E[0] + 0.0030), hy + E[1], hz + E[2], black, ['head', 1]), a = ring(0.0034, 0.0027, black), b = ring(0.0036, 0.0026, K.eye), c = ring(0.0078, -0.0014, K.eye); for (let i = 0; i < 7; i++) { const j = (i + 1) % 7; M.ix.push(m, a[i], a[j], b[i], c[i], b[j], b[j], c[i], c[j]); }
  });
  // Legs: feathers at the top, bare and thin below, with a dark knot at the ankle that everybody takes for the knee
  both((s, k) => {
    const x = s * HIP[0], z = HIP[2], thick = far ? 1.5 : 1, L = [[0.735, 0.030, 'body'], [0.66, 0.030], [0.60, 0.021], [0.555, 0.0125], [0.44, 0.0092], [0.358, 0.0092], [ANKLE, 0.0140, 'both'], [0.312, 0.0100], [0.16, 0.0082], [FOOT + 0.008, 0.0086]];
    M.loft((far ? L.filter((_, i) => [0, 2, 4, 6, 9].includes(i)) : L).map(([y, r, w]) => ({ c: [x, y, z], u: [(y < 0.56 ? thick : 1) * r, 0, 0], v: [0, 0, (y < 0.56 ? thick : 1) * r * 1.1], w: w === 'body' ? ['body', 1] : w ? ['leg' + k, 0.5, 'shin' + k, 0.5] : [(y > ANKLE ? 'leg' : 'shin') + k, 1], col: () => (y > 0.57 ? mix(K.leg, K.belly, 0.85) : mix(K.leg, K.knee, Math.max(smooth(0.045, 0.012, Math.abs(y - ANKLE)), smooth(0.10, 0.03, y) * 0.7))) })), far ? 3 : 6, 0);
    const F = 'foot' + k, top = M.v(x, FOOT + 0.006, z - 0.006, K.knee, [F, 1]), toe = [[0.040, 0.058], [0.002, 0.078], [-0.036, 0.060]].map(([a, b]) => M.v(x + a, 0.004, z + b, K.knee, [F, 1])), web = [[0.018, 0.050], [-0.016, 0.052]].map(([a, b]) => M.v(x + a, 0.003, z + b, K.leg, [F, 1])), heel = M.v(x, 0.006, z - 0.026, K.knee, [F, 1]); M.ix.push(top, toe[0], web[0], top, web[0], toe[1], top, toe[1], web[1], top, web[1], toe[2], top, toe[2], heel, top, heel, toe[0]);
  });
  // Folded wings: a shield on each side, with long loose feathers that hang over the tail
  const shield = (x, y, z) => { const s = n(z * 26 + 7, y * 40), u = n(z * 9, (y + Math.abs(x)) * 16), c = mix(mix(K.wing, K.back, 0.25 + 0.5 * smooth(0.72, 0.86, y)), K.streak, (0.10 + smooth(0.45, 0.85, u) * 0.35) * smooth(0.12, 0, z) + smooth(-0.08, -0.32, z) * 0.35); return mix(mix(K.body, c, smooth(0.17, 0.08, z)), K.speck || c, K.speck ? smooth(0.5, 0.75, s) * 0.4 : 0); };
  both((s, k) => {
    const W = ['fold' + k, 1], S = [[0.180, 0.055, 0.805, 0.005, 0.010], [0.158, 0.066, 0.805, 0.035, 0.060], [0.105, 0.076, 0.800, 0.047, 0.088], [0.035, 0.079, 0.796, 0.049, 0.098], [-0.045, 0.076, 0.793, 0.047, 0.095], [-0.125, 0.066, 0.788, 0.042, 0.083], [-0.205, 0.050, 0.779, 0.033, 0.063], [-0.280, 0.034, 0.766, 0.021, 0.038], [-0.345, 0.022, 0.750, 0.004, 0.006]];
    M.loft((far ? S.filter((_, i) => i % 2 === 0) : S).map(([z, x, y, a, b]) => ({ c: [s * x, y, z], u: [a, a * 0.25 * -s, 0], v: [b * 0.22 * -s, b, 0], w: W, col: shield })), far ? 5 : 9, 1);
    for (const [x, y, z, l, dx, dy] of far ? [[0.05, 0.835, -0.10, 0.30, -0.05, -0.36]] : [[0.030, 0.868, -0.06, 0.29, 0.02, -0.30], [0.055, 0.852, -0.08, 0.29, -0.02, -0.33], [0.080, 0.822, -0.09, 0.28, -0.10, -0.32], [0.092, 0.788, -0.10, 0.26, -0.16, -0.26], [0.020, 0.850, -0.14, 0.24, 0.0, -0.36]]) { const m = Math.hypot(dx, dy, 1), c = mix(K.wing, K.streak, 0.25 + 0.5 * n(x * 90, z * 60)); M.feather([s * x, y, z], [(s * dx) / m, dy / m, -1 / m], [s * 0.86, -0.5, 0], l, 0.050, c, mix(c, K.streak, 0.5), W, { up: 0, sag: 0.02, cut: [0, 0.45, 0.84] }); }
  });
  for (const i of far ? [0] : [-2, -1, 0, 1, 2]) M.feather([i * 0.012, 0.757 - Math.abs(i) * 0.004, -0.265], [i * 0.10, -0.22, -0.97], [1, 0, 0], 0.125 - Math.abs(i) * 0.008, far ? 0.08 : 0.036, K.body, K.streak, B, { up: 0 });
  // Open wings, laid out flat to both sides. t: meters from the shoulder. The front half is red, all the rest is black
  both((s, k) => {
    const lead = (t) => 0.056 * Math.sin(Math.PI * clamp(t / 0.50) ** 0.85) - 0.05 * smooth(0.34, 0.54, t), red2 = (t) => lerp(0.165, 0.105, clamp(t / 0.46)) * (1 - 0.72 * smooth(0.40, 0.53, t)), arch = (t) => 0.022 * Math.sin(Math.PI * clamp(t / 0.6)), W = (q) => { const t = q * LONG, a = smooth(ELBOW - 0.07, ELBOW + 0.07, t), b = smooth(HAND - 0.05, HAND + 0.05, t); return t < ELBOW + 0.08 ? ['arm' + k, 1 - a, 'fore' + k, a] : ['fore' + k, 1 - b, 'hand' + k, b]; }, P = (t, b, y = 0) => [s * (WING[0] + t * LONG), WING[1] + arch(t) + y, WING[2] + b];
    const A = far ? 5 : 11, Q = far ? 1 : 3, row = []; for (let i = 0; i <= A; i++) { const t = (i / A) * 0.53, l = lead(t), c = red2(t); row.push(Array.from({ length: Q + 1 }, (_, j) => { const q = j / Q, g = n(t * 34, q * 5 + 3), spot = K.speck ? smooth(0.55, 0.7, g) * smooth(0.1, 0.5, q) * 0.8 : 0, col = mix(mix(mix(K.edge, K.wing, smooth(0, 0.35, q)), K.wingtip, smooth(0.45, 0.8, g) * smooth(0.2, 0.7, q) * 0.8), K.speck || K.wing, spot); return M.v(...P(t, l - q * c, 0.010 * Math.sin(q * Math.PI) - (j ? 0 : 0.010)), col, W(t), 3); })); }
    for (let i = 0; i < A; i++) for (let j = 0; j < Q; j++) { const a = row[i][j], b = row[i + 1][j], c = row[i][j + 1], d = row[i + 1][j + 1]; M.ix.push(a, c, b, b, c, d); }
    const dir = (a) => [[s * Math.cos(a), 0, -Math.sin(a)], [s * Math.sin(a), 0, Math.cos(a)]], cut = far ? [0, 0.8] : undefined, NS = far ? 5 : 14, NP = far ? 5 : 10;
    for (let i = 0; i < NS; i++) { const q = i / (NS - 1), t = 0.015 + q * 0.395, [d, e] = dir(1.62 - q * 0.10 + 0.0 * i), w = (0.415 * LONG) / NS; M.feather(P(t, lead(t) - red2(t) * 0.62, -0.004), d, e, 0.190 + 0.014 * Math.cos(q * 5), w * 1.45, K.fly, K.fly, W(t), { cut: far ? cut : [0, 0.5, 0.93] }); }
    for (let i = 0; i < NP; i++) { const q = i / (NP - 1), t = 0.425 + q * 0.095, [d, e] = dir(lerp(1.42, 0.16, q ** 0.9)), l = 0.215 + 0.095 * Math.sin(Math.min(1, q * 1.12) * Math.PI * 0.62); M.feather(P(t, lead(t) - red2(t) * 0.45, -0.004 - q * 0.002), d, e, l, (far ? 0.080 : 0.049) * (1 - q * 0.2), K.fly, K.fly, [k === 'l' ? 'handl' : 'handr', 1], { cut }); }
    // A row of small feathers over the seam
    if (!far) for (let i = 0; i < 16; i++) { const t = 0.012 + (i / 15) * 0.475, [d, e] = dir(1.6 - smooth(0.3, 0.5, t) * 0.7), c = mix(K.wing, K.wingtip, 0.2 + 0.7 * n(i * 3.1, 5)); M.feather(P(t, lead(t) - red2(t) * 0.72, 0.008), d, e, 0.078 - 0.028 * smooth(0.3, 0.5, t), 0.040, c, K.speck && i % 3 ? mix(K.speck, K.wingtip, 0.35) : mix(c, K.wingtip, 0.55), W(t), { cut: [0, 0.6] }); }
  });
  return M.geo();
}

/** One material for all of them: streaks along the feathers, and wings that the sun shines through. */
const plumage = () => once('flamingoskin', () => patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.72 }), {
  key: 'flamingo', uniforms: { uNoise: shared.uNoise, uSun: shared.uSun }, vertHead: 'attribute float plume; varying float vPlume; varying vec3 vAt;', vert: { begin_vertex: 'vPlume = plume; vAt = position;' },
  fragHead: 'varying float vPlume; varying vec3 vAt; uniform sampler2D uNoise; uniform vec3 uSun;',
  frag: { color_fragment: `if (vPlume > .25) {
      float n = texture2D(uNoise, vec2((vAt.x + vAt.y)*2.6, vAt.z*.8)).g; vec3 pale = sqrt(max(diffuseColor.rgb, 0.))*vec3(1., .90, .86);
      if (vPlume < .75) { float a = atan(vAt.x, vAt.z - .195), big = texture2D(uNoise, vec2(a*.35 + .2, vAt.y*1.7)).r, fine = texture2D(uNoise, vec2(a*1.6, vAt.y*2.6)).g, tuft = texture2D(uNoise, vec2(a*.9 + big, vAt.y*7.)).r; // down: short strands, here and there a paler tuft
        diffuseColor.rgb = mix(diffuseColor.rgb, pale, clamp(smoothstep(.42,.72,big)*.22 + (fine - .5)*.30 + smoothstep(.5,.7,tuft)*.12, 0., 1.))*(.74 + .30*fine + .18*tuft); }
      else if (vPlume < 1.3 || vPlume > 2.7) {
        // Rows of small feathers that lie over each other like tiles, every one a little lighter at its edge
        vec2 q = vPlume > 2.7 ? vec2(vAt.x*34., vAt.z*30.) : vec2(atan(vAt.x, vAt.y - .70)*11., vAt.z*22.); q += (texture2D(uNoise, q*.06).rg - .5)*1.7; float row = floor(q.y); q.x += .5*mod(row, 2.); vec2 c = vec2(fract(q.x) - .5, q.y - row);
        float t = c.y - c.x*c.x*1.6, far = smoothstep(.55, .18, fwidth(q.y)), one = fract(sin(dot(vec2(floor(q.x), row), vec2(12.99, 78.23)))*4375.85); if (t < 0.) { t += 1.; one = fract(one*7.3); }
        diffuseColor.rgb = mix(diffuseColor.rgb, pale, (smoothstep(.40, .06, t)*.24 + (one - .4)*.26)*far + (n - .45)*.60); diffuseColor.rgb *= 1. - .15*smoothstep(.72, 1., t)*far; }
      else { float u = (vPlume - 2.)/.4; diffuseColor.rgb = mix(diffuseColor.rgb, pale, .05 + .10*smoothstep(.5, 1., abs(u)) + .12*smoothstep(.10, .03, abs(u))); diffuseColor.rgb *= .82 + .30*smoothstep(-1., -.3, u) - .10*n; }
      diffuseColor.rgb = max(diffuseColor.rgb, vec3(.002)); }`, lights_fragment_end: translucency(0.7) },
}));

// ---- Poses ----
/** The neck as nine short pieces and the head, each by its angle from upright, forward is positive; the head by how far the bill points down. Then the lean of the body. */
const SHAPES = {
  stand: [1.72, 1.12, 0.36, -0.22, -0.46, -0.34, -0.04, 0.28, 0.66, 0.30, -0.10],
  walk: [1.45, 0.86, 0.30, -0.06, -0.22, -0.16, 0.02, 0.22, 0.55, 0.26, -0.08],
  alert: [0.98, 0.30, 0.06, 0.00, -0.03, -0.02, 0.00, 0.06, 0.34, 0.16, -0.20],
  run: [1.30, 0.98, 0.78, 0.70, 0.70, 0.74, 0.80, 0.90, 1.05, 0.30, 0.02],
  fly: [1.66, 1.64, 1.61, 1.58, 1.56, 1.55, 1.55, 1.56, 1.58, 0.20, 0.03],
  rest: [1.36, 0.60, -0.36, -1.22, -1.86, -2.02, -1.90, -1.70, -1.56, 3.14, -0.04],
  peer: [1.50, 1.10, 0.85, 1.00, 1.45, 1.95, 2.25, 2.30, 2.10, 1.15, 0.00], greet: [1.30, 0.72, 0.34, 0.30, 0.62, 1.12, 1.62, 1.92, 1.90, 1.22, 0.00],
  // Feeding, in deep water and in hardly any: the head hangs upside down, and the bill points back to the feet
  deep: [1.40, 1.45, 1.60, 1.92, 2.40, 2.90, 3.30, 3.50, 3.45, 3.25, 0.04], low: [2.34, 2.62, 2.82, 2.96, 3.05, 3.12, 3.20, 3.30, 3.32, 3.15, 0.34],
}, ALL = 11, feed = new Array(ALL), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), BACK = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.42, Math.PI, 0.1, 'YXZ'));
/** How high the head hangs with this neck, when the body stands upright. */
const headAt = (a) => { const p = a[10], y0 = BASE[1] - PIVOT[1], z0 = BASE[2] - PIVOT[2]; let y = PIVOT[1] + y0 * Math.cos(p) - z0 * Math.sin(p); for (let i = 0; i < NECK; i++) y += Math.cos(a[i]) * BIT; return y; };

export function makeFlamingo(kind = 'red', size = 1) {
  const group = new THREE.Group(), b = {}, list = [], mat = plumage(); for (const [name, up, at] of BONES) { const q = new THREE.Bone(), o = up ? BONES.find((k) => k[0] === up)[2] : [0, 0, 0]; q.name = name; q.position.set(at[0] - o[0], at[1] - o[1], at[2] - o[2]); (up ? b[up] : group).add(q); b[name] = q; list.push(q); }
  group.updateMatrixWorld(true); const skeleton = new THREE.Skeleton(list), I = new THREE.Matrix4(), skin = (far) => { const m = new THREE.SkinnedMesh(once('flamingo' + kind + far, () => mold(kind, far)), mat); m.bind(skeleton, I); m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.75, 0), 1.35); m.castShadow = !far; m.receiveShadow = !far; group.add(m); return m; }, near = skin(false), away = skin(true); away.visible = false; group.scale.setScalar(size);
  for (const k of ['n0', 'n5', 'n6', 'n7', 'n8', 'head', 'arml', 'armr', 'forel', 'forer', 'handl', 'handr']) b[k].rotation.order = 'YXZ';
  const now = [...SHAPES.stand]; let step = Math.random(), beat = Math.random() * TAU, open = 0, look = 0, fly = 0, rest = 0, tilt = 0, sweep = 0, sw = Math.random() * 9, stride = 0, lift = 0, side = Math.random() < 0.5 ? 'l' : 'r', amp = 0, tuck = 0, drop = 0, breath = Math.random() * 9, shift = 0, hit = null; const down = { l: true, r: true };
  const leg = (k, s, dt, S, bodyY, lean) => {
    const p = (step + (k === 'l' ? 0 : 0.5)) % 1, st = S.run ? 0.36 : 0.62, half = stride / 2; let z, y, droop = 0; if (p < st) { z = lerp(half, -half, p / st); y = FOOT; } else { const q = (p - st) / (1 - st), e = q * q * (3 - 2 * q); z = lerp(-half, half, e); y = FOOT + Math.sin(q * Math.PI) * lift; droop = Math.sin(Math.min(1, q * 1.15) * Math.PI) * clamp(lift * 8); }
    const on = p < st; if (on && !down[k] && stride > 0.08) hit = k; down[k] = on; const up = k === side ? rest : 0; z = lerp(z, 0.05, up); y = lerp(y, 0.545, up); droop = lerp(droop, 1.5, up); z += HIP[2];
    // Two bones from the hip to the foot. The ankle always points back
    const hy = bodyY + (HIP[1] - PIVOT[1]) * Math.cos(lean) - (HIP[2] - PIVOT[2]) * Math.sin(lean), hz = PIVOT[2] + (HIP[2] - PIVOT[2]) * Math.cos(lean) + (HIP[1] - PIVOT[1]) * Math.sin(lean), dy = hy - y, dz = z - hz, D = clamp(Math.hypot(dy, dz), 0.10, L1 + L2 - 0.0015), g = Math.atan2(dz, dy), a = Math.acos(clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1)), c = Math.acos(clamp((L2 * L2 + D * D - L1 * L1) / (2 * L2 * D), -1, 1)), hip = a - g, low = -(g + c);
    b['leg' + k].rotation.x = lerp(hip - lean, 1.40 - lean, fly); b['shin' + k].rotation.x = lerp(low - hip, 0.03, fly); b['foot' + k].rotation.x = lerp(-low + droop, 1.25, fly);
  };
  return { group, bones: b, size, kind, near, away, get open() { return open; }, get look() { return look; }, /** Which foot has just come down, if one has. */ get hit() { return hit; },
    /** From this far away the simple mesh will do, and from very far none at all. */
    detail(d) { const f = d > (away.visible ? 38 : 42); near.visible = !f; away.visible = f; group.visible = d < 268; group.scale.setScalar((1 + 0.45 * smooth(70, 220, d)) * smooth(270, 246, d) + 0.001); },
    /**
     * s: { shape: name of a pose or 'feed', quick: how fast the neck moves, water: how deep it stands, v: speed, turn: how fast it turns, run, sweep: head goes from side to side, look: head turn, rest: on one leg,
     *      open: wings 0..1, beat: 0..1 how strongly they beat, raise: how high they are held, fly: legs back, tilt: leans back (below zero) or forward }
     */
    pose(dt, s) {
      let T = SHAPES[s.shape]; if (!T) { const w = (s.water || 0) / size - 0.02; let m = 0.5, d = 0.25; const f = (k) => { for (let i = 0; i < ALL; i++) feed[i] = lerp(SHAPES.deep[i], SHAPES.low[i], k); return headAt(feed); }; for (let i = 0; i < 7; i++, d /= 2) m += f(m) > w ? d : -d; f(m); T = feed; } else if (s.high) { for (let i = 0; i < ALL; i++) feed[i] = lerp(T[i], SHAPES.greet[i], s.high); T = feed; }
      const q = s.quick || 3.2; for (let i = 0; i < ALL; i++) now[i] = damp(now[i], T[i], i === 10 ? q * 0.7 : q * (0.75 + 0.05 * i), dt);
      breath += dt; open = damp(open, s.open || 0, s.open ? 5.5 : 4, dt); if (open < 0.004 && !s.open) open = 0; look = damp(look, s.look || 0, s.snap || 4, dt); fly = damp(fly, s.fly || 0, 3.2, dt); rest = damp(rest, s.rest || 0, 2.4, dt); tilt = damp(tilt, s.tilt || 0, 3.5, dt); tuck = damp(tuck, s.shape === 'rest' ? 1 : 0, 2.6, dt); amp = damp(amp, s.beat || 0, 4, dt); if (rest < 0.01 && !s.rest && Math.random() < dt * 0.05) side = side === 'l' ? 'r' : 'l';
      // Steps as long as the speed asks for. The feet stay where they are put down
      const v = Math.max(s.v || 0, Math.abs(s.turn || 0) * 0.12) / size, st = s.run ? 0.36 : 0.62, long = s.run ? lerp(0.30, 0.52, clamp(v / 5)) : v < 0.02 ? 0 : clamp(0.20 + v * 0.38, 0.2, 0.66); stride = damp(stride, long, 5, dt); lift = damp(lift, v < 0.02 ? 0 : s.run ? 0.16 : 0.07 + 0.09 * clamp(v), 5, dt); if (v > 0.02) step = (step + (v * dt * st) / Math.max(0.12, long)) % 1; hit = null;
      beat = (beat + dt * TAU * (s.rate || 3.1)) % TAU; const wave = Math.sin(beat), nod = stride > 0.1 && !s.run ? Math.sin(step * TAU * 2) * 0.05 * clamp(v * 2) * (1 - fly) : 0; sw += dt * (s.sweep ? 2.1 : 0); sweep = damp(sweep, s.sweep ? 1 : 0, 3, dt); shift = damp(shift, s.rest ? (side === 'l' ? -1 : 1) : 0, 2.4, dt);
      const lean = now[10] + tilt, bounce = s.run ? Math.abs(Math.sin(step * TAU)) * 0.03 : -0.012 * Math.cos(step * TAU * 2) * clamp(v), bodyY = PIVOT[1] - 0.010 - stride * stride * 0.17 * (1 - fly) + bounce - wave * 0.035 * amp * open + Math.sin(breath * 1.4) * 0.0012 + drop; b.body.position.set(shift * 0.034, bodyY, PIVOT[2]); b.body.rotation.set(lean, 0, shift * 0.03 + Math.sin(step * TAU) * 0.025 * clamp(v * 2) * (1 - fly));
      let up = lean; for (let i = 0; i < NECK; i++) { const a = now[i] + (i === 1 ? nod * 2 : i === 5 ? -nod * 2 : 0) + (i > 0 && i < 8 ? wave * 0.02 * amp * fly : 0); b['n' + i].rotation.x = a - up; up = a; } b.head.rotation.x = now[9] - up; b.head.rotation.z = 0;
      const far = look * (1 - tuck); b.n0.rotation.y = Math.sin(sw) * 0.34 * sweep + tuck * 0.22 * shift; b.n5.rotation.y = far * 0.12; b.n6.rotation.y = far * 0.2 + tuck * 0.7; b.n7.rotation.y = far * 0.22 + tuck * 0.8; b.n8.rotation.y = far * 0.22 + tuck * 0.8; b.head.rotation.y = far * 0.24 + Math.sin(sw + 0.5) * 0.25 * sweep; if (s.cock) b.head.rotation.z = s.cock;
      // Asleep, the head lies on the back, the right way up and turned to the tail
      if (tuck > 0.01) { Q1.identity(); for (let i = 0; i < NECK; i++) Q1.multiply(b['n' + i].quaternion); Q2.copy(Q1).invert().multiply(BACK); b.head.quaternion.slerp(Q2, smooth(0.1, 0.9, tuck)); }
      for (const [k, e] of [['l', 1], ['r', -1]]) {
        leg(k, e, dt, s, bodyY, lean); const o = smooth(0, 1, open), A = 0.60 * amp, lag = Math.sin(beat - 0.75), hand = Math.sin(beat - 1.35), arm = b['arm' + k], fore = b['fore' + k], tip = b['hand' + k], fold = b['fold' + k], raise = s.raise ?? 0.06;
        arm.scale.setScalar(o < 0.01 ? 0.0001 : lerp(0.30, 1, o)); arm.rotation.set(-0.10 * Math.cos(beat) * amp + tilt * 0.3, e * (1 - o) * 1.45, e * (o * (raise + wave * A * 1.05))); fore.rotation.set(0, e * (1 - o) * -1.9, e * (o * (lag * A * 0.55 - 0.10 * (1 - amp) - raise * 0.35))); tip.rotation.set(0, e * (1 - o) * 1.9, e * o * (hand * A * 0.75 - 0.10 * (1 - amp)));
        fold.scale.set(lerp(1, 0.55, o), lerp(1, 0.72, o), lerp(1, 0.9, o)); fold.visible = true;
      }
    } };
}
