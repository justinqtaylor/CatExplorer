import * as THREE from 'three';
import { lerp, rng, TAU } from '../../../core/util.js';
import { canvasTexture } from '../../../world/textures.js';
import { SEA } from '../layout.js';
import { site } from '../sites.js';
import { word } from './divers.js';
import { aglow, boxGeo } from './parts.js';
import { iron, planks } from './store.js';
import { RoomKit, cbox, cyl, metric, sweep, turn } from './whiterooms.js';

// Willy's Place, the little bar on the shore south of the Brown House: a counter all the way round, flaps of corrugated iron held up by sloping sticks, green inside, small bulbs along the roof, and chairs in a row that look at the sea. The things to do are in ../willytoys.js.
// Local +x is north, where most people come from, +z looks inland. Everything is counted from the middle of the bar, y from the sand.

const HALF = Math.PI / 2, G = 0.07;
/** What the things to do have to know. The counter runs from `in` to `out`, counted from the middle, she walks at `mid`. */
export const BAR = { floor: G, top: G + 1.08, in: 1.44, out: 1.9, mid: 1.69, stool: G + 0.74, keeper: { x: 0.36, z: -0.12, seat: G + 0.82 }, guests: [[2.31, -0.62], [2.33, 0.24]], free: [[2.3, 1.16], [-0.62, 2.31]], turning: [0.52, 2.33] };
/** The chairs toward the sea: x, z, turn, which paint. Somebody sits in the third one. */
export const CHAIRS = [[4.05, -3.5, -0.1, 0], [5.0, -3.75, -0.03, 1], [5.95, -3.85, 0.02, 2], [6.9, -3.77, 0.08, 1], [7.82, -3.5, 0.15, 3]], TAKEN = 2, LOW = 0.385;
const POST = 1.39, ROOF = 1.96, FLAP = { d: 1.6, y: 2.5, l: 1.2, t: 0.13, w: 2.62 }, roof = (z) => 2.68 + 0.03 * z;

const colors = (m) => { const { paint: p, wood: w, tin } = m; return { ...m.c, white: [0xdcdcd2, 0xd2d3c8, 0xe2e1d6].map((h) => w(h, 0.42)), post: w(0xe0ddd2, 0.4), mint: w(0xb9d8b4, 0.2), green: [0x6fae6d, 0x68a767, 0x78b475].map((h) => w(h, 0.12)), ceiling: w(0x8cc188, 0.1), top: [w(0x5b3a26, 1), w(0x644029, 1)], dark: w(0x2c2019, 1), stool: w(0x37271d, 1), fascia: w(0x4a4038, 1), floor: [0x8f8373, 0x82776a, 0x998d7c, 0x887c6c].map((h) => w(h, 1)), under: w(0x211b15, 1), iron: tin(0xc3c5c0, 0.12), roof: tin(0xb9bbb6, 0.2), chairs: [0x3f8f93, 0x9a7a55, 0x4c7fae, 0xd9d6ca].map((h) => w(h, h === 0x9a7a55 ? 1 : 0.28)), bench: w(0xe9e7de, 0.25), wire: p(0x1e1f1f, 0.8), metal: p(0xb4b8b8, 2.35), red: p(0xc2492f, 0.55), buoy: p(0xf0ece0, 0.55), rope: m.cloth(0xc9b88e, 0), cool: p(0x3f79b5, 0.5), lid: p(0xeceae2, 0.5), jar: [0xb8482e, 0xd9a637, 0x5d8a3c, 0xe8e2d0, 0x7b4a2c].map((h) => p(h, 0.35)), lime: p(0x86a83a, 0.5), paper: p(0xf4f1e8, 0.85), steel: p(0xb9bcbc, 2.3) }; };
const board = (k, m, w, h, t, x, y, z, rx = 0, ry = 0, rz = 0) => k.add(m, metric(cbox(w, h, t, Math.min(0.006, t * 0.3)), true), x, y, z, rx, ry, rz);
/** The four sides, one after the other: 0 toward the land, 1 north, 2 the sea, 3 south. u runs along a side, d is how far out. */
const out = (a, u, d) => { const s = Math.sin(a * HALF), c = Math.cos(a * HALF); return [d * s + u * c, d * c - u * s]; };
const on = (k, m, geo, a, u, y, d, rx = 0, rz = 0) => { const [x, z] = out(a, u, d); return k.add(m, geo.rotateZ(rz).rotateX(rx).rotateY(a * HALF), x, y, z); };

/** The floor of old boards, laid straight on the sand. No two end at the same place. */
function floor(k, c) {
  const R = rng(19), x0 = -2.35, x1 = 3.35, z0 = -2.45, n = 30, w = 0.178; for (let i = 0; i < n; i++) { const a = x0 + R.range(-0.16, 0.1), b = x1 + R.range(-0.2, 0.22), cut = i % 3 === 1 ? R.range(0.2, 2.6) : null, z = z0 + (i + 0.5) * w; for (const [p, q] of cut === null ? [[a, b]] : [[a, cut - 0.003], [cut + 0.003, b]]) board(k, c.floor[(R() * 4) | 0], q - p, 0.034, w - R.range(0.006, 0.014), (p + q) / 2, G - 0.017 - R() * 0.004, z, 0, R.range(-0.002, 0.002)); }
  const zm = z0 + (n * w) / 2; k.box(c.under, x1 - x0 - 0.5, 0.3, n * w - 0.05, (x0 + x1) / 2, G - 0.336, zm, { solid: false }); for (const e of [x0 + 0.3, 0.4, x1 - 0.35]) k.box(c.dark, 0.07, 0.2, n * w - 0.02, e, G - 0.234, zm, { solid: false }); k.solid(x1 - x0, n * w, (x0 + x1) / 2, zm, G, -0.35);
}

/** Boards up to the counter, white outside and green inside, the counter itself, and the posts. f: what is so thin that the camera looks past it. */
function counter(k, f, c) {
  const R = rng(23), W = 1.52, I = 1.42, top = () => BAR.top - 0.05; for (const [lie, s] of [['front', 1], ['back', -1], ['right', 1], ['left', -1]]) { planks(k, c.white, lie, s * W, -W, W, G - 0.02, top, [], R); planks(k, c.green, { front: 'back', back: 'front', right: 'left', left: 'right' }[lie], s * I, -I, I, G - 0.02, top, [], R); }
  for (let a = 0; a < 4; a++) {
    const [x, z] = out(a, 0, 1.47), across = a % 2 === 0, l = across ? 2 * BAR.out : 2 * BAR.in; k.solid(across ? 3.04 : 0.1, across ? 0.1 : 3.04, x, z, BAR.top - 0.05, 0);
    const w = (BAR.out - BAR.in) / 2; for (let i = 0; i < 2; i++) on(k, c.top[(a + i) % 2], metric(cbox(l - 0.003, 0.04, w - 0.003, 0.007), true), a, 0, BAR.top - 0.02, BAR.in + (i + 0.5) * w); { const [p, q] = out(a, 0, BAR.mid - 0.02); k.solid(across ? l : BAR.out - BAR.in, across ? BAR.out - BAR.in : l, p, q, BAR.top, BAR.top - 0.06, 0, 'nocam'); }
    on(k, c.dark, metric(cbox(2 * W - 0.1, 0.07, 0.03, 0.004), true), a, 0, BAR.top - 0.08, W + 0.018); on(k, c.dark, metric(cbox(2 * BAR.in, 0.05, 0.034, 0.005), true), a, 0, BAR.top - 0.026, BAR.in - 0.0155); on(k, c.white[1], metric(cbox(2 * W + 0.02, 0.1, 0.022, 0.004), true), a, 0, G + 0.05, W + 0.012); for (const u of [-1.05, 0, 1.05]) { const [p, q] = out(a, u, W + 0.02), [r, s] = out(a, u, BAR.out - 0.06); k.beam(c.dark, [p, BAR.top - 0.33, q], [r, BAR.top - 0.045, s], 0.045); }
    // A post at every corner, a second, shorter one beside it where the flap ends
    const [px, pz] = [POST * (a === 0 || a === 1 ? 1 : -1), POST * (a === 0 || a === 3 ? 1 : -1)]; f.box(c.post, 0.13, roof(pz) - G + 0.02, 0.13, px, G - 0.03, pz, { solid: false }); k.cylinder(px, pz, 0.075, roof(pz), BAR.top - 0.1, 'nocam');
  }
  // The way in for whoever works here: a low door in the south wall
  { const h = 0.9, w = 0.72, y = G + 0.06; for (let i = 0; i < 4; i++) on(k, c.mint, metric(cbox(w / 4 - 0.005, h, 0.024, 0.004), true), 3, -0.62 + (i - 1.5) * (w / 4), y + h / 2, W + 0.026); for (const v of [0.14, h - 0.14]) { on(k, c.mint, metric(cbox(w - 0.02, 0.075, 0.018, 0.004), true), 3, -0.62, y + v, W + 0.046); on(k, c.wire, boxGeo(0.12, 0.035, 0.008), 3, -0.62 - w / 2 + 0.05, y + v, W + 0.058); } on(k, c.steel, cyl(0.016, 0.03, 10), 3, -0.62 + w / 2 - 0.06, y + h / 2, W + 0.05, HALF); }
}

/** The roof with its green ceiling, and the flaps: three stand open, the one at the back stays shut, because the shelves are behind it. */
function above(k, f, c) {
  const R = rng(31), e = ROOF; iron(k, c.roof, -e - 0.04, e + 0.04, [e + 0.05, roof(e) + 0.07], [-e - 0.05, roof(-e) + 0.07], 1, 5); for (let i = 0; i < 20; i++) { const w = (2 * e - 0.04) / 20, x = -e + 0.02 + (i + 0.5) * w; k.beam(c.ceiling, [x, roof(-e) + 0.03, -e + 0.02], [x, roof(e) + 0.03, e - 0.02], w - 0.004, 0.02); }
  for (let i = 0; i < 6; i++) { const x = lerp(-POST, POST, i / 5); k.beam(c.mint, [x, roof(-e) - 0.025, -e + 0.03], [x, roof(e) - 0.025, e - 0.03], 0.045, 0.09); } k.solid(2 * e, 2 * e, 0, 0, [roof(-e) + 0.08, roof(e) + 0.08], roof(-e) - 0.02);
  for (let a = 0; a < 4; a++) { const y = a === 0 ? roof(POST) : a === 2 ? roof(-POST) : roof(0), tilt = a === 1 ? -0.03 : a === 3 ? 0.03 : 0; on(k, c.mint, metric(cbox(2 * POST, 0.12, 0.05, 0.005), true), a, 0, y - 0.13, POST, 0, tilt); on(k, c.fascia, metric(cbox(2 * e + 0.09, 0.14, 0.028, 0.005), true), a, 0, (a % 2 ? roof(0) : roof(a ? -e : e)) + 0.005, e + 0.016, 0, tilt); }
  for (const a of [0, 1, 2]) {
    const { d, y, l, t, w } = FLAP, s = Math.sin(t), q = Math.cos(t), part = (m, geo, u, v, o) => { geo.translate(u, v, o).rotateX(t); return on(k, m, geo, a, 0, y, d); }; iron({ add: (m, g) => on(k, m, g, a, 0, 0, 0) }, c.iron, -w / 2 - 0.02, w / 2 + 0.02, [d + (l + 0.03) * q, y - (l + 0.03) * s + 0.045], [d - 0.03, y + 0.05], 1, 5);
    for (let i = 0; i < 8; i++) part(c.mint, metric(cbox(w / 8 - 0.005, 0.014, l - 0.02, 0.003), true), -w / 2 + (i + 0.5) * (w / 8), 0.022, l / 2); for (const o of [0.05, l / 2, l - 0.05]) part(c.post, metric(cbox(w - 0.02, 0.035, 0.07, 0.004), true), 0, -0.003, o); for (const u of [-w / 2 + 0.035, w / 2 - 0.035]) part(c.post, metric(cbox(0.07, 0.034, l - 0.03, 0.004), true), u, -0.006, l / 2); for (const u of [-0.9, 0, 0.9]) part(c.wire, cyl(0.014, 0.12, 8).rotateZ(HALF), u, 0.03, -0.012);
    for (const u of [-1.365, 1.365]) { const [p, r] = out(a, u, POST + 0.088), [x, z] = out(a, u * 0.92, d + (l - 0.16) * q); f.beam(c.post, [p, 1.72, r], [x, y - (l - 0.16) * s - 0.012, z], 0.05, 0.05); on(f, c.wire, boxGeo(0.045, 0.03, 0.012), a, u, 1.735, POST + 0.071); }
    { const m = d + (l * q) / 2, [x, z] = out(a, 0, m); k.solid(w, l * q, x, z, [y + 0.06, y - l * s + 0.06], y - l * s - 0.02, a * HALF); }
  }
  // The shut one, with two laths across it
  planks(k, c.white, 'left', -1.5, -1.325, 1.325, BAR.top + 0.002, () => 2.55, [], R); planks(k, c.green, 'right', -1.44, -1.325, 1.325, BAR.top + 0.002, () => 2.56, [], R); for (const y of [BAR.top + 0.18, 2.36]) on(k, c.white[2], metric(cbox(2.6, 0.08, 0.022, 0.004), true), 3, 0, y, 1.512); k.solid(0.09, 2.78, -1.47, 0, 2.6, BAR.top - 0.06);
}

/** Small bulbs on a wire along all four edges of the roof, and two larger ones inside. By day one hardly sees that they are on. */
function lights(k, c) {
  const R = rng(5), glow = aglow(0xfff2dc, 0.75), e = ROOF + 0.05, n = 4, j = 5; for (let a = 0; a < 4; a++) { const y0 = (u) => { const [, z] = out(a, u, e); return roof(z) + 0.085; }; let last = null; for (let i = 0; i <= n * j; i++) { const u = lerp(-e, e, i / (n * j)), t = (i % j) / j, y = y0(u) - 0.15 * t * (1 - t) + R.range(-0.003, 0.003), [x, z] = out(a, u, e), p = [x, y, z]; if (last) k.beam(c.wire, last, p, 0.006); last = p; if (i === n * j) break; const q = R.range(-0.4, 0.4); on(k, c.wire, cyl(0.008, 0.022, 6), a, u, y - 0.013, e); on(k, glow, turn([[0, -0.046], [0.009, -0.043], [0.0155, -0.03], [0.014, -0.013], [0.007, 0], [0, 0]], 8), a, u, y - 0.022, e + 0.002, 0, q * 0.4); } }
  for (const [x, z] of [[0.62, -0.62], [-0.3, 0.72]]) { const y = roof(z) - 0.26; k.beam(c.wire, [x, y + 0.05, z], [x, roof(z) + 0.02, z], 0.007); k.add(c.wire, cyl(0.02, 0.06, 12), x, y + 0.03, z); k.add(glow, turn([[0, -0.1], [0.018, -0.097], [0.032, -0.08], [0.036, -0.058], [0.03, -0.035], [0.016, -0.012], [0.014, 0], [0, 0]], 14), x, y, z); }
}

/** A stool: a round seat, four legs that stand apart, and a ring for the feet. */
function stool(k, c, x, z, seat = true) {
  const h = BAR.stool; if (seat) k.add(c.stool, metric(turn([[0, -0.038], [0.148, -0.038], [0.166, -0.026], [0.168, -0.012], [0.158, -0.002], [0, 0]], 26), false), x, h, z); const r = (y) => lerp(0.185, 0.118, (y - G) / (h - G)); for (let i = 0; i < 4; i++) { const a = i * HALF + 0.785, s = Math.sin(a), q = Math.cos(a); k.beam(c.stool, [x + s * r(G) * 1.2, G, z + q * r(G) * 1.2], [x + s * r(h) * 1.2, h - 0.036 - (seat ? 0 : 0.05), z + q * r(h) * 1.2], 0.034); for (const y of [G + 0.29, G + 0.5]) { const o = r(y) * 1.2, b = a + HALF, yy = y + (i % 2) * 0.035; k.beam(c.stool, [x + s * o, yy, z + q * o], [x + Math.sin(b) * o, yy, z + Math.cos(b) * o], 0.022); } }
  if (!seat) { k.add(c.stool, metric(cbox(0.27, 0.03, 0.27, 0.006), true), x, h - 0.085, z); k.add(c.steel, cyl(0.017, 0.07, 14), x, h - 0.055, z); } k.cylinder(x, z, 0.16, h, 0, 'nocam');
}

/** What stands behind the counter and on it: nothing in her way, all of it at the inner edge. */
function things(k, c, glass) {
  const R = rng(12), x = -1.33; for (const y of [1.46, 1.8, 2.13]) { board(k, c.mint, 0.2, 0.024, 2.56, x, y - 0.012, 0); for (const z of [-1.1, 0, 1.1]) k.beam(c.mint, [x - 0.095, y - 0.13, z], [x + 0.08, y - 0.026, z], 0.02); }
  const tumbler = (h, r) => turn([[0, 0.004], [r * 0.78, 0], [r * 0.82, 0.006], [r, h], [r - 0.003, h], [r * 0.76, 0.012], [0, 0.012]], 14); for (let i = 0; i < 11; i++) k.add(glass, tumbler(0.12, 0.034), x + (i % 2) * 0.075 - 0.035, 1.46, -1.15 + i * 0.105); for (let i = 0; i < 7; i++) k.add(glass, tumbler(0.09, 0.037), x + (i % 2) * 0.075 - 0.035, 1.46, 0.3 + i * 0.11);
  for (let i = 0; i < 14; i++) { const z = -1.17 + i * 0.125 + R.range(-0.015, 0.015), r = R.range(0.036, 0.048), h = R.range(0.1, 0.16), y = i % 2 ? 1.8 : 2.13; k.add(c.jar[(R() * 5) | 0], turn([[0, 0], [r, 0], [r, h * 0.82], [r * 0.8, h * 0.92], [0, h * 0.92]], 14), x, y, z); k.add(c.steel, cyl(r * 0.82, 0.016, 14), x, y + h * 0.93, z); } for (let i = 0; i < 5; i++) k.add(c.paper, turn([[0, 0], [0.06, 0], [0.105, 0.016], [0.108, 0.019], [0, 0.012]], 20), x, 1.8 + i * 0.011, 0.86); { const y = 2.13, z = 0.86; k.add(c.wire, cbox(0.1, 0.15, 0.26, 0.012), x, y + 0.075, z); k.add(c.steel, cyl(0.045, 0.006, 20), x + 0.051, y + 0.07, z - 0.06, 0, 0, HALF); k.beam(c.steel, [x, y + 0.15, z + 0.1], [x - 0.02, y + 0.37, z + 0.16], 0.004); }
  // The cooler and a crate on the floor
  { const z = -0.95, q = -1.02; k.add(c.cool, cbox(0.42, 0.36, 0.66, 0.03), q, G + 0.18, z); k.add(c.lid, cbox(0.45, 0.07, 0.69, 0.024), q, G + 0.395, z); k.solid(0.45, 0.69, q, z, G + 0.43, 0, 0, 'nocam'); for (let i = 0; i < 3; i++) { for (const s of [-1, 1]) { board(k, c.fascia, 0.44, 0.085, 0.016, -1.05, G + 0.07 + i * 0.11, 1.05 + s * 0.17); board(k, c.fascia, 0.016, 0.085, 0.33, -1.05 + s * 0.21, G + 0.07 + i * 0.11, 1.05); } } for (let i = 0; i < 14; i++) k.add(c.lime, new THREE.SphereGeometry(0.036, 10, 8), -1.05 + R.range(-0.15, 0.15), G + 0.29 + R() * 0.03, 1.05 + R.range(-0.11, 0.11)); board(k, c.fascia, 0.4, 0.015, 0.32, -1.05, G + 0.26, 1.05); k.solid(0.46, 0.36, -1.05, 1.05, G + 0.34, 0, 0, 'nocam'); }
  // On the counter: a glass of lemonade for one guest, and for the other one something stronger, with a bottle and the glasses he has finished, a bowl of limes, napkins, two shakers
  const y = BAR.top, d = BAR.in + 0.06; { const u = BAR.guests[0][1] + 0.14; k.add(glass, tumbler(0.135, 0.034), d, y, u); k.add(c.jar[1], turn([[0, 0.012], [0.026, 0.012], [0.03, 0.098], [0, 0.098]], 14), d, y, u); k.beam(c.red, [d - 0.012, y + 0.02, u], [d + 0.026, y + 0.19, u + 0.02], 0.006); }
  { const u = BAR.guests[1][1]; for (const [a, b] of [[0, 0.12], [0.02, 0.33], [-0.05, 0.42], [0.045, 0.43]]) k.add(glass, tumbler(0.09, 0.037), d + a, y, u + b); k.add(c.jar[4], turn([[0, 0.012], [0.028, 0.012], [0.031, 0.042], [0, 0.042]], 14), d, y, u + 0.12); k.add(c.jar[4], turn([[0, 0], [0.038, 0], [0.041, 0.006], [0.041, 0.15], [0.034, 0.175], [0.015, 0.2], [0.014, 0.25], [0, 0.25]], 18), d - 0.015, y, u + 0.235); k.add(c.paper, turn([[0.0415, 0.045], [0.0418, 0.046], [0.0418, 0.118], [0.0415, 0.119]], 18), d - 0.015, y, u + 0.235); k.add(c.steel, cyl(0.016, 0.022, 12), d - 0.015, y + 0.258, u + 0.235); }
  { const [p, q] = out(0, -0.35, d + 0.01); k.add(c.lid, turn([[0, 0.004], [0.045, 0], [0.085, 0.05], [0.09, 0.052], [0.05, 0.008], [0, 0.012]], 20), p, y, q); for (const [a, b, h] of [[0, 0, 0.04], [0.045, 0.02, 0.052], [-0.03, 0.035, 0.05], [-0.02, -0.04, 0.052], [0.01, 0.0, 0.088]]) k.add(c.lime, new THREE.SphereGeometry(0.029, 12, 9), p + a, y + h, q + b); } { const [p, q] = out(0, 0.95, d); k.add(c.steel, cbox(0.13, 0.1, 0.055, 0.008), p, y + 0.05, q); k.add(c.paper, cbox(0.115, 0.03, 0.035, 0.004), p, y + 0.108, q); for (const [u, m] of [[0.13, c.lid], [0.175, c.jar[4]]]) { k.add(m, turn([[0, 0], [0.018, 0], [0.015, 0.06], [0, 0.06]], 12), p - u, y, q); k.add(c.steel, cyl(0.016, 0.014, 12), p - u, y + 0.066, q); } }
  { const [p, q] = out(2, 0.5, d + 0.01); k.add(c.wire, cbox(0.2, 0.012, 0.15, 0.004), p, y + 0.006, q); for (let i = 0; i < 4; i++) k.add(c.paper, cbox(0.1, 0.005, 0.1, 0.001), p, y + 0.015 + i * 0.005, q, 0, 0.1 * i); }
}

/** A life ring on the shut side, and the board with the name under the roof on the north side. */
function hangings(k, c) {
  const r = 0.225, y = 2.02; for (let i = 0; i < 8; i++) on(k, i % 2 ? c.red : c.buoy, new THREE.TorusGeometry(r, 0.055, 12, 10, TAU / 8).rotateZ((i * TAU) / 8 + 0.2), 3, 0.62, y, 1.58); on(k, c.rope, sweep(Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * TAU, s = r + 0.06 + 0.026 * Math.abs(Math.sin(a * 2)); return [Math.cos(a) * s, Math.sin(a) * s, 0.015]; }), () => [0.006, 0.006], { n: 60, m: 6 }), 3, 0.62, y, 1.58); on(k, c.wire, cyl(0.007, 0.09, 6), 3, 0.62, y + r + 0.07, 1.54, HALF);
  const w = 1.36, h = 0.25, tex = canvasTexture(1024, 188, (g) => { g.fillStyle = '#e9e4d2'; g.fillRect(0, 0, 1024, 188); const R = rng(9); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '120,104,80' : '255,252,240'},${0.03 + R() * 0.06})`; g.fillRect(R() * 1024, R() * 188, 20 + R() * 160, 1 + R() * 2); } g.strokeStyle = '#3f7f55'; g.lineWidth = 7; g.strokeRect(13, 13, 998, 162); word(g, "WILLY'S PLACE", 58, 48, 94, '#2f6f4a', 0.135, 906); for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(214,206,184,${0.3 + R() * 0.5})`; g.fillRect(R() * 1024, R() * 188, 2 + R() * 9, 1 + R() * 3); } }); tex.anisotropy = 8;
  // It hangs from the outer edge of the flap, so that one can read it from the beach
  const { d, y: fy, l, t } = FLAP, e = d + (l - 0.03) * Math.cos(t), top = fy - l * Math.sin(t) - 0.035, m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75, envMapIntensity: 0.5 }); on(k, m, new THREE.PlaneGeometry(w, h), 1, 0, top - h / 2 - 0.045, e + 0.0125); on(k, c.white[2], metric(cbox(w + 0.02, h + 0.02, 0.022, 0.004), true), 1, 0, top - h / 2 - 0.045, e); for (const u of [-0.55, 0.55]) on(k, c.wire, cyl(0.004, 0.07, 6), 1, u, top - 0.02, e);
}

/** A low chair of boards with broad arms, as on every beach: the back leans, the seat falls a little to the rear. */
function chair(k, c, x, z, ry, y, m) {
  const cs = Math.cos(ry), sn = Math.sin(ry), put = (w, h, d, u, v, o, rx = 0, rz = 0) => k.add(m, metric(cbox(w, h, d, 0.005), true).rotateZ(rz).rotateX(rx).rotateY(ry), x + u * cs + o * sn, y + v, z - u * sn + o * cs);
  for (let i = 0; i < 6; i++) { const o = 0.27 - i * 0.092; put(0.54, 0.02, 0.084, 0, LOW - 0.012 - i * 0.012, o, -0.13); } for (const s of [-1, 1]) { put(0.026, 0.1, 0.98, s * 0.258, 0.18, -0.13, -0.32); put(0.026, 0.66, 0.1, s * 0.284, 0.24, 0.24); put(0.125, 0.022, 0.72, s * 0.325, 0.572, 0.0); put(0.026, 0.1, 0.09, s * 0.3, 0.51, 0.23); } put(0.54, 0.09, 0.022, 0, 0.32, 0.302);
  for (let i = -2; i <= 2; i++) { const h = 0.76 - Math.abs(i) * 0.055; put(0.1, h, 0.018, i * 0.106, 0.28 + (h / 2) * 0.92, -0.225 - (h / 2) * 0.38, -0.39); } put(0.6, 0.07, 0.022, 0, 0.55, -0.355, -0.1); put(0.5, 0.06, 0.022, 0, 0.82, -0.47, -0.39);
  k.solid(0.56, 0.5, x + 0.04 * sn, z + 0.04 * cs, y + LOW, y + 0.02, ry, 'nocam'); k.solid(0.56, 0.12, x - 0.34 * sn, z - 0.34 * cs, y + 0.94, y + 0.1, ry, 'nocam'); for (const s of [-1, 1]) k.solid(0.12, 0.7, x + s * 0.325 * cs, z - s * 0.325 * sn, y + 0.583, y + 0.55, ry, 'nocam');
}

export function buildWilly(level, mats) {
  const s = site('willy'), at = { x: s.x, y: SEA + s.y, z: s.z, yaw: s.yaw }, k = new RoomKit(level.physics, at), f = new RoomKit(null, at), c = colors(mats), gy = (x, z) => { const p = k.world(x, 0, z); return level.heightAt(p.x, p.z) - at.y; };
  const glass = new THREE.MeshStandardMaterial({ color: 0xe9f3f2, roughness: 0.05, transparent: true, opacity: 0.3, envMap: level.env, envMapIntensity: 1.1, side: THREE.DoubleSide, depthWrite: false }); glass.userData.noCast = true;
  floor(k, c); counter(k, f, c); above(k, f, c); lights(f, c); things(k, c, glass); hangings(k, c);
  for (const [x, z] of [...BAR.guests, ...BAR.free]) stool(k, c, x, z); stool(k, c, ...BAR.turning, false);
  // The stool behind the counter is higher: whoever sits there sees over it
  { const { x, z, seat } = BAR.keeper; k.add(c.stool, metric(cbox(0.36, 0.05, 0.36, 0.012), true), x, seat - 0.025, z); for (const a of [-1, 1]) for (const b of [-1, 1]) k.beam(c.stool, [x + a * 0.19, G, z + b * 0.19], [x + a * 0.14, seat - 0.05, z + b * 0.14], 0.036); for (const b of [-1, 1]) { k.beam(c.stool, [x - 0.17, G + 0.36, z + b * 0.17], [x + 0.17, G + 0.36, z + b * 0.17], 0.024); k.beam(c.stool, [x + b * 0.17, G + 0.42, z - 0.17], [x + b * 0.17, G + 0.42, z + 0.17], 0.024); } }
  // The row toward the sea, and a white bench behind it
  const chairs = CHAIRS.map(([x, z, a, m]) => { const y = gy(x, z), ry = Math.PI + a; chair(k, c, x, z, ry, y, c.chairs[m]); return { x, z, y, ry }; });
  { const x = 5.5, z = -1.5, y = gy(x, z), l = 1.7, put = (w, h, d, u, v, o, rx = 0) => k.add(c.bench, metric(cbox(w, h, d, 0.005), true).rotateX(rx), x + u, y + v, z - o); for (let i = 0; i < 3; i++) put(l, 0.034, 0.125, 0, 0.43, 0.14 - i * 0.135); for (let i = 0; i < 2; i++) put(l, 0.11, 0.026, 0, 0.62 + i * 0.16, -0.23 - i * 0.03, 0.17); for (const u of [-0.72, 0, 0.72]) { put(0.05, 0.56, 0.08, u, 0.14, 0.14); put(0.05, 1.02, 0.07, u, 0.36, -0.215, 0.12); put(0.05, 0.08, 0.42, u, 0.37, 0); } k.solid(l, 0.42, x, z, y + 0.447, y + 0.02, 0, 'nocam'); k.solid(l, 0.09, x, z + 0.25, y + 0.86, y + 0.1, 0, 'nocam'); }
  k.finish(level.scene); f.finish(level.scene); f.group.traverse((m) => { m.userData.noWall = true; }); for (const g of [k.group, f.group]) level.fades.push({ m: g, x: at.x, z: at.z, r: 0, from: 0, to: 420 });
  // The seat that turns: its own small piece, an iron plate below it
  const [tx, tz] = BAR.turning, p = k.world(tx, BAR.stool, tz), q = new RoomKit(null, { x: p.x, y: p.y, z: p.z, yaw: at.yaw }); q.add(c.stool, metric(turn([[0, -0.034], [0.15, -0.034], [0.17, -0.024], [0.172, -0.012], [0.16, -0.002], [0, 0]], 28), false)); for (const a of [-1, 1]) q.add(c.chairs[1], metric(cbox(0.012, 0.0024, 0.24, 0.001), true), a * 0.05, 0.0002, 0); q.finish(level.scene); level.fades.push({ m: q.group, x: at.x, z: at.z, r: 0, from: 0, to: 120 });
  return { k, at, chairs, seat: { group: q.group, pos: p } };
}
