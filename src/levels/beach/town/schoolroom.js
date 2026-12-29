import * as THREE from 'three';
import { lerp, noise2, rng, TAU } from '../../../core/util.js';
import { boxGeo } from './parts.js';
import { cbox, cyl, plate, spot, sweep, turn } from './whiterooms.js';

// The furniture of the school as it is in photographs of the room: chairs with a small table fixed to them, church benches, whatever is stored under a blue tarp, a table full of toy bricks, and the work with sea glass that somebody has left lying on a piece of cardboard.
// Every piece takes S (see inside.js), a place, a turn, and the height of the floor. Its front looks to +z.

const V = THREE.Vector3, HALF = Math.PI / 2;

/** What only these pieces are made of. */
export const schoolPaints = ({ varnishIn: v, paintIn: p, clothIn: f, woodIn: w }, metal) => ({
  laminate: v(0xc79a62, 0.2), edge: v(0x6a4527, 0.4), shell: p(0x2e3437, 0.42), chrome: metal(0xc9cbcb), pew: v(0xa5642f, 0.35), red: f(0xa01f33, 0), tarp: p(0x1f3f9e, 0.42), cream: w(0xefe7d0, 0.12), feet: v(0x7a4a2c, 0.5), yellow: f(0xdba52c, 0), green: p(0x639c2c, 0.42), kid: [0x2b6fcf, 0xc9242b, 0xc9242b].map((h) => p(h, 0.4)), pink: p(0xe8479a, 0.42), card: p(0xbd9f7d, 0.97), fold: p(0x927757, 0.97), mat: f(0x0c8a6c, 0), under: f(0x2b86c4, 0), tan: p(0xb8a27e, 0.5), tub: p(0xdfe6e8, 0.3), blue: p(0x2f7fc0, 0.45),
  brick: [0xc8282a, 0x2a62b8, 0xe8b620, 0x3a9446, 0xeeeeea, 0x2b2b2d].map((h) => p(h, 0.35)), glass: [0x1f5a36, 0x2f7f4a, 0x4b9a5e, 0x16402c, 0xdfe9e2].map((h) => p(h, 0.5)),
});

/** A sheet of plastic bent along a curve of [z, y, half its width], with its sides turned up by `lip`. */
function dish(pts, lip, n = 14, m = 8) {
  const c = new THREE.CatmullRomCurve3(pts.map(([z, y, w]) => new V(w, y, z))), P = [], ix = [], o = new V(), t = new V(); for (let i = 0; i <= n; i++) { c.getPoint(i / n, o); c.getTangent(i / n, t); const l = Math.hypot(t.y, t.z) || 1, ny = -t.z / l, nz = t.y / l; for (let j = 0; j <= m; j++) { const u = (j / m) * 2 - 1, b = lip * u * u; P.push(u * o.x, o.y + ny * b, o.z + nz * b); if (i < n && j < m) { const k = i * (m + 1) + j; ix.push(k, k + 1, k + m + 1, k + 1, k + m + 2, k + m + 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** The outline of the small table: straight in front, one corner behind drawn out for the elbow. */
const TOP = (w, d) => { const x = w / 2, z = d / 2, p = [], arc = (cx, cz, r, a) => { for (let i = 0; i <= 5; i++) { const t = a + (i / 5) * HALF; p.push([cx + Math.cos(t) * r, cz + Math.sin(t) * r]); } }; arc(x - 0.07, z - 0.07, 0.07, 0); arc(-x + 0.07, z - 0.07, 0.07, HALF); arc(-x + 0.1, -z + 0.13, 0.1, Math.PI); p.push([0.02, -z + 0.03]); arc(x - 0.07, -z + 0.07, 0.07, -HALF); return p; };
/** A chair with a table: the middle of the table is at x, z, and the chair is behind it. `books`: how many lie in the basket under the seat. */
export function chairDesk(S, x, z, ry, y, { top: t, w, d }, books = 0, R = Math.random) {
  const s = spot(S, x, z, ry, y), { c } = S, o = -0.47, flat = (h) => plate(TOP(w, d), h, 0.002).rotateX(HALF); s.wood(c.laminate, flat(0.016), 0, t - 0.008, 0); s.wood(c.edge, flat(0.012), 0, t - 0.0215, 0);
  s.soft(c.shell, dish([[o + 0.22, 0.385, 0.185], [o + 0.195, 0.412, 0.205], [o + 0.08, 0.414, 0.212], [o - 0.07, 0.402, 0.212], [o - 0.165, 0.422, 0.208], [o - 0.2, 0.5, 0.2], [o - 0.222, 0.63, 0.196], [o - 0.25, 0.75, 0.182], [o - 0.262, 0.8, 0.15]], 0.03));
  const tube = (p, r = 0.0125) => s.raw(c.chrome, sweep(p, () => [r, r], { n: p.length * 3, m: 7, up: [0.02, 0.1, 1] })); for (const e of [-1, 1]) { tube([[e * 0.225, 0.008, o + 0.27], [e * 0.2, 0.2, o + 0.2], [e * 0.165, 0.385, o + 0.12]]); tube([[e * 0.225, 0.008, o - 0.3], [e * 0.2, 0.2, o - 0.2], [e * 0.165, 0.385, o - 0.1]]); tube([[e * 0.165, 0.387, o + 0.13], [e * 0.165, 0.39, o - 0.11]]); for (const q of [0.27, -0.3]) s.raw(c.rubber, cyl(0.017, 0.024, 8), e * 0.225, 0.012, o + q); }
  tube([[0.2, 0.39, o + 0.02], [0.25, 0.43, o + 0.12], [0.262, 0.53, o + 0.2], [0.25, t - 0.04, o + 0.3], [0.17, t - 0.032, o + 0.44], [-0.1, t - 0.032, o + 0.5]], 0.0135);
  { const h = 0.17, a = 0.17, wire = (p, q) => s.bar(c.chrome, p, q, 0.005); for (const v of [0, 0.075]) { for (const e of [-1, 1]) { wire([e * a, h + v, o - 0.17], [e * a, h + v, o + 0.17]); } wire([-a, h + v, o - 0.17], [a, h + v, o - 0.17]); } for (let i = 0; i < 6; i++) wire([-a + (i * a) / 2.5, h, o - 0.17], [-a + (i * a) / 2.5, h, o + 0.17]); for (const e of [-1, 1]) for (const q of [-0.17, 0.12]) wire([e * a, h, o + q], [e * a, 0.39, o + q]); }
  for (let i = 0, v = 0.175; i < books; i++) { const h = 0.008 + 0.014 * R(); s.soft(i % 3 === 1 ? c.page : c.books[(R() * c.books.length) | 0], cbox(0.2 + R() * 0.04, h, 0.27, 0.002), (R() - 0.5) * 0.05, v + h / 2, o + (R() - 0.5) * 0.04, 0, (R() - 0.5) * 0.2); v += h + 0.001; }
  s.solid(w, d, 0, 0, t, t - 0.05, 'thin'); s.solid(0.4, 0.38, 0, o, 0.42, 0.37, 'thin'); s.solid(0.4, 0.06, 0, o - 0.22, 0.8, 0.42, 'thin'); s.dot(0, o, 0.75, 0.85); s.dot(0, 0, w + 0.1, d + 0.1); return s;
}

/** A bench from a church, l long, in red cloth between two sawn ends. */
export function pew(S, x, z, ry, y, l) {
  const s = spot(S, x, z, ry, y), { c } = S, end = [[0.27, 0], [0.27, 0.05], [0.25, 0.09], [0.26, 0.3], [0.3, 0.42], [0.31, 0.56], [0.28, 0.62], [0.2, 0.635], [0.1, 0.62], [0.0, 0.625], [-0.07, 0.68], [-0.1, 0.8], [-0.11, 0.92], [-0.16, 0.985], [-0.24, 0.99], [-0.29, 0.94], [-0.29, 0.8], [-0.27, 0.4], [-0.27, 0]];
  for (const e of [-1, 1]) s.wood(c.pew, plate(end, 0.052, 0.006).rotateY(-HALF), (e * (l - 0.05)) / 2, 0, 0); const w = l - 0.1; s.wood(c.pew, cbox(w, 0.03, 0.44, 0.004), 0, 0.335, 0.04); s.soft(c.red, cbox(w, 0.085, 0.45, 0.03), 0, 0.39, 0.05); s.soft(c.red, cbox(w, 0.44, 0.06, 0.02), 0, 0.665, -0.185, -0.12); s.wood(c.pew, cbox(w, 0.6, 0.02, 0.004), 0, 0.62, -0.235, -0.12); s.wood(c.pew, cbox(w, 0.055, 0.085, 0.012), 0, 0.915, -0.225, -0.12); s.wood(c.pew, cbox(w, 0.09, 0.02, 0.004), 0, 0.28, 0.24);
  s.solid(l, 0.5, 0, 0.03, 0.432); s.solid(l, 0.1, 0, -0.23, 0.94, 0.43); for (const e of [-1, 1]) s.solid(0.06, 0.4, e * (l / 2 - 0.03), 0.08, 0.62, 0.43, 'thin'); s.dot(0, 0, l + 0.35, 0.95); return s;
}

/** A blue tarp over boxes and chairs: `heap` is a list of [x, z, half width, half depth, height] under it. It hangs from them and lies on the floor around them. */
export function tarp(S, x, z, ry, y, w, d, heap, seed) {
  const s = spot(S, x, z, ry, y), nx = 66, nz = 80, P = [], ix = [], up = (a, b) => { let h = 0; for (const [cx, cz, hx, hz, t] of heap) { const u = Math.max(0, Math.abs(a - cx) - hx), v = Math.max(0, Math.abs(b - cz) - hz), r = Math.hypot(u, v), k = t - r * (1.6 + 5 * r); if (k > h) h = k; } return h; };
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const u = i / nx - 0.5, v = j / nz - 0.5, a = u * w * (1 + 0.1 * (noise2(v * 5 + seed, u > 0 ? 3 : 8) - 0.5)), b = v * d * (1 + 0.12 * (noise2(u * 5 + seed, v > 0 ? 5 : 11) - 0.5)); let h = 0; for (const [p, q] of [[0, 0], [0.03, 0], [-0.03, 0], [0, 0.03], [0, -0.03]]) h += up(a + p, b + q) / 5;
    const sx = up(a + 0.04, b) - up(a - 0.04, b), sz = up(a, b + 0.04) - up(a, b - 0.04), l = Math.hypot(sx, sz), side = Math.min(1, l * 7), along = l > 1e-4 ? (a * sz - b * sx) / l : 0, ridge = (k, o) => 1 - Math.abs(noise2(a * k + seed + o, b * k * 0.8 + o) * 2 - 1), pleat = (Math.abs(((along * 5.2 + noise2(a * 1.7 + seed, b * 1.7) * 2.6) % 1 + 1) % 1 - 0.5) * 2 - 0.5) * 0.085 * side * Math.min(1, h * 4), crease = (ridge(2.6, 3) ** 5 * 0.045 + ridge(5.5, 9) ** 6 * 0.022) * (h > 0.05 ? 1 : 0.45);
    /* folds hang down the sides, and on top it lies in sharp creases */ P.push(a - (l > 1e-4 ? (sx / l) * pleat : 0), Math.max(0.01 + crease * 0.5, h + crease - 0.02), b - (l > 1e-4 ? (sz / l) * pleat : 0)); if (i < nx && j < nz) { const k = j * (nx + 1) + i; ix.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); s.soft(S.c.tarp, g); for (const [cx, cz, hx, hz, t] of heap) s.solid(hx * 2 + 0.08, hz * 2 + 0.08, cx, cz, t - 0.01); s.dot(0, 0, w + 0.25, d + 0.25); return s;
}

/** An armchair of white wood with a high back, brown arms and a yellow cushion. */
export function armchair(S, x, z, ry, y) {
  const s = spot(S, x, z, ry, y), { c } = S, w = 0.56; for (const e of [-1, 1]) { const u = e * (w / 2 - 0.022); s.wood(c.cream, cbox(0.045, 0.6, 0.045, 0.005), u, 0.33, 0.25); s.bar(c.cream, [u, 0.06, -0.24], [u, 0.45, -0.24], 0.045); s.bar(c.cream, [u, 0.44, -0.24], [u, 1.1, -0.33], 0.045); s.wood(c.feet, cbox(0.05, 0.06, 0.05, 0.005), u, 0.03, 0.25); s.wood(c.feet, cbox(0.05, 0.06, 0.05, 0.005), u, 0.03, -0.24); s.wood(c.feet, cbox(0.062, 0.028, 0.56, 0.009), u, 0.642, 0.0); s.wood(c.cream, cbox(0.02, 0.08, 0.46, 0.004), u, 0.36, 0); s.solid(0.06, 0.52, u, 0, 0.655, 0.4, 'thin'); }
  s.wood(c.cream, cbox(w - 0.05, 0.1, 0.022, 0.004), 0, 0.35, 0.25); s.wood(c.cream, cbox(w - 0.05, 0.1, 0.022, 0.004), 0, 0.35, -0.24); s.wood(c.cream, cbox(w - 0.05, 0.02, 0.5, 0.004), 0, 0.395, 0); s.wood(c.cream, cbox(w - 0.06, 0.6, 0.02, 0.004), 0, 0.79, -0.288, -0.135); s.wood(c.feet, plate([[-0.3, 0], [0.3, 0], [0.31, 0.05], [0.24, 0.075], [0.1, 0.085], [0, 0.12], [-0.1, 0.085], [-0.24, 0.075], [-0.31, 0.05]], 0.05, 0.006), 0, 1.09, -0.332, -0.135); s.soft(c.yellow, cbox(w - 0.08, 0.075, 0.45, 0.028), 0, 0.443, 0.01); s.solid(w, 0.52, 0, 0, 0.475); s.solid(w, 0.09, 0, -0.29, 1.16, 0.47); s.dot(0, 0, w + 0.3, 0.9); return s;
}
/** A chair of green plastic with slats across its back. */
export function slatted(S, x, z, ry, y) {
  const s = spot(S, x, z, ry, y), { c } = S, m = c.green; for (const e of [-1, 1]) { s.bar(m, [e * 0.2, 0, 0.21], [e * 0.185, 0.43, 0.17], 0.036, 0.03); s.raw(m, sweep([[e * 0.205, 0, -0.25], [e * 0.19, 0.42, -0.18], [e * 0.19, 0.62, -0.2], [e * 0.175, 0.83, -0.25]], () => [0.016, 0.018], { n: 12, m: 8, up: [1, 0, 0.1] })); s.bar(m, [e * 0.187, 0.425, 0.18], [e * 0.187, 0.425, -0.18], 0.03); } for (let i = 0; i < 6; i++) s.raw(m, cbox(0.37, 0.018, 0.05, 0.006), 0, 0.44 - 0.012 * Math.sin((i / 5) * Math.PI), 0.165 - i * 0.066); for (let i = 0; i < 5; i++) { const v = 0.55 + i * 0.062, o = -0.196 - i * 0.012; s.raw(m, sweep([[-0.185, v, o], [0, v + 0.004, o - 0.035], [0.185, v, o]], () => [0.006, 0.019], { n: 8, m: 6 })); } s.solid(0.42, 0.4, 0, 0, 0.452, 0.39); s.solid(0.42, 0.06, 0, -0.23, 0.84, 0.45, 'thin'); s.dot(0, 0, 0.7, 0.72); return s;
}
/** A white chair of bent wood, for the side of a table. */
export function bentwood(S, x, z, ry, y) {
  const s = spot(S, x, z, ry, y), m = S.c.cream, r = () => [0.013, 0.013]; s.raw(m, sweep([[-0.19, 0, -0.2], [-0.185, 0.44, -0.17], [-0.17, 0.85, -0.23], [-0.09, 0.96, -0.25], [0.09, 0.96, -0.25], [0.17, 0.85, -0.23], [0.185, 0.44, -0.17], [0.19, 0, -0.2]], r, { n: 34, m: 7, up: [0.1, 0.05, 1] })); for (const e of [-1, 1]) s.bar(m, [e * 0.19, 0, 0.19], [e * 0.17, 0.44, 0.16], 0.028); for (const u of [-0.09, 0, 0.09]) s.bar(m, [u, 0.45, -0.17], [u, 0.95, -0.248], 0.02, 0.012); s.wood(m, cbox(0.4, 0.028, 0.39, 0.01), 0, 0.452, 0); s.solid(0.4, 0.39, 0, 0, 0.466, 0.42); s.solid(0.36, 0.05, 0, -0.22, 0.97, 0.47, 'thin'); s.dot(0, 0, 0.65, 0.68); return s;
}
/** Small garden chairs of plastic, one in the other. */
export function stack(S, x, z, ry, y) {
  const s = spot(S, x, z, ry, y), { c } = S; c.kid.forEach((m, i) => { const o = i * 0.075, q = i * 0.004; for (const e of [-1, 1]) { s.raw(m, cbox(0.035, 0.36, 0.05, 0.008), e * 0.19, 0.18 + o, 0.17 + q); s.raw(m, cbox(0.035, 0.3, 0.05, 0.008), e * 0.18, 0.15 + o, -0.14 + q); s.raw(m, cbox(0.075, 0.018, 0.4, 0.007), e * 0.2, 0.37 + o, 0.02 + q); } for (let j = 0; j < 5; j++) s.raw(m, cbox(0.32, 0.014, 0.058, 0.005), 0, 0.235 + o - j * 0.012, 0.15 - j * 0.066 + q, 0.17); for (let j = -2; j <= 2; j++) s.raw(m, cbox(0.06, 0.42 - Math.abs(j) * 0.035, 0.014, 0.006), j * 0.069, 0.42 + o - Math.abs(j) * 0.016, -0.185 + q, -0.28, 0, -j * 0.05); s.raw(m, cbox(0.32, 0.04, 0.016, 0.005), 0, 0.36 + o, -0.18 + q, -0.28); });
  s.solid(0.4, 0.4, 0, 0, 0.39); s.solid(0.4, 0.09, 0, -0.22, 0.76, 0.39); s.dot(0, 0, 0.72, 0.75); return s;
}

/** The table with the toy bricks: a pink basket, a blue box, the hand bell. */
export function bricks(S, x, z, ry, y, R) {
  const s = spot(S, x, z, ry, y), { c } = S, w = 0.95, d = 0.62, h = 0.72; s.wood(c.cream, cbox(w, 0.03, d, 0.008), 0, h - 0.015, 0); for (const e of [-1, 1]) s.wood(c.cream, cbox(w - 0.12, 0.08, 0.02, 0.004), 0, h - 0.07, e * (d / 2 - 0.05)); for (const a of [-1, 1]) for (const b of [-1, 1]) s.wood(c.cream, cbox(0.042, h - 0.03, 0.042, 0.004), a * (w / 2 - 0.05), (h - 0.03) / 2, b * (d / 2 - 0.05)); s.solid(w, d, 0, 0, h, h - 0.07); s.dot(0, 0, w + 0.35, d + 0.4);
  for (const e of [-1, 1]) { s.raw(c.pink, cbox(0.2, 0.1, 0.006, 0.002), -0.3, h + 0.05, 0.06 + e * 0.07, e * -0.12); s.raw(c.pink, cbox(0.006, 0.1, 0.14, 0.002), -0.3 + e * 0.1, h + 0.05, 0.06, 0, 0, e * 0.12); } s.raw(c.pink, cbox(0.2, 0.006, 0.14, 0.002), -0.3, h + 0.005, 0.06); s.raw(c.blue, cbox(0.24, 0.07, 0.17, 0.004), 0.32, h + 0.036, -0.16, 0, 0.1);
  s.raw(c.black, turn([[0, 0.06], [0.011, 0.06], [0.016, 0.1], [0.012, 0.15], [0.017, 0.18], [0.008, 0.205], [0, 0.208]], 12), 0.13, h, -0.2); s.raw(c.brass, turn([[0.044, 0], [0.046, 0.006], [0.034, 0.024], [0.029, 0.05], [0.014, 0.062], [0, 0.064]], 18), 0.13, h, -0.2);
  for (let i = 0; i < 74; i++) { const l = [0.016, 0.032, 0.032, 0.064][(R() * 4) | 0], a = R() < 0.35 ? (R() < 0.5 ? 0.0096 : 0.019) : 0.0096, tier = i < 60 ? 0 : 1, u = -0.14 + R() * (tier ? 0.3 : 0.52), v = tier ? (R() - 0.5) * 0.2 : -0.24 + R() * 0.48; if (u > 0.05 && u < 0.2 && v < -0.12) continue; if (u > 0.18 && v < -0.05) continue; s.raw(c.brick[(R() * 6) | 0], boxGeo(l, a, 0.016 * (R() < 0.6 ? 2 : 1)), u, h + a / 2 + tier * 0.012, v, 0, R() * TAU); }
  { let u = -0.02; for (const [k, n] of [[0, 5], [3, 3], [1, 6]]) { for (let i = 0; i < n; i++) s.raw(c.brick[(k + i) % 5], boxGeo(0.032, 0.0096, 0.032), u, h + 0.005 + i * 0.0098, 0.2 - k * 0.03, 0, 0.3 * k); u += 0.07; } } return s;
}

/** One frosted piece of sea glass, r big. */
export const shard = (R, r) => { const g = new THREE.IcosahedronGeometry(r, 0), P = g.attributes.position, m = new Map(); for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map((q) => Math.round(q * 1e4)).join(), f = m.get(k) ?? m.set(k, 0.75 + R() * 0.5).get(k); P.setXYZ(i, P.getX(i) * f * 1.25, P.getY(i) * f * 0.45, P.getZ(i) * f); } g.computeVertexNormals(); return g; };
/** A small picture frame with pieces of glass stuck around it, `done` of them so far. It leans back a little. */
export function frame(S, s, x, y, z, ry, done, R, art = null) {
  const w = 0.13, h = 0.17, a = 0.18, cs = Math.cos(ry), sn = Math.sin(ry), at = (g, u, v, o) => { g.rotateX(-a); g.rotateY(ry); const b = o * Math.cos(a) + v * Math.sin(a) * -1; g.translate(x + u * cs + b * sn, y + v * Math.cos(a) + o * Math.sin(a), z - u * sn + b * cs); return g; }, c = S.c; s.raw(c.tub, at(cbox(w, h, 0.006, 0.002), 0, h / 2, 0)); s.raw(c.page, at(boxGeo(w - 0.03, h - 0.03, 0.001), 0, h / 2, 0.0037)); if (art) S.prints.push(at(art(w - 0.034), 0, h / 2, 0.0046).applyMatrix4(s.M)); s.raw(c.tub, at(cbox(w, 0.004, 0.07, 0.001), 0, 0.002, -0.035));
  const n = 26, l = 2 * (w + h); for (let i = 0; i < n; i++) { if (i / n > done) break; let q = (i / n) * l, u, v; if (q < h) { u = -w / 2; v = q; } else if ((q -= h) < w) { u = -w / 2 + q; v = h; } else if ((q -= w) < h) { u = w / 2; v = h - q; } else { u = w / 2 - (q - h); v = 0.004; } const k = R(); s.raw(c.glass[k < 0.4 ? 4 : (k * 4) | 0], at(shard(R, 0.0105).rotateX(HALF).rotateZ(R() * TAU), u * 0.93, 0.006 + v * 0.95, 0.007)); }
}
/** The floor where they work: cardboard, a mat to lie on, a tub, and a heap of green glass. x, z is the middle of the heap. The frame they are working on is in ../schooltoys.js, because it can be finished. */
export function glassWork(S, x, z, ry, y, R) {
  const s = spot(S, x, z, ry, y), { c } = S, lay = (p, u, h, v, r) => s.soft(c.card, plate(p, 0.006, 0).rotateX(-HALF), u, h, v, 0, r); lay([[-0.62, -0.5], [0.5, -0.46], [0.64, 0.42], [0.1, 0.5], [-0.58, 0.46]], 0.05, 0.004, 0.02, 0); lay([[-0.42, -0.3], [0.4, -0.34], [0.44, 0.26], [-0.36, 0.32]], 0.98, 0.0075, -0.16, 0.2); lay([[-0.36, -0.28], [0.34, -0.2], [0.3, 0.27], [-0.4, 0.24]], -0.86, 0.004, -0.62, -0.35); s.raw(c.fold, boxGeo(0.006, 0.0008, 0.9), 0.42, 0.0076, 0.02, 0, 0.08); s.raw(c.fold, boxGeo(1.1, 0.0008, 0.005), 0.0, 0.0076, 0.36, 0, 0.02);
  for (const [u, v, t] of [[-0.12, -0.62, 0.03], [-0.192, -1.216, -0.02]]) { s.soft(c.mat, cbox(0.62, 0.045, 0.594, 0.016), u, 0.042, v, t, 0.12); s.soft(c.under, cbox(0.612, 0.02, 0.588, 0.006), u, 0.016, v, t, 0.12); } s.solid(0.62, 1.2, -0.1, -0.92, 0.062, 0, 'thin'); s.dot(-0.1, -0.92, 0.85, 1.45);
  s.raw(c.tub, turn([[0, 0.003], [0.075, 0.003], [0.082, 0.01], [0.098, 0.1], [0.103, 0.1], [0.101, 0.094], [0.088, 0.008], [0, 0.006]], 4, Math.PI / 4), 0.44, 0.006, -0.42, 0, 0.3); for (let i = 0; i < 170; i++) { const q = Math.sqrt(R()), a = R() * TAU, far = i > 148, r = far ? 0.2 + R() * 0.28 : q * 0.17, h = far ? 0 : Math.max(0, 0.035 * (1 - q * q) * R()); const g = shard(R, 0.0085 + R() * 0.006), hue = c.glass[(R() * 4.15) | 0]; if (Math.hypot(Math.cos(a) * r + 0.33, Math.sin(a) * r * 0.85 + 0.07) < 0.17) continue; /* the frame lies there */ s.raw(hue, g, Math.cos(a) * r, 0.012 + h, Math.sin(a) * r * 0.85, R() * 0.6, R() * TAU, R() * 0.6); } return s;
}
/** A few pieces on a table, next to a frame that is nearly finished. */
export function glassOn(S, s, t, R, art, done = 0.9) { for (let i = 0; i < 16; i++) s.raw(S.c.glass[(R() * 5) | 0], shard(R, 0.0085 + R() * 0.005), -0.2 + R() * 0.26, t + 0.005, -0.12 + R() * 0.2, R() * 0.4, R() * TAU, 0); frame(S, s, 0.17, t, 0.02, Math.PI - 0.5, done, R, art); }
/** A box of plain cardboard with a strip of tape over it. */
export function carton(s, c, w, h, d, x, y, z, ry) { s.soft(c.card, cbox(w, h, d, 0.004), x, y + h / 2, z, 0, ry); s.raw(c.fold, boxGeo(w + 0.002, 0.0015, 0.05), x, y + h, z, 0, ry); s.solid(w, d, x, z, y + h, y, 'nocam', ry); }
/** On the sill of the window: what fell out of the box of toys. */
export function sill(S, x, z, ry, y) { const s = spot(S, x, z, ry, y), { c } = S; s.raw(c.pink, turn([[0, 0], [0.07, 0], [0.12, 0.045], [0.125, 0.045], [0.076, -0.004], [0, -0.004]], 20), -0.2, 0.004, 0); s.raw(c.brick[2], new THREE.SphereGeometry(0.032, 12, 9), -0.21, 0.035, 0.01); s.raw(c.kid[0], cyl(0.035, 0.07, 14, 0.042), 0.14, 0.036, 0.01); s.raw(c.brick[3], new THREE.SphereGeometry(0.03, 12, 9), 0.14, 0.085, 0.01); return s; }
