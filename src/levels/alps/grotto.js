import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp, lerp, noise2, rng, smooth, TAU } from '../../core/util.js';
import { canvasTexture } from '../../world/textures.js';
import { detail } from '../../world/materials.js';
import { halo } from '../farm/cottage.js';
import { LAMPS } from './cave.js';
import { DEEP, DOOR, floor } from './cavern.js';
import { icicle, iceMaterial, iceShard } from './nature.js';

// What the penguins have made of the place: lamps, a banner, a tower, a fish stall, an office, and the ring that brought them.

const V = THREE.Vector3, v = new V(), q = new V(), O = new THREE.Object3D();
export const DESK = { x: -49.2, z: -74.6, yaw: -0.15 }, STALL = { x: -62.4, z: -66.6, yaw: 1.15 }, RING = { x: -66.6, z: -70.2, yaw: 0.95 }, TOWER = { x: -57.9, z: -70.6 }, CRECHE = { x: -42.6, z: -66.2 };

/** Collects shapes by material and joins each lot into one mesh. */
class Kit {
  constructor(parent) { this.parent = parent; this.lots = new Map(); }
  add(mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, tint) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); O.position.set(x, y, z); O.rotation.set(rx, ry, rz); if (Array.isArray(s)) O.scale.set(...s); else O.scale.setScalar(s); O.updateMatrix(); g.applyMatrix4(O.matrix); if (this.base) g.applyMatrix4(this.base);
    if (mat.vertexColors) { const c = new THREE.Color(tint ?? 0xffffff), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', ...(mat.vertexColors ? ['color'] : [])].includes(k)) g.deleteAttribute(k); if (!this.lots.has(mat)) this.lots.set(mat, []); this.lots.get(mat).push(g);
  }
  /** A square rod from a to b. */
  rod(mat, a, b, t, tint) { const A = new V(...a), B = new V(...b), l = A.distanceTo(B); O.position.copy(A).lerp(B, 0.5); O.rotation.set(0, 0, 0); O.up.set(0, 1, 0.001); O.lookAt(B); const e = O.rotation.clone(); this.add(mat, new THREE.BoxGeometry(t, t, l), O.position.x, O.position.y, O.position.z, e.x, e.y, e.z, 1, tint); }
  /** Everything added from now on is placed at x, y, z and turned by yaw. */
  at(x, y, z, yaw = 0) { this.base = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z); }
  done() { for (const [m, l] of this.lots) { const o = new THREE.Mesh(mergeGeometries(l), m); o.castShadow = o.receiveShadow = true; this.parent.add(o); } }
}

/** A sardine, or anything else that shape. Nose along +x. */
export function fishShape(len = 0.26) {
  const n = 12, S = 10, p = [], ix = []; for (let i = 0; i <= n; i++) { const t = i / n, h = len * 0.115 * Math.sin(Math.PI * clamp(t * 0.93 + 0.07) ** 0.72) + 0.004, w = h * 0.55; for (let j = 0; j < S; j++) { const a = (j / S) * TAU; p.push(lerp(-len * 0.42, len * 0.5, 1 - t), Math.cos(a) * h, Math.sin(a) * w); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < S; j++) { const a = i * S + j, b = i * S + ((j + 1) % S); ix.push(a, b, a + S, b, b + S, a + S); } const k = p.length / 3; p.push(-len * 0.4, 0, 0, -len * 0.56, len * 0.1, 0.002, -len * 0.5, 0, 0, -len * 0.56, -len * 0.1, -0.002, 0.03, len * 0.11, 0, -0.02, len * 0.17, 0, -0.05, len * 0.085, 0); for (const t of [[0, 1, 2], [0, 2, 3], [4, 5, 6]]) ix.push(...t.map((i) => i + k), ...t.map((i) => i + k).reverse());
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((p.length / 3) * 2).fill(0), 2)); g.setIndex(ix); const f = g.toNonIndexed(); f.computeVertexNormals(); return f;
}

/** Letters on a board or a cloth. */
const sign = (w, h, draw) => { const t = canvasTexture(w, h, draw); t.colorSpace = THREE.SRGBColorSpace; return t; };

export class Grotto {
  constructor(level) {
    const cave = level.cave, g = cave.inner, env = cave.env, R = rng(1789), std = (color, o = {}) => detail(new THREE.MeshStandardMaterial({ color, envMap: env, envMapIntensity: 1.5, roughness: 0.8, ...o }), { scale: 2.2, amount: 0.22, relief: 1.5 }); this.level = level; this.f = floor;
    const M = (this.mat = { wood: std(0x6b4a2e), dark: std(0x2e2119), ice: std(0xa6d8ec, { roughness: 0.14, emissive: 0x10384e, emissiveIntensity: 0.8 }), brass: std(0xb98a3c, { roughness: 0.35, metalness: 0.7 }), snow: std(0xdde7f2, { roughness: 0.95 }), fish: std(0x9fb4c2, { roughness: 0.22, metalness: 0.55 }), paint: std(0xffffff, { vertexColors: true, roughness: 0.75 }), bone: std(0xe9e2cf, { roughness: 0.7 }), glass: new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.7, 1.0) }) }), kit = (this.kit = new Kit(g)), ph = level.physics;
    this.#lamps(level, kit, M, g); this.#tower(kit, M, ph); this.#stall(kit, M, ph, R, env, g); this.#office(kit, M, ph, R, g, env); this.#banner(kit, M, g, env); this.#ring(level, kit, M, R, g, env); this.#icicles(cave, R, g, env); this.#posts(kit, M, ph, g, env); kit.done(); this.#clue(level, M);
  }
  /** Crooked sticks with a lantern on each, except the one that hangs from the fishmonger's awning. */
  #lamps(level, kit, M, g) {
    for (const [x, y, z, k] of LAMPS) { const gy = floor(x, z), a = Math.atan2(-52 - x, -67 - z), h = y - gy; kit.at(x, gy, z, a); let p = [0.02, -0.15, -0.34]; if (z === LAMPS[1][2]) kit.rod(M.brass, [0, h + 0.13, 0], [0, h + 0.34, 0], 0.012); else for (const w of [[0.04, h * 0.45, -0.38], [-0.02, h * 0.85, -0.35], [0.01, h + 0.2, -0.24], [0, h + 0.27, 0]]) { kit.rod(M.dark, p, w, 0.045); p = w; } if (z !== LAMPS[1][2]) kit.rod(M.brass, [0, h + 0.27, 0], [0, h + 0.13, 0], 0.012);
      kit.add(M.brass, new THREE.ConeGeometry(0.1, 0.09, 12), 0, h + 0.11, 0); kit.add(M.brass, new THREE.CylinderGeometry(0.08, 0.09, 0.03, 12), 0, h - 0.13, 0); for (let i = 0; i < 4; i++) { const b = (i / 4) * TAU + 0.4; kit.rod(M.brass, [Math.cos(b) * 0.072, h - 0.12, Math.sin(b) * 0.072], [Math.cos(b) * 0.072, h + 0.07, Math.sin(b) * 0.072], 0.011); } kit.add(M.glass, new THREE.CylinderGeometry(0.05, 0.055, 0.17, 12), 0, h - 0.03, 0);
      const s = halo(level, new V(x, y - 0.02, z), 1.15 * k); g.add(s); }
  }
  /** You can guess which one. */
  #tower(kit, M, ph) {
    const { x, z } = TOWER, y = floor(x, z), H = 2.5, w = (t) => 0.5 * (1 - t) ** 2.3 + 0.028, m = M.ice; kit.at(x, y, z, 0.5); kit.add(M.snow, new THREE.CylinderGeometry(0.72, 0.98, 0.22, 24), 0, 0.03, 0); const L = [0, 0.05, 0.11, 0.17, 0.24, 0.31, 0.385, 0.46, 0.54, 0.62, 0.7, 0.78, 0.86, 0.94], y0 = 0.12, c = (t, i) => { const a = w(t); return [i === 0 || i === 3 ? a : -a, y0 + t * H, i < 2 ? a : -a]; };
    for (let k = 1; k < L.length; k++) { const a = L[k - 1], b = L[k], th = lerp(0.05, 0.018, b); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; kit.rod(m, c(a, i), c(b, i), th); if (k > 1) { kit.rod(m, c(a, i), c(b, j), th * 0.5); kit.rod(m, c(a, j), c(b, i), th * 0.5); } if (k > 2 && k % 2) kit.rod(m, c(b, i), c(b, j), th * 0.6); } }
    for (const [t, s] of [[0.17, 1.22], [0.385, 1.3], [0.9, 2.2]]) kit.add(m, new RoundedBoxGeometry(w(t) * 2 * s, 0.045, w(t) * 2 * s, 2, 0.01), 0, y0 + t * H, 0); kit.rod(m, [0, y0 + 0.9 * H, 0], [0, y0 + 1.06 * H, 0], 0.02);
    for (let i = 0; i < 4; i++) { const r = (i * Math.PI) / 2, W = w(0.07) - 0.01; let p; for (let k = 0; k <= 10; k++) { const a = (k / 10) * Math.PI, lx = Math.cos(a) * W * 0.86, ly = y0 + 0.02 + Math.sin(a) * 0.36, n = [lx * Math.cos(r) + W * Math.sin(r), ly, -lx * Math.sin(r) + W * Math.cos(r)]; if (p) kit.rod(m, p, n, 0.028); p = n; } } ph.addCylinder({ x, z, r: 0.5, top: y + 1.1, bottom: y - 0.3, tag: 'nocam' });
  }
  #stall(kit, M, ph, R, env, g) {
    const { x, z, yaw } = STALL, y = floor(x, z); kit.at(x, y, z, yaw); for (let i = 0; i < 6; i++) kit.add(M.ice, new RoundedBoxGeometry(0.56, 0.36, 0.62, 2, 0.035), (i % 3) * 0.58 - 0.58 + (i > 2 ? 0.05 : 0), i > 2 ? 0.52 : 0.16, R.range(-0.02, 0.02), 0, R.range(-0.03, 0.03), 0); kit.add(M.snow, new RoundedBoxGeometry(1.66, 0.1, 0.56, 3, 0.05), 0.02, 0.73, 0); const f = fishShape();
    for (let i = 0; i < 13; i++) kit.add(M.fish, f, -0.68 + (i % 7) * 0.225 + R.range(-0.02, 0.02), 0.795, i < 7 ? 0.13 : -0.12, Math.PI / 2, 0, 1.25 + R.range(-0.16, 0.16), R.range(0.85, 1.1)); for (const [a, b] of [[-0.95, -0.42], [0.95, -0.42], [-0.95, 0.5], [0.95, 0.5]]) kit.rod(M.wood, [a, -0.1, b], [a, b > 0 ? 1.5 : 1.82, b], 0.05);
    const cloth = sign(512, 256, (c) => { for (let i = 0; i < 10; i++) { c.fillStyle = i % 2 ? '#f4efe4' : '#b3202c'; c.fillRect(i * 51.2, 0, 52, 256); } }), a = new THREE.PlaneGeometry(2.2, 1.12, 40, 8), P = a.attributes.position; for (let i = 0; i < P.count; i++) { const px = P.getX(i), t = 0.5 - P.getY(i) / 1.12, edge = smooth(0.86, 1, t); P.setXYZ(i, px, lerp(1.88, 1.52, t) - Math.sin(t * Math.PI) * 0.05 - edge * (0.13 + 0.05 * Math.abs(Math.cos(px * 7.1))), lerp(-0.52, 0.66, t) - edge * 0.06); } a.computeVertexNormals(); const m = new THREE.Mesh(a, new THREE.MeshStandardMaterial({ map: cloth, roughness: 1, envMap: env, envMapIntensity: 1.6, side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.y = yaw; g.add(m);
    this.#board(g, env, 1.5, 0.3, [x, y + 0.42, z], yaw, 0.335, (c, W, H) => { c.fillStyle = '#17324f'; c.fillRect(0, 0, W, H); c.strokeStyle = '#d9b45c'; c.lineWidth = 8; c.strokeRect(12, 12, W - 24, H - 24); c.fillStyle = '#f7ecd0'; c.font = `600 ${H * 0.5}px Georgia, serif`; c.fillText('POISSONNERIE', W / 2, H * 0.55); }); ph.addBox({ x, z, hx: 0.88, hz: 0.32, top: y + 0.76, bottom: y - 0.3, yaw });
  }
  /** A flat board with lettering, `out` metres in front of its middle. */
  #board(g, env, w, h, [x, y, z], yaw, out, draw) { const t = sign(1024, Math.round((1024 * h) / w), (c, W, H) => { c.textAlign = 'center'; c.textBaseline = 'middle'; draw(c, W || 1024, H || Math.round((1024 * h) / w)); }), m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.025), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, envMap: env, envMapIntensity: 1.6 })); m.position.set(x + Math.sin(yaw) * out, y, z + Math.cos(yaw) * out); m.rotation.y = yaw; g.add(m); return m; }
  /** Where the clerk keeps the register. */
  #office(kit, M, ph, R, g, env) {
    const { x, z, yaw } = DESK, y = floor(x, z); kit.at(x, y, z, yaw); for (const s of [-0.36, 0.36]) kit.add(M.ice, new RoundedBoxGeometry(0.3, 0.52, 0.5, 2, 0.04), s, 0.2, 0); kit.add(M.ice, new RoundedBoxGeometry(1.22, 0.12, 0.62, 3, 0.04), 0, 0.5, 0);
    const page = new THREE.PlaneGeometry(0.2, 0.28, 8, 1), P = page.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, 0.022 * Math.sin((P.getX(i) / 0.2 + 0.5) * Math.PI)); page.computeVertexNormals(); kit.add(M.dark, new THREE.BoxGeometry(0.44, 0.015, 0.31), -0.1, 0.572, -0.02); for (const s of [-1, 1]) kit.add(M.paint, page, -0.1 + s * 0.103, 0.584, -0.02, -Math.PI / 2, 0, 0, 1, 0xf3ead2);
    kit.add(M.wood, new THREE.CylinderGeometry(0.026, 0.02, 0.07, 14), 0.34, 0.625, 0.05); kit.add(M.paint, new THREE.CylinderGeometry(0.04, 0.04, 0.022, 16), 0.34, 0.575, 0.05, 0, 0, 0, 1, 0x9c1f2a); for (let i = 0; i < 7; i++) kit.add(M.paint, new THREE.BoxGeometry(0.15, 0.004, 0.095), 0.33, 0.566 + i * 0.0042, -0.15, 0, R.range(-0.16, 0.16), 0, 1, i % 3 ? 0xf6f1e4 : 0xdfeaf2); ph.addBox({ x, z, hx: 0.6, hz: 0.3, top: y + 0.56, bottom: y - 0.3, yaw });
    this.#board(g, env, 0.8, 0.17, [x, y + 0.31, z], yaw, 0.29, (c, W, H) => { c.fillStyle = '#f4efe2'; c.fillRect(0, 0, W, H); c.fillStyle = '#20355c'; c.font = `600 ${H * 0.4}px Georgia, serif`; c.fillText('BUREAU DES CARTES', W / 2, H * 0.55); });
  }
  /** Their motto, on a string between two pillars, with little flags either side. */
  #banner(kit, M, g, env) {
    const a = new V(-59.2, 129.35, -72.1), b = new V(-47.9, 129.45, -73.3), line = (t, o) => o.lerpVectors(a, b, t).setY(lerp(a.y, b.y, t) - 0.75 * 4 * t * (1 - t)), dir = b.clone().sub(a), yaw = Math.atan2(-dir.z, dir.x); kit.base = null; for (let i = 0; i < 24; i++) { line(i / 24, v); line((i + 1) / 24, q); kit.rod(M.dark, v.toArray(), q.toArray(), 0.014); }
    const t0 = 0.27, t1 = 0.73, tex = sign(2048, 320, (c) => { const W = 2048, H = 320; c.fillStyle = '#f5f0e4'; c.fillRect(0, 0, W, H); c.fillStyle = '#1f3f8f'; c.fillRect(0, 0, W * 0.085, H); c.fillStyle = '#c22532'; c.fillRect(W * 0.915, 0, W * 0.085, H); c.fillStyle = '#20284a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '600 132px Georgia, serif'; c.fillText('LIBERTÉ \u00b7 ÉGALITÉ', W / 2, 96); c.fillStyle = '#c22532'; c.font = '700 150px Georgia, serif'; c.fillText('SARDINES', W / 2, 232); });
    const p = new THREE.PlaneGeometry(1, 1, 48, 4), P = p.attributes.position; for (let i = 0; i < P.count; i++) { const u = P.getX(i) + 0.5, w = 0.5 - P.getY(i); line(lerp(t0, t1, u), v); const fold = Math.sin(u * 21) * 0.02 + Math.sin(u * 9 + 1) * 0.035; P.setXYZ(i, v.x + Math.sin(yaw) * fold * w, v.y - w * 0.82, v.z + Math.cos(yaw) * fold * w); } p.computeVertexNormals(); this.cloth = new THREE.Mesh(p, new THREE.MeshStandardMaterial({ map: tex, roughness: 1, envMap: env, envMapIntensity: 1.8, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.05 })); g.add(this.cloth);
    const tri = new THREE.BufferGeometry(), T = [-0.11, 0, 0, 0, -0.27, 0.01, 0.11, 0, 0]; tri.setAttribute('position', new THREE.Float32BufferAttribute([...T, ...T.slice(6), ...T.slice(3, 6), ...T.slice(0, 3)], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(12).fill(0), 2)); tri.computeVertexNormals(); let n = 0; for (let t = 0.03; t < 0.98; t += 0.0262) { if (t > t0 - 0.015 && t < t1 + 0.015) continue; line(t, v); kit.add(M.paint, tri, v.x, v.y, v.z, Math.sin(n * 2.1) * 0.12, yaw, 0, 1, [0x24489c, 0xf5f0e4, 0xc22532][n++ % 3]); }
  }
  /** The other half of the way they came in by. It has not worked since. */
  #ring(level, kit, M, R, g, env) {
    const { x, z, yaw } = RING, y = floor(x, z), r = 1.55, ice = (this.shine = new THREE.MeshStandardMaterial({ color: 0x5fa9c8, roughness: 0.16, envMap: env, envMapIntensity: 1.8, emissive: 0x1d7f9a, emissiveIntensity: 0.25, flatShading: true })), G = (this.gate = new THREE.Group()), bit = (a0, a1) => { const t = new THREE.TorusGeometry(r, 0.27, 9, Math.ceil((a1 - a0) * 11), a1 - a0).rotateZ(a0), P = t.attributes.position, c = new V(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const a = Math.atan2(v.y, v.x); c.set(Math.cos(a) * r, Math.sin(a) * r, 0); let e = a - a0; e -= Math.floor(e / TAU) * TAU; const end = Math.min(smooth(-0.01, 0.12, e), smooth(a1 - a0 + 0.01, a1 - a0 - 0.12, e)); const j = (noise2(a * 9 + 9, v.z * 14 + 9) - 0.5) * 0.24 * (1 - end), ca = Math.cos(j), sa = Math.sin(j); v.sub(c).multiplyScalar((0.55 + noise2(a * 5 + 9, v.z * 6 + 9) * 0.95) * (0.3 + 0.7 * Math.min(1, end * 1.6))).add(c); P.setXYZ(i, v.x * ca - v.y * sa, v.x * sa + v.y * ca, v.z); } t.computeVertexNormals(); return t; };
    const main = new THREE.Mesh(bit(-0.5, 2.05), ice), left = new THREE.Mesh(bit(2.42, 3.75), ice), down = new THREE.Mesh(bit(0, 0.62), ice); down.position.set(-0.3, -0.42, 1.55); down.rotation.set(-1.45, 0.1, 1.1); G.add(main, left, down); const sh = [1, 2, 3, 4].map(iceShard), spikes = []; for (let i = 0; i < 90; i++) { const a = i % 3 ? R.range(-0.42, 2.03) : R.range(2.45, 3.7), k = R.range(2.6, 8); O.position.set(Math.cos(a) * (r + 0.08), Math.sin(a) * (r + 0.08), R.range(-0.16, 0.16)); O.rotation.set(R.range(-0.6, 0.6), R.range(-0.5, 0.5), a - Math.PI / 2 + R.range(-0.25, 0.25)); O.scale.set(k * 0.7, k * R.range(1, 1.9), k * 0.7); O.updateMatrix(); const q = (sh[i % 4].index ? sh[i % 4].toNonIndexed() : sh[i % 4].clone()).applyMatrix4(O.matrix); for (const n of Object.keys(q.attributes)) if (n !== 'position' && n !== 'normal') q.deleteAttribute(n); spikes.push(q); } G.add(new THREE.Mesh(mergeGeometries(spikes), ice)); G.position.set(x, y + 0.75, z); G.rotation.set(-0.1, yaw, 0.12); g.add(G);
    kit.at(x, y, z, yaw); for (const [a, b, k] of [[-1.5, 0, 0.9], [1.5, 0.1, 1.05], [0, -0.1, 0.7], [-0.4, 1.5, 0.5]]) kit.add(M.snow, new THREE.SphereGeometry(1, 24, 12), a, -0.22, b, 0, a, 0, [k, 0.42 * k, k * 0.8]); for (const k of [-1, 1]) level.physics.addCylinder({ x: x + Math.cos(yaw) * k * 1.5, z: z - Math.sin(yaw) * k * 1.5, r: 0.36, top: y + 1.6, bottom: y - 0.3, tag: 'nocam' }); this.gateAt = new V(x, y + 0.9, z);
  }
  /** Icicles wherever the roof is level enough to drip. */
  #icicles(cave, R, g, env) {
    const P = cave.wall.geometry.attributes.position, N = cave.wall.geometry.attributes.normal, list = [], geo = [1, 2, 3].map(icicle), mat = iceMaterial(env); for (let n = 0; n < 9000 && list.length < 170; n++) { const i = Math.floor(R() * P.count); if (N.getY(i) > -0.72) continue; v.fromBufferAttribute(P, i); if (v.z > -58.5 || v.y < DEEP + 2.6 || noise2(v.x * 0.5 + 40, v.z * 0.5) < 0.47) continue; const low = v.y - floor(v.x, v.z), len = Math.min(low * 0.45, R.range(0.7, 1.4) + R() ** 5 * 3.4); list.push([v.x + R.range(-0.1, 0.1), v.y + 0.06, v.z + R.range(-0.1, 0.1), len, R() * TAU]); }
    geo.forEach((k, j) => { const l = list.filter((_, i) => i % 3 === j), m = new THREE.InstancedMesh(k, mat, l.length); l.forEach(([x, y, z, s, a], i) => { O.position.set(x, y, z); O.rotation.set(0, a, 0); O.scale.set(0.45 + s * 0.62, s * 1.15, 0.45 + s * 0.62); O.updateMatrix(); m.setMatrixAt(i, O.matrix); }); m.computeBoundingSphere(); m.renderOrder = 2; g.add(m); }); this.drips = list.slice(0, 40).map(([x, y, z, s]) => new V(x, y - s * 0.55, z));
  }
  #posts(kit, M, ph, g, env) {
    // How far it is to walk home
    let x = -63.9, z = -72.6, y = floor(x, z); kit.at(x, y, z, 0.7); kit.rod(M.wood, [0, -0.2, 0], [0.03, 1.45, 0], 0.07); this.#board(g, env, 1.15, 0.27, [x, y + 1.24, z], 0.7, 0.06, (c, W, H) => { c.fillStyle = '#e9dcc0'; c.fillRect(0, 0, W, H); c.strokeStyle = '#4a3420'; c.lineWidth = 10; c.strokeRect(8, 8, W - 16, H - 16); c.fillStyle = '#2b2118'; c.font = `600 ${H * 0.36}px Georgia, serif`; c.fillText('\u2190 TERRE ADÉLIE', W / 2, H * 0.33); c.font = `${H * 0.33}px Georgia, serif`; c.fillText('16 457 km', W / 2, H * 0.72); }).rotation.z = 0.05;
    x = -44.9; z = -68.9; y = floor(x, z); kit.at(x, y, z, -1.0); kit.rod(M.wood, [0, -0.2, 0], [0, 0.95, 0], 0.055); this.#board(g, env, 0.78, 0.24, [x, y + 0.86, z], -1.0, 0.05, (c, W, H) => { c.fillStyle = '#f4c9cf'; c.fillRect(0, 0, W, H); c.strokeStyle = '#ffffff'; c.lineWidth = 14; c.strokeRect(14, 14, W - 28, H - 28); c.fillStyle = '#23406e'; c.font = `600 ${H * 0.56}px Georgia, serif`; c.fillText('CRÈCHE', W / 2, H * 0.55); });
    for (let i = 0; i < 15; i++) { const a = lerp(1.9, 5.3, i / 14) + Math.PI, r = 1.95, px = CRECHE.x + Math.cos(a) * r, pz = CRECHE.z + Math.sin(a) * r * 1.1; kit.at(px, floor(px, pz), pz, a); kit.add(M.ice, new RoundedBoxGeometry(0.34, 0.24, 0.26, 2, 0.05), 0, 0.06 + (i % 2) * 0.03, 0, 0, i, 0); }
  }
  /** The only thing outside that gives them away: the remains of lunch. */
  #clue(level, M) {
    const x = DOOR.x - 8.6, z = DOOR.z - 0.55, y = level.terrain.heightAt(x, z), k = new Kit((this.bones = new THREE.Group())), m = M.bone; k.rod(m, [-0.15, 0.02, 0], [0.13, 0.022, 0.01], 0.012); for (let i = 0; i < 8; i++) { const a = -0.11 + i * 0.027, h = 0.05 * Math.sin(((i + 1.6) / 9.5) * Math.PI) + 0.012; k.rod(m, [a, 0.024, 0], [a - 0.02, 0.026, h], 0.006); k.rod(m, [a, 0.024, 0], [a - 0.02, 0.026, -h], 0.006); }
    k.add(m, new THREE.ConeGeometry(0.042, 0.085, 10), 0.165, 0.024, 0.01, 0, 0, -Math.PI / 2, [1, 1, 0.5]); for (const s of [-1, 1]) k.rod(m, [-0.15, 0.02, 0], [-0.215, 0.024, s * 0.05], 0.011); k.done(); this.bones.position.set(x, y - 0.005, z); this.bones.rotation.y = 0.5; level.scene.add(this.bones);
  }
  /** The dead ring still flickers now and then, and the roof drips. */
  update(dt, t) {
    const n = noise2(t * 2.3, 7), on = noise2(t * 0.21, 3) > 0.62 ? smooth(0.45, 0.8, n) : 0; this.shine.emissiveIntensity = 0.22 + on * 2.4; if (on > 0.75 && Math.random() < dt * 9) this.level.game.particles.sparkle(v.copy(this.gateAt).add(q.set((Math.random() - 0.5) * 2.4, Math.random() * 1.4, 0)), 2, [0.8, 2.2, 2.6], 0.3);
    if (Math.random() < dt * 0.55) { const d = this.drips[Math.floor(Math.random() * this.drips.length)], G = this.level.game; G.particles.emit({ x: d.x, y: d.y, z: d.z, g: -9, life: Math.sqrt((2 * (d.y - floor(d.x, d.z))) / 9), size: 0.03, r: 0.9, gr: 1.2, b: 1.4, a: 0.9 }); this.level.later(0.9, () => { const k = smooth(16, 2, d.distanceTo(this.level.cat.pos)); if (k > 0) G.audio.drip(k); }); }
  }
}
