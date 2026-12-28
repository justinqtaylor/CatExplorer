// The old spellbook: boards in dark leather, raised bands on the spine, brass at the corners, and on the front, in worn gold, a moon that holds a ball of yarn. The thread runs off over the edge.
// It lies with its front up, the spine at -x, its foot toward +z, on y = 0.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp, lerp, noise2, rng, smooth } from '../../../core/util.js';
import { lift } from './finds.js';
import { canvas, mesh, relief } from './thing.js';

const V2 = THREE.Vector2, PI = Math.PI;
/** Spine to edge, thickness, head to foot */
export const BOOK = { w: 0.2, t: 0.055, h: 0.28 };
const { w: W, t: T, h: H } = BOOK, BOARD = 0.0055;

/** Lines of light on black, which are pressed into the leather afterwards */
function star(q, x, y, r) { q.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * PI) / 4 - PI / 2, k = i % 2 ? r * 0.28 : r; q[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * k, y + Math.sin(a) * k); } q.closePath(); q.fill(); }
function yarn(q, x, y, r) { q.beginPath(); q.arc(x, y, r, 0, 7); q.stroke(); q.save(); q.clip(); for (const [a, k] of [[0.5, 0.55], [0.5, 0.95], [0.5, 1.35], [2.4, 0.7], [2.4, 1.15], [-1.1, 1.3]]) { q.beginPath(); q.arc(x + Math.cos(a) * r * 1.55 * k, y + Math.sin(a) * r * 1.55 * k, r * 1.45, 0, 7); q.stroke(); } q.restore(); }
function moon(q, x, y, r) { q.beginPath(); q.arc(x, y, r, PI * 0.02, PI * 1.32); q.arc(x + r * 0.30, y - r * 0.28, r * 0.80, PI * 1.24, PI * 0.10, true); q.closePath(); q.fill(); }
const front = (q, w, h) => {
  q.fillStyle = '#000'; q.fillRect(0, 0, w, h); q.strokeStyle = q.fillStyle = '#fff'; q.lineCap = q.lineJoin = 'round'; q.lineWidth = 6; q.strokeRect(26, 26, w - 52, h - 52); q.lineWidth = 2.5; q.strokeRect(38, 38, w - 76, h - 76);
  moon(q, 188, 232, 112); q.lineWidth = 5; yarn(q, 214, 212, 52); /* the thread, once round itself and off over the edge */ q.lineWidth = 5; q.beginPath(); q.moveTo(236, 258); q.bezierCurveTo(300, 330, 262, 410, 190, 404); q.bezierCurveTo(120, 398, 118, 330, 176, 334); q.bezierCurveTo(236, 338, 208, 446, 292, 456); q.bezierCurveTo(330, 462, 360, 470, w, 476); q.stroke();
  star(q, 318, 122, 20); star(q, 92, 108, 13); star(q, 330, 300, 12); star(q, 84, 440, 16); star(q, 300, 520, 0.1); for (const x of [58, w - 58]) for (const y of [58, h - 58]) { q.beginPath(); q.arc(x, y, 5, 0, 7); q.fill(); }
}, back = (q, w, h) => { q.fillStyle = '#000'; q.fillRect(0, 0, w, h); q.strokeStyle = q.fillStyle = '#fff'; q.lineCap = 'round'; for (const y of BANDS) for (const d of [-13, 13]) { q.lineWidth = 3; q.beginPath(); q.moveTo(8, y * h + d); q.lineTo(w - 8, y * h + d); q.stroke(); } moon(q, w / 2, h * 0.31, 20); q.lineWidth = 3; yarn(q, w / 2, h * 0.5, 19); star(q, w / 2, h * 0.69, 19); star(q, w / 2, h * 0.105, 11); star(q, w / 2, h * 0.9, 11); };
/** Where the cords run across the spine, from head to foot */
const BANDS = [0.2, 0.405, 0.595, 0.8];

let made;
/** The pictures are made once, for as many books as there are */
function looks() {
  if (made) return made; const R = rng(21), wear = (x, y, k) => clamp(1.55 * noise2(x * 7 + k, y * 9 + 3) + 0.5 * noise2(x * 31, y * 37 + k) - 0.02), gold = (draw, w, h, k) => relief(canvas(w, h, draw), w, h, 2.2, (v, x, y) => [0.55 + 0.45 * v, v * lerp(0.22, 0.95, wear(x, y, k))]);
  // Leather: a fine grain, darker where hands have held it, paler and cracked where it has rubbed
  const hide = canvas(256, 256, (q, w, h) => { const d = q.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4, a = noise2(x * 0.19 + 7, y * 0.19), b = noise2(x * 0.62, y * 0.62 + 5), c = noise2(x * 0.03 + 2, y * 0.03 + 9), v = clamp(0.42 + (a - 0.5) * 0.42 + (b - 0.5) * 0.5 + (c - 0.5) * 0.4); d.data[o] = d.data[o + 1] = d.data[o + 2] = v * 255; d.data[o + 3] = 255; } q.putImageData(d, 0, 0); }), [grain, tone] = relief(hide, 256, 256, 1.5, (v) => [0.55 + 0.6 * v, 1]); for (const t of [grain, tone]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const leaves = canvas(64, 256, (q, w, h) => { for (let y = 0; y < h; y++) { const v = 150 + R() * 60 - (R() < 0.12 ? 70 : 0); q.fillStyle = `rgb(${v},${v * 0.86},${v * 0.64})`; q.fillRect(0, y, w, 1); } for (let i = 0; i < 26; i++) { q.fillStyle = `rgba(70,48,24,${R() * 0.22})`; q.beginPath(); q.ellipse(R() * w, R() * h, 3 + R() * 9, 8 + R() * 30, 0, 0, 7); q.fill(); } }), page = new THREE.CanvasTexture(leaves.canvas); page.colorSpace = THREE.SRGBColorSpace; page.wrapS = THREE.RepeatWrapping; page.anisotropy = 8;
  return (made = { grain, tone, page, front: gold(front, 400, 560, 4), spine: gold(back, 96, 560, 8) });
}
/** The materials, a little lighter than the place it is in, so that it can be found there. k: how much */
export function skins(k = 0.03) {
  const L = looks(), std = (o) => lift(new THREE.MeshStandardMaterial(o), k), foil = ([n, c]) => std({ color: 0xe9b862, map: c, normalMap: n, metalness: 0.35, roughness: 0.42, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  return { hide: std({ color: 0x59382a, map: L.tone, normalMap: L.grain, normalScale: new V2(0.7, 0.7), roughness: 0.62 }), brass: std({ color: 0xb08a45, metalness: 0.45, roughness: 0.42 }), page: std({ color: 0xffffff, map: L.page, roughness: 0.95 }), front: foil(L.front), spine: foil(L.spine) };
}

/** The spine: round, with the cords standing out under the leather. d: how far above it, for the gold */
export function spine(d = 0) {
  const n = 14, m = 84, pos = [], uv = [], ix = []; for (let i = 0; i <= m; i++) { const u = i / m, e = Math.min(u, 1 - u) * H, cord = BANDS.reduce((s, b) => s + Math.exp(-(((u - b) * H / 0.0042) ** 2)), 0) * 0.0034, end = smooth(0, 0.006, e); for (let j = 0; j <= n; j++) { const a = lerp(-PI / 2, PI / 2, j / n), c = Math.cos(a), k = (0.0125 + cord) * lerp(0.75, 1, end) + d; pos.push(-W / 2 + 0.003 - c ** 0.8 * k, T / 2 + Math.sin(a) * (T / 2 + d), lerp(-H / 2, H / 2, u)); uv.push(j / n, 1 - u); } }
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** Brass at a corner of a board: sx, sz say which one */
function corner(sx, sz) { const s = new THREE.Shape(), a = 0.034; s.moveTo(0.002, 0.002); s.lineTo(-a, 0.002); s.quadraticCurveTo(-a * 0.42, -a * 0.30, -a * 0.36, -a * 0.36); s.quadraticCurveTo(-a * 0.30, -a * 0.42, 0.002, -a); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.0012, bevelEnabled: true, bevelSize: 0.0006, bevelThickness: 0.0006, bevelSegments: 2, curveSegments: 6 }); g.rotateX(-PI / 2); /* now it lies flat, its corner at +x, -z */ g.scale(sx, 1, -sz); if (sx * -sz < 0) { const i = g.index; if (i) for (let k = 0; k < i.count; k += 3) { const t = i.getX(k); i.setX(k, i.getX(k + 1)); i.setX(k + 1, t); } else for (const n in g.attributes) { const A = g.attributes[n], c = A.itemSize; for (let k = 0; k < A.count; k += 3) for (let q = 0; q < c; q++) { const x = A.array[k * c + q]; A.array[k * c + q] = A.array[(k + 1) * c + q]; A.array[(k + 1) * c + q] = x; } } } return g; }

/** The book, shut */
export function makeBook(M = skins()) {
  const g = new THREE.Group(), board = (y) => { const b = new RoundedBoxGeometry(W, BOARD, H, 2, 0.0022), u = b.attributes.uv, p = b.attributes.position; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) * 9 + p.getY(i) * 9, p.getZ(i) * 9); g.add(mesh(b, M.hide, 0, y, 0)); };
  board(BOARD / 2); board(T - BOARD / 2); const s = spine(), su = s.attributes.uv; for (let i = 0; i < su.count; i++) su.setXY(i, su.getX(i) * 0.6, su.getY(i) * 2.5); g.add(mesh(s, M.hide)); g.add(mesh(spine(0.0004), M.spine));
  const gilt = mesh(new THREE.PlaneGeometry(W * 0.985, H * 0.985).rotateX(-PI / 2), M.front, 0, T + 0.0003, 0); g.add(gilt); g.add(mesh(new THREE.BoxGeometry(W - 0.012, T - BOARD * 2, H - 0.012), M.page, -0.001, T / 2, 0));
  for (const y of [T - 0.0002, 0]) for (const z of [-1, 1]) { const c = mesh(corner(1, z), M.brass, W / 2, y, (z * H) / 2); g.add(c); }
  // The clasp: a strap over the edge, with a plate and a button on it
  const strap = 0.03; g.add(mesh(new RoundedBoxGeometry(0.0032, T + 0.004, strap, 2, 0.0014), M.hide, W / 2 + 0.0014, T / 2, 0.004)); g.add(mesh(new RoundedBoxGeometry(0.045, 0.003, strap, 2, 0.0013), M.hide, W / 2 - 0.0195, T + 0.0012, 0.004)); g.add(mesh(new RoundedBoxGeometry(0.017, 0.0032, strap + 0.004, 2, 0.0014), M.brass, W / 2 - 0.037, T + 0.0024, 0.004)); const stud = mesh(new THREE.SphereGeometry(0.0062, 16, 10), M.brass, W / 2 - 0.037, T + 0.0036, 0.004); stud.scale.y = 0.55; g.add(stud); return g;
}
