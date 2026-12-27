import * as THREE from 'three';
import { clamp, damp, fbm, lerp, noise2, smooth } from '../core/util.js';
import { buildFine, gridLines, instantiate, peltMaterial, shellInstances } from '../world/creature.js';


// A Carpathian shepherd dog, asleep in a ring: nose on the front paws, tail round the feet. Eleven winters with the sheep, so there is gray on the muzzle.
// The body is one mesh laid round a circle (angle 0 points to +x, the back is on the outside); the head is a second one that looks along its own +z, hung on the neck.

const V = THREE.Vector3, PI = Math.PI, R0 = 0.265, on = (deg, r = R0, y = 0.14) => [Math.cos((deg * PI) / 180) * r, y, Math.sin((deg * PI) / 180) * r], both = (p) => [p, { ...p, a: [-p.a[0], ...p.a.slice(1)], b: p.b && [-p.b[0], ...p.b.slice(1)], bone: p.bone.replace(/L$/, 'R') }], mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], clamp(t)));
const NECK = on(52, 0.255, 0.165), JOINT = [0.002, 0.150, 0.232];
/** Fawn with black tips along the back, paler below: the color of a wolf in dry grass */
const FAWN = [0.36, 0.285, 0.195], DARK = [0.034, 0.028, 0.025], PALE = [0.60, 0.53, 0.43], GRAY = [0.46, 0.44, 0.41];

function body() {
  const bones = { body: { pos: [0, 0.12, 0] }, rib: { parent: 'body', pos: on(-8, 0.24, 0.12) }, neck: { parent: 'body', pos: NECK }, foot: { parent: 'body', pos: [-0.1, 0.05, 0.1] }, tail: { parent: 'body', pos: [-0.33, 0.12, -0.13] }, tail2: { parent: 'tail', pos: [-0.36, 0.06, 0.16] } }, B = 'body';
  const prims = [
    { a: on(-168, 0.235, 0.135), b: on(-138, 0.255, 0.145), r: 0.112, r2: 0.128, bone: B }, { a: on(-138, 0.255, 0.145), b: on(-100, R0, 0.132), r: 0.128, r2: 0.118, bone: B }, { a: on(-100, R0, 0.132), b: on(-60, R0, 0.142), r: 0.118, r2: 0.136, bone: 'rib' }, { a: on(-60, R0, 0.142), b: on(-20, R0, 0.158), r: 0.136, r2: 0.150, bone: 'rib' }, { a: on(-20, R0, 0.158), b: on(22, R0, 0.160), r: 0.150, r2: 0.146, bone: 'rib' }, { a: on(22, R0, 0.160), b: on(50, 0.25, 0.155), r: 0.144, r2: 0.122, bone: B },
    // The ridge of the back, and the two shoulder blades
    { a: on(-130, 0.29, 0.235), b: on(-70, 0.305, 0.232), r: 0.034, bone: B, k: 0.07 }, { a: on(-70, 0.305, 0.232), b: on(10, 0.31, 0.262), r: 0.034, r2: 0.038, bone: 'rib', k: 0.07 }, { a: on(22, 0.215, 0.262), b: on(30, 0.14, 0.12), r: 0.052, r2: 0.066, bone: B, k: 0.06 }, { a: on(24, 0.33, 0.235), b: on(26, 0.36, 0.10), r: 0.05, r2: 0.056, bone: B, k: 0.06 },
    // Thigh, knee, and the long hind foot
    { a: [-0.185, 0.175, -0.085], b: [-0.115, 0.125, -0.005], r: 0.108, r2: 0.074, bone: B, k: 0.05 }, { a: [-0.115, 0.115, 0.0], b: [-0.235, 0.060, 0.035], r: 0.060, r2: 0.034, bone: B, k: 0.04 }, { a: [-0.262, 0.046, 0.030], b: [-0.195, 0.036, 0.120], r: 0.030, r2: 0.028, bone: 'foot', k: 0.02 }, { a: [-0.190, 0.034, 0.128], b: [-0.168, 0.030, 0.158], r: 0.035, r2: 0.031, bone: 'foot', k: 0.02 },
    // Front legs, folded under the chin
    { a: [0.150, 0.080, 0.150], b: [0.010, 0.050, 0.205], r: 0.050, r2: 0.034, bone: B, k: 0.04 }, { a: [0.010, 0.050, 0.205], b: [-0.120, 0.042, 0.222], r: 0.032, r2: 0.028, bone: 'foot', k: 0.02 }, { a: [-0.135, 0.040, 0.222], b: [-0.172, 0.034, 0.218], r: 0.037, r2: 0.033, bone: 'foot', k: 0.018 }, { a: [0.130, 0.070, 0.070], b: [0.0, 0.045, 0.110], r: 0.048, r2: 0.034, bone: B, k: 0.04 }, { a: [0.0, 0.045, 0.110], b: [-0.070, 0.040, 0.142], r: 0.031, r2: 0.034, bone: 'foot', k: 0.02 },
    // Neck
    { a: on(48, 0.25, 0.168), b: [0.055, 0.158, 0.235], r: 0.112, r2: 0.080, bone: 'neck', k: 0.05 }, { a: [0.055, 0.158, 0.235], b: JOINT, r: 0.080, r2: 0.066, bone: 'neck', k: 0.03 },
    // Tail, round the outside to the nose
    { a: [-0.300, 0.140, -0.150], b: [-0.378, 0.088, -0.060], r: 0.044, r2: 0.041, bone: 'tail', k: 0.05 }, { a: [-0.378, 0.088, -0.060], b: [-0.392, 0.058, 0.060], r: 0.041, r2: 0.043, bone: 'tail', k: 0.03 }, { a: [-0.392, 0.058, 0.060], b: [-0.340, 0.054, 0.180], r: 0.043, r2: 0.043, bone: 'tail', k: 0.03 }, { a: [-0.340, 0.054, 0.180], b: [-0.235, 0.052, 0.272], r: 0.043, r2: 0.038, bone: 'tail2', k: 0.03 }, { a: [-0.235, 0.052, 0.272], b: [-0.125, 0.044, 0.312], r: 0.038, r2: 0.022, bone: 'tail2', k: 0.03 }];
  return buildFine({ prims, bones, k: 0.06, skinSoft: 0.03, grid: [gridLines(-0.46, 0.44, () => 0.0135), gridLines(-0.004, 0.33, (y) => (y < 0.09 ? 0.0105 : 0.0135)), gridLines(-0.44, 0.44, (z) => (z > 0.06 ? 0.0115 : 0.0135))], displace: (x, y, z) => (noise2(x * 13 + 5, z * 13 + y * 9 + 5) - 0.5) * 0.010 });
}
const EYE = [0.0305, 0.0425, 0.1260];
function head() {
  const bones = { head: { pos: [0, 0, 0] }, jaw: { parent: 'head', pos: [0, -0.012, 0.070] }, earL: { parent: 'head', pos: [0.050, 0.068, 0.040] }, earR: { parent: 'head', pos: [-0.050, 0.068, 0.040] } }, H = 'head';
  const prims = [
    { a: [0, 0.004, -0.045], b: [0, 0.020, 0.020], r: 0.066, r2: 0.066, bone: H }, { a: [0, 0.027, 0.045], r: 0.066, sq: [1, 0.90, 1.12], bone: H, k: 0.03 }, { a: [0, 0.046, 0.088], r: 0.042, sq: [1.1, 0.85, 1.05], bone: H, k: 0.03 }, ...both({ a: [0.036, 0.000, 0.072], b: [0.028, -0.004, 0.118], r: 0.038, r2: 0.027, bone: H, k: 0.025 }), ...both({ a: [0.024, 0.055, 0.112], b: [0.040, 0.049, 0.102], r: 0.013, bone: H, k: 0.018 }), ...both({ a: EYE, r: 0.0135, bone: H, k: 0.007 }),
    { a: [0, 0.018, 0.118], b: [0, 0.006, 0.214], r: 0.034, r2: 0.0255, sq: [0.98, 0.95, 1], bone: H, k: 0.022 }, ...both({ a: [0.0170, -0.006, 0.145], b: [0.0140, -0.010, 0.213], r: 0.0225, r2: 0.0180, bone: H, k: 0.012 }), { a: [0, 0.013, 0.231], r: 0.0142, sq: [1.18, 0.86, 0.80], bone: H, k: 0.004 }, { a: [0, -0.028, 0.080], b: [0, -0.029, 0.196], r: 0.0245, r2: 0.0150, sq: [1.1, 0.9, 1], bone: 'jaw', k: 0.006 },
    ...both({ a: [0.0500, 0.0690, 0.036], b: [0.0790, 0.0570, 0.047], r: 0.0230, r2: 0.0260, sq: [1, 0.42, 1], bone: 'earL', k: 0.010 }), ...both({ a: [0.0800, 0.0560, 0.047], b: [0.0905, 0.0040, 0.064], r: 0.0260, r2: 0.0070, sq: [0.36, 1, 1], bone: 'earL', k: 0.008 })];
  return buildFine({ prims, bones, k: 0.03, skinSoft: 0.008, carve: both({ a: [0.0072, 0.0125, 0.2440], r: 0.0036, k: 0.003, bone: '' }), grid: [gridLines(-0.112, 0.112, (x) => (Math.abs(x) < 0.048 ? 0.0034 : 0.0052)), gridLines(-0.085, 0.112, () => 0.0044), gridLines(-0.125, 0.252, (z) => (z > 0.085 ? 0.0037 : 0.0075))] });
}
/** Color, length and fall of the hair at every point. f(x, y, z, n, bone) gives { c, len, way, face } */
function coat(m, f) {
  const g = m.geo, names = Object.keys(m.bones), p = g.attributes.position, n = g.attributes.normal, si = g.attributes.skinIndex, k = p.count, col = new Float32Array(k * 3), lay = new Float32Array(k * 3), pelt = new Float32Array(k * 4), N = new V(), W = new V();
  for (let i = 0; i < k; i++) { N.fromBufferAttribute(n, i); const q = f(p.getX(i), p.getY(i), p.getZ(i), N, names[si.getX(i)]); W.set(...q.way).normalize(); W.addScaledVector(N, -W.dot(N) * 0.92); if (W.lengthSq() > 1e-6) W.normalize(); W.multiplyScalar(q.len * (q.lie ?? 0.62)); col.set(q.c, i * 3); lay.set([W.x, W.y, W.z], i * 3); pelt.set([q.len * 0.72, q.face || 0, 0.25 + 0.75 * m.ao[i], 0], i * 4); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('lay', new THREE.BufferAttribute(lay, 3)); g.setAttribute('pelt', new THREE.BufferAttribute(pelt, 4)); return m;
}
const bodyCoat = (x, y, z, n, bone) => {
  const s = noise2(x * 46 + 9, z * 46 + y * 30 + 9), big = fbm(x * 6 + 20, z * 6 + y * 5 + 20, 2), r = Math.hypot(x, z) || 1, a = Math.atan2(z, x), out = (r - R0) / 0.15, up = (y - 0.14) / 0.15, phi = Math.atan2(up, out), back = smooth(1.05, 0.25, Math.abs(phi - 0.95)); let c = FAWN.map((v) => v * (0.82 + s * 0.3 + big * 0.2)), len = 0.046, way = [z / r, -0.38, -x / r];
  if (bone === 'tail' || bone === 'tail2') { const t = clamp((a > 0 ? PI - a : -PI - a + 0.0001) / 1.0); way = a > 0 || x < -0.36 ? [z / r + (x / r) * 0.2, -0.18, -x / r + 0.1] : [-0.75, -0.4, 0.6]; c = mix(c, DARK, 0.25 + 0.6 * smooth(0.02, 0.10, y) * (0.5 + s * 0.6)); if (bone === 'tail2') c = mix(c, DARK, smooth(-0.24, -0.12, x) * 0.7); return { c, len: 0.042 - 0.010 * t, way, lie: 0.85 }; }
  if (bone === 'foot') return { c: mix(mix(c, PALE, 0.62), GRAY, 0.2), len: 0.011, way: [-1, -0.2, 0.2] };
  c = mix(c, DARK, clamp(back * (0.80 + (s - 0.5) * 0.7) * (0.60 + big * 0.8))); c = mix(c, PALE, smooth(0.10, -0.60, up) * 0.75 + smooth(-0.1, -0.9, out) * smooth(0.6, 0.0, up) * 0.5);
  if (bone === 'neck') { len = 0.058; way = [0.75, -0.42, 0.10]; c = mix(c, DARK, back * 0.2); return { c, len, way, lie: 0.7 }; }
  // The leg lies on top of the body: shorter hair, and it runs down the thigh
  if (x < -0.02 && r < 0.27 && z < 0.09 && a < 0) { const t = smooth(0.30, 0.18, r); c = mix(c, mix(FAWN, PALE, 0.35), t * 0.6); len = lerp(len, 0.030, t); way = [way[0] * (1 - t) + 0.5 * t, -0.55, way[2] * (1 - t) + 0.6 * t]; } if (y < 0.10 && r < 0.22) { len = 0.016; c = mix(c, PALE, 0.4); way = [-0.9, -0.3, 0.35]; } return { c, len: len * (0.88 + s * 0.24), way };
};
const headCoat = (x, y, z, n, bone) => {
  const ax = Math.abs(x), sx = Math.sign(x) || 1, s = noise2(x * 90 + 9, z * 90 + y * 70 + 9); let c = FAWN.map((v) => v * (0.92 + s * 0.24)), way = [x * 5, y > 0.03 ? 0.18 : -0.3, -1], len = lerp(0.0045, 0.012, smooth(0.155, 0.09, z)), face = 0.6;
  if (/^ear/.test(bone)) { const low = smooth(0.062, 0.01, y); return { c: mix(mix(c, DARK, 0.62 + s * 0.2), GRAY, 0.10), len: 0.0085 + low * 0.004, way: [sx * 0.5, -1, 0.15], face }; }
  c = mix(c, DARK, smooth(0.075, 0.125, z) * smooth(0.0, 0.045, y) * 0.34); c = mix(c, DARK, smooth(0.13, 0.165, z) * 0.70); c = mix(c, GRAY, smooth(0.14, 0.20, z) * smooth(0.012, -0.018, y) * 0.75 * (0.6 + s * 0.7) + smooth(0.03, 0.012, Math.hypot(ax - 0.028, y - 0.064, z - 0.108)) * 0.5); c = mix(c, PALE, smooth(0.03, 0.055, ax) * smooth(0.03, -0.02, y) * smooth(0.14, 0.09, z) * 0.6);
  if (z < 0.06) { const t = smooth(0.06, -0.03, z); len = lerp(len, 0.050, t); face = t > 0.35 ? 0 : 0.6; if (y > 0.02) c = mix(c, DARK, t * 0.4 * (0.5 + s)); }
  if (ax > 0.03 && y < 0.035 && z < 0.10) { len = Math.max(len, 0.020); way = [sx * 0.5, -0.6, -0.8]; }
  // Shut eyes: a dark, slightly slanting line, a bare rim, and the nose
  const e = Math.hypot(ax - EYE[0], (y - EYE[1]) * 1.0, z - EYE[2]), slit = Math.abs(y - (0.0385 + (ax - EYE[0]) * 0.22 + (ax - EYE[0]) ** 2 * 9)); if (e < 0.021 && ax > 0.018) { c = mix(c, [0.012, 0.009, 0.008], Math.max(smooth(0.0036, 0.0012, slit) * smooth(0.0205, 0.016, e), smooth(0.0205, 0.0145, e) * 0.62)); len = lerp(0.0022, len, smooth(0.013, 0.022, e)); }
  if (z > 0.2245 && y > -0.004) { c = [0.016, 0.014, 0.014].map((v) => v * (0.8 + s * 0.5)); len = 0; } else if (z > 0.212) len *= smooth(0.236, 0.212, z); const mouth = Math.abs(y + 0.0245 + (0.21 - z) * 0.03); if (mouth < 0.0034 && z > 0.10) { c = mix(c, [0.02, 0.014, 0.013], 0.85); len *= 0.35; } return { c, len, way, face };
};

let stock = null;
/** Takes half a second, so it is done while the level loads */
export function buildUrsu() { return (stock ||= { body: coat(body(), bodyCoat), head: coat(head(), headCoat) }); }

export class Ursu {
  constructor(fine = true) {
    const S = buildUrsu(), g = (this.group = new THREE.Group()); this.layers = fine ? 24 : 12; this.shells = []; this.t = 0; this.up = 0; this.ear = 0; this.wake = 0; this.breath = 0; this.look = 0; this.b = {};
    const make = (m, cell) => { const base = instantiate(m, peltMaterial({ tint: true, cell, sheen: 0.05, glow: 0.3 })), fur = new THREE.SkinnedMesh(shellInstances(m.geo, this.layers), peltMaterial({ tint: true, layered: true, cell, sheen: 0.05, glow: 0.3 })); fur.bind(base.skeleton, base.mesh.bindMatrix); fur.boundingSphere = base.mesh.boundingSphere; fur.renderOrder = -1; base.mesh.add(fur); this.shells.push(fur); Object.assign(this.b, base.bones); return base.mesh; };
    const b = make(S.body, 0.0027), h = make(S.head, 0.0019); g.add(b); this.h = new THREE.Group(); this.h.position.set(JOINT[0] - NECK[0], JOINT[1] - NECK[1], JOINT[2] - NECK[2]); this.h.rotation.order = 'YXZ'; this.b.neck.add(this.h); this.h.add(h);
    const wet = new THREE.MeshStandardMaterial({ color: 0x150b06, roughness: 0.08 }); this.eyes = [1, -1].map((s) => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.0098, 14, 10), wet); e.position.set(EYE[0] * s, EYE[1], EYE[2]); this.b.head.add(e); return e; }); this.nose = new THREE.Object3D(); this.nose.position.set(0, -0.004, 0.25); this.b.head.add(this.nose); this.foot0 = this.b.foot.position.x; this.update(0.001, { depth: 1 });
  }
  /** Fewer layers of hair from further away */
  detail(d) { const n = d < 3 ? this.layers : d < 6 ? Math.ceil(this.layers * 0.6) : d < 14 ? Math.ceil(this.layers * 0.3) : 0; for (const s of this.shells) { s.visible = n > 0; if (n && s.geometry.instanceCount !== n) { const a = s.geometry.attributes.shell; for (let i = 0; i < n; i++) a.setX(i, (n - i) / n); a.needsUpdate = true; s.geometry.instanceCount = n; } } }
  /** s: { depth: how sound the sleep is, up: 0..1 head raised, look: turn of the raised head, ear: a twitch } */
  update(dt, s) {
    this.t += dt * lerp(1.5, 1, s.depth ?? 1); const b = this.b, u = (this.up = damp(this.up, s.up || 0, s.up ? 6 : 2.2, dt)), look = (this.look = damp(this.look, (s.look || 0) * u, 4, dt)); this.ear = damp(this.ear, s.ear || 0, s.ear ? 22 : 7, dt); const q = this.t * 1.62, br = (this.breath = Math.sin(q) + 0.22 * Math.sin(q * 2 + 0.7));
    b.rib.scale.set(1 + br * 0.016, 1 + br * 0.030, 1 + br * 0.016); b.neck.rotation.set(-u * 0.10, u * 0.12 + look * 0.25, -u * 0.34 - br * 0.006); this.h.rotation.set(0.17 - u * 0.24 + br * 0.006, -PI / 2 - 0.17 + u * 0.15 + look * 0.75, -0.04 * (1 - u)); b.jaw.rotation.x = (s.bark || 0) * 0.3 + Math.max(0, br) * 0.012 * (1 - u);
    const tw = Math.sin(this.t * 34) * this.ear * 0.10; b.earL.rotation.set(0, 0, this.ear * 0.42 + u * 0.16 + tw); b.earR.rotation.set(0, 0, -this.ear * 0.30 - u * 0.16 - tw); const o = smooth(0.25, 0.7, u); this.eyes.forEach((e, i) => { const k = i ? -1 : 1; e.position.set((EYE[0] + o * 0.0032) * k, EYE[1] - 0.0015, EYE[2] - 0.004 + o * 0.0078); e.visible = o > 0.05; }); b.tail2.rotation.y = (s.wag || 0) * Math.sin(this.t * 7) * 0.12; const d = (this.dream = damp(this.dream || 0, s.dream || 0, 3, dt)) * smooth(0.1, 0.6, Math.sin(this.t * 1.1) + 0.35); b.foot.rotation.y = d * 0.05 * Math.sin(this.t * 17); b.foot.position.x = this.foot0 + d * 0.007 * Math.sin(this.t * 17 + 1); /* running in his sleep */
  }
  /** Where the nose is, in world space */
  muzzle(out) { this.nose.updateWorldMatrix(true, false); return this.nose.getWorldPosition(out); }
}
