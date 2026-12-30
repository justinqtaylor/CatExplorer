import { lerp, smooth } from '../../core/util.js';
import { hour, regions } from './hours.js';
import { noise3 as n3 } from './ball.js';

// The shapes of the land, one for each part of the ball, so that one knows where one is by the ground alone: soft terraces in the morning, plains with a dry riverbed at noon and dunes in the middle of them.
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
  return stepped(x, y, z, h);
}
const v = { x: 0, y: 0, z: 0, dot(o) { return this.x * o.x + this.y * o.y + this.z * o.z; } }, hour2 = (x, y, z) => { v.x = x; v.y = y; v.z = z; return hour(v); };
