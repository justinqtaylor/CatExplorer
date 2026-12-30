export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Frame-rate independent smoothing toward a target. */
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
export const wrapAngle = (a) => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
export const dampAngle = (a, b, rate, dt) => a + wrapAngle(b - a) * (1 - Math.exp(-rate * dt));

/** Seeded random generator, so the world is the same on every visit. */
export function rng(seed) {
  let s = seed >>> 0;
  const f = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (a, b) => a + (b - a) * f();
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  return f;
}

const hash2 = (x, y) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Value noise in 0..1. If periods are given, it tiles at those integer periods. */
export function noise2(x, y, period = 0, periodY = period) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  const w = (n, p) => (p ? ((n % p) + p) % p : n);
  const x0 = w(xi, period), x1 = w(xi + 1, period), y0 = w(yi, periodY), y1 = w(yi + 1, periodY);
  return lerp(lerp(hash2(x0, y0), hash2(x1, y0), u), lerp(hash2(x0, y1), hash2(x1, y1), u), v);
}

export function fbm(x, y, octaves = 4, period = 0, periodY = period) {
  let sum = 0, amp = 0.5, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise2(x + i * 17, y + i * 31, period, periodY);
    norm += amp; amp *= 0.5; x *= 2; y *= 2; period *= 2; periodY *= 2;
  }
  return sum / norm;
}

/** Tiling Voronoi: distance to nearest and second nearest cell, and a random id for the cell. */
export function voronoi(x, y, period, jitter = 0.85, periodY = period) {
  const xi = Math.floor(x), yi = Math.floor(y);
  let d1 = 9, d2 = 9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = ((xi + i) % period + period) % period, cy = ((yi + j) % periodY + periodY) % periodY;
    const px = xi + i + 0.5 + (hash2(cx, cy) - 0.5) * jitter, py = yi + j + 0.5 + (hash2(cx + 57, cy + 113) - 0.5) * jitter;
    const d = Math.hypot(px - x, py - y);
    if (d < d1) { d2 = d1; d1 = d; id = hash2(cx + 7, cy + 3); } else if (d < d2) d2 = d;
  }
  return { d1, d2, id };
}

export function distToSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1));
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}
export function distToPath(px, pz, pts) {
  let d = Infinity;
  for (let i = 1; i < pts.length; i++) d = Math.min(d, distToSegment(px, pz, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]));
  return d;
}

/** Moves everything in a list on by one moment. If one of them fails, the others still go on, and the console says once what it was. */
const failed = new Set();
export function each(list, dt) { for (const k of list) { try { k.update(dt); } catch (e) { if (!failed.has(e.message)) { failed.add(e.message); console.error(e); } } } }
