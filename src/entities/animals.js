import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildCreature, instantiate, furShells, furMaterial } from '../world/creature.js';
import { noise2, fbm, rng, smooth, lerp, damp, TAU } from '../core/util.js';
import { canvasTexture } from '../world/textures.js';

export const skin = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, ...o });
export const near = (x, y, z, a, r) => Math.hypot(Math.abs(x) - a[0], y - a[1], z - a[2]) < r;
const cache = {};
export const once = (k, f) => (cache[k] ||= f());

/** A pair of glossy bead eyes with a glint in each (`glint`: its size), for a head bone resting at `head`. They blink by squashing flat. */
export function beads(bone, head, [x, y, z], r, glint = 0.3) {
  const ball = (px, py, pz, q, c) => { const g = new THREE.SphereGeometry(q, 14, 10).translate(px, py, pz), n = g.attributes.position.count; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(c), 3)); return g; };
  const geo = once('beads' + [x, y, z, r], () => mergeGeometries([1, -1].flatMap((s) => [ball(s * x, 0, 0, r, 0.012), ball(s * (x + r * 0.55), r * 0.5, r * 0.62, r * glint, 1)])));
  const m = new THREE.Mesh(geo, once('bead', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12 }))); m.position.set(0, y - head[1], z - head[2]); bone.add(m); return m;
}

export const legs = (h, xs, zf, zb, r0, r1, k) => { const bones = {}, prims = []; for (const [n, x, z] of [['fl', xs, zf], ['fr', -xs, zf], ['bl', xs, zb], ['br', -xs, zb]]) { bones[n] = { parent: 'body', pos: [x, h, z] }; bones[n + '2'] = { parent: n, pos: [x, h * 0.5, z + 0.01] }; prims.push({ a: [x, h, z], b: [x, h * 0.5, z + 0.01], r: r0, r2: (r0 + r1) / 2, bone: n, k }, { a: [x, h * 0.5, z + 0.01], b: [x, r1 * 0.9, z], r: (r0 + r1) / 2.1, r2: r1, bone: n + '2', k: k * 0.6 }); } return { bones, prims }; };

/** Four-legged grazer: walks, grazes and looks up. Shared by sheep and cows. */
export class Grazer {
  constructor(model, mats, scale, legH, eyes) {
    const { mesh, bones, skeleton } = instantiate(model.geo, mats[0]); this.b = bones; this.mesh = mesh; this.legH = legH;
    if (mats[1]) { const f = new THREE.SkinnedMesh(model.shell, mats[1]); f.bind(skeleton, mesh.bindMatrix); f.receiveShadow = true; f.boundingSphere = mesh.boundingSphere; mesh.add(f); this.hairs = f; }
    if (eyes) beads(bones.head, model.geo.bones.head.pos, ...eyes); this.group = new THREE.Group(); this.group.add(mesh); this.group.scale.setScalar(scale); this.phase = Math.random(); this.graze = 1; this.clock = Math.random() * 20;
  }
  animate(dt, speed, headDown) {
    this.clock += dt; this.phase += dt * (0.7 + speed * 0.55) * (speed > 0.05 ? 1 : 0); this.graze = damp(this.graze, headDown ? 1 : 0, 2.5, dt);
    const A = Math.min(0.6, speed * 0.42), p = this.phase * TAU;
    [['fl', 0], ['br', 0.25], ['fr', Math.PI], ['bl', Math.PI + 0.25]].forEach(([n, o]) => { const s = Math.sin(p + o); this.b[n].rotation.x = s * A; this.b[n + '2'].rotation.x = Math.max(0, Math.cos(p + o)) * A * 1.3; });
    this.b.body.position.y = this.legH + Math.abs(Math.sin(p)) * A * 0.05; this.b.neck.rotation.x = this.graze * 1.05 + Math.sin(this.clock * 0.7) * 0.05; this.b.head.rotation.x = this.graze * 0.35 + this.graze * Math.sin(this.clock * 7) * 0.05; this.b.neck.rotation.y = Math.sin(this.clock * 0.31) * 0.3 * (1 - this.graze * 0.5);
  }
}

export function makeSheep(black) {
  const m = once('sheep' + black, () => {
    const L = legs(0.42, 0.13, 0.22, -0.24, 0.055, 0.033, 0.05), bones = { body: { pos: [0, 0.6, 0] }, neck: { parent: 'body', pos: [0, 0.66, 0.32] }, head: { parent: 'neck', pos: [0, 0.8, 0.48] }, ...L.bones };
    const prims = [{ a: [0, 0.62, 0.2], b: [0, 0.63, -0.24], r: 0.255, r2: 0.265, bone: 'body', sq: [0.92, 0.95, 1] }, { a: [0, 0.68, 0.3], b: [0, 0.8, 0.44], r: 0.16, r2: 0.115, bone: 'neck' }, { a: [0, 0.82, 0.48], b: [0, 0.73, 0.65], r: 0.088, r2: 0.052, bone: 'head', k: 0.03 }, { a: [0.08, 0.84, 0.47], b: [0.18, 0.8, 0.46], r: 0.03, r2: 0.018, bone: 'head', k: 0.015 }, { a: [-0.08, 0.84, 0.47], b: [-0.18, 0.8, 0.46], r: 0.03, r2: 0.018, bone: 'head', k: 0.015 }, { a: [0, 0.68, -0.48], b: [0, 0.52, -0.52], r: 0.055, r2: 0.035, bone: 'body', k: 0.04 }, ...L.prims];
    const wool = (x, y, z) => smooth(0.36, 0.44, y) * smooth(0.5, 0.42, z);
    const geo = buildCreature({ prims, bones, cell: 0.023, k: 0.09, displace: (x, y, z) => -wool(x, y, z) * (noise2(x * 13 + y * 9 + 40, z * 13 + 40) - 0.4) * 0.035, color: (x, y, z) => {
      const w = wool(x, y, z), n = 0.85 + noise2(x * 20 + 9, z * 20 + y * 15 + 9) * 0.2, W = black ? [0.09, 0.075, 0.065] : [1.05 * n, 0.96 * n, 0.80 * n], F = black ? [0.05, 0.04, 0.035] : [0.045, 0.04, 0.038];
      if (near(x, y, z, [0.062, 0.815, 0.545], 0.026)) return [0.25, 0.2, 0.05, 0]; const c = F.map((f, i) => lerp(f, W[i], w)); return [...c, w];
    } });
    return { geo, shell: furShells(geo.geo, 9) };
  });
  return new Grazer(m, [once('skin', skin), once('wool', () => furMaterial({ length: 0.055, density: 62, curl: 0.9 }))], 1, 0.6, [[0.064, 0.822, 0.54], 0.0135]);
}

export function makeHen(tone) {
  const m = once('hen' + tone, () => buildCreature({ cell: 0.0115, k: 0.04, bones: { body: { pos: [0, 0.2, 0] }, neck: { parent: 'body', pos: [0, 0.24, 0.07] }, l: { parent: 'body', pos: [0.035, 0.14, 0] }, r: { parent: 'body', pos: [-0.035, 0.14, 0] } },
    prims: [{ a: [0, 0.2, 0.04], b: [0, 0.22, -0.08], r: 0.098, r2: 0.075, bone: 'body', sq: [0.85, 1, 1] }, { a: [0, 0.25, -0.12], b: [0, 0.35, -0.2], r: 0.06, r2: 0.022, bone: 'body', sq: [0.5, 1, 1] }, { a: [0, 0.25, 0.08], b: [0, 0.36, 0.115], r: 0.055, r2: 0.033, bone: 'neck' }, { a: [0, 0.375, 0.12], r: 0.033, bone: 'neck', k: 0.02 }, { a: [0, 0.37, 0.145], b: [0, 0.362, 0.178], r: 0.014, r2: 0.006, bone: 'neck', k: 0.008 }, { a: [0, 0.408, 0.13], b: [0, 0.412, 0.1], r: 0.015, r2: 0.012, bone: 'neck', k: 0.006, sq: [0.5, 1, 1] }, { a: [0, 0.342, 0.147], r: 0.013, bone: 'neck', k: 0.006 }, ...['l', 'r'].flatMap((n, i) => { const s = i ? -0.035 : 0.035; return [{ a: [s, 0.15, 0], b: [s, 0.012, 0], r: 0.016, r2: 0.009, bone: n, k: 0.02 }, { a: [s, 0.009, -0.01], b: [s, 0.009, 0.045], r: 0.01, r2: 0.007, bone: n, k: 0.01 }]; })],
    color: (x, y, z, n) => { if (y > 0.397 || (z > 0.135 && y < 0.352 && y > 0.32)) return [0.65, 0.03, 0.02]; if (z > 0.152 || y < 0.1) return [0.75, 0.45, 0.1]; if (near(x, y, z, [0.03, 0.382, 0.13], 0.0085)) return [0.01, 0.01, 0.01]; const w = 0.7 + noise2(x * 60 + 9, z * 45 + y * 45 + 9) * 0.5, d = z < -0.13 ? 0.35 : 1, T = [[0.42, 0.15, 0.04], [0.75, 0.7, 0.6], [0.09, 0.075, 0.07]][tone]; return T.map((v) => v * w * d); } }));
  const { mesh, bones } = instantiate(m, once('feather', skin)), group = new THREE.Group(); group.add(mesh); group.scale.setScalar(1.15);
  return { group, bones };
}

/** The dots of a guinea fowl, too small for the corners of its shape: a picture laid around the body, both sides alike. What is not feathers uses the white end of it. */
const dots = () => canvasTexture(1024, 512, (g) => { const R = rng(17); g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 512); g.fillStyle = '#2b2d36'; g.fillRect(0, 0, 900, 512); for (let j = 0; j < 27; j++) for (let i = 0; i < 46; i++) { const x = (i + (j % 2) / 2) * 20 + R.range(-2, 2), y = j * 19.5 + R.range(-2, 2); if (x > 890) continue; g.fillStyle = 'rgba(12,13,18,.55)'; g.beginPath(); g.arc(x, y, 8.6, 0, TAU); g.fill(); g.fillStyle = '#e9ebef'; g.beginPath(); g.ellipse(x, y, R.range(3.6, 4.9), R.range(3.2, 4.2), 0, 0, TAU); g.fill(); } });
function dotted(m) {
  const g = m.geo.toNonIndexed(), p = g.attributes.position, c = g.attributes.color, uv = new Float32Array(p.count * 2), bare = (i) => p.getY(i) < 0.118 || (p.getY(i) > 0.335 && p.getZ(i) > 0.07); for (let i = 0; i < p.count; i += 3) { const plain = [0, 1, 2].some((k) => bare(i + k)); for (let k = i; k < i + 3; k++) { if (plain) { uv.set([0.96, 0.5], k * 2); continue; } uv.set([((p.getZ(k) + 0.25) / 0.45) * 0.86, 0.02 + (Math.atan2(Math.abs(p.getX(k)), 0.23 - p.getY(k)) / Math.PI) * 0.96], k * 2); const f = c.getX(k) / 0.07; c.setXYZ(k, f, f, f); } } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.boundingSphere = m.geo.boundingSphere; return { ...m, geo: g };
}
/** A guinea fowl: a round gray bird full of white dots, with a small bare head and a horn on it. */
export function makeGuinea() {
  const m = once('guinea', () => dotted(buildCreature({ cell: 0.0098, k: 0.04, bones: { body: { pos: [0, 0.22, 0] }, neck: { parent: 'body', pos: [0, 0.27, 0.085] }, l: { parent: 'body', pos: [0.036, 0.15, 0] }, r: { parent: 'body', pos: [-0.036, 0.15, 0] } },
    prims: [{ a: [0, 0.225, 0.05], b: [0, 0.235, -0.09], r: 0.102, r2: 0.088, bone: 'body', sq: [0.9, 1, 1] }, { a: [0, 0.268, 0.0], b: [0, 0.275, -0.07], r: 0.078, r2: 0.07, bone: 'body' }, { a: [0, 0.225, -0.13], b: [0, 0.15, -0.215], r: 0.064, r2: 0.026, bone: 'body', sq: [0.6, 1, 1] }, { a: [0, 0.27, 0.09], b: [0, 0.392, 0.128], r: 0.045, r2: 0.0185, bone: 'neck' }, { a: [0, 0.41, 0.136], r: 0.0265, bone: 'neck', k: 0.014 }, { a: [0, 0.404, 0.155], b: [0, 0.393, 0.187], r: 0.0125, r2: 0.0055, bone: 'neck', k: 0.006 }, { a: [0, 0.43, 0.13], b: [0, 0.462, 0.114], r: 0.0125, r2: 0.0065, bone: 'neck', k: 0.006, sq: [0.6, 1, 1] }, ...[1, -1].map((q) => ({ a: [q * 0.017, 0.392, 0.15], b: [q * 0.023, 0.374, 0.15], r: 0.0085, r2: 0.0075, bone: 'neck', k: 0.004 })),
      ...['l', 'r'].flatMap((n, i) => { const s = i ? -0.036 : 0.036; return [{ a: [s, 0.16, 0], b: [s, 0.012, 0], r: 0.018, r2: 0.0085, bone: n, k: 0.02 }, { a: [s, 0.009, -0.01], b: [s, 0.009, 0.045], r: 0.0095, r2: 0.007, bone: n, k: 0.01 }]; })],
    color: (x, y, z) => {
      if (y < 0.105) return [0.13, 0.105, 0.09]; if (y > 0.36 && z > 0.09) { if (near(x, y, z, [0.024, 0.415, 0.142], 0.0075)) return [0.01, 0.01, 0.01]; if (y > 0.432) return [0.36, 0.21, 0.1]; if (y < 0.386 && z > 0.14) return [0.62, 0.035, 0.025]; if (z > 0.162) return [0.5, 0.33, 0.17]; return y > 0.385 ? [0.55, 0.63, 0.68] : [0.2, 0.25, 0.36]; }
      const k = 0.8 + noise2(x * 50 + 9, z * 40 + y * 40 + 9) * 0.4; return [0.07 * k, 0.073 * k, 0.09 * k];
    } })));
  const { mesh, bones } = instantiate(m, once('dots', () => skin({ map: dots(), roughness: 0.75 }))), group = new THREE.Group(); group.add(mesh); group.scale.setScalar(1.2);
  return { group, bones };
}

export function makeMouse() {
  const m = once('mouse', () => buildCreature({ cell: 0.0058, k: 0.016, bones: { body: { pos: [0, 0.03, 0] } }, prims: [{ a: [0, 0.044, -0.02], b: [0, 0.047, 0.04], r: 0.041, r2: 0.031, bone: 'body' }, { a: [0, 0.052, 0.07], b: [0, 0.042, 0.112], r: 0.026, r2: 0.008, bone: 'body' }, { a: [0.024, 0.084, 0.06], r: 0.02, bone: 'body', sq: [1, 1, 0.42], k: 0.006 }, { a: [-0.024, 0.084, 0.06], r: 0.02, bone: 'body', sq: [1, 1, 0.42], k: 0.006 }, ...[[0.024, 0.05], [-0.024, 0.05], [0.028, -0.03], [-0.028, -0.03]].map(([x, z]) => ({ a: [x, 0.02, z], b: [x, 0.007, z + 0.014], r: 0.011, r2: 0.007, bone: 'body', k: 0.01 }))],
    color: (x, y, z) => { if (near(x, y, z, [0.0165, 0.061, 0.086], 0.0065)) return [0.005, 0.005, 0.005]; if (z > 0.113) return [0.7, 0.3, 0.28]; if (y > 0.076 && z > 0.055) return [0.62, 0.36, 0.32]; if (y < 0.018) return [0.6, 0.4, 0.36]; const k = 0.8 + noise2(x * 200 + 9, z * 200 + 9) * 0.35, b = smooth(0.045, 0.02, y); return [lerp(0.27, 0.6, b) * k, lerp(0.19, 0.52, b) * k, lerp(0.12, 0.44, b) * k]; } }));
  const group = new THREE.Group(), { mesh } = instantiate(m, once('mskin', skin)); mesh.boundingSphere.radius = 0.5; group.add(mesh);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0.035, -0.055], [0.012, 0.03, -0.1], [-0.012, 0.022, -0.15], [0.008, 0.03, -0.2]].map((p) => new THREE.Vector3(...p))), 14, 0.0045, 5), once('tail', () => new THREE.MeshStandardMaterial({ color: 0xc08a80, roughness: 0.7 }))); group.add(tail);
  group.scale.setScalar(1.55); return { group, tail };
}

export function makeRat() {
  const m = once('rat', () => buildCreature({ cell: 0.0068, k: 0.022, bones: { body: { pos: [0, 0.04, 0] } }, prims: [{ a: [0, 0.052, -0.045], b: [0, 0.058, 0.045], r: 0.052, r2: 0.038, bone: 'body' }, { a: [0, 0.066, 0.06], b: [0, 0.052, 0.142], r: 0.033, r2: 0.009, bone: 'body' }, ...[1, -1].flatMap((q) => [{ a: [q * 0.026, 0.098, 0.068], r: 0.0165, bone: 'body', sq: [1, 1, 0.42], k: 0.006 }, { a: [q * 0.032, 0.026, 0.055], b: [q * 0.034, 0.008, 0.075], r: 0.0125, r2: 0.0085, bone: 'body', k: 0.012 }, { a: [q * 0.036, 0.036, -0.05], b: [q * 0.042, 0.008, -0.03], r: 0.021, r2: 0.0095, bone: 'body', k: 0.014 }])],
    color: (x, y, z) => { if (near(x, y, z, [0.02, 0.077, 0.098], 0.0072)) return [0.02, 0.004, 0.003]; if (z > 0.142) return [0.62, 0.28, 0.26]; if (y > 0.092 && z > 0.06) return [0.5, 0.3, 0.27]; if (y < 0.019) return [0.55, 0.36, 0.33]; const k = 0.7 + noise2(x * 170 + 9, z * 170 + y * 90 + 9) * 0.5, b = smooth(0.05, 0.022, y); return [lerp(0.115, 0.34, b) * k, lerp(0.1, 0.3, b) * k, lerp(0.092, 0.27, b) * k]; } }));
  const group = new THREE.Group(), { mesh } = instantiate(m, once('mskin', skin)); mesh.boundingSphere.radius = 0.5; group.add(mesh);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0.042, -0.085], [0.016, 0.03, -0.15], [-0.02, 0.016, -0.22], [0.014, 0.014, -0.3], [0, 0.022, -0.35]].map((p) => new THREE.Vector3(...p))), 20, 0.0062, 6), once('tail', () => new THREE.MeshStandardMaterial({ color: 0xc08a80, roughness: 0.7 }))); group.add(tail);
  group.scale.setScalar(1.95); return { group, tail };
}

export function makeBird(white) {
  const m = once('bird' + white, () => buildCreature({ cell: 0.013, k: 0.03, bones: { body: { pos: [0, 0.12, 0] } }, prims: [{ a: [0, 0.13, 0.05], b: [0, 0.14, -0.1], r: 0.07, r2: 0.04, bone: 'body' }, { a: [0, 0.185, 0.12], r: 0.043, bone: 'body' }, { a: [0, 0.182, 0.155], b: [0, 0.17, 0.215], r: 0.018, r2: 0.006, bone: 'body', k: 0.01 }, { a: [0, 0.14, -0.12], b: [0, 0.13, -0.25], r: 0.03, r2: 0.034, bone: 'body', sq: [1.3, 0.35, 1] }, { a: [0.025, 0.08, 0], b: [0.025, 0.01, 0.01], r: 0.009, bone: 'body', k: 0.01 }, { a: [-0.025, 0.08, 0], b: [-0.025, 0.01, 0.01], r: 0.009, bone: 'body', k: 0.01 }],
    color: (x, y, z) => (near(x, y, z, [0.036, 0.197, 0.137], 0.01) ? [0.3, 0.3, 0.3] : white ? (z > 0.165 || y < 0.07 ? [0.8, 0.5, 0.08] : [0.85, 0.86, 0.88]) : [0.022, 0.024, 0.035]) }));
  const group = new THREE.Group(), { mesh } = instantiate(m, once('bskin', () => skin({ roughness: 0.5 }))); group.add(mesh);
  const wing = once('wing' + white, () => { const s = new THREE.Shape(); s.moveTo(0, 0.07); s.quadraticCurveTo(0.22, 0.13, 0.47, 0.0); for (let i = 0; i < 6; i++) { s.lineTo(0.44 - i * 0.055, -0.1 - (i % 2) * 0.028); } s.lineTo(0, -0.1); const g = new THREE.ShapeGeometry(s, 6); g.rotateX(-Math.PI / 2); g.scale(1, 1, -1); g.computeVertexNormals(); return g; });
  const wm = once('wingm' + white, () => new THREE.MeshStandardMaterial({ color: white ? 0xc9ced4 : 0x15161c, side: THREE.DoubleSide, roughness: 0.55 }));
  const w = [1, -1].map((s) => { const p = new THREE.Group(), q = new THREE.Mesh(wing, wm); q.scale.x = s; q.castShadow = true; p.position.set(s * 0.03, 0.17, 0.0); p.add(q); group.add(p); return p; });
  return { group, flap(t, amt) { w[0].rotation.set(0, (1 - amt) * 1.25, lerp(-0.15, Math.sin(t) * 0.75 + 0.1, amt)); w[1].rotation.set(0, -(1 - amt) * 1.25, -w[0].rotation.z); w.forEach((q) => q.scale.setScalar(lerp(0.62, 1, amt))); } };
}

const wingTex = (a, b, c) => canvasTexture(128, 128, (g) => { g.clearRect(0, 0, 128, 128); g.fillStyle = b; g.beginPath(); g.moveTo(2, 66); g.bezierCurveTo(20, 6, 100, -8, 122, 18); g.bezierCurveTo(128, 50, 90, 66, 60, 70); g.bezierCurveTo(100, 78, 100, 120, 66, 122); g.bezierCurveTo(30, 122, 8, 96, 2, 66); g.fill(); g.fillStyle = a; g.beginPath(); g.moveTo(6, 65); g.bezierCurveTo(24, 16, 92, 6, 108, 24); g.bezierCurveTo(112, 48, 82, 60, 52, 66); g.bezierCurveTo(86, 80, 84, 110, 64, 112); g.bezierCurveTo(34, 112, 14, 92, 6, 65); g.fill(); g.fillStyle = c; for (const [x, y, r] of [[92, 26, 8], [70, 98, 7]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } });
export function makeButterfly(kind) {
  const [a, b, c] = [['#ff9a2e', '#2a1408', '#fff3d0'], ['#5aa9ff', '#152a55', '#e8f4ff'], ['#fffbe8', '#5a5a48', '#f2a01e'], ['#e8453c', '#24100c', '#5fd0ff']][kind % 4];
  const mat = once('bf' + (kind % 4), () => new THREE.MeshStandardMaterial({ map: wingTex(a, b, c), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7, emissive: new THREE.Color(a), emissiveIntensity: 0.18 }));
  const geo = once('bfg', () => { const g = new THREE.PlaneGeometry(0.13, 0.13); g.rotateX(-Math.PI / 2); g.translate(0.065, 0, 0); return g; }), group = new THREE.Group();
  const w = [1, -1].map((s) => { const p = new THREE.Group(), m = new THREE.Mesh(geo, mat); m.scale.x = s; p.add(m); group.add(p); return p; });
  const body = new THREE.Mesh(once('bfb', () => { const g = new THREE.CapsuleGeometry(0.0075, 0.06, 3, 6); g.rotateX(Math.PI / 2); return g; }), once('bfbm', () => new THREE.MeshStandardMaterial({ color: 0x1c140e }))); group.add(body);
  return { group, flap(f) { w[0].rotation.z = f; w[1].rotation.z = -f; } };
}

export function makeFish() {
  const m = once('fish', () => buildCreature({ cell: 0.014, k: 0.03, bones: { body: { pos: [0, 0, 0] }, tail: { parent: 'body', pos: [0, 0, -0.08] } }, prims: [{ a: [0, 0, 0.14], b: [0, 0, -0.05], r: 0.045, r2: 0.066, bone: 'body', sq: [0.62, 1, 1] }, { a: [0, 0, -0.05], b: [0, 0, -0.22], r: 0.062, r2: 0.02, bone: 'tail', sq: [0.6, 1, 1] }, { a: [0, 0, -0.22], b: [0, 0.07, -0.3], r: 0.017, r2: 0.022, bone: 'tail', sq: [0.5, 1, 1], k: 0.015 }, { a: [0, 0, -0.22], b: [0, -0.07, -0.3], r: 0.017, r2: 0.022, bone: 'tail', sq: [0.5, 1, 1], k: 0.015 }, { a: [0, 0.06, 0], b: [0, 0.085, -0.06], r: 0.018, bone: 'body', sq: [0.4, 1, 1], k: 0.02 }],
    color: (x, y, z) => { if (near(x, y, z, [0.024, 0.014, 0.135], 0.012)) return [0.01, 0.01, 0.01]; const s = noise2(z * 60 + 9, y * 60 + 9) > 0.72 && y > 0 ? 0.35 : 1; return [lerp(0.65, 0.2, smooth(-0.02, 0.05, y)) * s, lerp(0.63, 0.24, smooth(-0.02, 0.05, y)) * s, lerp(0.6, 0.2, smooth(-0.02, 0.05, y)) * s]; } }));
  const group = new THREE.Group(), { mesh, bones } = instantiate(m, once('fishm', () => skin({ roughness: 0.25, metalness: 0.45 }))); group.add(mesh); group.scale.setScalar(1.5);
  return { group, bones };
}
