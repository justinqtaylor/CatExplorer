// The old spellbook: boards in dark leather, raised bands on the spine, brass at the corners, and on the front, in worn gold, a moon that holds a ball of yarn. The thread runs off over the edge.
// It lies with its front up, the spine at -x, its foot toward +z, on y = 0. The one that can be opened (OpenBook) has its spine at x = 0 and opens to the left, as a book does.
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

/** Two brown pages. On the left one line after the other in a hand that nobody can read any more, with a stain over it. On the right the one page that has kept: a ball of yarn that runs over the hills, and its name. `gold`: only what is to glow on it, on black */
function sheet(right, gold) {
  const w = 512, h = 720, R = rng(right ? 5 : 9); return canvas(w, h, (q) => {
    q.fillStyle = gold ? '#000' : '#d9c39a'; q.fillRect(0, 0, w, h); if (!gold) { for (let i = 0; i < 900; i++) { q.fillStyle = `rgba(${R() < 0.5 ? '92,60,28' : '240,222,180'},${R() * 0.05})`; q.beginPath(); q.ellipse(R() * w, R() * h, 4 + R() * 30, 2 + R() * 14, R() * 3, 0, 7); q.fill(); } for (const [x0, x1] of right ? [[0, 90], [w, w - 60]] : [[w, w - 90], [0, 60]]) { const g = q.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, 'rgba(70,42,18,.62)'); g.addColorStop(1, 'rgba(70,42,18,0)'); q.fillStyle = g; q.fillRect(0, 0, w, h); } for (const [y0, y1] of [[0, 60], [h, h - 60]]) { const g = q.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, 'rgba(70,42,18,.45)'); g.addColorStop(1, 'rgba(70,42,18,0)'); q.fillStyle = g; q.fillRect(0, 0, w, h); } }
    const ink = (a) => { q.strokeStyle = q.fillStyle = gold ? '#fff' : `rgba(58,30,14,${a})`; q.lineCap = q.lineJoin = 'round'; }, line = (x, y, to, a) => { ink(a); q.lineWidth = 2; q.beginPath(); let k = x; q.moveTo(k, y); while (k < to) { const n = 1 + R() * 7; for (let i = 0; i < n && k < to; i++) { const s = 5 + R() * 6, up = R() < 0.24 ? -17 : -8; q.bezierCurveTo(k + s * 0.2, y + up * (0.7 + R() * 0.6), k + s * 0.7, y + up * 0.9, k + s, y + (R() < 0.12 ? 9 : 0) * R()); k += s; } k += 8 + R() * 7; q.moveTo(k, y + (R() - 0.5) * 2); } q.stroke(); };
    if (!right) { if (gold) return; for (let i = 0; i < 17; i++) line(62 + (i % 6 === 0 ? 26 : 0), 92 + i * 34, w - 74 - (i % 6 === 5 ? 170 * R() : R() * 26), 0.62 - 0.25 * R()); q.fillStyle = 'rgba(84,48,18,.30)'; for (const [x, y, r] of [[210, 300, 150], [300, 420, 120], [150, 470, 90]]) { q.beginPath(); for (let a = 0; a < 6.3; a += 0.2) { const k = r * (0.8 + 0.35 * noise2(a * 1.3 + r, 3)); q.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } q.fill(); } return; }
    // The hills, the house, and the way the thread takes
    ink(0.8); if (!gold) { q.lineWidth = 3; for (const [y, a, k, f] of [[250, 40, 0.012, 1], [330, 34, 0.017, 3], [420, 26, 0.013, 5]]) { q.beginPath(); for (let x = 70; x <= w - 52; x += 6) q.lineTo(x, y - a * Math.sin(x * k + f)); q.stroke(); } for (const [x, y, s] of [[120, 262, 1], [150, 268, 0.8], [398, 240, 1.1], [372, 250, 0.8], [96, 392, 0.9]]) { q.lineWidth = 2.4; q.beginPath(); q.moveTo(x, y); q.lineTo(x, y - 14 * s); for (let i = 0; i < 3; i++) { const t = y - (12 + i * 12) * s, e = (15 - i * 4) * s; q.moveTo(x - e, t); q.lineTo(x, t - 15 * s); q.lineTo(x + e, t); } q.stroke(); } q.lineWidth = 3; q.strokeRect(326, 372, 44, 28); q.beginPath(); q.moveTo(318, 374); q.lineTo(348, 350); q.lineTo(378, 374); q.stroke(); }
    q.lineWidth = gold ? 7 : 4; q.beginPath(); q.moveTo(366, 452); q.bezierCurveTo(300, 480, 180, 470, 150, 420); q.bezierCurveTo(130, 380, 250, 372, 250, 332); q.bezierCurveTo(250, 290, 150, 300, 176, 250); q.bezierCurveTo(196, 214, 268, 232, 284, 204); q.stroke(); q.lineWidth = gold ? 6 : 4; yarn(q, 306, 172, 36); if (gold) { q.globalAlpha = 0.35; q.beginPath(); q.arc(306, 172, 36, 0, 7); q.fill(); q.globalAlpha = 1; } star(q, 120, 128, 15); star(q, 408, 112, 18); star(q, 210, 92, 9);
    ink(0.88); q.font = `italic 600 ${gold ? 74 : 74}px Georgia, 'Times New Roman', serif`; q.textAlign = 'center'; q.fillText('Firul', w / 2 + 6, 556); if (!gold) for (let i = 0; i < 3; i++) line(110 + i * 14, 602 + i * 30, w - 96 - i * 22, 0.7);
  });
}
/** Half of the pages, from the fold (x = 0) outward: they rise out of it and lie down flat. Its upper side has a picture of its own */
function pages(side, M, face) {
  const n = 22, w = W - 0.006, d = H - 0.012, top = T / 2 - BOARD, y = (u) => BOARD + top * (0.12 + 0.88 * smooth(0, 0.16, u)) * (1 - 0.10 * u * u) + 0.0025 * Math.sin(Math.min(1, u * 2.4) * PI), P = [], U = [], I = []; for (let i = 0; i <= n; i++) { const u = (i / n) ** 1.6; for (const v of [0, 1]) { P.push(side * u * w, y(u), (v - 0.5) * d); U.push(side > 0 ? u : 1 - u, 1 - v); } } for (let i = 0; i < n; i++) { const a = i * 2; if (side > 0) I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); else I.push(a, a + 2, a + 1, a + 2, a + 3, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const e = [], eu = [], quad = (a, b, c, f) => { for (const [p, q] of [[a, 0], [b, 1], [c, 2], [a, 0], [c, 2], [f, 3]]) { e.push(...p); eu.push(q === 1 || q === 2 ? 1 : 0, p[1] / T * 2); } }; for (const v of [-1, 1]) for (let i = 0; i < n; i++) { const u0 = (i / n) ** 1.6, u1 = ((i + 1) / n) ** 1.6, z = v * d / 2, A = [side * u0 * w, BOARD, z], B = [side * u1 * w, BOARD, z], C = [side * u1 * w, y(u1), z], D = [side * u0 * w, y(u0), z]; if (v * side > 0) quad(A, B, C, D); else quad(B, A, D, C); } const x = side * w, a = y(1); if (side > 0) quad([x, BOARD, d / 2], [x, BOARD, -d / 2], [x, a, -d / 2], [x, a, d / 2]); else quad([x, BOARD, -d / 2], [x, BOARD, d / 2], [x, a, d / 2], [x, a, -d / 2]);
  const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(e, 3)); s.setAttribute('uv', new THREE.Float32BufferAttribute(eu, 2)); s.computeVertexNormals(); const o = new THREE.Group(); o.add(mesh(g, face), mesh(s, M.page)); return o;
}
/** The same book, but it can be opened. open(k): 0 shut to 1 open. shine(k): the thread on the page glows */
export class OpenBook {
  constructor(M = skins(0.05)) {
    const g = (this.group = new THREE.Group()), tex = (c, srgb) => { const t = new THREE.CanvasTexture(c.canvas); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }, paper = (right) => lift(new THREE.MeshStandardMaterial({ map: tex(sheet(right), true), roughness: 0.92, side: THREE.DoubleSide, ...(right ? { emissive: 0xffa632, emissiveMap: tex(sheet(true, true)), emissiveIntensity: 0 } : {}) }), 0.05), board = (side) => { const b = new RoundedBoxGeometry(W, BOARD, H, 2, 0.0022), u = b.attributes.uv, p = b.attributes.position; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) * 9 + p.getY(i) * 9, p.getZ(i) * 9); return mesh(b, M.hide, side * W / 2, BOARD / 2, 0); }, brass = (o, side) => { for (const z of [-1, 1]) for (const y of [BOARD - 0.0002, -0.0014]) o.add(mesh(corner(side, z), M.brass, side * W, y, (z * H) / 2)); };
    this.face = paper(true); const R = new THREE.Group(), L = new THREE.Group(), S = new THREE.Group(); R.add(board(1), pages(1, M, this.face)); brass(R, 1); this.left = new THREE.Group(); this.left.position.y = T / 2; L.position.y = -T / 2; L.add(board(-1), pages(-1, M, paper(false))); brass(L, -1); this.left.add(L); const gilt = mesh(new THREE.PlaneGeometry(W * 0.985, H * 0.985).rotateX(PI / 2), M.front, -W / 2, -0.0003, 0); gilt.scale.x = 1; L.add(gilt);
    this.back = S; S.position.y = T / 2; const s = spine(), t = spine(0.0004), su = s.attributes.uv; for (let i = 0; i < su.count; i++) su.setXY(i, su.getX(i) * 0.6, su.getY(i) * 2.5); for (const k of [s, t]) k.translate(W / 2 - 0.003, -T / 2, 0); S.add(mesh(s, M.hide), mesh(t, M.spine)); g.add(R, this.left, S); this.open(0);
  }
  open(k) { this.left.rotation.z = -PI * (1 - k); this.back.rotation.z = k * PI / 2; this.back.position.y = T / 2; }
  shine(k) { this.face.emissiveIntensity = k; }
}
