import * as THREE from 'three';
import { smooth } from '../../core/util.js';
import { shared } from '../../world/materials.js';
import { R, at, heightTo, noise3 } from './ball.js';
import { GLSL_AIR, GLSL_HAZE, GLSL_SKY, lit, world } from './air.js';
import { SPRINGS } from './forms.js';
import { waterMaterial } from './ground.js';
import { shapeMaterial } from './stone.js';

// Shapes of the land that are too small for the ground, which has one point for each meter: the basins of the springs in the hills, one below the other with water running from each into the next, and on the dry plain the mud towers and the burrows between them.

const V = THREE.Vector3, a = new V(), b = new V(), c = new V(), TAU = Math.PI * 2;
/** How a basin is cut through: [how far out as a part of its width, plus so many meters, how high over the water]. */
const CUT = [[0, 0, -0.17], [0.55, 0, -0.16], [0.82, 0, -0.10], [0.95, 0, -0.02], [1, 0.05, 0.045], [1, 0.14, 0.06], [1, 0.27, 0.01], [1, 0.45, -0.17], [1, 0.75, -0.55], [1, 1.15, -1.25]];
/** The foot of the wall, always under the ground, also where that falls away steeply. `q`: how the basin lies on the ball, x and z: from its middle. */
const foot = (s, q, x, z) => { a.set(x, R, z).applyQuaternion(q); return Math.min(CUT[CUT.length - 1][2], heightTo(a.x, a.y, a.z) - s.y - 0.3); };
/** Uneven around the edge, like stone that has grown there drop by drop. */
const edge = (i, w) => 1 + 0.085 * noise3(Math.sin(w) * 1.9 + i * 7, Math.cos(w) * 1.9, i * 3.1) + 0.03 * Math.abs(Math.sin(w * 6.5 + i));
const shape = (pos, ix, open) => { const g = new THREE.BufferGeometry(), n = pos.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); const t = new Uint8Array(n * 4).fill(255); for (let i = 0; i < n; i++) t[i * 4] = Math.round(255 * open(i)); g.setAttribute('tone', new THREE.BufferAttribute(t, 4, true)); return g; };
/** Rings of points around a middle: f(ring, angle) gives back [x, y, z]. */
function rings(m, n, f, open) { const pos = [...f(0, 0)], ix = [], up = [open(0, 0)]; for (let i = 1; i < m; i++) for (let j = 0; j < n; j++) { const w = (j / n) * TAU; pos.push(...f(i, w)); up.push(open(i, w)); } for (let j = 0; j < n; j++) ix.push(0, 1 + j, 1 + ((j + 1) % n)); for (let i = 1; i < m - 1; i++) for (let j = 0; j < n; j++) { const p = 1 + (i - 1) * n + j, q = 1 + (i - 1) * n + ((j + 1) % n); ix.push(p, p + n, q, q, p + n, q + n); } return shape(pos, ix, (i) => up[i]); }

/** The same without a middle. */
function belt(m, n, f, open) { const pos = [], ix = [], up = []; for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const w = (j / n) * TAU; pos.push(...f(i, w)); up.push(open(i, w)); } for (let i = 0; i < m - 1; i++) for (let j = 0; j < n; j++) { const p = i * n + j, q = i * n + ((j + 1) % n); ix.push(p, p + n, q, q, p + n, q + n); } return shape(pos, ix, (i) => up[i]); }

/** Which way the water leaves a basin, as an angle in its own shape. */
const outlet = (i) => { const s = SPRINGS[i], n = SPRINGS[Math.min(i + 1, SPRINGS.length - 1)], from = SPRINGS[i === SPRINGS.length - 1 ? i - 1 : i]; a.set(...n.d).sub(b.set(...from.d)); const q = new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), c.set(...s.d)).invert(); a.applyQuaternion(q); return Math.atan2(a.x, a.z); };
/** The basins, as things that stand there (see things.js). */
export function layBasins(T) {
  const mat = shapeMaterial({ a: [0.47, 0.40, 0.28], b: [0.68, 0.61, 0.46], l: 6, k: 0.9, bands: 0.35, deep: 0.8, moss: 0.55 }), floor = shapeMaterial({ a: [0.34, 0.50, 0.43], b: [0.66, 0.73, 0.58], l: 6, k: 1.4, bands: 0.2, deep: 0.5, moss: 0 }); /* no moss grows under the water */
  for (const s of SPRINGS) T.clear(new V(...s.d), s.r + 1.1); /* all of them first, or each would take away the one before */
  SPRINGS.forEach((s, i) => { const d = new V(...s.d), turn = new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), d), out = outlet(i), low = (w) => { const e = Math.abs(((w - out + Math.PI * 3) % TAU) - Math.PI); return smooth(0.42, 0.16, e); };
    const make = (n, cut, first) => (first ? belt : rings)(cut.length, n, (k, w) => { const [u, m, h] = cut[k], q = s.r * u * (u > 0.6 ? edge(i, w) : 1) + m, l = low(w), y = first && k === cut.length - 1 ? foot(s, turn, Math.sin(w) * q, Math.cos(w) * q) : h; return [Math.sin(w) * q, y - (y > -0.02 ? l * (y + 0.018) : 0) + 0.012 * noise3(Math.sin(w) * q * 3, i, Math.cos(w) * q * 3), Math.cos(w) * q]; }, (k) => (!first ? 0.95 : k < cut.length - 2 ? 1 : 0.7));
    T.kind('basin' + i, [{ near: make(56, CUT.slice(3), 3), far: make(22, [CUT[3], CUT[5], CUT[7], CUT[9]], 3), mat }, { near: make(40, CUT.slice(0, 5), 0), far: make(18, [CUT[0], CUT[2], CUT[4]], 0), mat: floor }], { reach: 9, foot: 'hard' }); T.put('basin' + i, d, { up: s.y - heightTo(d.x, d.y, d.z) }).shade[1] *= 1.75; /* pale stone on an open slope: more light from the sky and the grass around it reaches the side away from the sun */ });
}

/** Their water: a round of it for each, and a thin film from the edge of one down to the next. Everything in the coordinates of the ball. */
export class Springs {
  constructor(level) {
    this.level = level; this.group = new THREE.Group(); this.rings = 0; this.t = 0; const W = level.ground.wet.uniforms; this.wet = waterMaterial({ uShore: { value: null }, uShoreM: W.uShoreM, uShoreOn: { value: 0 } }); /* only the sky is seen in it */ this.flow = { value: 1 };
    this.list = SPRINGS.map((s, i) => { const d = new V(...s.d), q = new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), d), top = d.clone().multiplyScalar(R + s.y), pos = [], dep = [], ix = [], n = 40; for (const [k, D] of [[0, 0.17], [0.55, 0.16], [0.82, 0.10], [1.012, 0.012]]) for (let j = 0; j < (k ? n : 1); j++) { const w = (j / n) * TAU, m = s.r * k * (k > 0.6 ? edge(i, w) : 1); a.set(Math.sin(w) * m, 0, Math.cos(w) * m).applyQuaternion(q).add(top); pos.push(a.x, a.y, a.z); dep.push(D * 1.5); } for (let j = 0; j < n; j++) { const e = (j + 1) % n; ix.push(0, 1 + j, 1 + e); for (const o of [1, 1 + n]) ix.push(o + j, o + n + j, o + e, o + e, o + n + j, o + n + e); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(dep, 1)); g.setIndex(ix); const m = new THREE.Mesh(g, this.wet); m.renderOrder = 3; m.matrixAutoUpdate = false; this.group.add(m); return { ...s, i, d, q, top, m, out: outlet(i) }; });
    this.film = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { ...world, uNoise: shared.uNoise, uFlow: this.flow }, vertexShader: 'attribute vec3 aF; varying vec3 vB, vF; void main(){ vB = position; vF = aF; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 vB, vF; uniform sampler2D uNoise; uniform float uFlow; ${GLSL_AIR}${GLSL_SKY}${GLSL_HAZE} void main(){ vec3 up = normalize(vB); float e = dot(up, uSunB), g = dot(up, uBigB), a = texture2D(uNoise, vec2(vF.x*.35, vF.y*.13 - uTime*.17)).r, b = texture2D(uNoise, vec2(vF.x*.9 + a*.12, vF.y*.30 - uTime*.36)).g, s = smoothstep(.50, .78, a*.45 + b*.65 + vF.z*.17)*uFlow, rim = smoothstep(1., .45, abs(vF.x)*1.0 + (a - .5)*.7); vec3 light = sunLight(e)*(.10 + max(e, 0.)*.45) + skyLight(e, g)*.42; gl_FragColor = vec4(hazed(mix(vec3(.17,.23,.20), vec3(.82,.88,.88), s)*light, vB), rim*(.30 + .60*s)*smoothstep(0., .25, vF.y)*smoothstep(.7, 2.2, distance(vB, uEye))); }` });
    for (let i = 0; i < SPRINGS.length; i++) this.#run(i); level.globe.add(this.group);
  }
  /** One film of water, laid over the edge of a basin and over the ground behind it. */
  #run(i) {
    const s = this.list[i], n = this.list[i + 1], F = s.d, side = new V(), way = n ? n.d.clone().sub(F) : F.clone().sub(this.list[i - 1].d); way.addScaledVector(F, -way.dot(F)).normalize(); side.crossVectors(F, way); const end = n ? Math.acos(Math.min(1, n.d.dot(F))) * R - n.r * 0.86 : s.r + 3.4, begin = s.r * 0.95, N = 64, C = 11, /* close together, or the edges of the ground come through */ pos = [], f = [], ix = []; const ys = []; let run = 0;
    /* how high the stone or the ground is there, over the middle of the ball */ const high = (p) => { p.normalize(); let y = heightTo(p.x, p.y, p.z); for (const o of this.list) { if (o.i !== s.i && o.i !== s.i + 1) continue; a.copy(p).multiplyScalar(R).sub(b.copy(o.d).multiplyScalar(R)).applyQuaternion(c4.copy(o.q).invert()); const w = Math.atan2(a.x, a.z), m = Math.hypot(a.x, a.z), r = o.r * edge(o.i, w); if (m > r + 1.15) continue; if (m < r) { y = Math.max(y, o.y); continue; } for (let k = 5; k < CUT.length; k++) { const p0 = CUT[k - 1], p1 = CUT[k]; if (m <= r + p1[1]) { const q = Math.min(1, Math.max(0, (m - r - p0[1]) / (p1[1] - p0[1]))), z = r + p1[1], end = k < CUT.length - 1 ? p1[2] : foot(o, o.q, Math.sin(w) * z, Math.cos(w) * z); y = Math.max(y, o.y + Math.min(0.0, p0[2] + (end - p0[2]) * q)); break; } } } return R + y; };
    for (let k = 0; k <= N; k++) { const t = k / N, m = begin + (end - begin) * t, bend = 0.35 * Math.sin(t * 5 + i * 2) * Math.sin(t * Math.PI), wide = 0.26 + 0.34 * smooth(0, 0.35, t) + 0.10 * Math.sin(t * 9 + i); let last = 0; for (let j = 0; j < C; j++) { const x = (j / (C - 1)) * 2 - 1, p = new V().copy(F).addScaledVector(way, m / R).addScaledVector(side, (x * wide + bend) / R), y = high(p); p.multiplyScalar(y + 0.026); pos.push(p.x, p.y, p.z); if (j === C >> 1) { last = y; } f.push(x, 0, 0); } if (k) { const u = (k - 1) * C + (C >> 1), w = u + C; run += Math.hypot(pos[u * 3] - pos[w * 3], pos[u * 3 + 1] - pos[w * 3 + 1], pos[u * 3 + 2] - pos[w * 3 + 2]); } const q0 = Math.max(0, k - 4), drop = k ? Math.max(0, ys[q0] - last) / (((end - begin) / N) * (k - q0)) : 0; ys.push(last); for (let j = 0; j < C; j++) { f[(k * C + j) * 3 + 1] = run; f[(k * C + j) * 3 + 2] = Math.min(1, drop); } if (k < N) for (let j = 0; j < C - 1; j++) { const q = k * C + j; ix.push(q, q + C, q + 1, q + 1, q + C, q + C + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(f, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, this.film); this.film.side = THREE.DoubleSide; m.renderOrder = 4; m.matrixAutoUpdate = false; this.group.add(m);
  }
  /** The basin at a place on the ball, if there is one, and how deep she stands in it. */
  at(p) { const l = p.length(); for (const s of this.list) { const m = Math.acos(Math.min(1, p.dot(s.d) / l)) * R; if (m < s.r) return { s, m, deep: R + s.y - l }; } return null; }
  ring(p) { const r = this.wet.uniforms.uRipple.value[this.rings++ % 6]; r.set(p.x, p.y, p.z, shared.uTime.value); }
}
const c4 = new THREE.Quaternion();

// ---- The mud towers ----
/** Where they stand, together with the place in the middle of them. */
export const TOWERS = { d: at(290, -56), list: [[0, 0, 0, 1.25], [4.2, 1.6, 1, 1], [-3.4, 3.1, 2, 0.8], [2.2, -5.0, 2, 1.15], [-5.6, -2.3, 1, 0.75], [8.8, -3.0, 0, 0.7], [-1.0, 8.4, 0, 0.9], [6.4, 7.0, 2, 0.6], [-9.5, 3.6, 1, 0.95], [-4.4, -9.0, 0, 0.62], [12.4, 4.4, 1, 0.55], [1.5, 13.5, 2, 0.5]] };
/** Several thin cones that have grown into each other, with ribs down the sides. */
function tower(v, n, m) {
  const P = Array.from({ length: 6 }, (_, i) => { const w = i * 2.4 + v * 1.7, q = i ? 0.38 + 0.10 * ((i + v) % 3) : 0; return [Math.sin(w) * q, Math.cos(w) * q, (i ? 2.05 - i * 0.24 : 2.6) * [1, 0.82, 1.15][v], i ? 0.50 - i * 0.02 : 0.60]; });
  const high = (x, z) => { let y = 0; for (const [a, b, h, r] of P) { const w = Math.atan2(x - a, z - b), d = Math.hypot(x - a, z - b) / (r * (1 + 0.16 * Math.sin(w * 5 + a * 9 + v))); if (d < 1.9) y = Math.max(y, h * (d < 0.20 ? 1 - d * d * 1.5 : 0.94 * Math.pow(Math.max(0, 1 - (d - 0.20) / 1.70), 2.5))); } return y; }, out = (w) => 1.22 * (1 + 0.12 * Math.sin(w * 2 + v) + 0.07 * Math.sin(w * 5 + v * 3));
  return rings(m, n, (i, w) => { const q = out(w) * Math.pow(i / (m - 1), 1.25), x = Math.sin(w) * q, z = Math.cos(w) * q; return [x, high(x, z) - 0.10 - 0.35 * smooth(0.86, 1, i / (m - 1)) + 0.05 * noise3(x * 5, v, z * 5) + 0.02 * noise3(x * 15, v, z * 15), z]; }, (i, w) => { const q = out(w) * Math.pow(i / (m - 1), 1.25), x = Math.sin(w) * q, z = Math.cos(w) * q, e = 0.16; return Math.max(0.35, Math.min(1, 1 - ((high(x + e, z) + high(x - e, z) + high(x, z + e) + high(x, z - e)) / 4 - high(x, z)) * 1.4)); });
}
export function layTowers(T) { const mat = shapeMaterial({ a: [0.31, 0.155, 0.080], b: [0.50, 0.29, 0.165], l: 6, k: 1.1, bands: 0.35, deep: 0.75, moss: 0 }); for (const v of [0, 1, 2]) T.kind('tower' + v, [{ near: tower(v, 54, 30), far: tower(v, 26, 13), mat }], { reach: 9, fine: 2 }); const d = TOWERS.d, q = new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), d); TOWERS.on = (x, z) => new V(x / R, 1, z / R).normalize().applyQuaternion(q); TOWERS.places = TOWERS.list.map(([x, z, v, s], i) => { const p = TOWERS.on(x, z); T.clear(p, 1.6 * s); T.put('tower' + v, p, { yaw: i * 2.1, s, up: -0.05 }); return { d: p, s }; }); }

// ---- The burrows ----
/** Where the ways down are, between the towers: from the middle of them, and how large. */
const WAYS = [[-2.7, -3.0, 1.22], [1.2, 4.4, 1.30], [5.6, -1.9, 1.18], [-6.5, 1.0, 1.28], [-1.0, -6.6, 1.20], [3.4, 9.2, 1.22], [8.5, 2.3, 1.28], [-5.2, 6.7, 1.18], [5.4, -8.8, 1.26], [-8.8, -5.8, 1.20]];
/** A heap of thrown out earth with a hole in the middle, cut through: [how far from the middle, how high]. */
const HEAP = [[0, -0.02], [0.085, -0.02], [0.105, 0.045], [0.116, 0.100], [0.134, 0.142], [0.165, 0.156], [0.21, 0.143], [0.30, 0.096], [0.42, 0.046], [0.56, 0.004], [0.74, -0.09]];
export const RIM = 0.156;
/** How high the heap is `m` meters from the middle, as if there were no hole in it. */
export const heap = (m, s) => { m /= s; if (m > 0.6) return -1; let i = 5; while (HEAP[i + 1][0] < m) i++; const [a0, h0] = HEAP[i], [a1, h1] = HEAP[i + 1]; return m < 0.165 ? RIM * s : (h0 + (h1 - h0) * (m - a0) / (a1 - a0)) * s; };
function mound(n, solid) { const wide = (i, w) => (i < 5 ? 1 : 1 + (0.05 + 0.02 * i) * noise3(Math.sin(w) * 1.6 + 4, Math.cos(w) * 1.6, i * 0.35) + (i > 6 ? 0.16 * Math.cos(w) : 0)); return rings(HEAP.length, n, (i, w) => { const m = HEAP[i][0] * wide(i, w), x = Math.sin(w) * m, z = Math.cos(w) * m, up = solid && i < 5 ? RIM : HEAP[i][1]; return [x, up + (i > 3 ? 0.020 * noise3(x * 13, 3, z * 13) * smooth(0.12, 0.2, m) : 0), z]; }, (i) => (i < 3 ? 0 : i < 4 ? 0.25 : i < 5 ? 0.7 : 1)); }
const throat = (n) => rings(4, n, (i, w) => [Math.sin(w) * [0, 0.080, 0.101, 0.113][i], [0.004, 0.004, 0.055, 0.108][i], Math.cos(w) * [0, 0.080, 0.101, 0.113][i]], () => 0);
export function layBurrows(T) { const earth = shapeMaterial({ a: [0.34, 0.175, 0.090], b: [0.52, 0.31, 0.18], l: 6, k: 1.7, bands: 0.2, deep: 0.9, moss: 0 }), dark = lit(new THREE.MeshStandardMaterial({ roughness: 1 }), 'throat', { color: 'diffuseColor.rgb = vec3(.007,.004,.003);' }); T.kind('burrow', [{ near: mound(30), far: mound(14), wall: mound(14, true), mat: earth }, { near: throat(16), far: throat(9), mat: dark, solid: false, cast: false }], { reach: 16, fine: 4, foot: 'grass' }); TOWERS.ways = WAYS.map(([x, z, s], i) => { const d = TOWERS.on(x, z); T.clear(d, 0.95); T.put('burrow', d, { yaw: i * 1.9, s }); return { i, s, d, y: heightTo(d.x, d.y, d.z), who: null }; }); }
