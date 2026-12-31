import * as THREE from 'three';
import { K } from './matter.js';

// The building kit of the town: quads collected per square of the map, and `Face`, a wall to build a shop front on.
export const C = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const memo = new Map(), col = (h) => (Array.isArray(h) ? h : (memo.has(h) || memo.set(h, C(h)), memo.get(h)));
export const WHITE = C('#f3f1ea'), DARK = C('#262523'), INK = C('#1b1a19'), IRON = C('#2a2a2b'), BRICK = C('#8a4f3d');
const Z = [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]];

/** Collects quads into one shape per square of the map */
export class Bag {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.k = []; this.i = []; }
  quad(a, b, c, d, uv, tint, k) {
    const s = this.p.length / 3, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(...n) || 1;
    [a, b, c, d].forEach((q, j) => { this.p.push(...q); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.c.push(...tint); this.u.push(...uv[j]); this.k.push(k); }); this.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
  }
  geometry() {
    const g = new THREE.BufferGeometry(), f = (v, n) => new THREE.Float32BufferAttribute(v, n); g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('uv', f(this.u, 2)); g.setAttribute('aK', f(this.k, 1)); g.setIndex(this.i); g.computeBoundingSphere(); return g;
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
  tint = col(tint); const p = (i, r, up) => { const a = (i / n) * Math.PI * 2; return [x + Math.sin(a) * r + (up ? lx : 0), z + Math.cos(a) * r + (up ? lz : 0)]; };
  for (let i = 0; i < n; i++) { const a = p(i, r0), b = p(i + 1, r0), c = p(i + 1, r1, 1), d = p(i, r1, 1), u = (i / n) * 6.28 * r0, v = ((i + 1) / n) * 6.28 * r0; B.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y1, c[1]], [d[0], y1, d[1]], [[u, 0], [v, 0], [v, y1 - y0], [u, y1 - y0]], tint, k); B.quad([d[0], y1, d[1]], [c[0], y1, c[1]], [x + lx, y1, z + lz], [x + lx, y1, z + lz], Z, tint, k); }
}

/** A thin rod through points */
export function rod(B, pts, r, tint, k = K.paint, n = 4) {
  tint = col(tint); for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = new THREE.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(), v = d.clone().cross(u), q = (c, j) => { const t = (j / n) * Math.PI * 2, x = Math.cos(t) * r, y = Math.sin(t) * r; return [c[0] + u.x * x + v.x * y, c[1] + u.y * x + v.y * y, c[2] + u.z * x + v.z * y]; }; for (let j = 0; j < n; j++) B.quad(q(a, j), q(a, j + 1), q(b, j + 1), q(b, j), Z, tint, k); }
}

/** A wall seen from the street: `u` runs to the right, `y` up from the pavement, `o` out toward the street. */
export class Face {
  constructor(env, org, right, half, base) { Object.assign(this, { env, org, right, half, base }); this.B = env.B; this.out = [-right[1], right[0]]; this.yaw = Math.atan2(-right[1], right[0]); this.trim = WHITE; }
  at(u, y, o = 0) { return [this.org[0] + this.right[0] * u + this.out[0] * o, this.base + y, this.org[1] + this.right[1] * u + this.out[1] * o]; }
  /** The same kind of wall, turned by `a` around the point (u, o): the slanted side of a bay */
  turned(u, o, a, half) { const p = this.at(u, 0, o), c = Math.cos(a), s = Math.sin(a), r = this.right, w = this.out, f = new Face(this.env, [p[0], p[2]], [r[0] * c + w[0] * s, r[1] * c + w[1] * s], half, this.base); f.trim = this.trim; return f; }
  quad(a, b, c, d, tint, k = K.paint, uv = null) { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]); this.B.quad(a, b, c, d, uv || [[0, 0], [l, 0], [l, h], [0, h]], col(tint), k); }
  /** A board, beam or box from `o0` to `o1` in front of the wall */
  box(u0, u1, y0, y1, o0, o1, tint, k = K.paint) {
    const p = (u, y, o) => this.at(u, y, o); this.quad(p(u0, y0, o1), p(u1, y0, o1), p(u1, y1, o1), p(u0, y1, o1), tint, k, [[u0, y0], [u1, y0], [u1, y1], [u0, y1]]); if (o1 - o0 < 0.02) return;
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
  /** A row of windows with the same distance */
  row(u0, u1, n, y, w, h, opt) { for (let i = 0; i < n; i++) this.win(n === 1 ? (u0 + u1) / 2 : u0 + ((u1 - u0) * i) / (n - 1), y, w, h, opt); }
  /** Shop window one looks into: `kind` says what is for sale. `n` panes side by side; `over` = a row of small panes on top */
  shop(u0, u1, y0, y1, n, kind, { trim = this.trim, over = 0, base = null, bars = 0.06, o = 0.03 } = {}) {
    const f = 0.11; o = Math.max(o, this.lift((u0 + u1) / 2, (y0 + y1) / 2) + 0.015); this.box(u0 - f, u1 + f, y0 - f, y0, 0, o + 0.09, trim); this.box(u0 - f, u1 + f, y1, y1 + f, 0, o + 0.07, trim); for (const [a, b] of [[u0 - f, u0], [u1, u1 + f]]) this.box(a, b, y0, y1, 0, o + 0.07, trim); const s = Math.floor(Math.abs(this.org[0] * 3.1 + this.org[1] * 1.7 + u0)) * 7, p = (u, y) => this.at(u, y, o), g = y0 > 2.4 ? y0 - 0.55 : 0; /* g: the floor of the room, upstairs too */
    this.quad(p(u0, y0), p(u1, y0), p(u1, y1), p(u0, y1), [(y0 - g) / 4, Math.max(2.8, y1 - g + 0.2) / 8, 0.5], K[kind], [[u0 + s, y0 - g], [u1 + s, y0 - g], [u1 + s, y1 - g], [u0 + s, y1 - g]]); for (let i = 1; i < n; i++) { const u = u0 + ((u1 - u0) * i) / n; this.box(u - bars / 2, u + bars / 2, y0, y1, o, o + 0.05, trim); }
    if (over) { const y = y1 - over; this.box(u0, u1, y - 0.04, y + 0.04, o, o + 0.05, trim); const m = Math.max(2, Math.round((u1 - u0) / 0.32)); for (let i = 1; i < m; i++) { const u = u0 + ((u1 - u0) * i) / m; this.box(u - 0.012, u + 0.012, y, y1, o, o + 0.03, trim); } } if (base) { this.box(u0 - f, u1 + f, 0, y0 - f, 0, o + 0.04, base[1], base[0]); }
  }
  /** Door with its frame; `glass` = how much of it is glass, from the top */
  door(u, w, h, tint, { glass = 0.55, y = 0, two = false, trim = this.trim, frame = 0.13, o = 0, kind = 'goods' } = {}) {
    const a = w / 2; o = Math.max(o, this.lift(u, y + h / 2)); if (frame) { this.box(u - a - frame, u - a, y, y + h + frame, o, o + 0.08, trim); this.box(u + a, u + a + frame, y, y + h + frame, o, o + 0.08, trim); this.box(u - a, u + a, y + h, y + h + frame, o, o + 0.08, trim); } this.box(u - a, u + a, y, y + h, o, o + 0.04, tint);
    const leaves = two ? [[u - a, u], [u, u + a]] : [[u - a, u + a]]; for (const [l, r] of leaves) { const m = 0.12, top = y + h - 0.13, low = glass > 0.9 ? y + 0.24 : y + h * (1 - glass), s = 31, p = (q, v) => this.at(q, v, o + 0.045); if (glass > 0.02) this.quad(p(l + m, low), p(r - m, low), p(r - m, top), p(l + m, top), [0, 0.35, 0.5], K[kind], [[l + s, low - y], [r - 2 * m + s, low - y], [r - 2 * m + s, top - y], [l + s, top - y]]); if (glass < 0.8) this.box(l + m, r - m, y + 0.2, low - 0.14, o + 0.04, o + 0.055, tint); const k = l === u ? l + 0.06 : r - 0.06; this.box(k - 0.02, k + 0.02, y + 0.98, y + 1.12, o + 0.04, o + 0.1, '#b09a62'); }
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
    S.forEach((f, i) => { const w = f.half; f.box(-w, w, y0, y1, -0.02, 0, wall[1], wall[0]); f.box(-w - 0.03, w + 0.03, y1 - 0.2, y1, 0, 0.05, trim); f.box(-w - 0.03, w + 0.03, y0, y0 + 0.13, 0, 0.05, trim); for (const e of [-1, 1]) f.box(e * w - 0.05, e * w + 0.05, y0, y1, 0, 0.03, trim); const m = i === 1 ? n : 1, W = Math.min(0.85, (w * 2) / m - 0.3); if (W > 0.3) for (let j = 0; j < m; j++) f.win(-w + ((j + 0.5) * w * 2) / m, y0 + sill, W, h, { nx: 1, ny: 2, trim }); });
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
  bunting(u0, u1, y, r = 0.42) { const n = Math.max(1, Math.round((u1 - u0) / (r * 2.15))), W = (u1 - u0) / n; for (let i = 0; i < n; i++) { const m = u0 + W * (i + 0.5); [[r, '#a83238'], [r * 0.7, '#ecebe6'], [r * 0.38, '#2f3f6e']].forEach(([q, t], j) => { for (let s = 0; s < 6; s++) { const a = (s / 6) * Math.PI, b = ((s + 1) / 6) * Math.PI, o = 0.1 + j * 0.012, p = (g) => this.at(m - Math.cos(g) * q, y - Math.sin(g) * q * 1.05, o); this.quad(p(a), p(b), this.at(m, y, o), this.at(m, y, o), t, K.cloth); } }); } }
}
