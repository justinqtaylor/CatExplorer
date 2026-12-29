import * as THREE from 'three';
import { clamp, lerp, rng, smooth, TAU } from '../../core/util.js';
import { Naps, hollow } from '../naps.js';
import { R, apart, at, heightTo } from './ball.js';
import { rough } from './things.js';

// Places to curl up in on the small world (see ../naps.js). They lie along the way around, each close to something one can see from far away, and all of them are made of what is there anyway: a leaf, moss, petals, half a stone.
// They are things like the rocks and the trees (things.js), so they are drawn, lit and stood on like those.

const V = THREE.Vector3, Y = new V(0, 1, 0), w = new V(), u = new V(), v = new V(), q0 = new THREE.Quaternion();
export const PLANET_NAPS = 6;
/** What was put down: { d: direction on the ball, top: where she lies, yaw } for each name */
const BEDS = {};
/** Two directions along the ground at `d`, turned by `yaw`: the x and the z of a thing that is put down there */
const axes = (d, yaw) => { q0.setFromUnitVectors(Y, d).multiply(new THREE.Quaternion().setFromAxisAngle(Y, yaw)); return [new V(1, 0, 0).applyQuaternion(q0), new V(0, 0, 1).applyQuaternion(q0)]; };
const beside = (d, a, m) => { const [x, z] = axes(d, 0); return new V().copy(d).addScaledVector(x, (Math.sin(a) * m) / R).addScaledVector(z, (Math.cos(a) * m) / R).normalize(); };
/** How high the ground is around `d`, for a thing that lies there: x and z in meters */
const around = (d, yaw) => { const [X, Z] = axes(d, yaw), h = heightTo(d.x, d.y, d.z); return (x, z) => { w.copy(d).addScaledVector(X, x / R).addScaledVector(Z, z / R).normalize(); return heightTo(w.x, w.y, w.z) - h; }; };

/** How high a piece made with hollow() is at x, z. It is made of 14 rings with 44 corners each. */
const over = (g, r) => { const p = g.attributes.position; return (x, z) => { const q = clamp((Math.hypot(x, z) / r) * 14, 0, 13.99), i = Math.floor(q), j = Math.round((Math.atan2(z, x) / TAU) * 44 + 88) % 44, h = (k) => (k ? p.getY(1 + (k - 1) * 44 + j) : p.getY(0)); return lerp(h(i), h(i + 1), q - i); }; };
/** Makes it lie on the ground, and gives it what the shaders of the plants ask for: how open it is, which part of a plant it looks like, a number of its own, and how much the wind moves it */
function finish(g, ground, tone, down = 0) { const p = g.attributes.position, n = p.count, T = new Float32Array(n * 4), U = g.attributes.uv; for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); T.set(tone(x, y, z, U ? U.getX(i) : 0, U ? U.getY(i) : 0), i * 4); p.setY(i, y + ground(x, z) - down); } g.setAttribute('tone', new THREE.BufferAttribute(T, 4)); g.computeVertexNormals(); return g; }

/** Hundreds of blades or petals that lie on `high`, all in one piece. `g`: which part of the plant they look like (leaves.js, LOOK), `turn`: how far they are from lying along the rim, `rise`: how much they stand up in the middle */
function strewn(high, r, n, seed, { len, wide, g, turn = 0.8, rise = 0.12, from = 0, to = 1.08, point = 1, cup = 0, thin = 1 }) {
  const Q = rng(seed), P = [], U = [], T = [], I = [], K = 4; for (let i = 0; i < n; i++) {
    const f = Math.sqrt(Q()), q = lerp(from, to, f ** thin), a = Q() * TAU, L = Q.range(...len), W = Q.range(...wide), own = Q(), part = (Q.range(...g) + 1) / 4, e = a + Math.PI / 2 + Q.range(-turn, turn) + (Q() < 0.5 ? Math.PI : 0), dx = Math.cos(e), dz = Math.sin(e), bend = Q.range(-0.35, 0.35) * L, x0 = Math.cos(a) * q * r - (dx * L) / 2, z0 = Math.sin(a) * q * r - (dz * L) / 2, up = 0.003 + 0.016 * (i / n) + Q() * 0.006, lift = Q() * rise * L, tilt = Q.range(-0.35, 0.35), k = P.length / 3, open = lerp(point < 1 ? 0.62 : 0.42, 1, (i / n) ** 0.7) * lerp(0.72, 1, smooth(0.1, 0.7, q));
    for (let j = 0; j <= K; j++) { const t = j / K, s = 4 * t * (1 - t), x = x0 + dx * L * t - dz * bend * s, z = z0 + dz * L * t + dx * bend * s, y = high(x, z) + up + lift * (point < 1 ? t * t : s), half = (W / 2) * (point < 1 ? Math.sin(Math.PI * clamp(t * 0.9 + 0.09, 0, 1)) ** 0.55 : (1 - t ** 3) * (0.55 + 0.45 * smooth(0, 0.2, t))); for (const c of [-1, 1]) { P.push(x - dz * half * c, y + tilt * half * c + cup * half, z + dx * half * c); U.push(point < 1 ? 0.04 + c * 0.02 : c * 0.5 + 0.5, point < 1 ? 0.10 + 0.4 * t * own : lerp(0.04, 0.96, t)); /* a petal is a piece out of a flower, so it has only one of its stripes */ T.push(open, part, own, 0); } if (j) { const o = k + j * 2; I.push(o - 2, o - 1, o, o - 1, o + 1, o); } }
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); o.setAttribute('tone', new THREE.Float32BufferAttribute(T, 4)); o.setIndex(I); o.computeVertexNormals(); return o;
}
/** One very large leaf that has come down and rolled up at the rim as it dried. The stem sat in the middle, so the veins run out from there: uv is around it and outward. */
function leaf(r, seed, { x: ox = 0, z: oz = 0, turn = 0, curl = 0.3, tip = 0, own = 0.8, up = 0 } = {}) {
  const Q = rng(seed), ph = [Q() * 9, Q() * 9, Q() * 9], n = 16, m = 96, P = [], U = [], T = [], I = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const l = i / n, a = (j / m) * TAU, k = 1 + 0.05 * Math.sin(a * 2 + ph[0]) + 0.025 * Math.sin(a * 14) * l, high = 0.55 + 0.45 * Math.sin(a * 2 + ph[1]) + 0.35 * Math.sin(a * 3 + ph[2]), roll = curl * smooth(0.60, 1, l) ** 1.6 * clamp(0.40 + 0.60 * high, 0.1, 1.3), c = r * k * (l - 0.14 * smooth(0.7, 1, l) * roll / 0.3), y = up + 0.010 + 0.015 * l * l + roll * r + 0.012 * Math.sin(a * 14) * l * l + 0.02 * Math.sin(a * 5 + l * 6 + ph[0]) * l, x = Math.cos(a + turn) * c, z = Math.sin(a + turn) * c; P.push(ox + x, y + tip * x, oz + z); U.push(j / m, l * 0.985); T.push(lerp(0.78, 1, l), 0.5, own, 0); }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('tone', new THREE.Float32BufferAttribute(T, 4)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/** Several pieces of the same kind in one */
function joined(list) { const o = new THREE.BufferGeometry(); let n = 0; const I = []; for (const g of list) { for (const i of g.index.array) I.push(i + n); n += g.attributes.position.count; } for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2], ['tone', 4]]) { const a = new Float32Array(n * s); let i = 0; for (const g of list) { a.set(g.attributes[k].array, i); i += g.attributes[k].array.length; } o.setAttribute(k, new THREE.BufferAttribute(a, s)); } o.setIndex(I); return o; }
/** One of the round stones that has split and lies open: the lower half, with a thick broken rim, and hollow as they all are inside. `low` is the direction in which the rim is broken away most, there she gets in. */
function shell(r, seed) {
  const Q = rng(seed), ph = [Q() * 9, Q() * 9], m = 72, L = [[0.62, -0.40], [0.86, -0.22], [0.97, -0.05], [1.0, 0.10], [0.99, 0.22], [0.96, 0.34], [0.945, 0.36], [0.93, 0.362], [0.86, 0.345], [0.845, 0.335], [0.83, 0.30], [0.80, 0.20], [0.72, 0.10], [0.58, 0.045], [0.40, 0.015], [0.2, 0.004], [0.02, 0]], P = [], I = []; for (let i = 0; i < L.length; i++) for (let j = 0; j < m; j++) { const a = (j / m) * TAU, broken = 0.88 + 0.52 * Math.sin(a + ph[0]) + 0.16 * Math.sin(a * 3 + ph[1]) + 0.10 * Math.sin(a * 7) + 0.09 * Math.sin(a * 13 + 2) + 0.05 * Math.sin(a * 23), [c, y] = L[i]; P.push(Math.cos(a) * c * r, y > 0.05 ? (0.05 + (y - 0.05) * clamp(broken, 0.22, 1.7)) * r : y * r, Math.sin(a) * c * r); }
  for (let i = 0; i < L.length - 1; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + ((j + 1) % m), c = a + m, d = b + m; I.push(a, c, b, b, c, d); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return rough(g, 0.018 * r, 4.5, seed);
}

/** Rounder and more uneven, as if several of them had grown into one another */
function lumps(g) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = Math.hypot(x, z), a = Math.atan2(z, x), k = smooth(0.35, 0.7, q) * (0.30 * Math.abs(Math.sin(a * 2.5 + 0.7)) + 0.16 * Math.sin(a * 4 + 2) - 0.12); p.setXYZ(i, x * (1 + 0.10 * Math.abs(Math.sin(a * 2.5 + 0.7)) * smooth(0.5, 1, q)), y > 0 ? y * (1 + k) : y, z * (1 + 0.10 * Math.abs(Math.sin(a * 2.5 + 0.7)) * smooth(0.5, 1, q))); } return g; }
const toArch = (d) => { const t = at(152, -24), [x, z] = axes(d, 0); return Math.atan2(t.dot(x), t.dot(z)); };

/** Puts them down. `mats`: what grows here is made of. Everything else already lies where it is, so nothing moves because of them. */
export function layBeds(T, { moss, leaves, mud }) {
  /** The free place nearest to `d0` for something `m` meters wide */
  const wide = (t) => (/^(sunleaf|parasol|stilt|tier|spire)/.test(t.kind.name) ? 0.55 * t.size : t.kind.name.startsWith('reeds') ? 0.5 : t.kind.name === 'arch' ? 6.5 : t.r), free = (d0, m) => { for (let i = 0; i < 500; i++) { const d = i ? beside(d0, i * 2.4, 0.34 * Math.sqrt(i) * 1.4) : d0.clone(), g = around(d, 0); if (heightTo(d.x, d.y, d.z) > 0.9 && Math.max(...[0, 1, 2, 3, 4, 5].map((k) => Math.abs(g(Math.sin(k * 1.047) * m, Math.cos(k * 1.047) * m)))) < 0.16 * m && !T.list.some((t) => apart(t.dir, d) < wide(t) + m)) return d; } return d0; };
  const put = (id, d, yaw, high, parts, o) => { T.kind(`bed_${id}`, parts, { reach: 22, fine: 4, foot: 'soft', ...o }); T.put(`bed_${id}`, d, { yaw }); BEDS[id] = { d, yaw, wide: 0, top: d.clone().multiplyScalar(R + heightTo(d.x, d.y, d.z) + high) }; return BEDS[id]; };

  // Close to the shuttle: under one of the plants with the round leaves lies one of them
  { const trees = T.list.filter((t) => t.kind.name.startsWith('sunleaf')).sort((a, b) => apart(a.dir, at(0, 0)) - apart(b.dir, at(0, 0))), tree = trees[0], d = free(beside(tree.dir, 0.4, 1.9), 0.95), g = around(d, 0), none = (x, y, z, a, l) => [lerp(0.78, 1, l), 0.5, 0.8, 0], base = joined([leaf(0.56, 7, { x: 0.74, z: -0.50, curl: 0.10, own: 0.35 }), leaf(0.46, 12, { x: -0.84, z: -0.34, curl: 0.24, own: 0.97 }), leaf(0.86, 4, { curl: 0.25, own: 0.80, up: 0.022 })]), tones = base.attributes.tone; finish(base, g, none); base.setAttribute('tone', tones); put('leaf', d, 0, 0.035, [{ near: base, mat: leaves.sunleaf, wall: finish(hollow(0.80, 0.07, 4, 0.05), g, () => [1, 0, 0, 0]) }]).wide = 0.95; }
  // Where the large animals live: the grass is pressed flat, much larger than she needs
  { const d = free(at(66, -42), 1.35), g = around(d, 0), base = finish(hollow(1.28, 0.10, 6, 0.14), g, (x, y, z) => [0.12, 0.29, 0.1, 0]), top = over(base, 1.28), high = (x, z) => (Math.hypot(x, z) < 1.24 ? top(x, z) : g(x, z)); const blades = (n, k) => joined([base, strewn(high, 1.28, n, 8, { len: [0.16, 0.44], wide: [0.009 * k, 0.019 * k], g: [-0.12, 0.40], turn: 0.55, rise: 0.08, to: 1.20 })].map(uvs)); put('grass', d, 0, 0.045, [{ near: blades(5200, 1), far: blades(1000, 2.1), mat: leaves.reeds, wall: base }]).wide = 1.30; }
  // Beside the arch: several cushions of moss that have grown together round a hollow
  { const d = free(at(143.5, -20), 1.0), g = around(d, 0), geo = finish(lumps(hollow(1.06, 0.25, 5, 0.34)), g, (x, y, z) => [lerp(0.66, 1, smooth(0.06, 0.2, y)), 0.5, 0.5, 0], 0.01), c = toArch(d); put('moss', d, 0, 0.075, [{ near: geo, mat: moss }]).wide = 0.8; [[0.35, 1.02, 0.62, 0], [-0.75, 1.10, 0.46, 1], [1.55, 1.08, 0.50, 2], [-1.75, 1.24, 0.30, 0], [2.35, 1.30, 0.24, 1]].forEach(([a, m, s, k]) => T.put(`cushion${k}`, beside(d, c + a, m), { yaw: a * 3, s, up: -0.07 })); }
  // Under the tall trees: their large pale flowers let their petals fall
  { const d = free(beside(at(806, 26), 1.1, 2.6), 0.95), g = around(d, 0), base = finish(hollow(0.86, 0.09, 9, 0.2), g, () => [0.10, 0.42, 0.1, 0]), top = over(base, 0.86), high = (x, z) => (Math.hypot(x, z) < 0.84 ? top(x, z) : g(x, z)); const fallen = (n, k) => joined([base, strewn(high, 0.86, n, 15, { len: [0.045 * k, 0.095 * k], wide: [0.026 * k, 0.050 * k], g: [1.7, 2.6], turn: 3.1, rise: 0.24, to: 1.75, thin: 1.6, point: 0, cup: 0.25 })].map(uvs)); put('petals', d, 0, 0.04, [{ near: fallen(3000, 1), far: fallen(800, 1.7), mat: leaves.tier, wall: base }]).wide = 0.90; }
  // Among the round stones, one that has split open, and moss has made it soft
  { const d = free(beside(at(1290, -26), 0.6, 4), 1.05), g = around(d, 0), low = () => 0, stone = finish(shell(0.92, 5), low, (x, y, z) => [lerp(0.55, 1, smooth(0, 0.2, y)), 0.35 + y * 0.8, 0.5, 0]), pad = finish(hollow(0.70, 0.13, 3, 0.2), low, () => [0.9, 0.5, 0.5, 0]), h = Math.max(0, g(0, 0)); pad.translate(0, 0.02, 0); put('stone', d, 0, 0.055 + h, [{ near: stone, mat: mud }, { near: pad, mat: moss }]).wide = 0.8; }
}
/** The base has no uv of its own that a leaf shader could use */
function uvs(g, i) { if (!i) { const n = g.attributes.position.count, a = new Float32Array(n * 2); for (let k = 0; k < n; k++) a.set([0.5, 0.3], k * 2); g.setAttribute('uv', new THREE.BufferAttribute(a, 2)); } return g; }

/** The quest for them. The warm stones have a quest of their own already, there it only counts that she lies on a dry one. */
export function planetNaps(level) {
  const F = level.frame, C = level.cat, way = (d) => { F.hereWay(d, u); return Math.atan2(u.x, u.z); }, toward = (id, to) => { F.here(v.copy(to).multiplyScalar(R), v); F.here(u.copy(BEDS[id].top), u); return Math.atan2(v.x - u.x, v.z - u.z); };
  /** `to`: what stands behind her in the picture. The camera looks that way, and she lies across. */
  const spot = (id, to, turn, o) => { const B = BEDS[id], shot = { get yaw() { return toward(id, to) + Math.PI + (o.off || 0); }, pitch: o.pitch ?? 0.40, dist: o.dist ?? 2.5, look: new V() }; return { id: `pl_${id}`, ball: B.top, at: () => F.here(B.top, new V()), yaw: () => toward(id, to) + turn, view: { get yaw() { return shot.yaw; }, pitch: shot.pitch, dist: shot.dist, get look() { return F.here(shot.look.copy(B.top), shot.look).add(w.set(0, 0.22, 0)); } }, ...o }; };
  level.meadow.beds = Object.values(BEDS).map((b) => [b.top, b.wide]);
  const flat = at(745, 12.5), warm = level.toys.find((t) => t.id === 'warm');
  return new Naps(level, [
    spot('leaf', at(8, 8), -1.3, { name: 'A fallen leaf', hint: 'Under one of the plants with the large round leaves, near the shuttle', ask: 'Curl up in the leaf', reach: 1.2, soft: 'straw' }),
    spot('grass', at(47, -25), -1.2, { name: 'Where a large animal slept', hint: 'In the grass where the large animals live', ask: 'Curl up in the flat grass', reach: 1.6, soft: 'straw' }),
    spot('moss', at(152, -24), -1.3, { name: 'The hollow in the moss', hint: 'In the moss next to the arch', ask: 'Curl up in the moss', reach: 1.3 }),
    { id: 'pl_warm', name: 'A warm stone', hint: 'On the flat stones between the lake and the tall trees', own: true, ball: flat.clone().multiplyScalar(R + heightTo(flat.x, flat.y, flat.z) + 1), at: () => F.here(v.copy(flat).multiplyScalar(R + heightTo(flat.x, flat.y, flat.z)), new V()), yaw: 0, inside: (p) => p.host === warm && !!warm.s?.dry && warm.t > 1.6 },
    spot('petals', at(806, 26), -1.3, { name: 'The fallen petals', hint: 'Under the tall trees with the pale flowers', ask: 'Curl up in the petals', reach: 1.3 }),
    spot('stone', at(1290, -26), -1.3, { name: 'Half a round stone', hint: 'Among the round stones', ask: 'Curl up in the stone', reach: 1.5 }),
  ], { about: 'Even on a world this small there are good places to lie down. Try each of them until you purr.' });
}
