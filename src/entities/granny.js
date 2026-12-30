import * as THREE from 'three';
import { buildCreature, instantiate } from '../world/creature.js';
import { Kit } from '../world/kit.js';
import { canvasTexture } from '../world/textures.js';
import { noise2, lerp, damp, clamp, smooth, rng, TAU } from '../core/util.js';

const V = THREE.Vector3, UP = new V(0, 1, 0), near = (x, y, z, p, r) => Math.hypot(Math.abs(x) - p[0], y - p[1], z - p[2]) / r;
const both = (o) => [o, { ...o, a: [-o.a[0], o.a[1], o.a[2]], b: o.b && [-o.b[0], o.b[1], o.b[2]] }];
const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

function headGeo() {
  const skin = [0.70, 0.42, 0.31], blush = [0.72, 0.24, 0.19];
  return buildCreature({ cell: 0.0062, k: 0.022, bones: { head: { pos: [0, 0, 0] } }, prims: [
    { a: [0, 0.022, -0.012], r: 0.088, bone: 'head', sq: [0.9, 1.04, 1.02] }, { a: [0, -0.008, 0.018], b: [0, -0.058, 0.03], r: 0.066, r2: 0.046, bone: 'head', sq: [0.96, 1, 1] },
    ...both({ a: [0.037, -0.02, 0.053], r: 0.027, bone: 'head' }), ...both({ a: [0.043, -0.056, 0.03], r: 0.027, bone: 'head' }), { a: [0, -0.083, 0.052], r: 0.0215, bone: 'head', k: 0.016 },
    { a: [0, 0.014, 0.079], b: [0, -0.02, 0.097], r: 0.0095, r2: 0.0155, bone: 'head', k: 0.013 }, ...both({ a: [0.0115, -0.023, 0.09], r: 0.0085, bone: 'head', k: 0.008 }), { a: [-0.034, 0.031, 0.071], b: [0.034, 0.031, 0.071], r: 0.0125, bone: 'head', k: 0.018 },
    ...both({ a: [0.082, -0.004, -0.012], r: 0.021, bone: 'head', sq: [0.42, 1.2, 0.8], k: 0.01 }), { a: [-0.014, -0.0495, 0.083], b: [0.014, -0.0495, 0.083], r: 0.0062, bone: 'head', k: 0.007 }, { a: [0, -0.07, -0.02], b: [0, -0.15, -0.045], r: 0.05, r2: 0.056, bone: 'head', k: 0.03 },
  ], color: (x, y, z) => {
    let c = mix(skin, blush, 0.62 * Math.max(0, 1 - near(x, y, z, [0.043, -0.022, 0.072], 0.036)) + 0.35 * Math.max(0, 1 - near(x, y, z, [0, -0.02, 0.11], 0.026)));
    c = mix(c, [0.62, 0.22, 0.20], Math.max(0, 1 - Math.hypot(x * 0.5, (y + 0.0495) * 1.5, z - 0.089) / 0.013)); const crow = near(x, y, z, [0.055, 0.008, 0.062], 0.024), line = Math.sin((y * 1.4 + Math.abs(x)) * 900) * 0.5 + 0.5; if (crow < 1) c = mix(c, [0.52, 0.27, 0.20], (1 - crow) * line * 0.6);
    const smile = Math.abs(Math.hypot(Math.abs(x) - 0.052, y + 0.028) - 0.032); if (z > 0.055 && y < -0.008 && y > -0.062 && Math.abs(x) < 0.05) c = mix(c, [0.55, 0.28, 0.21], Math.max(0, 1 - smile / 0.0035) * 0.4); const k = 0.95 + noise2(x * 160 + 9, y * 160 + z * 90 + 9) * 0.1; return c.map((v) => v * k);
  } });
}
function hairGeo() {
  const strand = (x, y, z) => Math.sin(Math.atan2(x, z - 0.02) * 46 + y * 40 + noise2(x * 40 + 9, y * 40 + z * 30 + 9) * 5);
  return buildCreature({ cell: 0.0068, k: 0.02, bones: { head: { pos: [0, 0, 0] } }, prims: [
    { a: [0, 0.042, -0.026], r: 0.087, bone: 'head', sq: [0.98, 0.98, 1] }, { a: [0, 0.0, -0.058], r: 0.076, bone: 'head', sq: [1.02, 1.1, 0.86] }, ...both({ a: [0.028, 0.099, 0.03], b: [0.079, 0.03, 0.012], r: 0.021, r2: 0.022, bone: 'head', k: 0.018 }), ...both({ a: [0.079, 0.03, 0.01], b: [0.07, -0.022, -0.04], r: 0.021, r2: 0.025, bone: 'head' }),
    { a: [0, 0.122, -0.088], r: 0.041, bone: 'head', sq: [1, 0.84, 1], k: 0.006 }, { a: [0, 0.106, -0.08], r: 0.045, bone: 'head', sq: [1, 0.4, 1], k: 0.008 },
  ], displace: (x, y, z) => strand(x, y, z) * 0.0011 + (y > 0.098 && z < -0.04 ? Math.sin(Math.atan2(x, z + 0.088) * 3 + (y - 0.12) * 210) * 0.0022 : 0), color: (x, y, z) => { const s = 0.74 + strand(x, y, z) * 0.085 + noise2(x * 120 + 9, z * 120 + y * 60 + 9) * 0.1; return [s, s * 0.975, s * 0.93]; } });
}
function bodyGeo() {
  const skirt = [0.13, 0.075, 0.105], cardi = [0.17, 0.27, 0.16], apron = [0.50, 0.46, 0.37];
  return buildCreature({ cell: 0.0145, k: 0.075, bones: { body: { pos: [0, 0.5, -0.1] }, chest: { parent: 'body', pos: [0, 0.74, -0.09] } }, prims: [
    { a: [0, 0.59, -0.09], r: 0.185, bone: 'body', sq: [1.12, 0.9, 1] }, { a: [0, 0.72, -0.07], r: 0.165, bone: 'body', sq: [1.08, 1, 1] }, { a: [0, 0.87, -0.095], r: 0.155, bone: 'chest', sq: [1.12, 1, 0.92] }, ...both({ a: [0.075, 0.845, 0.02], r: 0.082, bone: 'chest', k: 0.05 }), { a: [-0.115, 0.965, -0.1], b: [0.115, 0.965, -0.1], r: 0.06, bone: 'chest' },
    ...both({ a: [0.095, 0.56, 0.0], b: [0.12, 0.565, 0.36], r: 0.108, r2: 0.09, bone: 'body', k: 0.06 }), { a: [0, 0.545, 0.1], b: [0, 0.54, 0.34], r: 0.085, bone: 'body' }, { a: [0, 0.5, 0.35], b: [0, 0.19, 0.41], r: 0.105, r2: 0.13, bone: 'body', sq: [1.75, 1, 0.8] },
    ...both({ a: [0.09, 0.065, 0.4], b: [0.1, 0.045, 0.52], r: 0.052, r2: 0.045, bone: 'body', k: 0.02 }),
  ], displace: (x, y, z) => (y < 0.5 && y > 0.1 && z > 0.2 ? Math.sin(x * 62 + Math.sin(y * 6) * 0.9) * 0.0065 * smooth(0.5, 0.3, y) : 0), color: (x, y, z, n) => {
    if (y < 0.115 && z > 0.36) return [0.20, 0.09, 0.06]; const k = 0.92 + noise2(x * 50 + 9, z * 50 + y * 40 + 9) * 0.16, waist = smooth(0.645, 0.675, y - Math.max(0, z) * 0.1) * smooth(0.19, 0.15, z), top = mix(cardi, cardi.map((v) => v * 0.4), z > 0 ? smooth(0.016, 0.004, Math.abs(x)) : 0);
    const pin = smooth(0.168, 0.15, Math.abs(x)) * smooth(0.04, 0.07, z) * smooth(0.235, 0.255, y), hem = 1 - 0.3 * smooth(0.012, 0.004, Math.abs(y - 0.29)); return mix(mix(skirt, apron.map((v) => v * hem), pin), top, waist).map((v) => v * k);
  } });
}
function shawlGeo() {
  return buildCreature({ cell: 0.0125, k: 0.045, bones: { chest: { pos: [0, 0.74, -0.09] } }, prims: [
    { a: [-0.105, 0.985, -0.105], b: [0.105, 0.985, -0.105], r: 0.074, bone: 'chest', sq: [1, 0.85, 1.08] }, ...both({ a: [0.13, 0.965, -0.095], b: [0.188, 0.87, -0.085], r: 0.07, r2: 0.062, bone: 'chest', sq: [1, 1, 1.12] }), { a: [0, 0.92, -0.185], b: [0, 0.68, -0.215], r: 0.13, r2: 0.045, bone: 'chest', sq: [1.5, 1, 0.4] },
    ...both({ a: [0.135, 0.965, -0.03], b: [0.062, 0.835, 0.112], r: 0.05, r2: 0.043, bone: 'chest', sq: [1, 1, 0.62], k: 0.04 }), ...both({ a: [0.062, 0.835, 0.112], b: [0.012, 0.75, 0.122], r: 0.04, r2: 0.024, bone: 'chest', sq: [1, 1, 0.6], k: 0.03 }), { a: [0, 0.748, 0.13], r: 0.022, bone: 'chest', k: 0.006 }, ...both({ a: [0.006, 0.74, 0.126], b: [0.03, 0.665, 0.126], r: 0.012, r2: 0.019, bone: 'chest', sq: [1, 1, 0.5], k: 0.006 }),
  ], color: (x, y, z) => { const band = 1 - 0.4 * smooth(0.55, 0.85, Math.sin((y * 0.9 + Math.abs(x) * 0.5) * 95)); return [0.56 * band, 0.46 * band, 0.31 * band]; } });
}
function handGeo() {
  const f = [-0.024, -0.008, 0.008, 0.023];
  return buildCreature({ cell: 0.0052, k: 0.012, bones: { hand: { pos: [0, 0, 0] } }, prims: [{ a: [0, 0, -0.01], b: [0, 0.002, 0.05], r: 0.026, r2: 0.032, bone: 'hand', sq: [1.05, 0.56, 1] }, ...f.flatMap((x, i) => { const l = [0.034, 0.042, 0.041, 0.032][i]; return [{ a: [x, 0.002, 0.066], b: [x * 1.12, 0.0, 0.066 + l * 0.6], r: 0.0092, r2: 0.0085, bone: 'hand', k: 0.006 }, { a: [x * 1.12, 0.0, 0.066 + l * 0.6], b: [x * 1.16, -0.013, 0.066 + l * 1.2], r: 0.0085, r2: 0.0072, bone: 'hand', k: 0.004 }]; }), { a: [0.024, -0.004, 0.018], b: [0.046, -0.01, 0.055], r: 0.0115, r2: 0.0082, bone: 'hand', k: 0.01 }],
    color: (x, y, z) => { const k = 0.94 + noise2(x * 150 + 9, z * 150 + 9) * 0.12, spot = noise2(x * 90 + 30, z * 90 + 30) > 0.84 && y > 0 ? 0.8 : 1; return [0.70 * k * spot, 0.43 * k * spot, 0.32 * k * spot]; } });
}

/** Seconds for one stroke, head to tail. */
export const STROKE = 2.3;

/** The old lady in her rocking chair. She knits until there is a cat to pet. */
export class Granny {
  constructor(M, env) {
    this.group = new THREE.Group(); this.rock = new THREE.Group(); this.group.add(this.rock); this.group.scale.setScalar(1.16); this.t = 0; this.hold = 0; this.look = { x: 0, y: 0 }; this.stroke = 0; this.blink = 3;
    this.#chair(M); const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, envMap: env, envMapIntensity: 0.5, ...o }), skinM = std({ roughness: 0.55 }), S = (g, m) => { const r = instantiate(g, m); this.rock.add(r.mesh); return r; };
    this.body = S(bodyGeo(), M.dress); this.shawl = S(shawlGeo(), M.shawl); this.head = new THREE.Group(); this.head.position.set(0, 1.135, -0.035); this.rock.add(this.head); this.head.scale.setScalar(1.06);
    for (const [g, m] of [[headGeo(), skinM], [hairGeo(), std({ roughness: 0.5 })]]) this.head.add(instantiate(g, m).mesh); this.#face(skinM);
    // Arms are posed every frame by reaching for a target
    const sleeve = M.sleeve, hg = handGeo(); this.arms = [-1, 1].map((s) => { const up = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.21, 6, 16), sleeve), lo = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.047, 0.21, 16), sleeve), cuff = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.011, 8, 20), sleeve), elbow = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), sleeve), hand = instantiate(hg, skinM).mesh; hand.scale.set(s * 1.05, 1.05, 1.05); for (const o of [up, lo, cuff, elbow, hand]) { o.castShadow = o.receiveShadow = true; this.rock.add(o); } return { s, up, lo, cuff, elbow, hand, at: new V(s * 0.09, 0.73, 0.24), root: new V(s * 0.172, 0.925, -0.085), rot: new THREE.Euler(0, 0, 0, 'YXZ') }; });
    // Lace collar and a brooch
    { const c = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.013, 8, 40).scale(1, 0.94, 0.7).rotateX(-Math.PI / 2 + 0.3), M.cream), p = c.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)); p.setY(i, p.getY(i) + Math.sin(a * 22) * 0.0016); } c.position.set(0, 0.285, 0.045); this.shawl.bones.chest.add(c); const b = new THREE.Mesh(new THREE.SphereGeometry(0.0145, 18, 12).scale(1, 1.25, 0.5), M.brass); b.position.set(0, 0.258, 0.121); this.shawl.bones.chest.add(b); }
    this.#knitting(M);
  }
  #chair(M) {
    const k = new Kit(null), o = { solid: false }; k.box(M.woodIn, 0.6, 0.045, 0.54, 0, 0.4, -0.02, o); for (const s of [-1, 1]) {
      k.beam(M.woodIn, [s * 0.27, 0.1, -0.24], [s * 0.29, 1.28, -0.42], 0.046); k.beam(M.woodIn, [s * 0.27, 0.1, 0.22], [s * 0.29, 0.7, 0.24], 0.042); k.beam(M.woodIn, [s * 0.305, 0.72, -0.36], [s * 0.32, 0.7, 0.3], 0.075, 0.035); k.beam(M.woodIn, [s * 0.27, 0.22, -0.24], [s * 0.27, 0.22, 0.22], 0.026);
      for (let i = 0; i < 7; i++) { const a = -0.42 + i * 0.1, b = a + 0.103, R = 1.75; /* they end a hand in front of the legs, so that a cat gets past */ k.beam(M.woodIn, [s * 0.27, R + 0.02 - Math.cos(a) * R, Math.sin(a) * R - 0.02], [s * 0.27, R + 0.02 - Math.cos(b) * R, Math.sin(b) * R - 0.02], 0.04, 0.055); } k.add(M.woodIn, new THREE.SphereGeometry(0.035, 12, 10), s * 0.29, 1.3, -0.423); }
    k.beam(M.woodIn, [-0.29, 1.2, -0.41], [0.29, 1.2, -0.41], 0.1, 0.035); k.beam(M.woodIn, [-0.28, 0.6, -0.315], [0.28, 0.6, -0.315], 0.05, 0.03); for (let i = 0; i < 6; i++) k.beam(M.woodIn, [-0.2 + i * 0.08, 0.6, -0.315], [-0.2 + i * 0.08, 1.18, -0.405], 0.02); k.beam(M.woodIn, [-0.27, 0.2, 0.22], [0.27, 0.2, 0.22], 0.028); const c = new THREE.SphereGeometry(0.3, 20, 10); c.scale(0.94, 0.16, 0.86); k.add(M.seat, c, 0, 0.46, -0.02); k.finish(this.rock);
  }
  #face(skinM) {
    const iris = canvasTexture(128, 128, (g) => { const R = rng(3); g.fillStyle = '#ece6dc'; g.fillRect(0, 0, 128, 128); const d = g.createRadialGradient(64, 64, 3, 64, 64, 26); d.addColorStop(0, '#6d93b0'); d.addColorStop(0.75, '#4a7496'); d.addColorStop(1, '#26405a'); g.fillStyle = d; g.beginPath(); g.arc(64, 64, 25, 0, TAU); g.fill(); for (let i = 0; i < 70; i++) { const a = R() * TAU; g.strokeStyle = 'rgba(215,232,245,.3)'; g.beginPath(); g.moveTo(64 + Math.cos(a) * 11, 64 + Math.sin(a) * 11); g.lineTo(64 + Math.cos(a) * 23, 64 + Math.sin(a) * 23); g.stroke(); } g.fillStyle = '#08090b'; g.beginPath(); g.arc(64, 64, 10, 0, TAU); g.fill(); });
    const eg = new THREE.SphereGeometry(0.0128, 22, 16); eg.rotateY(-Math.PI / 2); const em = new THREE.MeshStandardMaterial({ map: iris, roughness: 0.08 }), lidM = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.74, 0.45, 0.36), roughness: 0.6 }), line = new THREE.MeshStandardMaterial({ color: 0x4b2720, roughness: 0.8 }), white = new THREE.MeshStandardMaterial({ color: 0xe6e2d8, roughness: 0.8 }), gold = new THREE.MeshStandardMaterial({ color: 0xd9ad55, roughness: 0.25, metalness: 1 }), lens = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, roughness: 0.03, depthWrite: false });
    this.eyes = []; this.lids = []; const tube = (pts, r, m) => { const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V(...p))), 16, r, 6), m); this.head.add(o); return o; };
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(eg, em); e.position.set(s * 0.031, 0.009, 0.0705); this.head.add(e); this.eyes.push(e);
      const up = new THREE.Mesh(new THREE.SphereGeometry(0.0142, 20, 10, 0, TAU, 0, Math.PI / 2), lidM), lo = new THREE.Mesh(up.geometry, lidM); up.position.copy(e.position); lo.position.copy(e.position); this.head.add(up, lo); const lash = new THREE.Mesh(new THREE.TorusGeometry(0.0142, 0.0008, 5, 20, Math.PI), line); lash.rotation.x = Math.PI / 2; up.add(lash); this.lids.push([up, lo]);
      tube([[s * 0.016, 0.0345, 0.0855], [s * 0.032, 0.0395, 0.082], [s * 0.05, 0.032, 0.067]], 0.0031, white);
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.0235, 0.0015, 8, 32), gold), l = new THREE.Mesh(new THREE.CircleGeometry(0.0232, 28), lens); for (const o of [r, l]) { o.position.set(s * 0.0315, 0.003, 0.0945); o.rotation.set(-0.1, s * 0.16, 0); this.head.add(o); } tube([[s * 0.054, 0.006, 0.09], [s * 0.079, 0.008, 0.05], [s * 0.086, 0.01, -0.01]], 0.0012, gold);
    }
    tube([[-0.0085, 0.006, 0.097], [0, 0.0095, 0.1005], [0.0085, 0.006, 0.097]], 0.0013, gold); this.mouth = tube([[-0.027, -0.0425, 0.0775], [-0.014, -0.0482, 0.0876], [0, -0.0498, 0.0905], [0.014, -0.0482, 0.0876], [0.027, -0.0425, 0.0775]], 0.0013, line); const pearl = new THREE.SphereGeometry(0.0055, 12, 10); for (const s of [-1, 1]) { const p = new THREE.Mesh(pearl, white); p.position.set(s * 0.085, -0.032, -0.008); this.head.add(p); }
  }
  #knitting(M) {
    const K = (this.knit = new THREE.Group()); this.needles = [-1, 1].map((s) => { const n = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.002, 0.3, 8), M.brass); n.castShadow = true; K.add(n); return n; }); const g = new THREE.PlaneGeometry(0.17, 0.3, 10, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = 0.15 - p.getY(i); p.setXYZ(i, p.getX(i) + Math.sin(v * 18) * 0.006, -Math.min(v, 0.07) - Math.max(0, v - 0.07) * 0.06, 0.01 + Math.max(0, v - 0.05) * 0.85 + Math.sin(p.getX(i) * 40) * 0.004); } g.computeVertexNormals(); const c = new THREE.Mesh(g, M.knitPiece); c.castShadow = c.receiveShadow = true; K.add(c); K.position.set(0, 0.745, 0.2); this.rock.add(K);
  }

  /** Point on her lap, in world space. */
  lap(out) { return this.rock.localToWorld(out.set(0, 0.652, 0.2)); }
  /** Two-bone reach from the shoulder to `at`, elbow hanging out and down. */
  #reach(A) {
    const l1 = 0.27, l2 = 0.25, d = new V().subVectors(A.at, A.root), len = clamp(d.length(), 0.08, l1 + l2 - 0.004); d.normalize(); const cos = (l1 * l1 + len * len - l2 * l2) / (2 * l1 * len), pole = new V(A.s * 0.75, -1, -0.25); pole.addScaledVector(d, -pole.dot(d)).normalize(); const e = A.root.clone().addScaledVector(d, l1 * cos).addScaledVector(pole, l1 * Math.sqrt(Math.max(0, 1 - cos * cos))), h = A.root.clone().addScaledVector(d, len), set = (m, a, b) => { m.position.addVectors(a, b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(UP, new V().subVectors(b, a).normalize()); };
    set(A.up, A.root, e); set(A.lo, e, h); A.elbow.position.copy(e); const f = new V().subVectors(h, e).normalize(); A.cuff.position.copy(h).addScaledVector(f, -0.022); A.cuff.quaternion.setFromUnitVectors(new V(0, 0, 1), f); A.hand.position.copy(h).addScaledVector(f, -0.008); A.hand.rotation.copy(A.rot);
  }

  /** s: { cat: Vector3 | null (where to look), lap: is the cat on her lap, back: height of the cat's back, talk: 0..1, work: somebody else moves her hands, see levels/farm/wool.js } */
  update(dt, s) {
    this.t += dt; const t = this.t, w = (this.hold = damp(this.hold, s.lap ? 1 : 0, 3.2, dt)); this.rock.rotation.x = Math.sin(t * lerp(1.25, 0.95, w)) * lerp(0.05, 0.028, w) - 0.015; const breath = Math.sin(t * 1.4) * 0.006; this.body.bones.chest.position.y = 0.24 + breath; this.shawl.bones.chest.position.y = 0.74 + breath;
    // Knitting hands, or one hand stroking from the cat's shoulders to its tail while the other holds it steady
    this.knit.visible = w < 0.5; const tick = t * 5.2, [R, L] = this.arms; if (s.lap && w > 0.55) this.stroke += dt / STROKE; const u = this.stroke % 1, down = smooth(0, 0.62, u), back = smooth(0.68, 1, u), x = lerp(0.2, -0.19, down * (1 - back)), lift = Math.sin(clamp((u - 0.62) / 0.38) * Math.PI) * 0.1, y = 0.652 + (s.back || 0.26) + lift + Math.sin(down * Math.PI) * 0.012; this.petting = u < 0.62 && w > 0.8 ? 1 : 0;
    const kR = [-0.062 + Math.sin(tick) * 0.014, 0.742 + Math.cos(tick) * 0.012, 0.2], kL = [0.062 - Math.sin(tick + 0.7) * 0.012, 0.744 + Math.sin(tick) * 0.01, 0.2]; R.at.set(lerp(kR[0], x - 0.03, w), lerp(kR[1], y + 0.015, w), lerp(kR[2], 0.17, w)); L.at.set(lerp(kL[0], 0.25, w), lerp(kL[1], 0.74, w), lerp(kL[2], 0.16, w)); R.rot.set(lerp(-0.25, 0.22 - lift * 3, w), lerp(0.6, 0.42, w), lerp(0.4, 0.05, w)); L.rot.set(lerp(-0.25, 0.45, w), lerp(-0.6, -0.35, w), lerp(-0.4, 0.3, w)); s.work?.(R, L); this.arms.forEach((a) => this.#reach(a));
    this.needles.forEach((n, i) => { const k = i ? 1 : -1; n.position.set(k * 0.045, 0.03, 0.075); n.rotation.set(1.1 + Math.sin(tick + i * 2) * 0.12, 0, k * (0.75 + Math.sin(tick + i) * 0.1)); });
    // Head: looks at the cat, or down at her knitting
    let ty = 0, tx = 0.42; if (s.lap) { ty = 0.12 + Math.sin(t * 0.5) * 0.08; tx = 0.44 - (s.talk ? 0.1 : 0); } else if (s.cat) { const p = this.rock.worldToLocal(s.cat.clone()).sub(this.head.position); ty = Math.atan2(p.x, p.z); if (Math.abs(ty) < 1.25) tx = clamp(-Math.atan2(p.y, Math.hypot(p.x, p.z)), -0.5, 0.6); else ty = 0; } this.look.y = damp(this.look.y, clamp(ty, -0.95, 0.95), 2.6, dt); this.look.x = damp(this.look.x, tx, 2.6, dt); this.head.rotation.set(this.look.x + Math.sin(t * 1.4) * 0.012 + (s.talk ? Math.sin(t * 9) * 0.02 : 0), this.look.y, Math.sin(t * 0.7) * 0.03 + w * 0.09, 'YXZ');
    this.blink -= dt; if (this.blink < -0.14) this.blink = 2 + Math.random() * 3.5; const shut = Math.max(this.blink < 0 ? 1 : 0, w * 0.6, 0.18 + this.look.x * 0.25); this.lids.forEach(([a, b]) => { a.rotation.x = lerp(-0.62, 0.92, shut); b.rotation.x = Math.PI + lerp(0.75, -0.28, shut * 0.8); }); this.eyes.forEach((e) => { e.rotation.x = clamp(tx - this.look.x, -0.3, 0.3) + 0.08; }); this.mouth.scale.y = 1 + (s.talk ? Math.abs(Math.sin(t * 13)) * 0.09 : 0) + w * 0.03;
  }
}
