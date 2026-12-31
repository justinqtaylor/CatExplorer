import * as THREE from 'three';
import { patch } from '../../world/materials.js';

// Shops one can walk into. A room is a box in the map: inside it the ground is left out, and its lamps are added to the light that comes in at the windows.
const MAX = 4, v4 = () => Array.from({ length: MAX }, () => new THREE.Vector4(0, 0, 1, 0));
export const ROOMS = { list: [], u: { uRa: { value: v4() }, uRb: { value: v4().map((v) => v.set(-1, -1, 0, 0)) }, uRl: { value: Array.from({ length: MAX }, () => new THREE.Vector3()) } } };
export const GLSL_ROOMS = /* glsl */`
uniform vec4 uRa[${MAX}], uRb[${MAX}]; uniform vec3 uRl[${MAX}];
/** The light of the lamps at p, or -1 outside of every room */
vec3 roomAt(vec3 p){ for (int i = 0; i < ${MAX}; i++) { vec2 d = p.xz-uRa[i].xy, q = abs(vec2(d.x*uRa[i].z - d.y*uRa[i].w, d.x*uRa[i].w + d.y*uRa[i].z)) - uRb[i].xy; if (max(q.x, q.y) < 0. && p.y < uRb[i].w) return uRl[i]; } return vec3(-1.); }`;

/** x, z: the middle; hx, hz: half its size; y: the floor; h: how high; light: what the lamps give */
export function addRoom(r) { const i = ROOMS.list.length, U = ROOMS.u; if (i >= MAX) throw new Error('too many rooms'); r.c = Math.cos(r.yaw); r.s = Math.sin(r.yaw); ROOMS.list.push(r); U.uRa.value[i].set(r.x, r.z, r.c, r.s); U.uRb.value[i].set(r.hx, r.hz, r.y, r.y + r.h); U.uRl.value[i].set(...r.light); return r; }
export function clearRooms() { ROOMS.list.length = 0; ROOMS.u.uRb.value.forEach((v) => v.set(-1, -1, 0, 0)); }
export function roomOf(x, z, y = null, pad = 0) { return ROOMS.list.find((r) => { const dx = x - r.x, dz = z - r.z; return Math.abs(dx * r.c - dz * r.s) < r.hx + pad && Math.abs(dx * r.s + dz * r.c) < r.hz + pad && (y === null || (y > r.y - 0.5 && y < r.y + r.h)); }); }

/** Pictures and writing inside the shops. plain: painted; lit: shines by itself, like a cooler; glow: neon, only its light can be seen */
export class Sheet {
  constructor(size = 2048) { this.size = size; this.can = document.createElement('canvas'); this.can.width = this.can.height = size; this.g = this.can.getContext('2d'); this.rows = []; this.y = 0; this.done = new Map(); this.sets = { plain: [], lit: [], glow: [] }; this.missing = 0; }
  cell(key, w, h, paint) {
    if (this.done.has(key)) return this.done.get(key); const S = this.size; let r = this.rows.find((q) => q.h >= h && q.h <= h * 1.25 && q.x + w <= S); if (!r) { if (this.y + h > S) { this.missing++; return [0, 0, 0.001, 0.001]; } this.rows.push((r = { h, x: 0, y: this.y })); this.y += h + 4; }
    const { g } = this; g.save(); g.beginPath(); g.rect(r.x, r.y, w, h); g.clip(); g.translate(r.x, r.y); paint(g, w, h); g.restore(); const c = [(r.x + 1) / S, 1 - (r.y + h - 1) / S, (r.x + w - 1) / S, 1 - (r.y + 1) / S]; r.x += w + 4; this.done.set(key, c); return c;
  }
  /** On the four corners (from lower left, against the clock); `px` pixels per meter */
  put(pts, key, paint, { px = 200, set = 'plain' } = {}) { const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), w = Math.round(d(pts[0], pts[1]) * px), h = Math.round(d(pts[0], pts[3]) * px); this.sets[set].push([pts, this.cell(key, w, h, paint)]); }
  build(scene) {
    if (this.missing) console.warn('sheet: no room for', this.missing); const tex = new THREE.CanvasTexture(this.can); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const mats = { plain: new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, transparent: true, side: THREE.DoubleSide, depthWrite: false }), lit: new THREE.MeshBasicMaterial({ map: tex, color: 0xcfd4d8, side: THREE.DoubleSide }), glow: new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(3, 3, 3), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide }) };
    for (const k in this.sets) { const p = [], u = [], ix = [], L = this.sets[k]; if (!L.length) continue; L.forEach(([q, c], i) => { q.forEach((v) => p.push(...v)); u.push(c[0], c[1], c[2], c[1], c[2], c[3], c[0], c[3]); ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, mats[k]); m.userData.noWall = m.userData.clear = true; m.matrixAutoUpdate = false; m.receiveShadow = k === 'plain'; m.renderOrder = k === 'glow' ? 5 : 1; scene.add(m); }
  }
}
/** Real panes one looks through: what they mirror comes on top of what is behind them */
export function panes(scene, quads) {
  const p = [], ix = []; quads.forEach((q, i) => { q.forEach((v) => p.push(...v)); ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
  const m = new THREE.Mesh(g, patch(new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.04, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), { key: 'townPane', frag: { opaque_fragment: 'float fr = pow(1.-abs(dot(normalize(vViewPosition), normal)), 4.); gl_FragColor = vec4(gl_FragColor.rgb*.8, .07 + .6*fr);' } })); m.userData.noWall = m.userData.clear = true; m.matrixAutoUpdate = false; m.renderOrder = 4; scene.add(m); return m;
}
/** A wall with openings, both of its sides and what one sees of its thickness. holes: [from, to, bottom, top]; skin: [color, kind] outside, lining: inside */
export function opened(f, u0, u1, y0, y1, holes, skin, lining, { o = 0, thick = 0.18, high = y1, reveal = '#d9d5c8' } = {}) {
  const us = [u0, u1, ...holes.flatMap((q) => [q[0], q[1]])].sort((a, b) => a - b), side = (ys, d, [tint, k], turn) => { for (let i = 1; i < us.length; i++) for (let j = 1; j < ys.length; j++) { const a = us[i - 1], b = us[i], c = ys[j - 1], e = ys[j]; if (b - a < 1e-3 || e - c < 1e-3 || holes.some((q) => (a + b) / 2 > q[0] && (a + b) / 2 < q[1] && (c + e) / 2 > q[2] && (c + e) / 2 < q[3])) continue; const uv = [[a, c], [b, c], [b, e], [a, e]].map(([x, y]) => [x - u0, y - y0]), P = [f.at(a, c, d), f.at(b, c, d), f.at(b, e, d), f.at(a, e, d)]; if (turn) { P.reverse(); uv.reverse(); } f.quad(...P, tint, k, uv); } }, cut = (t) => [y0, t, ...holes.flatMap((q) => [q[2], q[3]])].filter((v) => v <= t).sort((a, b) => a - b);
  side(cut(y1), o, skin); if (lining) side(cut(high), o - thick, lining, true); for (const [a, b, c, d] of holes) { const P = (u, y, q) => f.at(u, y, q), e = o - thick; f.quad(P(a, c, o), P(a, c, e), P(a, d, e), P(a, d, o), reveal); f.quad(P(b, c, e), P(b, c, o), P(b, d, o), P(b, d, e), reveal); f.quad(P(a, d, e), P(b, d, e), P(b, d, o), P(a, d, o), reveal); if (c > 0.1) f.quad(P(a, c, o), P(b, c, o), P(b, c, e), P(a, c, e), reveal); }
}
/** The ground goes no higher than the floor of a room */
export const level = (H) => (x, z) => { const y = H(x, z); if (!ROOMS.list.length) return y; const r = roomOf(x, z, null, 0.12); return r ? Math.min(y, r.y - 0.03) : y; };
