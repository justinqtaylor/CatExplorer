import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, smooth } from '../../core/util.js';
import { Walls } from '../../core/walls.js';
import { LANDING, PEAK, R, apart, at, heightTo, noise3, summit } from './ball.js';
import { lit } from './air.js';

// What stands around on the ball. There are a few kinds of things, each drawn many times over, and what is drawn is also what stops her: every kind keeps its triangles sorted (core/walls.js), and a question about a place in the world is turned into a question about a place on the thing.
// So the camera, her paws and her shoulders all go by the same shape, whatever it is, and however the ball has rolled.

const V = THREE.Vector3, a = new V(), b = new V(), Y = new V(0, 1, 0), CELL = 16, AROUND = 9.5, key = (x, y, z) => (Math.floor(x / CELL) + 32) * 4096 + (Math.floor(y / CELL) + 32) * 64 + Math.floor(z / CELL) + 32;

/** One thing that stands somewhere: `m` turns it, p is where it is on the ball, s how large. */
class Thing {
  constructor(kind, p, q, s) { this.kind = kind; this.w = kind.walls; this.p = p; this.s = s; this.r = kind.r * s; this.matrix = new THREE.Matrix4().compose(p, q, new V(s, s, s)); const e = new THREE.Matrix4().makeRotationFromQuaternion(q).elements; this.m = [e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10]]; this.down = new V(); this.type = 'mesh'; this.tag = 'rock'; this.foot = kind.foot || 'hard'; this.rough = true; this.dir = p.clone().normalize(); }
  in(q, out) { const m = this.m, x = q.x - this.p.x, y = q.y - this.p.y, z = q.z - this.p.z, k = 1 / this.s; return out.set((m[0] * x + m[1] * y + m[2] * z) * k, (m[3] * x + m[4] * y + m[5] * z) * k, (m[6] * x + m[7] * y + m[8] * z) * k); }
  out(l, out) { const m = this.m, s = this.s, { x, y, z } = l; return out.set(this.p.x + (m[0] * x + m[3] * y + m[6] * z) * s, this.p.y + (m[1] * x + m[4] * y + m[7] * z) * s, this.p.z + (m[2] * x + m[5] * y + m[8] * z) * s); }
  /** A direction in somebody's own world, as the thing has it, into `down`. */
  aim(f, x, y, z) { f.ballWay(x, y, z, b); const m = this.m, d = b; return this.down.set(m[0] * d.x + m[1] * d.y + m[2] * d.z, m[3] * d.x + m[4] * d.y + m[5] * d.z, m[6] * d.x + m[7] * d.y + m[8] * d.z); }
}

export class Things {
  constructor(level) { this.level = level; this.group = new THREE.Group(); this.kinds = {}; this.list = []; this.bins = new Map(); this.back = false; this.from = new V(0, 0, 9e9); this.places = []; }
  kind(name, geo, mat, o = {}) {
    geo.computeBoundingSphere(); const s = geo.boundingSphere, r = s.radius + s.center.length(), g = new THREE.Group(), A = Math.ceil(r) + 1; g.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial())); return (this.kinds[name] = { name, geo, mat, r, walls: new Walls({ scene: g, terrain: {} }, { x0: -A, z0: -A, w: 2 * A, d: 2 * A }), all: [], ...o });
  }
  /** Stands one of a kind at a place: turned by `yaw`, `up` meters over the ground, `s` times as large. */
  put(name, d, { yaw = 0, s = 1, up = 0, tip } = {}) { const k = this.kinds[name], q = new THREE.Quaternion().setFromUnitVectors(Y, d).multiply(new THREE.Quaternion().setFromAxisAngle(Y, yaw)); if (tip) q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(tip[0], 0, tip[1]))); const t = new Thing(k, d.clone().multiplyScalar(R + heightTo(d.x, d.y, d.z) + up), q, s); k.all.push(t); this.list.push(t); return t; }
  /** After everything has been put down. */
  settle() {
    for (const k of Object.values(this.kinds)) { const m = (k.mesh = new THREE.InstancedMesh(k.geo, k.mat, k.all.length)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false; m.count = 0; this.group.add(m); }
    for (const t of this.list) { const w = t.r + AROUND, f = (v) => Math.floor(v / CELL); for (let i = f(t.p.x - w); i <= f(t.p.x + w); i++) for (let j = f(t.p.y - w); j <= f(t.p.y + w); j++) for (let l = f(t.p.z - w); l <= f(t.p.z + w); l++) { const n = key(i * CELL, j * CELL, l * CELL), L = this.bins.get(n); if (L) L.push(t); else this.bins.set(n, [t]); } }
  }
  /** Everything within reach of a place on the ball, or nothing. Reach is as long as the camera looks. */
  near(p) { return this.bins.get(key(p.x, p.y, p.z)); }

  /** For the camera and for her nose, in place of core/walls.js: how far it is from here in this direction to something drawn. */
  ray(ax, ay, az, dx, dy, dz, max) { // a miss must give back `max` itself, not that divided and multiplied again: the camera compares the two
    const f = this.level.frame, L = this.near(f.ball(ax, ay, az, a)); this.back = false; if (!L) return max; let best = max; const px = a.x, py = a.y, pz = a.z; f.ballWay(dx, dy, dz, a); const ux = a.x, uy = a.y, uz = a.z;
    for (const t of L) { const x = t.p.x - px, y = t.p.y - py, z = t.p.z - pz, k = Math.max(0, Math.min(best, x * ux + y * uy + z * uz)), ex = x - ux * k, ey = y - uy * k, ez = z - uz * k; if (ex * ex + ey * ey + ez * ez > t.r * t.r) continue; a.set(px, py, pz); t.in(a, a); const m = t.m, far = best / t.s, d = t.w.ray(a.x, a.y, a.z, m[0] * ux + m[1] * uy + m[2] * uz, m[3] * ux + m[4] * uy + m[5] * uz, m[6] * ux + m[7] * uy + m[8] * uz, far); if (d < far) { best = d * t.s; this.back = t.w.back; } } return best;
  }
  inside(x, y, z) { return Walls.prototype.inside.call(this, x, y, z); }
  between(p, q) { return Walls.prototype.between.call(this, p, q); }

  /** Only what is not behind the curve of the ball is handed to the graphics card. Looked at again after a few meters. */
  update(eye) { if (eye.distanceToSquared(this.from) < 9) return; this.from.copy(eye); const r = eye.length(), c0 = Math.acos(Math.min(1, (R - 1.1) / r)); for (const k of Object.values(this.kinds)) { let n = 0; for (const t of k.all) { const w = Math.acos(Math.max(-1, Math.min(1, t.dir.dot(eye) / r))); if (w < c0 + Math.acos((R - 1.1) / (t.p.length() + t.r)) + (t.r + 4) / R) k.mesh.setMatrixAt(n++, t.matrix); } k.mesh.count = n; k.mesh.visible = n > 0 && !k.hidden; k.mesh.instanceMatrix.needsUpdate = true; } }
}

// ---- Shapes ----
/** A tube along a line. f(t) says for t from 0 to 1 where its middle is and how thick it is there: [x, y, z, r, r2]. Both ends are closed. */
export function tube(n, m, f, ref = [0, 0, 1]) {
  const p = [], ix = [], c = Array.from({ length: n + 1 }, (_, i) => f(i / n)), T = new V(), A = new V(), B = new V(), F = new V(...ref); for (let i = 0; i <= n; i++) { const u = c[Math.max(0, i - 1)], v = c[Math.min(n, i + 1)], o = c[i]; T.set(v[0] - u[0], v[1] - u[1], v[2] - u[2]).normalize(); A.crossVectors(F, T).normalize(); B.crossVectors(T, A); for (let j = 0; j < m; j++) { const w = (j / m) * Math.PI * 2, x = Math.cos(w) * o[3], y = Math.sin(w) * (o[4] ?? o[3]); p.push(o[0] + A.x * x + B.x * y, o[1] + A.y * x + B.y * y, o[2] + A.z * x + B.z * y); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const q = i * m + j, r = i * m + ((j + 1) % m); ix.push(q, r, q + m, r, r + m, q + m); } const e = p.length / 3; p.push(...c[0].slice(0, 3), ...c[n].slice(0, 3)); for (let j = 0; j < m; j++) { const r = (j + 1) % m; ix.push(e, r, j, e + 1, n * m + j, n * m + r); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** Stands in for the shuttle: as large as the real one (levels/space, `boat`), nose along +z, the middle of it at 0 and its feet at -1.13. */
function shuttle() {
  const box = (x, y, z, w, h, d) => { const g = new THREE.BoxGeometry(w, h, d); g.deleteAttribute('uv'); return g.translate(x, y, z); }, legs = [-1, 1].flatMap((s) => [-1.7, 1.1].map((z) => box(s * 0.95, -0.88, z, 0.16, 0.5, 0.5)));
  return mergeGeometries([tube(18, 16, (t) => [0, 0.12, -2.9 + t * 4.8, 0.5 + 0.7 * smooth(0, 0.16, t) * (1 - 0.62 * smooth(0.62, 1, t)), 0.45 + 0.68 * smooth(0, 0.16, t) * (1 - 0.7 * smooth(0.6, 1, t))], [0, 1, 0]), box(0, 1.1, -1.9, 0.1, 0.6, 1.3), ...legs]);
}
/** Uneven, as stone is: pushed in and out by noise. `k` is how fine, `amp` how much. */
export function rough(g, amp, k, seed = 0) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i) * k + seed, y = p.getY(i) * k, z = p.getZ(i) * k, d = amp * (noise3(x, y, z) + 0.45 * noise3(x * 2.3, y * 2.3, z * 2.3) + 0.2 * noise3(x * 5.1, y * 5.1, z * 5.1)); p.setXYZ(i, p.getX(i) + n.getX(i) * d, p.getY(i) + n.getY(i) * d, p.getZ(i) + n.getZ(i) * d); } g.computeVertexNormals(); return g; }
const ball = (n) => { const g = new THREE.IcosahedronGeometry(1, n); g.deleteAttribute('uv'); g.deleteAttribute('normal'); const m = mergeVertices(g, 1e-4); m.computeVertexNormals(); return m; };
/** A boulder: flat faces here and there, so that there is somewhere to stand. */
function boulder(seed, n = 7) { const g = ball(7), p = g.attributes.position, r = rng(seed), cut = Array.from({ length: n }, () => [new V(r() - 0.5, (r() - 0.35) * 0.9, r() - 0.5).normalize(), 0.66 + r() * 0.2]); cut.push([new V(0.06, 1, -0.04).normalize(), 0.62]); for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); for (const [d, h] of cut) { const o = a.dot(d) - h; if (o > 0) a.addScaledVector(d, -o * 0.86); } p.setXYZ(i, a.x * 1.1, a.y * 0.86, a.z); } g.computeVertexNormals(); return rough(g, 0.07, 2.1, seed); }
/** Six-sided columns of stone, one step higher after the other. */
function steps() {
  const L = [], r = rng(8), S = 0.62; for (let q = -4; q <= 4; q++) for (let s = -4; s <= 4; s++) { const x = S * 1.74 * (q + s / 2), z = S * 1.51 * s, d = Math.hypot(x, z); if (d > 3.9) continue; const w = Math.atan2(z, x), h = 0.35 + Math.max(0, (1 - d / 5.4)) * 2.2 + ((w + Math.PI) / (Math.PI * 2)) * 4.6 + r() * 0.12, g = new THREE.CylinderGeometry(S * 0.985, S, h + 1.4, 6, 1); g.rotateY(Math.PI / 6 * 0 + 0.001); g.translate(x, h / 2 - 0.7, z); g.deleteAttribute('uv'); L.push(g); }
  const g = mergeGeometries(L.map((k) => { const f = k.toNonIndexed(); f.computeVertexNormals(); return f; })); return g;
}
/** A tall plant with a flat roof of leaves. */
function trunk() { const L = [tube(14, 9, (t) => [Math.sin(t * 2.1) * 0.5, -0.6 + t * 9.6, Math.sin(t * 1.4) * 0.3, 0.46 * (1 - t) ** 1.6 + 0.17 + 0.5 * smooth(0.12, 0, t)])]; for (let i = 0; i < 6; i++) { const w = i * 1.05 + 0.3, l = 2.2 + (i % 3) * 0.5; L.push(tube(7, 6, (t) => { const o = Math.sqrt(t) * l; return [0.42 + Math.sin(w) * o, 7.4 + (i % 2) * 0.5 + t * t * 1.6 + t * 0.4, 0.28 + Math.cos(w) * o, 0.13 * (1 - t * 0.72)]; })); } return rough(mergeGeometries(L), 0.05, 1.6); }
function crown() { const L = []; for (const [x, y, z, w, h] of [[0.4, 9.7, 0.3, 2.5, 0.5], [2.1, 9.3, 1.2, 1.7, 0.36], [-1.2, 9.35, 1.7, 1.8, 0.38], [-0.9, 9.2, -1.4, 1.9, 0.36], [1.5, 9.25, -1.5, 1.7, 0.34]]) { const g = ball(6), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, x + p.getX(i) * w, y + Math.max(-0.25, p.getY(i)) * h - Math.hypot(p.getX(i), p.getZ(i)) ** 2 * 0.22, z + p.getZ(i) * w); L.push(g); } const g = mergeGeometries(L); g.computeVertexNormals(); return rough(g, 0.13, 1.7); }

const stone = (key, a, c, o = '') => lit(new THREE.MeshStandardMaterial({ roughness: 0.94 }), key, { color: `vec3 sn = pow(abs(normalize(vNO)), vec3(4.)); sn /= sn.x+sn.y+sn.z; vec3 sp = vP + vS*7.; vec4 s1 = tri(sp*.09, sn), s2 = tri(sp*.43, sn), s3 = tri(sp*1.9, sn); float sf = smoothstep(26., 5., distance(vB, uEye));
    float lay = texture2D(uNoise, vec2(dot(sp.xz, vec2(.013,.017)), sp.y*.23)).g; vec3 sc = mix(vec3(${a}), vec3(${c}), clamp(s1.r*.5 + s2.g*.45 + (lay-.5)*.9, 0., 1.)); sc *= .62 + s3.g*.5 + s2.r*.3; float up_ = dot(normalize(vNB), normalize(vB)); sc = mix(sc, vec3(.34,.30,.175)*(.7+s3.g*.5), smoothstep(.35,.85, up_ + (s2.g-.5)*1.3)*.55); ${o} diffuseColor.rgb = sc;`, bump: 'normal = leanN((triG(sp*.43, sn)*1.5 + triG(sp*1.9, sn)*1.2*mix(.4, 1., sf))*1.0);' });

/** The places one can tell apart, all the way around, and the stones in between. Each: [name for the marks, where, how high the mark is over the ground]. */
export function furnish(T) {
  const dark = stone('dark', '.085,.085,.095', '.27,.25,.24'), pale = stone('pale', '.36,.31,.25', '.60,.54,.45'), red = stone('red', '.155,.095,.075', '.36,.235,.17'), r = rng(21), wood = stone('wood', '.135,.105,.085', '.28,.235,.19', 'sc = mix(sc, vec3(.13,.10,.08), .3);');
  for (const [n, s] of [['a', 3], ['b', 14], ['c', 25]]) T.kind('rock' + n, boulder(s), dark); T.kind('big', boulder(41, 9), red); T.kind('egg', rough(ball(6), 0.035, 1.3), pale); T.kind('steps', steps(), dark); T.kind('trunk', trunk(), wood); T.kind('needle', rough(tube(26, 12, (t) => [Math.sin(t * 2.6) * 0.8, -1.2 + t * 20, Math.sin(t * 4 + 1) * 0.35, 2.3 * (1 - t) ** 1.25 + 0.16]), 0.34, 0.8), dark);
  T.kind('arch', rough(tube(40, 14, (t) => { const w = Math.PI * (1.06 - t * 1.12); return [Math.cos(w) * 6.2, Math.sin(w) * 8.6 - 0.2, Math.sin(t * 5) * 0.6, 1.25 + 1.1 * Math.abs(t - 0.5) * 2 + 0.3 * Math.sin(t * 9), 1.5 + 0.7 * Math.abs(t - 0.5) * 2]; }), 0.55, 0.5), red); for (const [i, h, l] of [[0, 7.5, 0.5], [1, 6.2, -0.4], [2, 8.8, 0.3]]) T.kind('pillar' + i, rough(tube(18, 10, (t) => [l * t * t, -0.8 + t * h, 0.2 * Math.sin(t * 3 + i), 0.95 - 0.42 * t - 0.25 * smooth(0.86, 1, t)]), 0.2, 0.9, i * 5), pale);
  T.kind('crown', crown(), lit(new THREE.MeshStandardMaterial({ roughness: 0.95 }), 'crown', { color: 'vec3 cn = vec3(.2,.6,.2); vec4 c1 = tri(vP*.35 + vS*3., cn), c2 = tri(vP*1.9, cn), c3 = tri(vP*6.1, cn); diffuseColor.rgb = mix(vec3(.050,.075,.050), vec3(.215,.150,.095), smoothstep(.35,.7,c1.g*.6+c2.r*.4))*(.55 + c2.g*.6 + c3.g*.5);', bump: 'normal = leanN(triG(vP*1.9, cn)*2. + triG(vP*6.1, cn)*1.6);' }), { foot: 'soft' });
  const place = (id, name, d, high) => T.places.push({ id, name, d, high }), round = (d, w, m) => { const q = new THREE.Quaternion().setFromUnitVectors(Y, d); return new V(Math.sin(w) * Math.sin(m / R), Math.cos(m / R), Math.cos(w) * Math.sin(m / R)).applyQuaternion(q); };
  place('start', 'Where you began', at(0, 0), 1.4); T.put('rocka', at(21, 15), { yaw: 1, s: 1.25, up: 0.15 }); T.put('rockb', at(23.5, 13), { yaw: 2, s: 0.75, up: 0.1 }); T.put('rockc', at(26, 18), { yaw: 4, s: 2.1, up: 0.5 }); T.put('rocka', at(30, 14.5), { yaw: 3, s: 1.5, up: 0.3 }); T.put('rockb', at(7, -9), { yaw: 5, s: 1.0, up: 0.1 });
  T.kind('shuttle', shuttle(), lit(new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.1 }), 'shuttle', { color: 'diffuseColor.rgb = mix(vec3(.055,.06,.065), vec3(.52,.51,.48), smoothstep(-.42, -.36, vP.y));' })); T.parked = T.put('shuttle', LANDING, { yaw: 2.5, up: 1.13 });
  place('arch', 'The arch', at(152, -24), 9); T.put('arch', at(152, -24), { yaw: 0.5, up: -0.6 }); const top = summit(); place('peak', 'The highest point', top, 2.2); for (let i = 0; i < 5; i++) T.put('rock' + 'abc'[i % 3], round(top, i * 1.26, 2.6 + (i % 2)), { yaw: i, s: 0.5 + (i % 3) * 0.25, up: 0.05 });
  place('stones', 'The standing stones', at(478, -24), 5); for (let i = 0; i < 7; i++) T.put('pillar' + (i % 3), round(at(478, -24), i * 0.898, 7.5), { yaw: i * 1.7, s: 0.75 + r() * 0.4, tip: [(r() - 0.5) * 0.2, (r() - 0.5) * 0.2] });
  place('lake', 'The lake', at(655, 8), 1.2); for (let i = 0; i < 9; i++) T.put('egg', at(628 + i * 6.2, 24 + Math.sin(i * 1.1) * 3), { yaw: i, s: 0.9 + r() * 0.5, up: 0.25 });
  place('trees', 'The tall trees', at(806, 26), 6); for (let i = 0; i < 8; i++) { const d = i ? round(at(806, 26), i * 0.9 + r() * 0.3, 6 + r() * 7) : at(806, 26), o = { yaw: r() * 6, s: 0.8 + r() * 0.5 }; T.put('trunk', d, o); T.put('crown', d, o); }
  place('steps', 'The stone steps', at(968, -26), 6); T.put('steps', at(968, -26), { yaw: 1.2 }); place('balance', 'The balanced rock', at(1130, 22), 6); T.put('big', at(1130, 22), { s: 1.5, up: 0.5 }); T.put('big', at(1130, 22), { yaw: 2, s: 3.1, up: 3.9, tip: [0.1, 0.16] });
  place('round', 'The round stones', at(1290, -26), 2); for (let i = 0; i < 26; i++) { const s = 0.35 + r() ** 2 * 1.5; T.put('egg', round(at(1290, -26), i * 2.4, 1.5 + Math.sqrt(i) * 2.5), { yaw: r() * 6, s, up: s * 0.55, tip: [r(), r()] }); }
  place('needle', 'The needle', at(1428, 24), 10); T.put('needle', at(1428, 24), { yaw: 0.4 });
  // Loose rocks everywhere else. A lane along the way straight ahead stays free, to have one line on which nothing is in the way
  for (let i = 0, n = 0; n < 330 && i < 4000; i++) { const z = r() * 2 - 1, w = r() * Math.PI * 2, l = Math.sqrt(1 - z * z), d = new V(l * Math.sin(w), z, l * Math.cos(w)), h = heightTo(d.x, d.y, d.z); if (Math.abs(Math.asin(d.x)) * R < 7 || h < 0.3 || apart(LANDING, d) < 12 || noise3(d.x * 9, d.y * 9, d.z * 9) < 0.02 || T.places.some((p) => apart(p.d, d) < 17)) continue; const s = 0.4 + r() ** 3 * 2.1; T.put('rock' + 'abc'[n % 3], d, { yaw: r() * 6, s, up: s * (0.05 + r() * 0.25), tip: [(r() - 0.5) * 0.5, (r() - 0.5) * 0.5] }); if (r() < 0.45) T.put('rock' + 'abc'[(n + 1) % 3], round(d, r() * 6, s * 1.5 + 0.4), { yaw: r() * 6, s: s * (0.35 + r() * 0.3), up: 0.05 }); n++; }
}
