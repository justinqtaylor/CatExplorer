import * as THREE from 'three';
import { K } from './matter.js';

// The building kit of the town: quads collected per square of the map, and `Face`, a wall to build a shop front on.
export const C = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const memo = new Map(), col = (h) => (Array.isArray(h) ? h : (memo.has(h) || memo.set(h, C(h)), memo.get(h)));
export const WHITE = C('#f3f1ea'), DARK = C('#262523'), INK = C('#1b1a19'), IRON = C('#2a2a2b'), BRICK = C('#8a4f3d');
const Z = [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]];

/** Collects quads into one shape per square of the map */
/** How a window is dressed goes along in the kind number: panes across and up, one of twelve ways (12 to 15: nothing), which room is behind it and whether both are mirrored. A house keeps mostly to one or two ways (`taste`). */
const WAYS = [[0, 3], [1, 6], [2, 8], [3, 0], [4, 5], [5, 2], [6, 1], [7, 9], [8, 4], [9, 2], [10, 5], [11, 6], [5, 3], [2, 12]], hash = (x) => { const s = Math.sin(x) * 43758.5453; return s - Math.floor(s); };
const pane = (a, c, uv, taste) => { const nx = uv[2][0], ny = uv[2][1]; if (uv[0][0] || uv[0][1] || ny < 1 || nx < 1 || nx > 4 || ny > 8 || nx % 1 || ny % 1) return K.pane;
  const s = Math.round((a[0] + c[0]) * 4) * 1.37 + Math.round((a[2] + c[2]) * 4) * 2.91 + Math.round(a[1] * 3) * 5.3, h = WAYS[Math.floor(hash((taste ?? Math.floor(a[0] / 14) * 7 + Math.floor(a[2] / 14) * 31) * 1.7 + 0.3) * WAYS.length)], r = hash(s), way = r < 0.5 ? h[0] : r < 0.74 ? h[1] : r < 0.86 ? 13 : Math.floor(hash(s + 3) * 12);
  return K.pane - 0.05 - (((nx - 1) + 4 * (ny - 1) + 32 * way + 512 * Math.floor(hash(s + 7) * 8)) / 4096) * 0.4; };
/** Windows and glass doors one looks into. Those of one shop share a room with two side walls: which shop it is and how wide, goes along in the texture coordinates and in blue, see `inside` in matter.js. A glass door shows what the windows beside it show. */
const SEEN = [], SHOPS = new Set([K.goods, K.gallery, K.cafe, K.clothes, K.books]); let LOOK = null, rooms = 0, walls = 0;
export const wallOf = (o, r, half) => ({ o, r, half, n: ++walls }), lookIn = (look, draw) => { const was = LOOK; LOOK = look; draw(); LOOK = was; };
function settle() {
  const by = new Map(); for (const q of SEEN.splice(0)) { const l = q.look || { w: wallOf([q.a[0], q.a[2]], [(q.b[0] - q.a[0]) / (q.l || 1), (q.b[2] - q.a[2]) / (q.l || 1)], 99), up: 0 }, on = (i) => (q.B.p[i] - l.w.o[0]) * l.w.r[0] + (q.B.p[i + 2] - l.w.o[1]) * l.w.r[1]; q.x = [0, 1, 2, 3].map((j) => on((q.s + j) * 3)); q.u0 = Math.min(...q.x); q.u1 = Math.max(...q.x); q.w = l.w; q.guess = l.guess; const k = l.w.n + ':' + (l.up || 0); (by.get(k) || by.set(k, []).get(k)).push(q); }
  const gap = (a, b) => Math.max(a.u0 - b.u1, b.u0 - a.u1, 0); for (const L of by.values()) {
    for (const q of L) if (q.guess) { let n = null; for (const o of L) if (!o.guess && (!n || gap(q, o) < gap(q, n))) n = o; q.to = n && gap(q, n) < 3.5 ? n.k : K.gallery; /* a house: a hall with a picture */ } for (const q of L) if (q.to !== undefined) { q.k = q.to; for (let j = 0; j < 4; j++) q.B.k[q.s + j] = q.k; }
    L.sort((a, b) => a.u0 - b.u0); const R = []; for (const q of L) { const r = R[R.length - 1]; if (r && r.k === q.k && q.u0 - r.u1 < 2.4 && (q.u1 - r.u0 < 6.8 || q.u0 - r.u1 < 0.3)) { r.q.push(q); r.u1 = Math.max(r.u1, q.u1); } else R.push({ k: q.k, u0: q.u0, u1: q.u1, q: [q] }); }
    R.forEach((r, i) => { const h = r.q[0].w.half - 0.1, a = R[i - 1], b = R[i + 1], lo = Math.min(r.u0 - 0.06, Math.max(r.u0 - 0.5, a ? (a.u1 + r.u0) / 2 + 0.04 : -99, -h)), hi = Math.max(r.u1 + 0.06, Math.min(r.u1 + 0.5, b ? (b.u0 + r.u1) / 2 - 0.04 : 99, h)), id = rooms++ % 200; for (const q of r.q) for (let j = 0; j < 4; j++) { q.B.u[(q.s + j) * 2] = id * 32 + q.x[j] - lo; q.B.c[(q.s + j) * 3 + 2] = Math.min(31, hi - lo) / 32; } });
  }
}
export class Bag {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.k = []; this.i = []; }
  quad(a, b, c, d, uv, tint, k) {
    if (k === K.pane) k = pane(a, c, uv, this.taste); const s = this.p.length / 3; if (SHOPS.has(k)) SEEN.push({ B: this, s, k, a, b, l: Math.hypot(b[0] - a[0], b[2] - a[2]), look: LOOK }); const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(...n) || 1;
    [a, b, c, d].forEach((q, j) => { this.p.push(...q); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.c.push(...tint); this.u.push(...uv[j]); this.k.push(k); }); this.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
  }
  geometry() {
    if (SEEN.length) settle(); const g = new THREE.BufferGeometry(), f = (v, n) => new THREE.Float32BufferAttribute(v, n); g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('uv', f(this.u, 2)); g.setAttribute('aK', f(this.k, 1)); g.setIndex(this.i); g.computeBoundingSphere(); return g;
  }
}

/** A box in the map, out of quads. `top` may be lower on one side: [at -hz, at +hz]. */
export function block(B, x, z, yaw, hx, hz, y0, y1, tint, k = K.paint) {
  tint = col(tint); const c = Math.cos(yaw), s = Math.sin(yaw), t = Array.isArray(y1) ? y1 : [y1, y1], P = (a, y, b) => [x + a * c + b * s, y, z - a * s + b * c], top = (b) => (b < 0 ? t[0] : t[1]);
  [[-hx, hz, hx, hz], [hx, hz, hx, -hz], [hx, -hz, -hx, -hz], [-hx, -hz, -hx, hz]].forEach(([a, b, d, e]) => { const l = Math.hypot(d - a, e - b); B.quad(P(a, y0, b), P(d, y0, e), P(d, top(e), e), P(a, top(b), b), [[0, 0], [l, 0], [l, top(e) - y0], [0, top(b) - y0]], tint, k); });
  B.quad(P(-hx, t[1], hz), P(hx, t[1], hz), P(hx, t[0], -hz), P(-hx, t[0], -hz), [[0, 0], [hx * 2, 0], [hx * 2, hz * 2], [0, hz * 2]], tint, k); if (y0 > -1) B.quad(P(-hx, y0, -hz), P(hx, y0, -hz), P(hx, y0, hz), P(-hx, y0, hz), Z, tint, K.paint);
}
/** A round thing: barrel, post, pot */
export function drum(B, x, z, r0, r1, y0, y1, tint, k = K.paint, n = 8, lx = 0, lz = 0) {
  tint = col(tint); const R = Math.max(r0, r1), even = n > 7, sl = (r0 - r1) / Math.max(0.001, y1 - y0), nl = Math.hypot(1, sl); if (even && R > 0.1 && R < 3) n = Math.max(n, R > 0.2 ? 20 : 14); /* shaded as round, not as so many flat boards */ const p = (i, r, up) => { const a = (i / n) * Math.PI * 2; return [x + Math.sin(a) * r + (up ? lx : 0), z + Math.cos(a) * r + (up ? lz : 0)]; };
  for (let i = 0; i < n; i++) { const a = p(i, r0), b = p(i + 1, r0), c = p(i + 1, r1, 1), d = p(i, r1, 1), u = (i / n) * 6.28 * r0, v = ((i + 1) / n) * 6.28 * r0; B.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y1, c[1]], [d[0], y1, d[1]], [[u, 0], [v, 0], [v, y1 - y0], [u, y1 - y0]], tint, k); if (even) { const q = B.n.length - 12; [i, i + 1, i + 1, i].forEach((w, j) => { const g = (w / n) * Math.PI * 2; B.n[q + j * 3] = Math.sin(g) / nl; B.n[q + j * 3 + 1] = sl / nl; B.n[q + j * 3 + 2] = Math.cos(g) / nl; }); } B.quad([d[0], y1, d[1]], [c[0], y1, c[1]], [x + lx, y1, z + lz], [x + lx, y1, z + lz], Z, tint, k); }
}

/** A thin rod through points */
export function rod(B, pts, r, tint, k = K.paint, n = 4) {
  tint = col(tint); for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = new THREE.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(), v = d.clone().cross(u), q = (c, j) => { const t = (j / n) * Math.PI * 2, x = Math.cos(t) * r, y = Math.sin(t) * r; return [c[0] + u.x * x + v.x * y, c[1] + u.y * x + v.y * y, c[2] + u.z * x + v.z * y]; }; for (let j = 0; j < n; j++) B.quad(q(a, j), q(a, j + 1), q(b, j + 1), q(b, j), Z, tint, k); }
}

/** A bench for two to five: slats of gray wood on frames of cast iron, with a curved arm at both ends. It looks toward +z of its own, `half` is half as long as it is */
export function benchOf(B, x, z, yaw, y, half, tint = '#a5a299') {
  const c = Math.cos(yaw), s = Math.sin(yaw), at = (u, h, d) => [x + u * c + d * s, y + h, z - u * s + d * c], bar = (d, hz, y0, y1, k) => { const p = at(0, 0, d); block(B, p[0], p[2], yaw, half, hz, y + y0, y + y1, tint, k); };
  for (const [d, h] of [[-0.19, 0.418], [-0.085, 0.412], [0.02, 0.412], [0.125, 0.416], [0.23, 0.422]]) bar(d, 0.045, h, h + 0.034, K.slat); for (const [h, d] of [[0.56, -0.272], [0.672, -0.296], [0.784, -0.322], [0.896, -0.35]]) bar(d, 0.014, h, h + 0.085, K.slat);
  const n = Math.max(2, Math.round(half / 0.8) + 1), path = (u, l, r = 0.017) => rod(B, l.map(([d, h]) => at(u, h, d)), r, IRON, K.paint, 6), foot = (u, d) => { const p = at(u, 0, d); drum(B, p[0], p[2], 0.032, 0.026, y, y + 0.022, IRON, K.paint, 8); };
  for (let i = 0; i < n; i++) {
    const u = -half + 0.14 + ((half * 2 - 0.28) * i) / (n - 1), end = i === 0 || i === n - 1; path(u, [[0.25, 0], [0.215, 0.13], [0.222, 0.27], [0.262, 0.4]]); path(u, [[-0.345, 0], [-0.27, 0.15], [-0.235, 0.3], [-0.245, 0.43], [-0.29, 0.62], [-0.335, 0.8], [-0.37, 0.985]]); path(u, [[0.262, 0.4], [-0.245, 0.4]], 0.014); path(u, [[0.217, 0.17], [0.1, 0.3], [-0.03, 0.335], [-0.15, 0.29], [-0.26, 0.17]], 0.011); foot(u, 0.25); foot(u, -0.345);
    if (end) { path(u, [[0.262, 0.4], [0.278, 0.5], [0.268, 0.585], [0.222, 0.632], [0.15, 0.645], [-0.05, 0.635], [-0.2, 0.628], [-0.3, 0.655]]); path(u, [[0.268, 0.585], [0.225, 0.57], [0.212, 0.53], [0.238, 0.508], [0.262, 0.525]], 0.01); }
  }
}

/** Every door at the height of the street, so that nothing is put in front of one: x, y, z, width */
export const DOORS = [];

/** A wall seen from the street: `u` runs to the right, `y` up from the pavement, `o` out toward the street. */
export class Face {
  constructor(env, org, right, half, base) { Object.assign(this, { env, org, right, half, base }); this.B = env.B; this.wall = wallOf([org[0], org[1]], right, half); this.out = [-right[1], right[0]]; this.yaw = Math.atan2(-right[1], right[0]); this.trim = WHITE; }
  at(u, y, o = 0) { return [this.org[0] + this.right[0] * u + this.out[0] * o, this.base + y, this.org[1] + this.right[1] * u + this.out[1] * o]; }
  /** The same kind of wall, turned by `a` around the point (u, o): the slanted side of a bay */
  turned(u, o, a, half) { const p = this.at(u, 0, o), c = Math.cos(a), s = Math.sin(a), r = this.right, w = this.out, f = new Face(this.env, [p[0], p[2]], [r[0] * c + w[0] * s, r[1] * c + w[1] * s], half, this.base); f.trim = this.trim; if (!a) f.wall = this.wall; return f; }
  quad(a, b, c, d, tint, k = K.paint, uv = null) { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]); this.B.quad(a, b, c, d, uv || [[0, 0], [l, 0], [l, h], [0, h]], col(tint), k); }
  /** A board, beam or box from `o0` to `o1` in front of the wall */
  box(u0, u1, y0, y1, o0, o1, tint, k = K.paint) {
    const p = (u, y, o) => this.at(u, y, o); this.quad(p(u0, y0, o1), p(u1, y0, o1), p(u1, y1, o1), p(u0, y1, o1), tint, k, [[u0, y0], [u1, y0], [u1, y1], [u0, y1]]); if (o1 - o0 < 0.02) return; if (o1 - o0 > 0.2) this.quad(p(u1, y0, o0), p(u0, y0, o0), p(u0, y1, o0), p(u1, y1, o0), tint, k, [[u0, y0], [u1, y0], [u1, y1], [u0, y1]]); /* the back of it: from the hill one looks at some of them from behind */
    this.quad(p(u0, y1, o1), p(u1, y1, o1), p(u1, y1, o0), p(u0, y1, o0), tint, k); this.quad(p(u0, y0, o0), p(u1, y0, o0), p(u1, y0, o1), p(u0, y0, o1), tint, k); this.quad(p(u0, y0, o0), p(u0, y0, o1), p(u0, y1, o1), p(u0, y1, o0), tint, k); this.quad(p(u1, y0, o1), p(u1, y0, o0), p(u1, y1, o0), p(u1, y1, o1), tint, k);
  }
  solid(u0, u1, y0, y1, o0, o1, tag) { const p = this.at((u0 + u1) / 2, 0, (o0 + o1) / 2), b = this.env.ph.addBox({ x: p[0], z: p[2], hx: (u1 - u0) / 2, hz: (o1 - o0) / 2, yaw: this.yaw, top: Array.isArray(y1) ? y1.map((v) => v + this.base) : y1 + this.base, bottom: y0 + this.base, tag }); b.foot = 'hard'; return b; }
  /** Another cladding on a stretch of the wall */
  clad(u0, u1, y0, y1, tint, k = K.board, o = 0.04) {
    const q = (this.holes || []).find((g) => g[0] < u1 - 0.01 && g[1] > u0 + 0.01 && g[2] < y1 - 0.01 && g[3] > y0 + 0.01); if (q) { const a = Math.max(u0, q[0]), b = Math.min(u1, q[1]); if (a > u0) this.clad(u0, a, y0, y1, tint, k, o); if (b < u1) this.clad(b, u1, y0, y1, tint, k, o); if (q[3] < y1) this.clad(a, b, q[3], y1, tint, k, o); if (q[2] > y0) this.clad(a, b, y0, q[2], tint, k, o); return; } /* around the openings */
    (this.skins ||= []).push([u0, u1, y0, y1, o]); this.box(u0, u1, y0, y1, 0, o, tint, k); }
  /** How far the cladding stands out here, so that windows and doors sit on it */
  lift(u, y) { let o = 0; for (const q of this.skins || []) if (u > q[0] && u < q[1] && y > q[2] && y < q[3]) o = Math.max(o, q[4]); return o; }
  /** Window with a frame, `nx` by `ny` panes */
  win(u, y, w, h, { nx = 2, ny = 2, trim = this.trim, shut = null, o = 0.02, sill = true } = {}) {
    const a = w / 2, f = 0.1; o = Math.max(o, this.lift(u, y + h / 2) + 0.01); this.box(u - a - f, u + a + f, y - f, y + h + f, 0, o + 0.04, trim); this.box(u - a, u + a, y, y + h, 0, o + 0.05, trim, K.pane); const p = (x, v) => this.at(x, v, o + 0.056); this.quad(p(u - a, y), p(u + a, y), p(u + a, y + h), p(u - a, y + h), trim, K.pane, [[0, 0], [nx, 0], [nx, ny], [0, ny]]);
    if (sill) this.box(u - a - f - 0.04, u + a + f + 0.04, y - f - 0.05, y - f, 0, o + 0.1, trim); if (shut) for (const e of [-1, 1]) this.box(u + e * (a + f + 0.2) - 0.18, u + e * (a + f + 0.2) + 0.18, y - 0.05, y + h + 0.05, 0, 0.045, shut);
  }
  /** A kite hung up in front of a window: four fields on a cross of sticks, and a tail with bows */
  kites(u, y, s) { const T = [['#d8453f', '#f0c23a', '#2f6fae', '#eceae2'], ['#2f8f7a', '#f2efe4', '#e07f2f', '#26335a'], ['#7a4fa0', '#f0c23a', '#d8453f', '#3a93c0']][Math.abs(Math.round(u * 3)) % 3].map(col), o = 0.16, a = s * 0.62, m = y - s * 0.55, b = y - s * 1.55, P = (x, v, d = 0) => this.at(u + x, v, o + d); [[P(0, m, 0.05), P(a, m), P(0, y), P(0, y)], [P(-a, m), P(0, m, 0.05), P(0, y), P(0, y)], [P(0, b), P(a, m), P(0, m, 0.05), P(0, m, 0.05)], [P(0, b), P(0, m, 0.05), P(-a, m), P(-a, m)]].forEach((q, i) => this.quad(...q, T[i], K.cloth)); this.rod([P(0, y, 0.01), P(0, b, 0.01)], 0.006, '#8a6a42'); this.rod([P(-a, m, 0.01), P(a, m, 0.01)], 0.006, '#8a6a42'); this.rod([P(0, y), P(0, y + 0.35, -0.1)], 0.003, '#d8d4c8'); let was = [0, b]; for (let i = 1; i < 6; i++) { const q = [Math.sin(i * 1.3) * 0.05, b - i * 0.085]; this.rod([P(...was), P(...q)], 0.003, '#d8d4c8'); for (const e of [-1, 1]) this.quad(P(q[0], q[1]), P(q[0] + e * 0.055, q[1] - 0.022), P(q[0] + e * 0.055, q[1] + 0.022), P(q[0], q[1]), T[i % 4], K.cloth); was = q; } }
  /** A row of windows with the same distance */
  row(u0, u1, n, y, w, h, opt) { for (let i = 0; i < n; i++) this.win(n === 1 ? (u0 + u1) / 2 : u0 + ((u1 - u0) * i) / (n - 1), y, w, h, opt); }
  /** Shop window one looks into: `kind` says what is for sale. `n` panes side by side; `over` = a row of small panes on top */
  shop(u0, u1, y0, y1, n, kind, { trim = this.trim, over = 0, base = null, bars = 0.06, o = 0.03 } = {}) {
    const f = 0.11; o = Math.max(o, this.lift((u0 + u1) / 2, (y0 + y1) / 2) + 0.015); this.box(u0 - f, u1 + f, y0 - f, y0, 0, o + 0.09, trim); this.box(u0 - f, u1 + f, y1, y1 + f, 0, o + 0.07, trim); for (const [a, b] of [[u0 - f, u0], [u1, u1 + f]]) this.box(a, b, y0, y1, 0, o + 0.07, trim); const p = (u, y) => this.at(u, y, o), g = y0 > 2.4 ? y0 - 0.55 : 0; /* g: the floor of the room, upstairs too */
    lookIn({ w: this.wall, up: g }, () => this.quad(p(u0, y0), p(u1, y0), p(u1, y1), p(u0, y1), [(y0 - g) / 4, Math.max(2.8, y1 - g + 0.2) / 8, 0.5], K[kind], [[u0, y0 - g], [u1, y0 - g], [u1, y1 - g], [u0, y1 - g]])); for (let i = 1; i < n; i++) { const u = u0 + ((u1 - u0) * i) / n; this.box(u - bars / 2, u + bars / 2, y0, y1, o, o + 0.05, trim); }
    if (over) { const y = y1 - over; this.box(u0, u1, y - 0.04, y + 0.04, o, o + 0.05, trim); const m = Math.max(2, Math.round((u1 - u0) / 0.32)); for (let i = 1; i < m; i++) { const u = u0 + ((u1 - u0) * i) / m; this.box(u - 0.012, u + 0.012, y, y1, o, o + 0.03, trim); } } if (base) { this.box(u0 - f, u1 + f, 0, y0 - f, 0, o + 0.04, base[1], base[0]); }
  }
  /** Door with its frame; `glass` = how much of it is glass, from the top */
  door(u, w, h, tint, { glass = 0.55, y = 0, two = false, trim = this.trim, frame = 0.13, o = 0, kind = null } = {}) {
    const a = w / 2; if (y < 1.3) DOORS.push([...this.at(u, y, o), w]); o = Math.max(o, this.lift(u, y + h / 2)); if (frame) { this.box(u - a - frame, u - a, y, y + h + frame, o, o + 0.08, trim); this.box(u + a, u + a + frame, y, y + h + frame, o, o + 0.08, trim); this.box(u - a, u + a, y + h, y + h + frame, o, o + 0.08, trim); }
    this.leaf(u, w, h, tint, { glass, y, two, o, kind });
  }
  /** What swings: one leaf or two, with sunken panels, a pane, a grip with its lock, and hinges. `kind: 'pane'`: a small window with a curtain */
  leaf(u, w, h, tint, { glass = 0.55, y = 0, two = false, o = 0, kind = null } = {}) {
    const a = w / 2; tint = col(tint); /* the gap around it */ const dim = (q) => tint.map((v) => v * q), s0 = hash(this.org[0] * 1.3 + this.org[1] * 2.1 + u * 3.7), metal = s0 < 0.55 ? '#a58d57' : s0 < 0.8 ? '#8f9293' : '#3c3a37'; this.box(u - a, u + a, y, y + h, o, o + 0.01, dim(0.3));
    const leaves = two ? [[u - a, u], [u, u + a]] : [[u - a, u + a]], e = 0.006, m = Math.min(0.12, w * 0.13), F = o + 0.046, top = y + h - 0.13, low = glass > 0.9 ? y + 0.24 : glass > 0.02 ? y + h * (1 - glass) : top, foot = Math.min(y + 0.22, low);
    for (const [l, r] of leaves) {
      const L = l + e, R = r - e, p = (q, v) => this.at(q, v, o + 0.02), bar = (b, t) => this.box(L + m, R - m, b, t, o, F, tint); this.box(L, L + m, y + e, y + h - e, o, F, tint); this.box(R - m, R, y + e, y + h - e, o, F, tint); bar(top, y + h - e); bar(y + e, foot);
      if (glass > 0.02) { lookIn({ w: this.wall, up: y > 2.4 ? y : 0, guess: !kind }, () => this.quad(p(l + m, low), p(r - m, low), p(r - m, top), p(l + m, top), kind === 'pane' ? WHITE : [0, 0.35, 0.5], K[kind || 'goods'], kind === 'pane' ? [[0, 0], [2, 0], [2, 2], [0, 2]] : [[l, low - y], [r, low - y], [r, top - y], [l, top - y]])); for (const [b0, b1, c0, c1] of [[L + m, L + m + 0.014, low, top], [R - m - 0.014, R - m, low, top], [L + m, R - m, low, low + 0.014], [L + m, R - m, top - 0.014, top]]) this.box(b0, b1, c0, c1, o + 0.02, o + 0.032, dim(0.62)); }
      // Below the glass, or all the way up: sunken panels with a raised field
      const up = glass > 0.02 ? low - 0.13 : top; if (up - foot > 0.12) { if (glass > 0.02) bar(up, low); const n = Math.max(1, Math.round((up - foot) / 0.75)), H = (up - foot + 0.1) / n; for (let i = 0; i < n; i++) { const b = foot + H * i, t = b + H - 0.1; this.box(L + m, R - m, b, t, o + 0.01, o + 0.018, dim(0.6)); if (R - L - 2 * m > 0.2) this.box(L + m + 0.045, R - m - 0.045, b + 0.045, t - 0.045, o + 0.018, o + 0.034, tint); if (i < n - 1) bar(t, t + 0.1); } }
      // The grip with its plate and the lock over it, the hinges on the other side, a plate against shoes
      const left = l === u && two, k = left ? L + m / 2 : R - m / 2, g = (v, d) => this.at(k, y + v, F + d); this.box(k - 0.024, k + 0.024, y + 0.92, y + 1.2, F, F + 0.006, metal); this.box(k - 0.02, k + 0.02, y + 1.27, y + 1.31, F, F + 0.012, metal); rod(this.B, [g(0.97, 0), g(0.97, 0.045), g(1.15, 0.045), g(1.15, 0)], 0.009, metal, K.paint, 6);
      const q = left ? R : L; for (const v of [0.22, h / 2, h - 0.25]) this.box(q - 0.01, q + 0.01, y + v - 0.045, y + v + 0.045, o, F + 0.01, dim(0.5)); if (s0 * 7 % 1 < 0.5 && foot - y > 0.15) this.box(L + 0.035, R - 0.035, y + 0.03, y + 0.17, F, F + 0.003, metal);
    }
    if (y < 1.3) this.box(u - a - 0.03, u + a + 0.03, y - 0.03, y + 0.012, o - 0.02, o + 0.11, '#8d8a83'); /* what one steps over */
    if (glass > 0.5 && kind !== 'pane' && s0 * 13 % 1 < 0.45 && y < 1.3) { const c = two ? u - a / 2 : u; this.sign(c - 0.14, c + 0.14, y + 1.4, y + 1.54, 'OPEN', { bg: s0 * 29 % 1 < 0.5 ? '#9c2f2a' : '#23405c', ink: '#f6f2e6', board: false }, o + 0.03); }
  }
  /** Cornice: a few boards, each standing out farther than the one below */
  cornice(u0, u1, y, tint = this.trim, s = 1, o = 0) { [[0, 0.16, 0.08], [0.16, 0.26, 0.17], [0.26, 0.33, 0.28]].forEach(([a, b, d]) => this.box(u0 - (d - 0.08) * s, u1 + (d - 0.08) * s, y + a * s, y + b * s, 0, o + d * s, tint)); }
  brackets(u0, u1, y, n, tint = this.trim, s = 1, o = 0) { for (let i = 0; i < n; i++) { const u = u0 + ((u1 - u0) * i) / Math.max(1, n - 1); this.box(u - 0.05 * s, u + 0.05 * s, y - 0.34 * s, y, 0, o + 0.13 * s, tint); this.box(u - 0.05 * s, u + 0.05 * s, y - 0.17 * s, y, 0, o + 0.24 * s, tint); } }
  /** Awning of cloth, with a hanging edge; a second color makes stripes. A cat can lie on it. */
  awning(u0, u1, y, out, tint, tint2 = null, { drop = 0.75, edge = 0.2, sides = true, o = 0.06 } = {}) {
    const w = tint2 ? 0.26 : u1 - u0, n = Math.max(1, Math.round((u1 - u0) / w)), y1 = y - drop, W = (u1 - u0) / n;
    for (let i = 0; i < n; i++) { const a = u0 + W * i, b = a + W, t = tint2 && i % 2 ? tint2 : tint; this.quad(this.at(a, y1, out), this.at(b, y1, out), this.at(b, y, o), this.at(a, y, o), t, K.cloth); this.quad(this.at(a, y1 - edge, out), this.at(b, y1 - edge, out), this.at(b, y1, out), this.at(a, y1, out), t, K.cloth); }
    if (sides) for (const [u, e] of [[u0, 1], [u1, -1]]) { const a = this.at(u, y1 - edge, out), b = this.at(u, y1 - edge, o), c = this.at(u, y, o), d = this.at(u, y1, out); e > 0 ? this.quad(b, a, d, c, tint, K.cloth) : this.quad(a, b, c, d, tint, K.cloth); }
    this.solid(u0, u1, y1 - 0.12, [y - 0.02, y1], 0, out, 'thin');
  }
  /** Bay window: a front and two slanted sides, with windows, a roof and a floor */
  bay(u0, u1, y0, y1, o, { wall = [K.board, WHITE], n = 2, sill = 0.55, h = 1.5, roof = '#6a6762', trim = this.trim, foot = 0.35, small = true } = {}) {
    const a = Math.PI / 4, l = o / Math.sin(a), S = [this.turned(u0 + o / 2, o / 2, a, l / 2), this.turned((u0 + u1) / 2, o, 0, (u1 - u0) / 2 - o), this.turned(u1 - o / 2, o / 2, -a, l / 2)];
    S.forEach((f, i) => { const w = f.half; f.box(-w, w, y0, y1, -0.02, 0, wall[1], wall[0]); f.box(-w - 0.03, w + 0.03, y1 - 0.2, y1, 0, 0.05, trim); f.box(-w - 0.03, w + 0.03, y0, y0 + 0.13, 0, 0.05, trim); for (const e of [-1, 1]) f.box(e * w - 0.05, e * w + 0.05, y0, y1, 0, 0.03, trim); if (!n) return; /* without windows: whoever asked for it puts something else there */ const m = i === 1 ? n : 1, W = Math.min(0.85, (w * 2) / m - 0.3); if (W > 0.3) for (let j = 0; j < m; j++) f.win(-w + ((j + 0.5) * w * 2) / m, y0 + sill, W, h, { nx: 1, ny: 2, trim }); });
    const P = (y, d) => [this.at(u0 - d * 0.6, y, 0), this.at(u0 + o - d * 0.4, y, o + d), this.at(u1 - o + d * 0.4, y, o + d), this.at(u1 + d * 0.6, y, 0)], t = P(y1, 0.12), r = P(y1 + 0.32, -o * 0.75), b = P(y0, 0.02), g = P(y0 - foot, -o * 0.6);
    for (let i = 0; i < 3; i++) { this.quad(t[i], t[i + 1], r[i + 1], r[i], roof, K.roof); this.quad(g[i], g[i + 1], b[i + 1], b[i], wall[1], wall[0]); } this.quad(r[0], r[1], r[2], r[3], roof, K.roof); this.quad(t[3], t[2], t[1], t[0], trim, K.paint); this.quad(g[3], g[2], g[1], g[0], trim, K.paint); this.solid(u0 + o * 0.4, u1 - o * 0.4, y0 - foot, y1 + 0.2, 0, o);
  }
  /** Balustrade; `ends` closes it back to the wall */
  rail(u0, u1, y, o, { h = 0.95, tint = this.trim, ends = 0, step = 0.15, solid = true, bar = 0.022 } = {}) {
    this.box(u0, u1, y + h - 0.07, y + h, o - 0.09, o, tint); this.box(u0, u1, y + 0.08, y + 0.14, o - 0.075, o - 0.015, tint); const n = Math.round((u1 - u0) / step); for (let i = 0; i <= n; i++) { const u = u0 + ((u1 - u0) * i) / n, e = i === 0 || i === n; this.box(u - (e ? 0.05 : bar), u + (e ? 0.05 : bar), y, y + h - (e ? -0.05 : 0.06), o - 0.045 - (e ? 0.05 : bar), o - 0.045 + (e ? 0.05 : bar), tint); }
    if (solid) this.solid(u0, u1, y, y + h, o - 0.09, o, 'thin'); if (ends) for (const [u, a] of [[u0, 1], [u1, -1]]) { const f = this.turned(u, o - ends / 2, (a * Math.PI) / 2, ends / 2); f.rail(-ends / 2, ends / 2, y, a > 0 ? 0.045 : 0.045, { h, tint, step, solid, bar }); }
  }
  post(u, y0, y1, o, w = 0.09, tint = this.trim) { this.box(u - w, u + w, y0, y1, o - w, o + w, tint); }
  column(u, y0, y1, o, r = 0.17, tint = this.trim) { const p = this.at(u, 0, o); this.box(u - r * 1.4, u + r * 1.4, y0, y0 + 0.12, o - r * 1.4, o + r * 1.4, tint); this.box(u - r * 1.35, u + r * 1.35, y1 - 0.14, y1, o - r * 1.35, o + r * 1.35, tint); drum(this.B, p[0], p[2], r, r * 0.86, this.base + y0 + 0.12, this.base + y1 - 0.14, tint, K.paint, 12); this.env.ph.addCylinder({ x: p[0], z: p[2], r, top: this.base + y1, bottom: this.base + y0 }); }
  /** Steps up to a door or a terrace, `n` of them, ending at `o0` */
  steps(u0, u1, y, n, o0, { deep = 0.32, tint = '#a39c90', k = K.paint } = {}) { const m = this.at((u0 + u1) / 2, 0, o0 + deep * (n + 0.5)), low = Math.min(0, this.env.H(m[0], m[2]) - this.base); /* the street may lie lower than the house: then one step more */ n = Math.max(n, Math.ceil((y - low) / 0.25) - 1); for (let i = 0; i < n; i++) { const t = low + ((y - low) * (i + 1)) / (n + 1), a = o0 + deep * (n - 1 - i), b = a + deep; this.box(u0, u1, -0.3, t, o0, b, tint, k); this.solid(u0, u1, -0.3, t, o0, b); } }
  floor(u0, u1, y, o0, o1, tint, k = K.plank) { this.box(u0, u1, -0.5, y, o0, o1, tint, k); this.solid(u0, u1, -0.5, y, o0, o1); }
  /** Flat or slanted roof over a porch */
  lid(u0, u1, y0, y1, o0, o1, tint = '#6a6762', k = K.roof) { const t = 0.14, p = (u, y, o) => this.at(u, y, o); this.quad(p(u0, y1 + t, o1), p(u1, y1 + t, o1), p(u1, y0 + t, o0), p(u0, y0 + t, o0), tint, k); this.quad(p(u0, y0, o0), p(u1, y0, o0), p(u1, y1, o1), p(u0, y1, o1), this.trim); this.quad(p(u0, y1, o1), p(u1, y1, o1), p(u1, y1 + t, o1), p(u0, y1 + t, o1), this.trim); this.quad(p(u0, y0, o0), p(u0, y1, o1), p(u0, y1 + t, o1), p(u0, y0 + t, o0), this.trim); this.quad(p(u1, y1, o1), p(u1, y0, o0), p(u1, y0 + t, o0), p(u1, y1 + t, o1), this.trim); this.solid(u0, u1, Math.min(y0, y1), [y0 + t, y1 + t], o0, o1); }
  /** Little gable: pediment over a door, a portico, a dormer */
  gable(u0, u1, y, rise, o0, o1, { roof = '#6a6762', k = K.roof, wall = [K.board, WHITE], trim = this.trim, over = 0.14 } = {}) {
    const m = (u0 + u1) / 2, d = (rise / (m - u0)) * over, p = (u, v, o) => this.at(u, v, o), t = 0.1; this.quad(p(u0, y, o1), p(u1, y, o1), p(m, y + rise, o1), p(m, y + rise, o1), wall[1], wall[0], [[u0, y], [u1, y], [m, y + rise], [m, y + rise]]); this.quad(p(u0, y, o0), p(u1, y, o0), p(u1, y, o1), p(u0, y, o1), trim);
    for (const e of [-1, 1]) { const q = e < 0 ? u0 - over : u1 + over, f = o1 + over, a = p(q, y - d + t, f), b = p(q, y - d + t, o0), c = p(m, y + rise + t, o0), g = p(m, y + rise + t, f), dn = (v) => [v[0], v[1] - t * 1.3, v[2]]; e < 0 ? this.quad(b, a, g, c, roof, k) : this.quad(a, b, c, g, roof, k); e < 0 ? this.quad(dn(a), dn(g), g, a, trim) : this.quad(dn(g), dn(a), a, g, trim); this.quad(dn(b), dn(a), a, b, trim); this.quad(dn(a), dn(b), dn(c), dn(g), trim); }
  }
  /** Window that stands out of a steep roof */
  dormer(u, y, w, h, o0, o1, { wall = [K.board, WHITE], roof = '#55524f', trim = this.trim } = {}) { this.box(u - w / 2, u + w / 2, y, y + h, o0, o1, wall[1], wall[0]); this.gable(u - w / 2, u + w / 2, y + h, w * 0.32, o0, o1, { roof, wall, trim, over: 0.1 }); const f = this.turned(u, o1, 0, w / 2); f.win(0, y + 0.22, w * 0.55, h - 0.42, { nx: 2, ny: 2, trim }); }
  /** Points as [u, y, o] */
  rod(pts, r, tint, k) { rod(this.B, pts.map((p) => this.at(...p)), r, tint, k); }
  flowers(u0, u1, y, o0 = 0, tint = '#7a6a55') { this.box(u0, u1, y, y + 0.2, o0, o0 + 0.24, tint); this.env.blooms.push([this.at(u0 + 0.05, y + 0.2, o0 + 0.14), this.at(u1 - 0.05, y + 0.2, o0 + 0.14)]); }
  lamp(u, y, o = 0) { this.box(u - 0.02, u + 0.02, y, y + 0.03, o, o + 0.35, IRON); this.box(u - 0.09, u + 0.09, y - 0.14, y, o + 0.22, o + 0.42, IRON); this.box(u - 0.06, u + 0.06, y - 0.16, y - 0.13, o + 0.25, o + 0.39, '#fff2cf', K.glow); }
  sign(u0, u1, y0, y1, text, style = {}, o = 0.05) { const l = this.lift((u0 + u1) / 2, (y0 + y1) / 2); if (o < l + 0.03) o = l + (style.board === false ? 0.005 : 0.05); if (style.board !== false) this.box(u0, u1, y0, y1, 0, o, style.edge || '#3a342c'); const m = style.board === false ? 0 : 0.03; this.env.signs.add(text, style, [this.at(u0 + m, y0 + m, o + 0.012), this.at(u1 - m, y0 + m, o + 0.012), this.at(u1 - m, y1 - m, o + 0.012), this.at(u0 + m, y1 - m, o + 0.012)], (u1 - u0) / (y1 - y0)); }
  /** Sign on an iron arm, square to the wall, to be read from both directions */
  hang(u, y, w, h, text, style = {}, o = 0.1) {
    this.box(u - 0.02, u + 0.02, y + h + 0.1, y + h + 0.14, 0, o + w + 0.12, IRON); for (const q of [o + 0.12, o + w - 0.12]) this.box(u - 0.008, u + 0.008, y + h, y + h + 0.1, q - 0.008, q + 0.008, IRON); this.box(u - 0.025, u + 0.025, y, y + h, o, o + w, style.edge || '#3a342c');
    for (const e of [-1, 1]) { const d = u + e * 0.03, a = e < 0 ? o + 0.03 : o + w - 0.03, b = e < 0 ? o + w - 0.03 : o + 0.03; e < 0 ? this.env.signs.add(text, style, [this.at(d, y + 0.03, a), this.at(d, y + 0.03, b), this.at(d, y + h - 0.03, b), this.at(d, y + h - 0.03, a)], w / h) : this.env.signs.add(text, style, [this.at(d, y + 0.03, a), this.at(d, y + 0.03, b), this.at(d, y + h - 0.03, b), this.at(d, y + h - 0.03, a)], w / h); }
  }
  /** Flag on a slanted pole */
  flag(u, y, name, { w = 1.4, h = 0.85, o = 0.05 } = {}) { const a = this.at(u, y, o), b = this.at(u, y + 1.25, o + 1.35), n = 4; for (let i = 0; i < 1; i++) { const r = 0.018; this.quad([a[0] - this.right[0] * r, a[1], a[2] - this.right[1] * r], [a[0] + this.right[0] * r, a[1], a[2] + this.right[1] * r], [b[0] + this.right[0] * r, b[1], b[2] + this.right[1] * r], [b[0] - this.right[0] * r, b[1], b[2] - this.right[1] * r], '#d9d4c8'); } this.env.flags.push({ name, pole: [this.at(u, y + 0.42, o + 0.45), b], w, h, n }); }
  bunting(u0, u1, y, r = 0.42, { o: o0 = 0, cols = null } = {}) { const n = Math.max(1, Math.round((u1 - u0) / (r * 2.15))), W = (u1 - u0) / n, rings = cols ? cols.map((t, j) => [r * (1 - j / (cols.length + 0.6)), t]) : [[r, '#a83238'], [r * 0.7, '#ecebe6'], [r * 0.38, '#2f3f6e']]; for (let i = 0; i < n; i++) { const m = u0 + W * (i + 0.5); rings.forEach(([q, t], j) => { for (let s = 0; s < 6; s++) { const a = (s / 6) * Math.PI, b = ((s + 1) / 6) * Math.PI, o = o0 + 0.1 + j * 0.012, p = (g) => this.at(m - Math.cos(g) * q, y - Math.sin(g) * q * 1.05, o); this.quad(p(a), p(b), this.at(m, y, o), this.at(m, y, o), t, K.cloth); } }); } }
}
