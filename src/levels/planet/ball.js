import * as THREE from 'three';
import { lerp, rng, smooth } from '../../core/util.js';
import { COLD, form } from './forms.js';

// The ball itself: how big it is, how high the ground is anywhere on it, and what "here" means on something round.
//
// Nobody in the game knows that the ground is round. For every walker the ball lies under its feet, with y straight up, and it rolls as she goes: that is what a Frame does.
// A ball that rolls without slipping stands still where it is touched. So everything near her keeps its x and z although the world turns under her: the camera, dust, the pup's trail, the place she jumped from.
// Nothing has to be moved after her, and nothing can jump. Her x and z just go on and on, as on flat land, and after one time around she is at the same place with another x.

/** Radius up to the water, in meters. Once around is 2 * PI * R, about 1570 m. */
export const R = 250;
const V = THREE.Vector3, dq = new THREE.Quaternion(), UP = new V(0, 1, 0);

/** One walker's idea of the world: `q` turns the ball so that the place under x, z is on top. Three kinds of places: on the ball (x, y, z from its middle, they never change), and here (what everybody calls x, y, z, with 0 at the height of the water). */
export class Frame {
  constructor() { this.x = this.z = 0; this.q = new THREE.Quaternion(); this.m = new Float64Array(9); this.#rows(); }
  #rows() { const { x, y, z, w } = this.q, m = this.m; m[0] = 1 - 2 * (y * y + z * z); m[1] = 2 * (x * y - z * w); m[2] = 2 * (x * z + y * w); m[3] = 2 * (x * y + z * w); m[4] = 1 - 2 * (x * x + z * z); m[5] = 2 * (y * z - x * w); m[6] = 2 * (x * z - y * w); m[7] = 2 * (y * z + x * w); m[8] = 1 - 2 * (x * x + y * y); return this; }
  /** Rolls the ball until p is on top of it. p keeps its x and z, and its height becomes the true one. */
  roll(p) {
    const X = p.x - this.x, Y = p.y + R, Z = p.z - this.z, s = Math.hypot(X, Z); this.x = p.x; this.z = p.z; if (s < 1e-9) return this;
    const a = Math.atan2(s, Y) / 2, k = Math.sin(a) / s; dq.set(-Z * k, 0, X * k, Math.cos(a)); this.q.premultiply(dq).normalize(); p.y = Math.hypot(s, Y) - R; return this.#rows();
  }
  /** Puts a place on the ball on top, reached from the start by the shortest way, and turned by `yaw`. */
  put(d, x = 0, z = 0) { this.x = x; this.z = z; this.q.setFromUnitVectors(d, UP).normalize(); return this.#rows(); }
  copy(f) { this.x = f.x; this.z = f.z; this.q.copy(f.q); return this.#rows(); }
  /** From here to the ball, and back. */
  ball(x, y, z, out) { const m = this.m, X = x - this.x, Y = y + R, Z = z - this.z; return out.set(m[0] * X + m[3] * Y + m[6] * Z, m[1] * X + m[4] * Y + m[7] * Z, m[2] * X + m[5] * Y + m[8] * Z); }
  here(b, out) { const m = this.m, { x, y, z } = b; return out.set(m[0] * x + m[1] * y + m[2] * z + this.x, m[3] * x + m[4] * y + m[5] * z - R, m[6] * x + m[7] * y + m[8] * z + this.z); }
  /** The same for directions. */
  ballWay(x, y, z, out) { const m = this.m; return out.set(m[0] * x + m[3] * y + m[6] * z, m[1] * x + m[4] * y + m[7] * z, m[2] * x + m[5] * y + m[8] * z); }
  hereWay(b, out) { const m = this.m, { x, y, z } = b; return out.set(m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z); }
  /** What somebody else calls the direction `yaw` that is meant here. Only makes sense if the two are close together. */
  yawFor(other, yaw) { other.hereWay(this.ballWay(Math.sin(yaw), 0, Math.cos(yaw), w), w); return Math.atan2(w.x, w.z); }
}
const w = new V();

/** A place on the ball: so many meters straight ahead from the start, and from there so many to the left (minus: to the right). Straight ahead is the way around the world that begins at the start. */
export const at = (ahead, left = 0) => { const a = ahead / R, b = left / R; return new V(Math.sin(b), Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a)); };
/** How far it is from one place to another, along the ground. */
export const apart = (a, b) => R * Math.atan2(w.crossVectors(a, b).length(), a.dot(b));

// ---- Noise ----
const P = new Uint8Array(512); { const r = rng(5), p = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
const grad = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return (h & 1 ? -u : u) + (h & 2 ? -v : v); };
/** Smooth noise in space, about -0.8 to 0.8. */
export function noise3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), X = i & 255, Y = j & 255, Z = k & 255; x -= i; y -= j; z -= k; const u = x * x * x * (x * (x * 6 - 15) + 10), v = y * y * y * (y * (y * 6 - 15) + 10), t = z * z * z * (z * (z * 6 - 15) + 10), A = P[X] + Y, B = P[X + 1] + Y, a = P[A] + Z, b = P[A + 1] + Z, c = P[B] + Z, d = P[B + 1] + Z;
  return lerp(lerp(lerp(grad(P[a], x, y, z), grad(P[c], x - 1, y, z), u), lerp(grad(P[b], x, y - 1, z), grad(P[d], x - 1, y - 1, z), u), v), lerp(lerp(grad(P[a + 1], x, y, z - 1), grad(P[c + 1], x - 1, y, z - 1), u), lerp(grad(P[b + 1], x, y - 1, z - 1), grad(P[d + 1], x - 1, y - 1, z - 1), u), v), t);
}

// ---- The land ----
/** The highest point is on this mountain. Lakes: place, radius. Flats: where something stands that needs level ground, with its radius and how high it lies. */
export const PEAK = { d: at(345, 92), r: 84, h: 25 };
/** Where the shuttle comes down: a direction from the middle, like every place on the ball. The ground is level for 11 m around, and nothing else stands there. */
export const LANDING = at(8, 8);
const t1 = new V(), t2 = new V();
/** A flat map of the neighborhood of a place on the ball: x to the left, z straight ahead, both in meters along the ground, and y is the height over the water. Good for some sixty meters around. */
export class Chart {
  constructor(d) { this.d = d.clone(); const a = Math.atan2(d.z, d.y); this.ez = new V(0, -Math.sin(a), Math.cos(a)); this.ex = new V().crossVectors(d, this.ez).normalize(); this.ez.crossVectors(this.ex, d); }
  to(b, out) { const l = b.length(), x = b.dot(this.ex) / l, z = b.dot(this.ez) / l, s = x * x + z * z, k = R * (1 + s / 6 + 0.075 * s * s); return out.set(x * k, l - R, z * k); }
  from(x, y, z, out) { const s = Math.hypot(x, z) / R, f = s < 1e-9 ? 1 / R : Math.sin(s) / s / R; return out.copy(this.d).multiplyScalar(Math.cos(s)).addScaledVector(this.ex, x * f).addScaledVector(this.ez, z * f).multiplyScalar(R + y); }
  /** A direction on the map, at a place on the ball of any length, as a direction on the ball. */
  way(b, x, y, z, out) { t1.copy(b).normalize(); const { d, ex, ez } = this, k = -(x * ex.dot(t1) + z * ez.dot(t1)) / (1 + d.dot(t1)); return out.set(0, 0, 0).addScaledVector(ex, x).addScaledVector(ez, z).addScaledVector(t2.copy(d).add(t1), k).addScaledVector(t1, y); }
}
/** One of them for the hollow in the mountain (see cave.js). Its middle lies near the top. */
export const DEN = new Chart(at(346, 104));
/** The way in: a low wall of rock on the far side of the mountain, with level ground in front of it. The wall runs along z at `x`. */
export const MOUTH = { x: 28, z: 1, y: 10.6, top: 15.6 };
/** The ground around the way in, h is how high it would be without it. */
function scarp(x, z, h) {
  const a = Math.abs(z - MOUTH.z), side = smooth(15, 7, a); if (!side || x < 12 || x > 48) return h; const s = x - MOUTH.x - 0.9 * noise3(z * 0.35, 2.5, 0) - 0.4 * noise3(z * 1.1, 7.5, 0) - 0.012 * a * a;
  if (s > 0) return lerp(h, MOUTH.y + 0.02 * s, side * smooth(15, 6, s)); return Math.max(h, lerp(h, MOUTH.top + 0.6 * noise3(z * 0.4, 5.5, x * 0.4) - s * 0.12, side) - (MOUTH.top - MOUTH.y) * smooth(-1.7, 0, s) * side);
}
const LAKES = [[at(660, 14), 60], [at(210, -170), 38], [at(1190, -150), 60], [at(860, 210), 52]], FLATS = [[at(0, 0), 11, 5.2], [LANDING, 11, 5.2], [at(152, -24), 9, 5.5], [at(478, -24), 12, 6], [at(806, 26), 12, 4], [at(968, -26), 8, 4.5], [at(1130, 22), 7, 6.5], [at(1290, -26), 14, 3.6], [at(1445, 24), 7, 5]];
/** Where a direction of length 1 lies on the map of the hollow, if it is close to the way in, or nothing. */
const den = { x: 0, z: 0 }; export function onDen(x, y, z) { const { ex, ez, d } = DEN, a = x * ex.x + y * ex.y + z * ex.z, c = x * ez.x + y * ez.y + z * ez.z; if (a < 0.04 || a > 0.2 || Math.abs(c) > 0.07 || d.z * z < 0) return null; den.x = R * Math.asin(a); den.z = R * Math.asin(c); return den; }
/** The wide shape of the land, with long valleys that wind around the whole ball. */
const broad = (x, y, z) => 4.6 + 9 * noise3(x * 1.9 + 3.1, y * 1.9, z * 1.9) + 5 * noise3(x * 4.3, y * 4.3 + 7.7, z * 4.3) - 4.6 * smooth(0.24, 0, Math.abs(noise3(x * 1.5 + 11, y * 1.5 + 5, z * 1.5)));
/** How high the ground is in the direction x, y, z from the middle (of length 1), in meters over the water, which lies at R. Below 0 it is under water. Slow and exact, and it needs nothing prepared: `Land` keeps it on a grid. */
export function shape(x, y, z) {
  let h = form(x, y, z, broad(x, y, z), 1.7 * noise3(x * 10.7, y * 10.7, z * 10.7 + 2.2), 0.42 * noise3(x * 31, y * 31, z * 31) + 0.12 * noise3(x * 83, y * 83, z * 83), broad); const far = (d) => { const c = d.x * x + d.y * y + d.z * z; return c < 0.8 ? 999 : R * Math.acos(Math.min(1, c)); };
  { const s = far(PEAK.d); if (s < PEAK.r) { const t = 1 - s / PEAK.r, k = t * t * (3 - 2 * t); h = lerp(h, 5 + PEAK.h * Math.pow(t, 1.25) + 5 * noise3(x * 13, y * 13, z * 13) * t * (1 - t) * 2.4, k); } }
  { const m = onDen(x, y, z); if (m) h = scarp(m.x, m.z, h); }
  for (const [d, r] of LAKES) { const s = far(d) + 14 * noise3(x * 7, y * 7 + 3, z * 7); if (s < r * 1.7) h = Math.min(h, lerp(-2.2, Math.max(h, 1.5), smooth(r * 0.62, r * 1.7, s))); }
  for (const [d, r, y0] of FLATS) { const s = far(d); if (s < r * 2.4) h = lerp(y0, h, smooth(r, r * 2.4, s)); }
  // Straight ahead from the start a low bar of gravel crosses all water, so that a cat can go all the way around with dry paws. It bulges out into the water here and there, differently on both sides, so that it does not look drawn with a ruler
  { const s = Math.abs(R * Math.asin(x)); if (s < 34 && h < 1) { const k = x > 0 ? 7.3 : 0, wide = 34 * Math.max(0, noise3(x * 8 + k, y * 8, z * 8 + k) - 0.04) + 2.2 * noise3(x * 26 + 4, y * 26, z * 26); h = Math.max(h, lerp(0.24 + 0.1 * noise3(x * 60, y * 60, z * 60), -2.6, smooth(2.2, 9, s - (s > 2 ? wide * smooth(2, 5, s) : 0)))); } }
  return h > 0 ? h : -1.02 * (1 - Math.exp(h / 0.9)); // nowhere deeper than the long legs of a mount
}

/** The six sides of a cube, blown up into a ball: [out, along i, along j]. Neighboring points are about a meter apart everywhere. */
export const N = 384, W = N + 3, SIDES = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]];
export const TAN = Float64Array.from({ length: W }, (_, i) => Math.tan((((i - 1) / N) * 2 - 1) * Math.PI / 4));
export const heights = new Float32Array(6 * W * W); const H = heights, K = 4 / Math.PI;
/** Fills the grid, one side at a time. It goes one point over every edge, for the slopes there. */
export function survey(s) { const [n, u, v] = SIDES[s]; for (let j = 0, k = s * W * W; j < W; j++) for (let i = 0; i < W; i++, k++) { const a = TAN[i], b = TAN[j], l = 1 / Math.sqrt(1 + a * a + b * b); H[k] = shape((n[0] + u[0] * a + v[0] * b) * l, (n[1] + u[1] * a + v[1] * b) * l, (n[2] + u[2] * a + v[2] * b) * l); } return H.subarray(s * W * W, (s + 1) * W * W); }
/** Height of the ground in a direction of any length, just as it is drawn: on the triangle under it. */
export function heightTo(x, y, z) {
  const X = Math.abs(x), Y = Math.abs(y), Z = Math.abs(z); let s, n, u, v; if (X >= Y && X >= Z) { n = X; if (x > 0) { s = 0; u = y; v = z; } else { s = 1; u = z; v = y; } } else if (Y >= Z) { n = Y; if (y > 0) { s = 2; u = z; v = x; } else { s = 3; u = x; v = z; } } else { n = Z; if (z > 0) { s = 4; u = x; v = y; } else { s = 5; u = y; v = x; } }
  const a = (Math.atan(u / n) * K + 1) * N / 2, b = (Math.atan(v / n) * K + 1) * N / 2, i = Math.min(N - 1, a | 0), j = Math.min(N - 1, b | 0), p = a - i, q = b - j, k = s * W * W + (j + 1) * W + i + 1;
  return p + q <= 1 ? H[k] + (H[k + 1] - H[k]) * p + (H[k + W] - H[k]) * q : H[k + W + 1] + (H[k + W] - H[k + W + 1]) * (1 - p) + (H[k + 1] - H[k + W + 1]) * (1 - q);
}
/** The height of what carries everybody: the ground, or the ice on the pond in the cold place. */
export function carry(x, y, z) { const h = heightTo(x, y, z), d = COLD.d, l = d[0] * x + d[1] * y + d[2] * z; return h < COLD.y && l > 0 && l * l > 0.9908 * (x * x + y * y + z * z) ? COLD.y : h; }
/** Is it ice? */
export const onIce = (d) => heightTo(d.x, d.y, d.z) < COLD.y - 0.005 && carry(d.x, d.y, d.z) === COLD.y;
/** The highest point of all. */
export function summit() { let best = 0; for (let k = 0; k < H.length; k++) if (H[k] > H[best]) best = k; const s = Math.floor(best / (W * W)), i = best % W, j = Math.floor((best - s * W * W) / W), [n, u, v] = SIDES[s], a = TAN[i], b = TAN[j]; return new V(n[0] + u[0] * a + v[0] * b, n[1] + u[1] * a + v[1] * b, n[2] + u[2] * a + v[2] * b).normalize(); }
/** Which way is up at a place on the ball, how the ground leans there (into `out`), and how level it is: 1 is flat. */
export function lean(d, out, e = 0.7) { const a = t1.set(d.y, d.z, -d.x).cross(d).normalize(), b = t2.crossVectors(d, a), k = e / R, h = (p, s) => heightTo(d.x + p.x * s, d.y + p.y * s, d.z + p.z * s), da = (h(a, k) - h(a, -k)) / (2 * e), db = (h(b, k) - h(b, -k)) / (2 * e); return out.copy(d).addScaledVector(a, -da).addScaledVector(b, -db).normalize(); }
