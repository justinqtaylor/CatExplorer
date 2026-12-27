import * as THREE from 'three';
import { clamp, lerp, noise2, rng, smooth, TAU } from '../../core/util.js';
import { photo } from '../../photo/state.js';

// The nest of an osprey: a heap of sticks as wide as a table, used again every year and higher every time. The sticks are gray and bent, no two alike, and a few hang out over the edge. In the hollow on top lies dry grass.

const V = THREE.Vector3, v = (x, y, z) => new V(x, y, z), UP = v(0, 1, 0);

/** A bent stick that gets thinner toward one end. */
function stick(o, a, b, r, R, sides, joints, tone) {
  const l = a.distanceTo(b), d = b.clone().sub(a).normalize(), s = v().crossVectors(d, UP).normalize(), u = v().crossVectors(s, d), k0 = R.range(-0.09, 0.09) * l, k1 = R.range(-0.05, 0.07) * l, w = R.range(0.6, 1.4), pts = [];
  for (let j = 0; j <= joints; j++) { const t = j / joints, f = Math.sin(Math.PI * t), g = Math.sin(Math.PI * 2 * t * w) * 0.022 * l; pts.push(a.clone().lerp(b, t).addScaledVector(s, k0 * f + g).addScaledVector(u, k1 * f - g * 0.6)); }
  const base = o.p.length / 3, off = R() * 7; for (let j = 0; j <= joints; j++) { const t = j / joints, q = r * lerp(1, 0.42, t) * (1 + 0.16 * Math.sin(j * 2.3 + off)); for (let i = 0; i <= sides; i++) { const h = (i / sides) * TAU, x = Math.cos(h), y = Math.sin(h), p = pts[j], n = s.clone().multiplyScalar(x).addScaledVector(u, y); o.p.push(p.x + n.x * q, p.y + n.y * q, p.z + n.z * q); o.n.push(n.x, n.y, n.z); o.u.push(off + (i / sides) * 0.13, off + t * l); o.c.push(...tone); } }
  for (let j = 0; j < joints; j++) for (let i = 0; i < sides; i++) { const k = base + j * (sides + 1) + i, m = k + sides + 1; o.i.push(k, k + 1, m, k + 1, m + 1, m); }
  // The broken end
  for (const [j, e] of [[0, -1], [joints, 1]]) { const c = o.p.length / 3, p = pts[j]; o.p.push(p.x + d.x * e * r * 0.3, p.y + d.y * e * r * 0.3, p.z + d.z * e * r * 0.3); o.n.push(d.x * e, d.y * e, d.z * e); o.u.push(off, off); o.c.push(...tone.map((q) => q * 1.25)); for (let i = 0; i < sides; i++) { const k = base + j * (sides + 1) + i; e > 0 ? o.i.push(k, k + 1, c) : o.i.push(k + 1, k, c); } } return pts;
}
const bag = () => ({ p: [], n: [], u: [], c: [], i: [] }), build = (o) => { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', o.p, 3], ['normal', o.n, 3], ['uv', o.u, 2], ['color', o.c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(o.i); return g; };

/** `floor`: height of the hollow, in which the bird stands, above the place where the heap begins. */
export function stickNest(level, x, y, z, floor, seed) {
  const R = rng(seed), low = level.game.settings.quality === 'low', N = low ? 120 : 380, sides = low ? 4 : 6, joints = low ? 3 : 5, S = bag(), G = bag(), rim = floor + 0.075, wide = (t) => 0.50 + 0.20 * Math.sin(Math.PI * clamp(0.18 + t * 0.62)), group = new THREE.Group(); group.position.set(x, y, z);
  const gray = () => { const k = R.range(0.72, 1.22), w = R.range(0, 1); return [k * lerp(0.96, 1.12, w), k * lerp(0.98, 0.98, w), k * lerp(1.0, 0.80, w)]; };
  for (let i = 0; i < N; i++) {
    const t = i / N, a = R() * TAU, r = wide(t) * (i % 5 === 0 ? R.range(0.2, 0.7) : R.range(t > 0.6 ? 0.66 : 0.74, 1.0)), h = lerp(0.0, rim, t) + R.range(-0.012, 0.012), l = R.range(0.42, 0.95) * (i % 9 === 0 ? 1.25 : 1), turn = a + Math.PI / 2 + R.range(-0.5, 0.5), tilt = R.range(-0.10, 0.10) - (i % 13 === 0 ? 0.28 : 0), cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    const e = v(Math.cos(turn) * l / 2, tilt * l / 2, Math.sin(turn) * l / 2), A = v(cx, h, cz).sub(e), B = v(cx, h, cz).add(e), thick = R.range(0.0048, 0.0125) * (i % 7 === 0 ? 1.35 : 1), tone = gray(); const pts = stick(S, A, B, thick, R, sides, joints, tone);
    if (!low && i % 3 === 0) { const j = 2 + (i % 2), p = pts[j], d = pts[j + 1].clone().sub(p).normalize().add(v(R.range(-0.8, 0.8), R.range(-0.2, 0.55), R.range(-0.8, 0.8))).normalize(); stick(S, p, p.clone().addScaledVector(d, R.range(0.10, 0.26)), thick * 0.62, R, 4, 2, tone); }
  }
  // Dry grass and weed in the hollow
  for (let i = 0; i < (low ? 60 : 200); i++) { const a = R() * TAU, r = 0.40 * Math.sqrt(R()), h = floor - 0.022 + smooth(0.16, 0.42, r) * 0.07 + R() * 0.016, turn = R() * TAU, l = R.range(0.10, 0.26), k = R.range(0.8, 1.25), e = v(Math.cos(turn) * l / 2, R.range(-0.012, 0.012), Math.sin(turn) * l / 2), c = v(Math.cos(a) * r, h, Math.sin(a) * r); stick(G, c.clone().sub(e), c.clone().add(e), R.range(0.0012, 0.0024), R, 3, 3, [k, k * 0.98, k * 0.9]); }
  const pl = photo.on && photo.plants, wood = pl ? pl.bark(9, [0.225, 0.262, 0.318], 1.6) : level.M.pile.clone(), hay = new THREE.MeshStandardMaterial({ color: 0xa3936c, roughness: 0.9, vertexColors: true }); wood.vertexColors = true;
  const add = (g, m, to) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; group.add(q); level.fade(q, 0, to); }; add(build(S), wood, 420); add(build(G), hay, 60);
  // What fills the inside, so that nobody sees through the heap
  const rows = 10, seg = 28, P = [], I = []; for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) { const t = j / rows, a = (i / seg) * TAU, side = t < 0.6, k = side ? Math.max(0, t - 0.12) / 0.48 : (t - 0.6) / 0.4, n = noise2(Math.cos(a) * 3 + seed, Math.sin(a) * 3 + t * 6) - 0.5, r = (t < 0.12 ? wide(0) * 0.62 * (t / 0.12) : side ? wide(k) * 0.66 : wide(1) * 0.66 * (1 - k)) * (1 + n * 0.3), h = t < 0.12 ? 0.012 : side ? lerp(0.012, rim - 0.06, k) : lerp(rim - 0.06, floor - 0.032, smooth(0, 0.45, k)); P.push(Math.cos(a) * r, h + n * 0.02, Math.sin(a) * r); if (j < rows && i < seg) { const c = j * (seg + 1) + i, m = c + seg + 1; I.push(c, m, c + 1, c + 1, m, m + 1); } }
  const core = new THREE.BufferGeometry(); core.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); core.setIndex(I); core.computeVertexNormals(); add(core, new THREE.MeshStandardMaterial({ color: 0x4a4339, roughness: 1 }), 700); level.scene.add(group); return group;
}
