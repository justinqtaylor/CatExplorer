import * as THREE from 'three';
import { buildCreature, instantiate } from '../world/creature.js';
import { clamp, damp, lerp, noise2, smooth, TAU } from '../core/util.js';
import { near, once, skin } from './animals.js';

// Who lives at the edge of the water on Salt Cay. The animals with legs have files of their own, here are the shells and what sits in a rock pool. All of them look toward +z.

export const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], clamp(t)));
/** The same part on both sides. `boneR` is the bone of the mirrored one. */
export const both = ({ boneR, ...p }) => [p, { ...p, a: [-p.a[0], p.a[1], p.a[2]], ...(p.b ? { b: [-p.b[0], p.b[1], p.b[2]] } : {}), bone: boneR || p.bone }];
export const pair = (o) => Object.fromEntries(Object.entries(o).flatMap(([k, [parent, x, y, z]]) => [[k + 'l', { parent: parent + (o[parent] ? 'l' : ''), pos: [x, y, z] }], [k + 'r', { parent: parent + (o[parent] ? 'r' : ''), pos: [-x, y, z] }]]));

/** A queen conch: a knobbly spire, one big turn, and a lip that flares out wide and pink. About `size` metres long. `old`: bleached by the sun. */
export function conchGeo(seed = 1, { size = 0.23, old = false, fine = 1 } = {}) {
  const N = 78 * fine | 0, S = 20 * fine | 0, A = TAU * 4.4, pos = [], col = [], ix = [], tone = old ? 0.55 : 0, layer = (from, inner) => { const o = pos.length / 3, n = Math.ceil(N * (1 - from)); for (let i = 0; i <= n; i++) { const a = lerp(from * A, A, i / n), s = Math.exp((a - A) * 0.165), f = smooth(A - 1.9, A, a), knob = inner ? 0 : Math.max(0, Math.cos(a * 4.5)) ** 3 * 0.30; for (let j = 0; j <= S; j++) { const b = (j / S) * TAU, cb = Math.cos(b), sb = Math.sin(b), out = Math.max(0, cb), k = inner ? 0.9 : 1, sh = Math.exp(-((b - 0.75) ** 2) * 5); const r = s * (0.30 + (0.30 + out * (f * 0.52 + 0.02) + sh * knob) * cb * k * (sb < 0 ? 1 + sb * 0.35 * (1 - f * 0.7) : 1)), z = 0.62 - s * 0.80 + s * (sb > 0 ? (0.26 + f * 0.30 * out) * sb + sh * knob * 0.3 : (0.95 + f * 0.05) * sb) * k; pos.push(Math.cos(a) * r, Math.sin(a) * r, z); const t = noise2(a * 2 + seed, b * 2 + seed) * 0.35 + 0.8, c = inner ? mix([0.93, 0.42, 0.34], [0.97, 0.74, 0.60], smooth(0.5, 1, f * out)) : mix([0.72 * t, 0.56 * t, 0.38 * t], [0.88, 0.80, 0.68], smooth(0.4, 0.7, noise2(a * 5 + 9, b * 3))); col.push(...mix(c, [0.86, 0.80, 0.73], inner ? tone * 0.8 : tone)); if (i < n && j < S) { const p = o + i * (S + 1) + j, q = p + S + 1; inner ? ix.push(p, q, p + 1, p + 1, q, q + 1) : ix.push(p, p + 1, q, p + 1, q + 1, q); } } } }; layer(0, 0); layer(0.86, 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.scale(size * 0.62, size * 0.62, size * 0.62); g.computeVertexNormals(); return g;
}

export { makeCrab, makeHermit } from './crabs.js';
export { makeGull } from './waterbirds.js';
export { makeLizard, makeTurtle } from './reptiles.js';

/** Fish in the rock pools. kind: 0 sergeant major, silver and yellow with five black bars; 1 blenny, brown, mostly head, lives on the bottom. */
export function makeFishlet(kind = 0) {
  const m = once('fishlet' + kind, () => { const bones = { body: { pos: [0, 0, 0] }, tail: { parent: 'body', pos: [0, 0, -0.042] } }; return buildCreature(kind ? { cell: 0.0028, k: 0.008, bones, prims: [{ a: [0, 0, 0.034], b: [0, 0, -0.020], r: 0.0140, r2: 0.0095, bone: 'body', sq: [0.9, 1, 1] }, { a: [0, 0, -0.02], b: [0, 0, -0.066], r: 0.0095, r2: 0.0034, bone: 'tail', sq: [0.75, 1.1, 1] }, { a: [0, 0.011, 0.018], b: [0, 0.010, -0.050], r: 0.0050, r2: 0.0044, bone: 'body', sq: [0.3, 1.6, 1], k: 0.004 }, ...both({ a: [0.010, -0.004, 0.016], b: [0.026, -0.010, 0.004], r: 0.0050, r2: 0.0070, bone: 'body', sq: [1, 0.3, 1], k: 0.004 })], color: (x, y, z) => { if (near(x, y, z, [0.0098, 0.009, 0.034], 0.0046)) return [0.9, 0.7, 0.3]; if (near(x, y, z, [0.011, 0.010, 0.035], 0.0028)) return [0.01, 0.01, 0.01]; const s = noise2(z * 160 + 9, y * 160 + 9), t = noise2(z * 75 + 3, 5); return mix([0.25, 0.17, 0.09], [0.55, 0.45, 0.28], s * 0.6).map((v) => v * (t > 0.55 ? 0.45 : 1)); } }
    : { cell: 0.0034, k: 0.012, bones, prims: [{ a: [0, 0, 0.018], b: [0, 0, -0.020], r: 0.030, r2: 0.022, bone: 'body', sq: [0.42, 1.05, 1] }, { a: [0, -0.002, 0.040], r: 0.014, bone: 'body', sq: [0.6, 1, 1] }, { a: [0, 0, -0.035], b: [0, 0, -0.050], r: 0.010, r2: 0.007, bone: 'tail', sq: [0.4, 1, 1] }, { a: [0, 0, -0.050], b: [0, 0.018, -0.076], r: 0.006, r2: 0.007, bone: 'tail', sq: [0.4, 1, 1], k: 0.006 }, { a: [0, 0, -0.050], b: [0, -0.018, -0.076], r: 0.006, r2: 0.007, bone: 'tail', sq: [0.4, 1, 1], k: 0.006 }, { a: [0, 0.028, 0.004], b: [0, 0.032, -0.030], r: 0.007, r2: 0.008, bone: 'body', sq: [0.35, 1, 1], k: 0.008 }, { a: [0, -0.028, -0.006], b: [0, -0.030, -0.028], r: 0.007, r2: 0.007, bone: 'body', sq: [0.35, 1, 1], k: 0.008 }], color: (x, y, z) => { if (near(x, y, z, [0.0085, 0.006, 0.036], 0.0044)) return [0.01, 0.01, 0.01]; const bar = Math.cos((z - 0.022) * 370) > 0.35 && z > -0.044 && z < 0.032 ? 1 : 0; return mix(mix([0.62, 0.66, 0.62], [0.80, 0.68, 0.10], smooth(0.002, 0.020, y)), [0.03, 0.035, 0.05], bar); } }); });
  const { mesh, bones } = instantiate(m, once('fishskin', () => skin({ roughness: 0.32 }))), group = new THREE.Group(); group.add(mesh); mesh.castShadow = false; return { group, bones };
}

/** A chiton: eight plates and a rough rim, stuck to the rock as if it had been glued on. */
export const chiton = () => once('chiton', () => { const g = new THREE.SphereGeometry(1, 40, 26, 0, TAU, 0, Math.PI / 2), p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), plate = r < 0.74, q = (z + 0.72) * 5.55, f = q - Math.floor(q), up = plate ? 0.30 * Math.sqrt(1 - (r / 0.98) ** 2) + 0.055 * f : 0.16 * (1 - (r - 0.74) / 0.27) + noise2(x * 30, z * 30) * 0.035; p.setXYZ(i, x * 0.024, up * 0.045, z * 0.038); const k = plate ? 0.65 + f * 0.6 : 0.6 + noise2(x * 24, z * 24) * 0.9; c.push(...(plate ? [0.23 * k, 0.21 * k, 0.165 * k] : [0.34 * k, 0.30 * k, 0.22 * k])); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.deleteAttribute('uv'); g.computeVertexNormals(); return g; });

/** Five arms and no opinion. kind: 0 orange, 1 violet. A plain shape, for scattering about. */
export function starfish(kind) { return once('star' + kind, () => buildCreature({ cell: 0.0075, k: 0.02, bones: { body: { pos: [0, 0, 0] } }, prims: Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * TAU + 0.3; return { a: [0, 0.012, 0], b: [Math.cos(a) * 0.088, 0.006, Math.sin(a) * 0.088], r: 0.024, r2: 0.009, bone: 'body', sq: [1, 0.62, 1] }; }), color: (x, y, z) => { const s = noise2(x * 300 + 9, z * 300 + 9), c = kind ? [0.27, 0.085, 0.25] : [0.80, 0.24, 0.045]; return s > 0.62 ? mix(c, [0.95, 0.74, 0.58], 0.6) : c.map((v) => v * (0.8 + s * 0.4)); } }).geo); }

/** A sea anemone: a ring of soft fingers that all fold in when something touches them. hue: 0 green, 1 pink. */
export class Anemone {
  constructor(hue = 0) {
    this.n = 44; this.open = 1; this.want = 1; this.t = Math.random() * 9; this.o = new THREE.Object3D(); this.group = new THREE.Group(); const [a, b] = hue ? [[0.52, 0.30, 0.40], [0.86, 0.66, 0.80]] : [[0.055, 0.30, 0.17], [0.40, 0.85, 0.48]];
    const g = once('tentacle' + hue, () => { const q = new THREE.CylinderGeometry(0.0022, 0.0065, 0.075, 6, 5).translate(0, 0.0375, 0), p = q.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / 0.075; p.setZ(i, p.getZ(i) + t * t * 0.022); c.push(...mix(a, b, t)); } q.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); q.computeVertexNormals(); return q; });
    this.arms = new THREE.InstancedMesh(g, once('tentm', () => skin({ roughness: 0.35 })), this.n); this.arms.frustumCulled = false; const col = new THREE.Mesh(once('ancol', () => new THREE.SphereGeometry(0.05, 18, 10, 0, TAU, 0, Math.PI / 2).scale(1, 0.62, 1)), once('ancm' + hue, () => new THREE.MeshStandardMaterial({ color: new THREE.Color(...a).multiplyScalar(0.7), roughness: 0.4 }))); this.col = col; this.group.add(col, this.arms); this.#lay();
  }
  #lay() { const k = this.open, O = this.o; for (let i = 0; i < this.n; i++) { const r = i % 3, a = i * 2.39996, s = Math.sin(this.t * 1.1 + i * 0.7) * 0.10 * k; O.position.set(Math.sin(a) * (0.014 + r * 0.013) * (0.5 + k * 0.5), 0.022 + (2 - r) * 0.003, Math.cos(a) * (0.014 + r * 0.013) * (0.5 + k * 0.5)); O.rotation.set(lerp(-0.55, 0.30 + r * 0.42, k) + s, a, 0, 'YXZ'); O.scale.set(1, lerp(0.22, 1, k), 1); O.updateMatrix(); this.arms.setMatrixAt(i, O.matrix); } this.arms.instanceMatrix.needsUpdate = true; this.col.scale.set(lerp(0.85, 1, k), lerp(1.35, 1, k), lerp(0.85, 1, k)); }
  update(dt) { this.t += dt; this.open = damp(this.open, this.want, this.want ? 1.2 : 11, dt); this.#lay(); }
}
