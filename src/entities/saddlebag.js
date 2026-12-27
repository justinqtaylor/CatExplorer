import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, lerp, noise2, rng, smooth, TAU } from '../core/util.js';
import { CAT_SCALE } from './catModel.js';

// Two pockets of old flour sack on a band across her back, tied under the belly: the way a donkey carries things, only smaller. Made to measure like everything in worn.js, but she does not own it:
// wearBag puts it on for as long as there is something to carry, takeBag takes it off again. The band moves with the skin under it. The pockets hang from it, swing, and lie down beside her when she does.

const V = THREE.Vector3, Y0 = 0.29, Z = [-0.052, 0.034], MID = -0.009, HANG = 1.27, DEEP = 0.104, WIDE = 0.124, v = new V(), q = new V(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), AXIS = new V(0, 0, 1), eu = new THREE.Euler();

/** Coarse cotton, washed often, with the blue lines that such sacks have. The lower quarter of the picture is cord. Made once; a level that has the bag asks for it while it loads, so that tying it on does not take longer than a frame. */
let weave = null; export function cotton() {
  if (weave) return weave; const S = 256, c = document.createElement('canvas'), b = document.createElement('canvas'); c.width = c.height = b.width = b.height = S; const g = c.getContext('2d'), h = b.getContext('2d'), R = rng(4), A = g.createImageData(S, S), B = h.createImageData(S, S);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const k = (i + j * S) * 4; if (j > 196) { const t = Math.sin(((i + j * 0.9) / 14) * TAU) * 0.5 + 0.5, m = (0.55 + t * 0.45) * (0.9 + R() * 0.15); A.data.set([164 * m, 132 * m, 88 * m, 255], k); B.data.set([t * 255, t * 255, t * 255, 255], k); continue; } const over = ((i >> 1) + (j >> 1)) % 2, u = (i % 2) * 0.12, m = (over ? 1 : 0.86) - u + (R() - 0.5) * 0.12 + (noise2(i * 0.03, j * 0.03) - 0.5) * 0.14, x = i % 128, line = (x > 44 && x < 54) || (x > 58 && x < 61) || (x > 38 && x < 41) ? 0.72 : 0, C = [226, 214, 186].map((e, n) => lerp(e, [70, 98, 138][n], line * (0.8 + R() * 0.2)) * m); A.data.set([...C, 255], k); const f = over * 150 + R() * 60; B.data.set([f, f, f, 255], k); }
  g.putImageData(A, 0, 0); h.putImageData(B, 0, 0); const t = (e, col) => { const o = new THREE.CanvasTexture(e); if (col) o.colorSpace = THREE.SRGBColorSpace; o.anisotropy = 4; return o; }; return (weave = { map: () => t(c, true), bump: () => t(b, false) });
}
/** A sheet of n × m points. */
function grid(n, m, f, flip = false) {
  const P = [], U = [], C = [], I = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const { p, u, w, c = 1 } = f(i / n, j / m); P.push(p.x, p.y, p.z); U.push(u, w); C.push(c, c, c); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; flip ? I.push(a, a + 1, b, a + 1, b + 1, b) : I.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const CLOTH = (u, w) => [u, 0.25 + 0.75 * (((w % 1) + 1) % 1) * 0.98], CORD = (u, w) => [u, 0.02 + 0.18 * w];

/** What the skin of the trunk is like: how far it is from the middle, and which bones move it. */
class Trunk {
  constructor({ real }) { this.real = real; const P = real.geo.attributes.position.array; this.near = []; for (let i = 0; i < P.length / 3; i++) if (P[i * 3 + 1] > 0.17 && P[i * 3 + 2] > -0.12 && P[i * 3 + 2] < 0.1) this.near.push(i); const every = Math.max(1, Math.floor(this.near.length / 900)); this.near = this.near.filter((_, i) => i % every === 0); } // some of them are enough
  radius(a, z) { const F = this.real.field, x = Math.sin(a), y = Math.cos(a); let r = 0.05; while (r < 0.12 && F(x * r, Y0 + y * r, z) < 0) r += 0.003; for (let e = 0.0015; e > 1e-4; e /= 2) r += F(x * r, Y0 + y * r, z) < 0 ? e : -e; return r; }
  /** Under the belly the legs are in the way: there it goes straight on. */
  point(a, z, h, out = new V()) { const b = Math.abs(a) > 2 ? Math.min(this.radius(2, z) + 0.004, this.radius(a, z)) : this.radius(a, z), r = b + h; return out.set(Math.sin(a) * r, Y0 + Math.cos(a) * r, z); }
  weights(p) {
    const { geo, bones } = this.real, P = geo.attributes.position.array, I = geo.attributes.skinIndex.array, W = geo.attributes.skinWeight.array, names = Object.keys(bones), out = { body: 1e-5 }; let sum = 1e-5; for (const i of this.near) { const d = (P[i * 3] - p.x) ** 2 + (P[i * 3 + 1] - p.y) ** 2 + (P[i * 3 + 2] - p.z) ** 2; if (d > 9e-4) continue; const k = Math.exp(-d / 1.4e-4); for (let j = 0; j < 4; j++) { const n = names[I[i * 4 + j]], w = W[i * 4 + j] * k; if (w && (n === 'body' || n === 'hips' || n === 'chest' || n === 'neck')) { out[n] = (out[n] || 0) + w; sum += w; } } } for (const n in out) out[n] /= sum; return out;
  }
}

/** The bag for one cat. fill(things): what is in it, the last ones on top. */
function makeBag(model, env) {
  const T = new Trunk(model), fur = model.real.L.fur, lie = fur * 1.02 + 0.0028, C = cotton(), mat = new THREE.MeshStandardMaterial({ map: C.map(), bumpMap: C.bump(), bumpScale: 0.6, vertexColors: true, roughness: 0.93, envMap: env || null, envMapIntensity: 0.55, side: THREE.DoubleSide });
  // The band over her back, with a hem on both sides and a few soft folds, and the cord round her belly
  const at = (x, w) => { const a = lerp(-HANG, HANG, x), z = lerp(Z[0], Z[1], w), hem = Math.max(smooth(0.1, 0.03, w), smooth(0.9, 0.97, w)), n = (noise2(x * 9 + 3, w * 5) - 0.5) * 0.0035 + 0.0012 * Math.sin(w * 15 + x * 6), up = 0.0022 * smooth(0.55, 1, w) * smooth(1.2, 0.5, Math.abs(a)); /* the shoulders come up when she stalks */ return { p: T.point(a, z + Math.sin(x * 11) * 0.0014, lie + up + n * (1 - hem) + hem * 0.0012), c: 1 - hem * 0.12 - Math.max(0, -n) * 40, uw: CLOTH(w * 0.9 + 0.02, x * 0.9) }; };
  const band = grid(46, 16, (x, w) => { const o = at(x, w); return { p: o.p, u: o.uw[0], w: o.uw[1], c: o.c }; }), cordZ = 0.006, ring = (j, r) => { const a = j * TAU, b = 2 * Math.PI * r; const p = T.point(a > Math.PI ? a - TAU : a, cordZ + 0.004 * Math.sin(a * 2), fur * 0.75 + 0.001), n = v.set(p.x, p.y - Y0, 0).normalize(); return { p: p.addScaledVector(n, Math.cos(b) * 0.0021).add(q.set(0, 0, Math.sin(b) * 0.0021)) }; };
  const cord = grid(6, 80, (r, j) => { const o = ring(j, r), [u, w] = CORD(j * 5, r); return { p: o.p, u, w }; }), geo = mergeGeometries([band, cord]), old = model.mesh.skeleton, names = ['body', 'hips', 'chest', 'neck'], n = geo.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const W = T.weights(q.fromBufferAttribute(geo.attributes.position, i)); names.forEach((k, j) => { si[i * 4 + j] = j; sw[i * 4 + j] = W[k] || 0; }); } geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  const mesh = new THREE.SkinnedMesh(geo, mat); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.bind(new THREE.Skeleton(names.map((k) => model.bones[k]), names.map((k) => old.boneInverses[old.bones.indexOf(model.bones[k])].clone())), model.mesh.bindMatrix);

  // The pockets
  const pockets = [1, -1].map((side) => { const g = new THREE.Group(), sack = new THREE.Mesh(new THREE.BufferGeometry(), mat), rest = T.point(side * HANG, MID, lie + 0.001), W = Object.entries(T.weights(T.point(side * HANG, MID, 0))); sack.castShadow = sack.receiveShadow = true; g.add(sack); return { side, g, sack, in: new THREE.Group(), W: W.map(([k, w]) => { const r = model.real.bones[k].pos; return [k, w, new V(rest.x - r[0], rest.y - r[1], rest.z - r[2])]; }), a: 0, w: 0, y: null, vy: 0, size: -1, slack: Math.max(0, T.radius(side * 1.62, MID) + lie - rest.x * side) }; }); for (const k of pockets) k.g.add(k.in);
  /** One pocket, that is `t` thick: closed below, open above, flat against her side and round outside. */
  const sew = (k, t) => { k.sack.geometry.dispose(); const s = k.side, seed = s > 0 ? 3 : 11; k.sack.geometry = grid(40, 18, (u, w) => {
    const a = u * TAU, d = w, open = smooth(0, 0.16, d), low = Math.sqrt(Math.max(0, 1 - smooth(0.55, 1, d) ** 2 * 0.985)), wide = (WIDE / 2) * (0.9 + 0.1 * Math.sin(d * Math.PI)) * lerp(1, 0.86, smooth(0.8, 1, d)), thick = t * lerp(0.95, 1, d) * low, c = Math.cos(a), e = Math.sin(a), z = Math.sign(c) * Math.abs(c) ** 0.72 * wide, out = (0.5 + 0.5 * Math.sign(e) * Math.abs(e) ** 0.8) * thick, f = (noise2(u * 14 + seed, d * 4 + seed) - 0.5) * 0.006 * open * Math.max(0, e) + 0.0016 * Math.sin(u * 60 + d * 5) * smooth(0.5, 0.05, d) * Math.max(0, e), hem = d < 0.13;
    const [U, W] = CLOTH(u * 1.8, d * 0.62 + 0.1); return { p: new V(s * (out + f + (hem ? 0.0011 * Math.max(0, e) : 0)), 0.004 - d * DEEP - 0.004 * Math.max(0, e) * (1 - open), z), u: U, w: W, c: (hem ? 0.86 : 1) * (Math.abs(d - 0.13) < 0.03 ? 0.72 : 1) * (0.86 + 0.14 * Math.max(0, e)) }; }, s > 0); k.size = t; };
  const fill = (things) => { pockets.forEach((k, j) => {
    k.in.clear(); const mine = things.filter((_, i) => i % 2 === j), top = mine.slice(-2), t = Math.min(0.084, 0.013 + mine.length * 0.008 + Math.max(0, ...top.map((o) => (o.userData.kind === 'bread' ? 0.05 : Math.min(o.userData.r * 2, 0.08) / CAT_SCALE)))); sew(k, t); const deep = mine.length < 2 ? 0.03 : 0.012 + Math.min(3, mine.length) * 0.012;
    top.forEach((o, i) => { const d = o.userData, m = new THREE.Group(), box = d.kind === 'crack' || d.kind === 'tea', tall = (d.lies || box ? d.long : d.h) / CAT_SCALE, half = box ? d.h / 2 : d.r, small = Math.min(1, box ? 1 : (t * CAT_SCALE * 0.88) / (d.r * 2), top.length > 1 ? Math.max(0.78, (0.031 * CAT_SCALE) / half) : 1); o.scale.setScalar(small / CAT_SCALE); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); if (d.lies) { o.rotation.set(Math.PI / 2, 0, Math.PI / 2, 'YXZ'); o.position.set(0, -d.h / 2, 0).applyEuler(o.rotation).multiplyScalar(small / CAT_SCALE); o.position.y += tall * 0.5; } else if (box) { o.rotation.set(0, (k.side * Math.PI) / 2, Math.PI / 2, 'YXZ'); o.position.set(0, tall * 0.5, (-k.side * d.h * small) / CAT_SCALE / 2); } else o.rotation.y = (k.side * Math.PI) / 2 + 0.3; m.add(o); m.position.set(k.side * t * 0.49, Math.max(-tall + (top.length > 1 && !i ? deep * 0.7 : deep), d.kind === 'bread' ? -0.078 : d.r > 0.045 ? -0.058 : -0.084) /* the pocket gets narrow down there */, top.length > 1 ? (i ? 0.029 : -0.029) : 0.004); m.rotation.set((i ? -1 : 1) * 0.12, 0, k.side * -0.06); if (d.kind === 'bread') { m.scale.set(0.7, 1, 0.84); m.position.z *= 0.72; } /* bread gives way */ k.in.add(m); });
  }); };
  /** In the frame that lies on the ground under her. The pockets follow the skin they are sewn to, and otherwise their own weight. */
  const move = (dt, m, s) => {
    const B = m.bones, F = m.tilt, floor = s.grounded || !['rise', 'fall', 'pounce', 'hang', 'scratch'].includes(s.pose); B.hips.updateWorldMatrix(true, false); B.chest.updateWorldMatrix(false, false); F.getWorldQuaternion(qa).invert(); B.body.getWorldQuaternion(qb).premultiply(qa); eu.setFromQuaternion(qb, 'YXZ'); eu.x *= 0.45; qb.setFromEuler(eu); /* when she sits up they hang down, more or less */
    for (const k of pockets) {
      const at2 = v.set(0, 0, 0); for (const [n2, w, r] of k.W) at2.addScaledVector(q.copy(r).applyMatrix4(B[n2].matrixWorld), w); F.worldToLocal(at2); if (dt > 0) { const y = at2.y; if (k.y === null) k.y = y; const vy = clamp((y - k.y) / dt, -3, 3), ay = clamp((vy - k.vy) / Math.max(dt, 0.008), -30, 30); k.y = y; k.vy = vy; const h = Math.min(dt, 0.03); k.w += (-k.a * 260 - k.w * 13 - ay * 1.1 + (s.speed || 0) * 1.4) * h; k.a = clamp(k.a + k.w * h, -0.02, 0.75); }
      // Room for it above the ground
      const L = DEEP + 0.002, need = floor ? Math.acos(clamp((at2.y - 0.006) / L)) : 0; k.lie = damp(k.lie ?? need, need, 14, dt || 0.016); const a = Math.max(k.a, k.lie, need * 0.96); k.g.quaternion.copy(qb).multiply(qc.setFromAxisAngle(AXIS, k.side * a)); k.g.position.copy(at2).add(q.set(k.side * k.slack * Math.cos(a), 0, 0).applyQuaternion(qb));
    }
  };
  fill([]); return { parts: [[model.mesh, mesh], ...pockets.map((k) => [model.tilt, k.g])], move, fill, mats: new Set([mat]), pockets };
}

/** Ties it on. Nothing that is worn otherwise is in its way. */
export function wearBag(model, env) {
  if (model.worn.bag) return model.worn.bag; const w = (model.worn.bag = makeBag(model, env)), dark = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); w.mats.add(dark); for (const [to, o] of w.parts) { to.add(o); o.traverse((m) => { if (m.isMesh) m.customDepthMaterial ||= dark; }); }
  const lit = model.lit?.[0]; if (lit) for (const m of w.mats) if (m.isMeshStandardMaterial) { model.lit.push([m, m.envMapIntensity]); m.envMap = lit[0].envMap; m.envMapIntensity *= lit[0].envMapIntensity / lit[1]; } w.move(0, model, { grounded: true, speed: 0 }); return w;
}
/** Unties it. What was in it belongs to somebody else. */
export function takeBag(model) {
  const w = model.worn.bag; if (!w) return; delete model.worn.bag; if (model.lit) model.lit = model.lit.filter(([m]) => !w.mats.has(m)); for (const k of w.pockets) k.in.clear(); for (const [, o] of w.parts) { o.removeFromParent(); o.traverse((m) => { m.geometry?.dispose(); m.skeleton?.dispose(); }); } for (const m of w.mats) { m.map?.dispose(); m.bumpMap?.dispose(); m.dispose(); }
}
