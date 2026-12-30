import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { smooth } from '../../core/util.js';
import { Walls } from '../../core/walls.js';
import { R, heightTo, noise3 } from './ball.js';
import { coverAt } from './cover.js';
import { BIG, SUN } from './hours.js';

// What stands around on the ball. There are a few kinds of things, each drawn many times over, and what is drawn is also what stops her: every kind keeps its triangles sorted (core/walls.js), and a question about a place in the world is turned into a question about a place on the thing.
// So the camera, her paws and her shoulders all go by the same shape, whatever it is, and however the ball has rolled.

const V = THREE.Vector3, a = new V(), b = new V(), a4 = new THREE.Matrix4(), Y = new V(0, 1, 0), CELL = 16, AROUND = 9.5, LEAST = 45, /* where the second and the last step down begin on a strong computer */ MIDDLE = 48, LAST = 84, key = (x, y, z) => (Math.floor(x / CELL) + 32) * 4096 + (Math.floor(y / CELL) + 32) * 64 + Math.floor(z / CELL) + 32;

/** One thing that stands somewhere: `m` turns it, p is where it is on the ball, `size` how large it is, and s the same for its triangles, which are kept `fine` times as large as they are drawn. */
class Thing {
  constructor(kind, p, q, s) { this.kind = kind; this.w = kind.walls; this.p = p; this.size = s; this.s = s / kind.fine; this.r = kind.r * s; this.matrix = new THREE.Matrix4(); this.m = []; this.move(p, q); this.down = new V(); this.type = 'mesh'; this.tag = 'rock'; this.foot = kind.foot || 'hard'; this.rough = true; this.dir = p.clone().normalize(); this.shade = [coverAt(p.x, p.y, p.z, 2), coverAt(p.x, p.y, p.z, 3)]; }
  /** To another place, but not farther than about a meter: where to look for it stays the same (see `near`). */
  move(p, q) { this.p = p; this.matrix.compose(p, q, b.set(this.size, this.size, this.size)); const e = a4.makeRotationFromQuaternion(q).elements, m = this.m; for (let i = 0; i < 9; i++) m[i] = e[i + ((i / 3) | 0)]; }
  in(q, out) { const m = this.m, x = q.x - this.p.x, y = q.y - this.p.y, z = q.z - this.p.z, k = 1 / this.s; return out.set((m[0] * x + m[1] * y + m[2] * z) * k, (m[3] * x + m[4] * y + m[5] * z) * k, (m[6] * x + m[7] * y + m[8] * z) * k); }
  out(l, out) { const m = this.m, s = this.s, { x, y, z } = l; return out.set(this.p.x + (m[0] * x + m[3] * y + m[6] * z) * s, this.p.y + (m[1] * x + m[4] * y + m[7] * z) * s, this.p.z + (m[2] * x + m[5] * y + m[8] * z) * s); }
  /** A direction in somebody's own world, as the thing has it, into `down`. */
  aim(f, x, y, z) { f.ballWay(x, y, z, b); const m = this.m, d = b; return this.down.set(m[0] * d.x + m[1] * d.y + m[2] * d.z, m[3] * d.x + m[4] * d.y + m[5] * d.z, m[6] * d.x + m[7] * d.y + m[8] * d.z); }
}

export class Things {
  constructor(level) { this.level = level; this.group = new THREE.Group(); this.kinds = {}; this.list = []; this.bins = new Map(); this.back = false; this.from = new V(0, 0, 9e9); this.view = [0, 1].map(() => ({ at: new V(), way: new V(0, 0, 9), cos: 0, sin: 1 })); this.places = []; this.shut = []; }
  /** `parts`: what it is made of, each { near, far, mat, solid }, and `least` if there is even less of it to be drawn far away: two lists of triangles, some and very few, or two shapes. `reach`: up to how many times its own size away it is drawn with all its triangles. */
  kind(name, parts, { fine = 1, reach = 14, ...o } = {}) {
    let r = 0; const g = new THREE.Group(), stone = new THREE.MeshStandardMaterial(); for (const p of parts) { p.near.computeBoundingSphere(); const s = p.near.boundingSphere; r = Math.max(r, s.radius + s.center.length()); if (p.solid !== false) { const m = new THREE.Mesh(p.wall || p.near, stone); m.scale.setScalar(fine); g.add(m); } }
    const A = Math.ceil(r * fine) + 1; return (this.kinds[name] = { name, parts, r, fine, reach, walls: g.children.length ? new Walls({ scene: g, terrain: {} }, { x0: -A, z0: -A, w: 2 * A, d: 2 * A }) : null, all: [], ...o });
  }
  /** Stands one of a kind at a place: turned by `yaw`, `up` meters over the ground, `s` times as large. */
  put(name, d, { yaw = 0, s = 1, up = 0, tip } = {}) { const k = this.kinds[name], q = new THREE.Quaternion().setFromUnitVectors(Y, d).multiply(new THREE.Quaternion().setFromAxisAngle(Y, yaw)); if (tip) q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(tip[0], 0, tip[1]))); const t = new Thing(k, d.clone().multiplyScalar(R + heightTo(d.x, d.y, d.z) + up), q, s); k.all.push(t); this.list.push(t); return t; }
  /** Takes away everything that reaches closer than `m` meters to a place. */
  clear(d, m) { const near = (t) => t.dir.distanceTo(d) * R < m + t.r * 0.6; for (const k of Object.values(this.kinds)) k.all = k.all.filter((t) => !near(t)); this.list = this.list.filter((t) => !near(t)); }
  /** After everything has been put down. */
  settle() {
    for (const k of Object.values(this.kinds)) { const n = k.all.length; k.sets = (k.parts.some((p) => p.least) ? [0, 1, 2, 3] : [0, 1]).map((far) => ({ n: 0, meshes: k.parts.map((p) => { const e = far > 1 && p.least?.[far - 2], g = far > 1 ? (e?.isBufferGeometry ? e : twin(p.far, e || p.far.index)) : (far && p.far) || p.near.clone(), m = new THREE.InstancedMesh(g, p.mat, n); g.setAttribute('shade', new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2)); m.castShadow = p.cast !== false; m.receiveShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false; m.count = 0; /* the first ones in the list throw shadows (see `update`), the others are only drawn */ m.onBeforeShadow = () => { m.count = m.cast; }; m.onAfterShadow = () => { m.count = m.drawn; }; this.group.add(m); return m; }) })); /* leaves close by throw the shadow of the simpler ones */ for (const [i, p] of k.parts.entries()) if (p.far) { const m = k.sets[0].meshes[i], g = twin(p.far, p.far.index); g.setAttribute('shade', m.geometry.attributes.shade); (this.swaps ||= []).push({ m, near: m.geometry, far: g }); } for (const [i, p] of k.parts.entries()) if (p.solid === false && p.far && p.cast !== false) { const near = k.sets[0].meshes[i], m = new THREE.InstancedMesh(twin(p.far, p.far.index), p.mat, 1); m.instanceMatrix = near.instanceMatrix; near.castShadow = false; m.castShadow = true; m.frustumCulled = m.matrixAutoUpdate = false; m.count = 0; m.onBeforeShadow = () => { m.count = near.cast; }; m.onAfterShadow = () => { m.count = 0; }; this.group.add(m); (k.dark ||= []).push(m); } }
    for (const t of this.list) this.#bin(t);
  }
  #bin(t) {
    if (!t.w) return; const w = t.r + AROUND, f = (v) => Math.floor(v / CELL); for (let i = f(t.p.x - w); i <= f(t.p.x + w); i++) for (let j = f(t.p.y - w); j <= f(t.p.y + w); j++) for (let l = f(t.p.z - w); l <= f(t.p.z + w); l++) { const n = key(i * CELL, j * CELL, l * CELL), L = this.bins.get(n); if (L) L.push(t); else this.bins.set(n, [t]); }
  }
  /** One more thing after all the others, drawn by somebody else: `g` is its shape inside of `group`, or the shape of all in `list`. `glass`: it stops her but not the camera, because it lets the view through (crystals.js). */
  later(name, g, group, list = [{ p: group.position.clone(), q: group.quaternion.clone(), s: 1 }], glass = false) { const r = (g.boundingSphere || (g.computeBoundingSphere(), g.boundingSphere)).radius, k = this.kind(name, [{ near: g, mat: null }], { hidden: true, fine: r < 3 ? 4 : 1 }); k.sets = []; k.glass = glass; return list.map(({ p, q, s }) => { const t = new Thing(k, p, q, s); this.#bin(t); return t; }); }
  /** Everything within reach of a place on the ball, or nothing. Reach is as long as the camera looks. */
  near(p) { return this.bins.get(key(p.x, p.y, p.z)); }

  /** For the camera and for her nose, in place of core/walls.js: how far it is from here in this direction to something drawn. */
  ray(ax, ay, az, dx, dy, dz, max) { // a miss must give back `max` itself, not that divided and multiplied again: the camera compares the two
    const f = this.level.frame, L = this.near(f.ball(ax, ay, az, a)); this.back = false; const px = a.x, py = a.y, pz = a.z, cave = this.level.physics?.cave; if (cave?.near) { f.ballWay(dx, dy, dz, a); max = cave.ray(px, py, pz, a.x, a.y, a.z, max); } /* her nose looks between thirty and seventy-five centimeters ahead, the camera farther, or no way at all */ const nose = max > 0.3 && max < 0.75; if (!L) return max; let best = max; f.ballWay(dx, dy, dz, a); const ux = a.x, uy = a.y, uz = a.z;
    for (const t of L) { if (t.kind.glass && !nose) continue; const x = t.p.x - px, y = t.p.y - py, z = t.p.z - pz, k = Math.max(0, Math.min(best, x * ux + y * uy + z * uz)), ex = x - ux * k, ey = y - uy * k, ez = z - uz * k; if (ex * ex + ey * ey + ez * ez > t.r * t.r) continue; a.set(px, py, pz); t.in(a, a); const m = t.m, far = best / t.s, d = t.w.ray(a.x, a.y, a.z, m[0] * ux + m[1] * uy + m[2] * uz, m[3] * ux + m[4] * uy + m[5] * uz, m[6] * ux + m[7] * uy + m[8] * uz, far); if (d < far) { best = d * t.s; this.back = t.w.back; } } return best;
  }
  inside(x, y, z) { return Walls.prototype.inside.call(this, x, y, z); }
  between(p, q) { return Walls.prototype.between.call(this, p, q); }

  /** Everything in its simpler shape, for the picture in the water (mirror.js). */
  plain(on) { for (const s of this.swaps) s.m.geometry = on ? s.far : s.near; }
  /** Is this one outside of what the camera sees? `view`: the camera itself, and the one that sees everything in the water (mirror.js). */
  #out(t) { for (const { at, way, cos, sin } of this.view) { b.subVectors(t.p, at); const l = b.dot(way), d2 = b.lengthSq(); if (d2 < t.r * t.r || Math.sqrt(Math.max(0, d2 - l * l)) * cos - l * sin < t.r) return false; } return true; }
  /** Only what is in sight and not behind the curve of the ball is handed to the graphics card, and what is far with fewer triangles. Looked at again after a few meters, or when the camera has turned a little. */
  update(eye, camera) {
    const [A, B] = this.view; a.set(0, 0, -1).applyQuaternion(camera.quaternion); this.level.frame.ballWay(a.x, a.y, a.z, a); if (eye.distanceToSquared(this.from) < 6 && a.dot(A.way) > 0.993 && camera.fov < this.fov + 2) return; this.from.copy(eye); this.fov = camera.fov; { /* seven degrees more, because the camera may turn that far before this is done again, and four for the way it goes */ const half = (f) => Math.min(1.5, Math.atan(Math.tan(f * 0.00873) * Math.hypot(1, camera.aspect)) + 0.2), h = half(camera.fov), k = half(Math.min(100, camera.fov * 1.22)); A.at.copy(eye); A.way.copy(a); A.cos = Math.cos(h); A.sin = Math.sin(h); b.copy(eye).normalize(); B.at.copy(eye).addScaledVector(b, 2 * (R - eye.length())); B.way.copy(a).addScaledVector(b, -2 * a.dot(b)); B.cos = Math.cos(k); B.sin = Math.sin(k); } const r = eye.length(), c0 = Math.acos(Math.min(1, (R - 1.1) / r)), near = this.low ? 0.33 : 1, air = this.level.air, sun = air.e < -0.055 ? BIG : SUN, wide = air.w * 1.42 + 4, p = this.level.cat.pos, cat = this.level.frame.ball(p.x, p.y, p.z, a);
    for (const k of Object.values(this.kinds)) { for (const s of k.sets) s.n = 0; for (const t of k.all) { t.on = 0; const w = Math.acos(Math.max(-1, Math.min(1, t.dir.dot(eye) / r))); if (w > c0 + Math.acos((R - 1.1) / (t.p.length() + t.r)) + (t.r + 4) / R) continue; /* 2 if its shadow falls on the ground around her */ const v = b.subVectors(t.p, cat), s = v.dot(sun); t.on = s > -wide && v.lengthSq() - s * s < (wide + t.r) ** 2 ? 2 : this.#out(t) ? 0 : 1; }
      for (const on of [2, 1]) { for (const t of k.all) { if (t.on !== on) continue; const m = t.p.distanceTo(eye) - t.r, S = k.sets[m < (k.reach * t.size + 6) * near ? 0 : !k.sets[2] ? 1 : this.low ? (m > LEAST ? 3 : 1) : m > LAST ? 3 : m > MIDDLE ? 2 : 1], i = S.n++; for (const m of S.meshes) { m.setMatrixAt(i, t.matrix); m.geometry.attributes.shade.setXY(i, t.shade[0], t.shade[1]); } } if (on === 2) for (const s of k.sets) for (const m of s.meshes) m.cast = s.n; } if (k.dark) for (const m of k.dark) m.visible = k.sets[0].meshes[0].cast > 0 && !k.hidden;
      for (const { n, meshes } of k.sets) for (const m of meshes) { m.count = m.drawn = n; m.visible = n > 0 && !k.hidden; if (n) m.instanceMatrix.needsUpdate = m.geometry.attributes.shade.needsUpdate = true; } }
  }
}

// ---- Shapes ----
/** The same corners, but other triangles between them. */
const twin = (g, index) => { const o = new THREE.BufferGeometry(); for (const n in g.attributes) o.setAttribute(n, g.attributes[n]); o.setIndex(index); return o; };
/** Which corners belong to one piece: gives back a function that names the piece of a corner. */
function pieces(g) { const I = g.index.array, up = Array.from({ length: g.attributes.position.count }, (_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let i = 0; i < I.length; i += 3) { const t = top(I[i]); up[top(I[i + 1])] = t; up[top(I[i + 2])] = t; } return top; }
/** The same shape for far away: all corners in one little cube of `size` meters become one, and what is smaller than that is gone. The corners keep their colors, so nothing else has to know. */
export function coarse(g, size) {
  const P = g.attributes.position, N = g.attributes.normal, T = g.attributes.tint, O = g.attributes.more, I = g.index.array, n = P.count, cells = new Map(), kept = new Map(), to = new Uint32Array(n), at = new Uint32Array(n), sum = [], who = [], out = [], f = (v) => Math.floor(v / size) + 256;
  for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), c = (f(x) * 512 + f(y)) * 512 + f(z), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz), side = ax >= ay && ax >= az ? (nx > 0 ? 0 : 1) : ay >= az ? (ny > 0 ? 2 : 3) : nz > 0 ? 4 : 5, k = (c * 8 + side) * 256 + (T ? Math.round(T.getW(i) * 255) : 0); let s = cells.get(c); if (s === undefined) { cells.set(c, (s = sum.length / 4)); sum.push(0, 0, 0, 0); } sum[s * 4] += x; sum[s * 4 + 1] += y; sum[s * 4 + 2] += z; sum[s * 4 + 3]++; at[i] = s; let e = kept.get(k); if (e === undefined) kept.set(k, (e = { i })); else if (O && O.getZ(i) > O.getZ(e.i)) e.i = i; who.push(e); }
  for (let i = 0; i < n; i++) to[i] = who[i].i; /* the one that sees the most of the sky stands for all, or the gaps between the plates would spread */
  for (let i = 0; i < I.length; i += 3) { const p = I[i], q = I[i + 1], r = I[i + 2]; if (at[p] !== at[q] && at[q] !== at[r] && at[r] !== at[p]) out.push(to[p], to[q], to[r]); }
  const o = twin(g, new THREE.BufferAttribute(n < 65536 ? new Uint16Array(out) : new Uint32Array(out), 1)), q = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) q[i * 3 + c] = sum[at[i] * 4 + c] / sum[at[i] * 4 + 3]; o.setAttribute('position', new THREE.BufferAttribute(q, 3)); o.boundingSphere = g.boundingSphere; o.boundingBox = g.boundingBox; return o;
}
/** Only every n-th leaf of a crown, and that one larger, so that the crown stays as dense from afar. */
export function sparse(g, n, k = Math.sqrt(n) * 0.95) {
  const top = pieces(g), I = g.index.array, P = g.attributes.position, S = new Map(), out = []; for (let i = 0; i < P.count; i++) { const t = top(i), s = S.get(t) || S.set(t, { i: S.size, n: 0, c: new V() }).get(t); s.n++; s.c.add(a.fromBufferAttribute(P, i)); } for (let i = 0; i < I.length; i += 3) if (S.get(top(I[i])).i % n === 0) out.push(I[i], I[i + 1], I[i + 2]);
  const o = twin(g, new THREE.BufferAttribute(new Uint16Array(out), 1)), q = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const s = S.get(top(i)); a.fromBufferAttribute(P, i); b.copy(s.c).divideScalar(s.n); a.sub(b).multiplyScalar(k).add(b).toArray(q, i * 3); } o.setAttribute('position', new THREE.BufferAttribute(q, 3)); return o;
}
/** Of a tree only the triangles of what is thicker than `d`. Every branch is a piece of its own, and from far away the thin ones are hardly as wide as a pixel. */
export function bare(g, d) {
  const P = g.attributes.position, I = g.index.array, top = pieces(g), S = new Map(), out = [], n = new V();
  for (let i = 0; i < I.length; i += 3) { const t = top(I[i]), s = S.get(t) || S.set(t, { area: 0, box: new THREE.Box3() }).get(t); for (let j = 0; j < 3; j++) s.box.expandByPoint([a, b, n][j].fromBufferAttribute(P, I[i + j])); s.area += b.sub(a).cross(n.sub(a)).length() / 2; }
  for (let i = 0; i < I.length; i += 3) { const s = S.get(top(I[i])); if (s.area / (Math.PI * s.box.getSize(a).length()) > d) out.push(I[i], I[i + 1], I[i + 2]); } return new THREE.BufferAttribute(new Uint16Array(out), 1);
}
/** A tube along a line. f(t) says for t from 0 to 1 where its middle is and how thick it is there: [x, y, z, r, r2]. Both ends are closed. */
export function tube(n, m, f, ref = [0, 0, 1]) {
  const p = [], ix = [], c = Array.from({ length: n + 1 }, (_, i) => f(i / n)), T = new V(), A = new V(), B = new V(), F = new V(...ref); for (let i = 0; i <= n; i++) { const u = c[Math.max(0, i - 1)], v = c[Math.min(n, i + 1)], o = c[i]; T.set(v[0] - u[0], v[1] - u[1], v[2] - u[2]).normalize(); A.crossVectors(F, T).normalize(); B.crossVectors(T, A); for (let j = 0; j < m; j++) { const w = (j / m) * Math.PI * 2, x = Math.cos(w) * o[3], y = Math.sin(w) * (o[4] ?? o[3]); p.push(o[0] + A.x * x + B.x * y, o[1] + A.y * x + B.y * y, o[2] + A.z * x + B.z * y); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const q = i * m + j, r = i * m + ((j + 1) % m); ix.push(q, r, q + m, r, r + m, q + m); } const e = p.length / 3; p.push(...c[0].slice(0, 3), ...c[n].slice(0, 3)); for (let j = 0; j < m; j++) { const r = (j + 1) % m; ix.push(e, r, j, e + 1, n * m + j, n * m + r); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** Stops her where the shuttle stands: as large as the real one (levels/space, `boat`), nose along +z, the middle of it at 0 and its feet at -1.13. It is not drawn. */
export function shuttle() {
  const box = (x, y, z, w, h, d) => { const g = new THREE.BoxGeometry(w, h, d); g.deleteAttribute('uv'); return g.translate(x, y, z); }, legs = [-1, 1].flatMap((s) => [-1.7, 1.1].map((z) => box(s * 0.95, -0.88, z, 0.16, 0.5, 0.5)));
  return mergeGeometries([tube(18, 16, (t) => [0, 0.12, -2.9 + t * 4.8, 0.5 + 0.7 * smooth(0, 0.16, t) * (1 - 0.62 * smooth(0.62, 1, t)), 0.45 + 0.68 * smooth(0, 0.16, t) * (1 - 0.7 * smooth(0.6, 1, t))], [0, 1, 0]), box(0, 1.1, -1.9, 0.1, 0.6, 1.3), ...legs]);
}
/** Uneven, as stone is: pushed in and out by noise. `k` is how fine, `amp` how much. */
export function rough(g, amp, k, seed = 0) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i) * k + seed, y = p.getY(i) * k, z = p.getZ(i) * k, d = amp * (noise3(x, y, z) + 0.45 * noise3(x * 2.3, y * 2.3, z * 2.3) + 0.2 * noise3(x * 5.1, y * 5.1, z * 5.1)); p.setXYZ(i, p.getX(i) + n.getX(i) * d, p.getY(i) + n.getY(i) * d, p.getZ(i) + n.getZ(i) * d); } g.computeVertexNormals(); return g; }
