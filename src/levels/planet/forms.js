import { lerp, smooth } from '../../core/util.js';
import { hour, regions } from './hours.js';
import { noise3 as n3 } from './ball.js';

// The shapes of the land, one for each part of the ball, so that one knows where one is by the ground alone: soft terraces in the morning, plains with a dry riverbed at noon and dunes in the middle of them, a bog in the evening, and frost in the middle of the night.
// `shape` in ball.js asks here before it puts in the mountain, the lakes and the level places, so all of those stay exactly where they are. Straight ahead from the start a lane stays as it was.

const RAD = 250, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (v) => { const l = Math.hypot(...v); return v.map((c) => c / l); };
/** The same as `at` in ball.js, which is not there yet when this file is read. */
const at = (ahead, left) => { const a = ahead / RAD, b = left / RAD; return [Math.sin(b), Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a)]; };
/** Where the sand is: the middle of it, how far it reaches, and which way the wind blows there. The water between the dunes lies at `pool`. */
export const DUNES = { d: at(203, 112), r: 80, wind: null, along: null, pool: at(196, 108) }; { const d = DUNES.d, e = unit(cross(d, unit([0.35, 0.2, -1]))); DUNES.along = e; DUNES.wind = unit(cross(e, d)); }
const far = (d, x, y, z) => { const c = d[0] * x + d[1] * y + d[2] * z; return c < 0.8 ? 999 : RAD * Math.acos(Math.min(1, c)); }, r = {};
/** The springs in the hills, from the highest to the lowest: where, how wide, and how high the water stands. `stepped` makes a level place for each. */
export const SPRINGS = [[51, 40, 1.7, 7.95], [52.6, 45.7, 2.1, 6.7], [50.4, 51.5, 2.5, 5.3], [52.4, 57.2, 2.0, 3.85], [50.8, 62.6, 2.8, 2.55]].map(([a, l, r, y]) => ({ d: at(a, l), r, y }));
const stepped = (x, y, z, h) => { const e = far(SPRINGS[2].d, x, y, z); if (e > 22) return h; for (const s of SPRINGS) { const m = far(s.d, x, y, z); if (m < s.r + 2.6) h = lerp(h, s.y - 0.42, smooth(s.r + 2.6, s.r + 0.6, m)); } return h; };
/** How much a place belongs to the dunes, 0 to 1. */
export function dunesAt(x, y, z) { const s = far(DUNES.d, x, y, z); return s > DUNES.r * 1.25 ? 0 : smooth(1, 0.72, s / DUNES.r + 0.30 * n3(x * 9 + 5, y * 9, z * 9)) * smooth(9, 24, Math.abs(RAD * Math.asin(x))); }
/** One dune after another: up slowly on the side the wind comes from, and down steeply behind the edge. Gives back 0 to 1, and `f`: where on it one is (the edge is at 0.74). */
function dune(x, y, z) { const { d, wind: w } = DUNES, u = ((x - d[0]) * w[0] + (y - d[1]) * w[1] + (z - d[2]) * w[2]) * RAD, q = u / 27 + 0.75 * n3(x * 6, y * 6 + 3, z * 6) + 0.16 * n3(x * 17, y * 17, z * 17 + 8), f = q - Math.floor(q); return f < 0.74 ? Math.pow(f / 0.74, 1.35) * (1.25 - 0.25 * (f / 0.74)) : 0.5 + 0.5 * Math.cos(((f - 0.74) / 0.26) * Math.PI); }
/** The bog between the evening hills and the salt lake: where, and how far it reaches. Long winding ridges of moss lie across it, as in the bogs of the far north, with still water between them. */
export const BOG = { d: at(612, -82), r: 47 }; { const d = BOG.d, a = unit(cross([1, 0, 0], d)); BOG.ahead = a; BOG.left = unit(cross(d, a)); }
/** How much a place belongs to the bog, 0 to 1. */
export function bogAt(x, y, z) { const s = far(BOG.d, x, y, z); return s > BOG.r * 1.5 ? 0 : smooth(1.16, 0.80, s / BOG.r + 0.26 * n3(x * 8 + 3, y * 8, z * 8 + 1)); }
/** Its ground. The ridges are high enough to walk on with dry paws, and here and there one is tied to the next. */
function ridges(x, y, z) { const { d, ahead: e, left: f } = BOG, dot = (w) => ((x - d[0]) * w[0] + (y - d[1]) * w[1] + (z - d[2]) * w[2]) * RAD, wave = (q) => Math.abs(q - Math.floor(q) - 0.5) * 2, u = dot(e), v = dot(f), a = wave(u / 10.5 + 0.95 * n3(x * 7 + 1, y * 7, z * 7) + 0.24 * n3(x * 23, y * 23 + 4, z * 23)), b = wave(v / 19 + 0.8 * n3(x * 9, y * 9 + 8, z * 9) + 0.2 * n3(x * 27, y * 27, z * 27 + 6)), k = Math.max(smooth(0.34, 0.80, a), 0.96 * smooth(0.66, 0.92, b)); return lerp(-0.95, 0.92 + 0.34 * n3(x * 26 + 2, y * 26, z * 26) + 0.26 * n3(x * 70, y * 70 + 2, z * 70) + 0.26 * n3(x * 140, y * 140, z * 140 + 2), k); }
/** The coldest spot of all, where the sun and the big neighbor are both farthest away: a pond that is frozen as clear as glass, `y` the height of the ice, and around it ground that the frost has pulled apart into fields with raised edges. */
export const COLD = { d: at(1050, -90), r: 58, y: 4.2 }; { const d = COLD.d, a = unit(cross([1, 0, 0], d)); COLD.ahead = a; COLD.left = unit(cross(d, a)); }
/** How much a place belongs to it, 0 to 1. */
export function coldAt(x, y, z) { const s = far(COLD.d, x, y, z); return s > COLD.r * 1.5 ? 0 : smooth(1.10, 0.74, s / COLD.r + 0.24 * n3(x * 8 + 6, y * 8, z * 8 + 2)); }
const seed = (i, j, k) => { const s = Math.sin(i * 1.271 + j * 3.117 + k * 2.41 + 0.5) * 43.758; return s - Math.floor(s); }, FIELD = 9.6;
/** How far it is to the crack between two of the fields, in meters. The same as `fieldAt` below. */
function fieldAt(u, v) { const a = u / FIELD, b = v / FIELD, i0 = Math.floor(a), j0 = Math.floor(b), p = []; let bx = 0, by = 0, bd = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const x = i0 + i + 0.5 + (seed(i0 + i, j0 + j, 0) - 0.5) * 0.8 - a, y = j0 + j + 0.5 + (seed(i0 + i, j0 + j, 1) - 0.5) * 0.8 - b, d = x * x + y * y; p.push([x, y]); if (d < bd) { bd = d; bx = x; by = y; } } let e = 9; for (const [x, y] of p) { const l = Math.hypot(x - bx, y - by); if (l > 0.01) e = Math.min(e, ((x + bx) * (x - bx) + (y + by) * (y - by)) / (2 * l)); } return e * FIELD; }
/** Where a place is as seen from the pond: `u` ahead and `v` to the left of its middle, and how far it is from the shore, less than 0 on the ice. */
export const pond = (x, y, z, o = {}) => { const { d, ahead: e, left: f } = COLD, dot = (w) => ((x - d[0]) * w[0] + (y - d[1]) * w[1] + (z - d[2]) * w[2]) * RAD, u = (o.u = dot(e)), v = (o.v = dot(f)); o.s = Math.hypot(u, v) - rim(Math.atan2(v, u)); return o; }, rim = (w) => 17 + 2.6 * Math.sin(w * 2 + 0.6) + 1.7 * Math.sin(w * 3 + 2.1) + 0.9 * Math.sin(w * 5 + 4);
export { rim as shoreOf };
const po = {};
/** `h` is the land without the cold. */
function frozen(x, y, z, h) {
  const { u, v, s } = pond(x, y, z, po); if (s < 0) return COLD.y - 0.30 * smooth(0, -1.4, s) - 2.9 * smooth(-0.6, -10, s) + 0.35 * n3(x * 40, y * 40, z * 40) * smooth(-1, -6, s);
  const e = fieldAt(u, v), on = smooth(2.5, 7, s), low = COLD.y + 0.10 + 1.15 * smooth(0, 7, s) + 1.3 * smooth(7, 40, s) + 0.7 * n3(x * 16, y * 16 + 3, z * 16) * on; return lerp(low, h, 0.55 * smooth(15, 38, s)) + on * (0.50 * smooth(0.45, 1.5, e) * smooth(4.0, 1.8, e) - 0.42 * smooth(1.1, 0.2, e)) * (0.75 + 0.6 * n3(x * 24 + 5, y * 24, z * 24));
}
export const V3 = (v) => `vec3(${v.map((c) => c.toFixed(6)).join()})`;
/** For the shaders: how cold it is somewhere, about as in `coldAt`, where that is from the pond, and the cracks between the fields: how far away the next one is, and a number for each field. */
export const GLSL_COLD = `float coldAt(vec3 n, float a){ float c = dot(n, ${V3(COLD.d)}); return c < .93 ? 0. : smoothstep(1.10, .74, acos(min(c, 1.))*${RAD.toFixed(1)}/${COLD.r.toFixed(1)} + (a - .5)*.45); }
vec2 pondUV(vec3 n){ return vec2(dot(n - ${V3(COLD.d)}, ${V3(COLD.ahead)}), dot(n - ${V3(COLD.d)}, ${V3(COLD.left)}))*${RAD.toFixed(1)}; }
float shoreAt(vec2 q){ float w = atan(q.y, q.x); return length(q) - (17. + 2.6*sin(w*2. + .6) + 1.7*sin(w*3. + 2.1) + .9*sin(w*5. + 4.)); }
vec2 seedAt(vec2 c){ vec2 s = sin(vec2(dot(c, vec2(1.271, 3.117)) + .5) + vec2(0., 2.41))*43.758; return fract(s); }
vec2 fieldAt(vec2 q){ vec2 g = q/${FIELD.toFixed(2)}, i0 = floor(g), b = vec2(0.), id = b; float bd = 9., e = 9.; for (int k = 0; k < 9; k++) { vec2 c = i0 + vec2(float(k % 3 - 1), float(k/3 - 1)), p = c + .5 + (seedAt(c) - .5)*.8 - g; float d = dot(p, p); if (d < bd) { bd = d; b = p; id = c; } } for (int k = 0; k < 9; k++) { vec2 c = i0 + vec2(float(k % 3 - 1), float(k/3 - 1)), p = c + .5 + (seedAt(c) - .5)*.8 - g, m = p - b; float l = length(m); if (l > .01) e = min(e, dot(p + b, m)/(2.*l)); } return vec2(e*${FIELD.toFixed(2)}, seedAt(id + 7.).x); }`;
const STEP = 1.2;
/** The dry riverbed, 0 to 1. Its banks are wide in some places and steep in others. */
export const riverAt = (x, y, z) => { const m = Math.abs(n3(x * 2.7 + 20, y * 2.7, z * 2.7)), w = 0.045 + 0.022 * n3(x * 9, y * 9 + 7, z * 9); return smooth(w + 0.018 + 0.030 * Math.max(0, n3(x * 14 + 3, y * 14, z * 14) + 0.2), w, m); };
/** What the steps are cut out of: the hills of the morning. `h` is the land without them. */
const hills = (x, y, z, h) => h + 9.5 * smooth(-0.10, 0.42, n3(x * 4.4 + 9, y * 4.4, z * 4.4 + 3));

/** `big` is the wide shape of the land, `mid` and `fine` what noise puts on top of it. */
export function form(x, y, z, big, mid, fine, wide) {
  let h = big + mid + fine; const lane = Math.abs(RAD * Math.asin(x)); regions(hour2(x, y, z) + n3(x * 5.3 + 2, y * 5.3, z * 5.3) * 14, r);
  if (r.morning > 0.01) {
    const k = r.morning * smooth(13, 40, lane + 9 * n3(x * 12, y * 12 + 4, z * 12)) * smooth(0.6, 2.2, h); if (k > 0.01) {
      const T = (x, y, z) => hills(x, y, z, wide(x, y, z)) + 1.7 * n3(x * 10.7, y * 10.7, z * 10.7 + 2.2) + 0.30 * n3(x * 34, y * 34 + 5, z * 34), t = T(x, y, z), e = 1.6 / RAD, a = unit(cross([x, y, z], [0.3, 0.9, 0.31])), b = cross([x, y, z], a), s = Math.hypot(T(x + a[0] * e, y + a[1] * e, z + a[2] * e) - t, T(x + b[0] * e, y + b[1] * e, z + b[2] * e) - t) / 1.6;
      const w = Math.max(0.1, Math.min(0.95, (1.5 * s) / STEP)), q = t / STEP + 0.85 * n3(x * 8 + 2, y * 8 + 6, z * 8), i = Math.floor(q), f = q - i, g = f < 1 - w ? 0.12 * f : lerp(0.12 * (1 - w), 1, smooth(1 - w, 1, f)), ramp = smooth(0.34, 0.16, n3(x * 13 + 4, y * 13, z * 13)); h = lerp(h, lerp(t, t + STEP * (i + g - q) + STEP * 0.4, ramp) + fine * 0.25, k);
    }
  }
  if (r.noon > 0.01) {
    const k = r.noon * smooth(12, 30, lane) * smooth(0.3, 2.4, h), bed = riverAt(x, y, z); h = lerp(h, 3.3 + 0.36 * (big - 4.6) + 0.45 * mid + fine * 0.6 - bed * 1.25, k * 0.92);
    const d = dunesAt(x, y, z); if (d > 0) { const u = dune(x, y, z), high = 4.4 * (0.35 + 0.75 * smooth(-0.40, 0.30, n3(x * 9 + 1, y * 9, z * 9))), hole = smooth(24, 9, far(DUNES.pool, x, y, z) + 9 * n3(x * 15, y * 15, z * 15)); h = lerp(h, 1.7 + high * u - hole * (2.7 - 1.2 * u), d); }
  }
  if (r.evening > 0.01) { const k = bogAt(x, y, z); if (k > 0) h = lerp(h, ridges(x, y, z), k); }
  if (r.night > 0.01) { const k = coldAt(x, y, z); if (k > 0) h = lerp(h, frozen(x, y, z, h), k); }
  return stepped(x, y, z, h);
}
const v = { x: 0, y: 0, z: 0, dot(o) { return this.x * o.x + this.y * o.y + this.z * o.z; } }, hour2 = (x, y, z) => { v.x = x; v.y = y; v.z = z; return hour(v); };
