import * as THREE from 'three';
import { clamp, rng } from '../../core/util.js';
import { patch } from '../../world/materials.js';
import { leaf, loadLeaves } from '../../photo/plants.js';
import { GLSL_SCANS, L, SCAN } from './scan.js';

// The trees of the town, with leaves from photographs (tools/town/leaves.py). They stand where the laser scan saw them, each as high as it was.
const V = THREE.Vector3, UP = new V(0, 1, 0), v = (x, y, z) => new V(x, y, z);
export const loadTreeLeaves = (aniso) => loadLeaves(aniso, ['elm', 'maple'], import.meta.env.BASE_URL + 'town/leaf_');

const bag = () => ({ p: [], n: [], u: [], c: [], i: [] }), build = (o) => { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', o.p, 3], ['normal', o.n, 3], ['uv', o.u, 2], ['color', o.c, 3]]) if (a.length) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(o.i); return g; };
/** A stem along a line of points; the bark is laid round it in meters */
function stem(o, pts, r0, r1, sides) {
  const n = pts.length, base = o.p.length / 3, d = v(), a = v(1, 0, 0), b = v(); let len = 0; for (let j = 0; j < n; j++) {
    d.subVectors(pts[Math.min(n - 1, j + 1)], pts[Math.max(0, j - 1)]).normalize(); b.crossVectors(d, a).normalize(); a.crossVectors(b, d).normalize(); if (j) len += pts[j].distanceTo(pts[j - 1]); const t = j / (n - 1), r = r0 + (r1 - r0) * Math.pow(t, 0.8), wrap = Math.max(1, Math.round((r0 * 6.28) / 0.55)) * 0.55;
    for (let i = 0; i <= sides; i++) { const q = (i / sides) * 6.28318, c = Math.cos(q), s = Math.sin(q), x = a.x * c + b.x * s, y = a.y * c + b.y * s, z = a.z * c + b.z * s; o.p.push(pts[j].x + x * r, pts[j].y + y * r, pts[j].z + z * r); o.n.push(x, y, z); o.u.push((i / sides) * wrap, len); }
  }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < sides; i++) { const k = base + j * (sides + 1) + i, m = k + sides + 1; o.i.push(k, k + 1, m, k + 1, m + 1, m); }
}
const bend = (a, b, sag, R, n = 5) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1), p = a.clone().lerp(b, t); p.y += Math.sin(t * Math.PI) * sag; if (i && i < n - 1) p.add(v(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(a.distanceTo(b) * 0.07)); return p; });

/** h: height, w: half the width of the crown, clear: how far up it begins, n: twigs with leaves, size: how long one is */
export function treeShape(seed, { h, w, clear, r, n, size, limbs = 9 }) {
  const R = rng(seed), wood = bag(), green = bag(), mid = v(0, clear + (h - clear) * 0.46, 0), half = v(w, (h - clear) * 0.56, w), fork = clear + (h - clear) * 0.12, lean = v(R.range(-0.25, 0.25), 0, R.range(-0.25, 0.25)), trunk = [v(0, -0.3, 0), v(0, 0.25, 0), v(lean.x * 0.4, fork * 0.5, lean.z * 0.4), v(lean.x, fork, lean.z), v(lean.x * 0.5, h * 0.72, lean.z * 0.5), v(0, h * 0.9, 0)];
  stem(wood, trunk.slice(0, 2), r * 1.5, r * 1.08, 10); stem(wood, trunk.slice(1), r * 1.08, r * 0.16, 9); const lumps = [];
  for (let i = 0; i < limbs; i++) { // a limb carries a lump of leaves; the crown is made of these lumps, with gaps between them
    const t = (i + 0.5) / limbs, a = i * 2.4 + R.range(-0.4, 0.4), y = -0.62 + 1.42 * t, q = Math.sqrt(Math.max(0.06, 1 - y * y * 0.85)) * R.range(0.56, 0.78), end = v(Math.cos(a) * q, y * 0.78, Math.sin(a) * q).multiply(half).add(mid), from = trunk[3].clone().lerp(trunk[4], clamp((end.y - fork) / (h * 0.72 - fork) - 0.35, 0, 0.92));
    const line = bend(from, end, w * 0.1, R); stem(wood, line, r * 0.42 * (1.1 - t * 0.5), r * 0.1, 6); lumps.push({ c: end, r: w * R.range(0.42, 0.56) }); for (let k = 0; k < 3; k++) { const p = line[2 + (k % 2)], e = end.clone().add(v(R() - 0.5, R() - 0.3, R() - 0.5).normalize().multiplyScalar(w * 0.42)); stem(wood, bend(p, e, 0.05, R, 3), r * 0.16, r * 0.05, 4); }
  }
  lumps.push({ c: v(0, mid.y + half.y * 0.55, 0), r: w * 0.5 }, { c: mid.clone(), r: w * 0.55 }); const all = lumps.reduce((s, l) => s + l.r * l.r, 0), nr = v(), up = v(), side = v(), face = v(), at = v();
  for (const l of lumps) for (let k = Math.round((n * l.r * l.r) / all); k--;) {
    nr.set(R() * 2 - 1, R() * 1.7 - 0.7, R() * 2 - 1).normalize(); const d = Math.pow(R(), 0.45); at.copy(nr).multiplyScalar(l.r * d * 0.8).add(l.c); if (at.y < clear) at.y = clear + R() * 0.3; const out = at.clone().sub(mid).divide(half), deep = clamp(out.length()), s = size * R.range(0.75, 1.2);
    up.copy(nr).add(v(R() - 0.5, R() * 0.5 - 0.35, R() - 0.5)).add(out.clone().multiplyScalar(0.6)).normalize(); face.set(R() - 0.5, R() * 0.7 - 0.05, R() - 0.5).addScaledVector(nr, 0.6); face.addScaledVector(up, -face.dot(up)).normalize(); side.crossVectors(up, face).normalize(); const base = green.p.length / 3, lit = 0.42 + 0.58 * clamp(deep * 0.75 + d * 0.25 + (at.y - mid.y) / (half.y * 5)), cn = out.clone().normalize().addScaledVector(nr, 0.8).addScaledVector(UP, 0.3).normalize();
    for (const [j, y] of [[0, -0.25], [1, 0.3], [2, 0.85]]) for (const x of [-0.5, 0.5]) { const p = at.clone().addScaledVector(up, y * s).addScaledVector(side, x * s).addScaledVector(face, (j === 2 ? -0.16 : j === 0 ? -0.05 : 0.02) * s); green.p.push(p.x, Math.max(clear * 0.82, p.y), p.z); green.n.push(cn.x, cn.y, cn.z); green.u.push(x + 0.5, j / 2); green.c.push(lit, lit, lit); }
    green.i.push(base, base + 1, base + 3, base, base + 3, base + 2, base + 2, base + 3, base + 5, base + 2, base + 5, base + 4);
  }
  return { wood: build(wood), leaf: build(green) };
}
function barkMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0x6b6158, roughness: 0.95 }); m.defines = { ...m.defines, USE_UV: '' };
  return patch(m, { key: 'townBark', uniforms: { uPc: SCAN.uPc, uPn: SCAN.uPn, uGh: SCAN.uGh, uGr: SCAN.uGr }, fragHead: GLSL_SCANS() + ' vec2 bkN;', frag: { color_fragment: `{ Scan s = scan(vUv/vec2(1.1,1.3), ${L.bark}); bkN = s.n; diffuseColor.rgb *= s.c*(.65+.6*s.h); }`, normal_fragment_maps: 'normal = bent(-vViewPosition, normal, vUv, bkN*1.3);' } });
}
// name, leaves, how high: from ... to, shape close by, shape from farther off
const KINDS = [['elm', 21, { h: 8, w: 2.7, clear: 3, r: 0.17, limbs: 8 }, 210], ['elm', 34, { h: 12, w: 3.9, clear: 3.9, r: 0.26, limbs: 11 }, 330], ['maple', 55, { h: 10, w: 3.5, clear: 3.2, r: 0.23, limbs: 10 }, 270]];
const REACH = [30, 105], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = v(), S = v(), view = new THREE.Frustum(), ball = new THREE.Sphere(P, 1);
/** One group per shape; which trees are in it is picked anew for every picture. So no tree behind her costs anything, and each changes its shape by itself. */
export class Trees {
  /** spots: [x, y, z, height, crown]; bushes: [x, y, z, size]; low: for slow computers */
  constructor(scene, spots, bushes, low, { mul, reach = REACH } = {}) {
    this.reach = reach.map((r) => r * (low ? 0.6 : 1)); this.lots = []; const bark = barkMaterial(), R = rng(9), mats = { elm: leaf('elm', { sway: 0.012, crown: 0.9, mul: mul || [1.55, 1.42, 1.15], shine: 0.35 }), maple: leaf('maple', { sway: 0.012, crown: 0.9, mul: mul || [1.5, 1.4, 1.1], shine: 0.35 }) }, sets = KINDS.map(() => []);
    for (const [x, y, z, h, w] of spots) { const k = h > 10.6 ? (R() < 0.7 ? 1 : 2) : h > 8.6 ? (R() < 0.5 ? 2 : 0) : 0, d = KINDS[k][2], s = h / d.h, sx = s * clamp((w * 1.5) / (s * d.w), 0.6, 1.25), g = R.range(0.78, 1.06); sets[k].push([x, y, z, sx, s, sx, R() * 6.28, g * R.range(0.92, 1.1), g, g * R.range(0.8, 1), h * 0.62]); }
    KINDS.forEach(([name, seed, o, n], i) => { const at = (part, size, limbs) => treeShape(seed, { ...o, n: Math.round(n * part), size, limbs: Math.round(o.limbs * limbs) }); this.#lot(scene, sets[i], [at(1, 1.25, 1), at(0.3, 2.25, 0.7), at(0.13, 3.3, 0.35)], bark, mats[name]); });
    const bush = (n, size) => ({ leaf: treeShape(77, { h: 1.6, w: 1.15, clear: 0.05, r: 0.05, n, size, limbs: 5 }).leaf }), low3 = [bush(46, 0.95), bush(20, 1.4), bush(9, 2)], two = { elm: [], maple: [] };
    for (const q of bushes) { const g = R.range(0.6, 0.95), s = q[3]; two[R() < 0.5 ? 'elm' : 'maple'].push([q[0], q[1], q[2], s * R.range(0.9, 1.4), s, s, R() * 6.28, g * 1.05, g, g * 0.8, 1.8 * s]); } for (const k in two) this.#lot(scene, two[k], low3, bark, mats[k]);
  }
  #lot(scene, list, shapes, bark, green) {
    if (!list.length) return; const n = list.length, mat = new Float32Array(n * 16), col = new Float32Array(n * 3), ball = new Float32Array(n * 4); list.forEach((t, i) => { M.compose(P.set(t[0], t[1], t[2]), Q.setFromEuler(E.set(0, t[6], 0)), S.set(t[3], t[4], t[5])).toArray(mat, i * 16); col.set([t[7], t[8], t[9]], i * 3); ball.set([t[0], t[1] + t[10] * 0.8, t[2], t[10]], i * 4); });
    const make = (geo, m, tint, cast) => { const q = new THREE.InstancedMesh(geo, m, n); q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (tint) { q.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); q.instanceColor.setUsage(THREE.DynamicDrawUsage); } q.frustumCulled = false; q.castShadow = cast; q.receiveShadow = true; q.userData.noWall = true; q.count = 0; scene.add(q); return q; };
    this.lots.push({ n, mat, col, ball, sets: shapes.map((g, j) => ({ wood: g.wood && make(g.wood, bark, false, !j), leaf: make(g.leaf, green, true, j < 2) })) });
  }
  /** cam: the camera; at: around here they also throw their shadow while out of sight; all: every tree at once, for the tools */
  see(cam, at, all) {
    cam.updateMatrixWorld(); view.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const [a, b] = this.reach, c = cam.position;
    for (const l of this.lots) { const k = [0, 0, 0]; for (let i = 0; i < l.n; i++) { const o = i * 4, x = l.ball[o], y = l.ball[o + 1], z = l.ball[o + 2], r = l.ball[o + 3], near = (x - at.x) ** 2 + (z - at.z) ** 2 < 3600; P.set(x, y, z); ball.radius = r + 1.5; if (!all && !near && !view.intersectsSphere(ball)) continue; const d = Math.hypot(x - c.x, y - c.y, z - c.z), j = all ? 1 : d < a ? 0 : d < b ? 1 : 2, s = l.sets[j], q = k[j]++; const m = l.mat.subarray(i * 16, i * 16 + 16); s.leaf.instanceMatrix.array.set(m, q * 16); s.wood?.instanceMatrix.array.set(m, q * 16); s.leaf.instanceColor.array.set(l.col.subarray(i * 3, i * 3 + 3), q * 3); }
      l.sets.forEach((s, j) => { for (const m of [s.leaf, s.wood]) if (m) { m.count = k[j]; m.visible = k[j] > 0; for (const [t, w] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) if (t && k[j]) { t.clearUpdateRanges(); t.addUpdateRange(0, k[j] * w); t.needsUpdate = true; } } }); }
  }
}
