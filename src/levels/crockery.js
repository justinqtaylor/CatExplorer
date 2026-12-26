import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, smooth, TAU } from '../core/util.js';
import { canvasTexture } from '../world/textures.js';

const V = THREE.Vector3;

/** Glazes. The top fifth of each picture is the plain inside of the pot. */
export function glaze(style) {
  return canvasTexture(512, 256, (g) => {
    const R = rng(style.length * 7 + 3), W = 512, y = (v) => 256 - v * 0.8 * 256, band = (v, w, c) => { g.fillStyle = c; g.fillRect(0, y(v) - w / 2, W, w); }, base = { blue: '#f3f1ea', brown: '#d9c4a0', green: '#2f6b52', cream: '#efe4c8', tin: '#7d2430' }[style]; g.fillStyle = base; g.fillRect(0, 0, W, 256);
    if (style === 'blue') { const c = '#2d4f9e'; band(0.1, 5, c); band(0.16, 2, c); band(0.93, 7, c); band(0.86, 2, c); for (let i = 0; i < 8; i++) { const cx = (i + 0.5) * 64, cy = y(0.5); g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - 32, cy + 12); g.quadraticCurveTo(cx, cy - 26, cx + 32, cy + 12); g.stroke(); g.fillStyle = c; for (let p = 0; p < 6; p++) { const a = (p / 6) * TAU; g.beginPath(); g.ellipse(cx + Math.cos(a) * 9, cy + Math.sin(a) * 9 - 4, 6, 3.4, a, 0, TAU); g.fill(); } g.fillStyle = '#d9a93a'; g.beginPath(); g.arc(cx, cy - 4, 3.6, 0, TAU); g.fill(); g.fillStyle = '#5f83c8'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 22, cy + 4, 8, 3, s * 0.7, 0, TAU); g.fill(); } } }
    if (style === 'brown') { g.fillStyle = '#6b3a1c'; g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, y(0.52)); for (let x = W; x >= 0; x -= 8) g.lineTo(x, y(0.52) + Math.sin((x / W) * TAU * 5) * 9 + Math.sin((x / W) * TAU * 13) * 5); g.fill(); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '40,20,8' : '255,225,170'},${R() * 0.25})`; g.fillRect(R() * W, R() * 256, 2, 2); } }
    if (style === 'green') { band(0.94, 9, '#d8a93e'); band(0.06, 8, '#d8a93e'); g.strokeStyle = '#d8a93e'; g.lineWidth = 5; g.lineCap = 'round'; for (let i = 0; i < 3; i++) { const cx = (i + 0.5) * (W / 3), cy = y(0.48); for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU - 0.5; g.beginPath(); for (let t = 0; t <= 1; t += 0.05) { const r = 25 * (1 - t), b = t * 4.6; g.lineTo(cx + Math.cos(a) * 25 + Math.cos(a + Math.PI + b) * r, cy + Math.sin(a) * 25 + Math.sin(a + Math.PI + b) * r); } g.stroke(); } } for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '10,40,28' : '150,220,180'},${R() * 0.22})`; g.fillRect(R() * W, R() * 256, 2, 3); } }
    if (style === 'cream') { band(0.9, 4, '#7a5a34'); band(0.84, 2, '#7a5a34'); band(0.12, 4, '#7a5a34'); g.fillStyle = '#5d7d3f'; for (let i = 0; i < 6; i++) { const cx = (i + 0.5) * (W / 6), cy = y(0.45); for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + (k - 1) * 1.9; g.beginPath(); g.arc(cx + Math.cos(a) * 9, cy + Math.sin(a) * 9, 8, 0, TAU); g.fill(); } g.fillRect(cx - 1.5, cy + 6, 3, 20); } }
    if (style === 'tin') { band(0.94, 10, '#caa24a'); band(0.06, 10, '#caa24a'); for (let i = 0; i < 2; i++) { const cx = 128 + i * 256, cy = y(0.5); g.fillStyle = '#ead9ae'; g.beginPath(); g.ellipse(cx, cy, 82, 58, 0, 0, TAU); g.fill(); g.strokeStyle = '#caa24a'; g.lineWidth = 5; g.stroke(); g.fillStyle = '#5a1a22'; g.font = '700 50px Georgia'; g.textAlign = 'center'; g.fillText('TEA', cx, cy + 10); g.font = '600 17px Georgia'; g.fillText('FARMHOUSE BLEND', cx, cy + 32); } }
  });
}
export const curve = (pts, n = 24) => new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(...p))).getPoints(n), PLAIN = 0.93;
/** Thrown pot: outer wall, rim, and inside. `u0`/`len` cut a wedge out of it, `v0`/`v1` a ring. */
function thrown(pts, { wall = 0.0045, h, u0 = 0, len = TAU, v0 = 0, v1 = 1, seg = 32, inside = true, spout = 0 } = {}) {
  let out = curve(pts).filter((p) => p.y >= h * v0 - 1e-6 && p.y <= h * v1 + 1e-6); const prof = inside ? [new THREE.Vector2(0.0001, out[0].y), ...out, ...out.slice(3).reverse().map((p) => new THREE.Vector2(Math.max(0.001, p.x - wall), Math.max(p.y, h * v0 + wall))), new THREE.Vector2(0.0001, out[0].y + wall * 2)] : out, n = out.length;
  const g = new THREE.LatheGeometry(prof, seg, u0, len), p = g.attributes.position, uv = g.attributes.uv, m = prof.length; for (let i = 0; i < p.count; i++) { const j = i % m, o = !inside || (j > 0 && j <= n), a = Math.atan2(p.getX(i), p.getZ(i)); uv.setXY(i, (u0 + uv.getX(i) * len) / TAU, o ? (p.getY(i) / h) * 0.8 : PLAIN); if (spout) { const k = Math.max(0, 1 - Math.abs(a - Math.PI / 2) / 0.55) * smooth(0.72, 1, p.getY(i) / h); p.setX(i, p.getX(i) * (1 + k * spout)); p.setY(i, p.getY(i) + k * 0.012); } } if (spout) g.computeVertexNormals(); return g;
}
const tube = (pts, r, seg = 20) => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V(...p))), seg, r, 10), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, PLAIN); return g; };
export const POTS = {
  cup: { h: 0.074, r: 0.05, pts: [[0.022, 0], [0.032, 0.005], [0.042, 0.034], [0.047, 0.074]], extra: () => tube([[-0.042, 0.06, 0], [-0.068, 0.058, 0], [-0.068, 0.03, 0], [-0.038, 0.022, 0]], 0.0045) },
  jug: { h: 0.235, r: 0.085, spout: 0.4, pts: [[0.045, 0], [0.056, 0.008], [0.079, 0.07], [0.07, 0.135], [0.045, 0.185], [0.049, 0.212], [0.059, 0.235]], extra: () => tube([[-0.054, 0.218, 0], [-0.1, 0.222, 0], [-0.118, 0.16, 0], [-0.074, 0.085, 0]], 0.0085) },
  keyjug: { h: 0.29, r: 0.11, spout: 0.4, pts: [[0.055, 0], [0.07, 0.01], [0.1, 0.09], [0.088, 0.17], [0.055, 0.228], [0.058, 0.26], [0.072, 0.29]], extra: () => tube([[-0.065, 0.27, 0], [-0.122, 0.275, 0], [-0.146, 0.2, 0], [-0.093, 0.11, 0]], 0.0105) },
  bowl: { h: 0.082, r: 0.105, pts: [[0.036, 0], [0.042, 0.008], [0.086, 0.042], [0.108, 0.082]] },
  vase: { h: 0.2, r: 0.055, pts: [[0.034, 0], [0.042, 0.01], [0.053, 0.06], [0.04, 0.12], [0.021, 0.165], [0.033, 0.2]] },
  teapot: { h: 0.128, r: 0.095, pts: [[0.042, 0], [0.056, 0.006], [0.091, 0.058], [0.08, 0.102], [0.044, 0.128]], extra: () => mergeGeometries([tube([[0.078, 0.045, 0], [0.12, 0.06, 0], [0.135, 0.105, 0], [0.16, 0.13, 0]], 0.0125), tube([[-0.07, 0.105, 0], [-0.13, 0.115, 0], [-0.135, 0.05, 0], [-0.082, 0.035, 0]], 0.0075), (() => { const g = new THREE.LatheGeometry(curve([[0.047, 0.126], [0.036, 0.142], [0.012, 0.15], [0.01, 0.158], [0.015, 0.168], [0.0001, 0.176]], 16), 24), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, PLAIN); return g; })()].map((g) => g.toNonIndexed())) },
  tin: { h: 0.14, r: 0.055, metal: true, pts: [[0.05, 0], [0.05, 0.02], [0.05, 0.07], [0.05, 0.12], [0.05, 0.14]], extra: () => { const g = new THREE.LatheGeometry([[0.0001, 0.148], [0.045, 0.148], [0.053, 0.143], [0.053, 0.122], [0.05, 0.12]].map((p) => new THREE.Vector2(...p)).reverse(), 32), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, 0.756); return g; } },
};
export const centred = (g, y = 0) => { g.computeBoundingBox(); const c = g.boundingBox.getCenter(new V()); if (!y) g.translate(-c.x, -c.y, -c.z); g.userData = { c }; return g; };
export function potGeos(name) {
  const P = POTS[name], o = { h: P.h, spout: P.spout || 0 }, parts = [thrown(P.pts, o).toNonIndexed()], ex = P.extra?.(); if (ex) parts.push(ex.index ? ex.toNonIndexed() : ex); const whole = mergeGeometries(parts); whole.translate(0, -P.h / 2, 0);
  const shards = []; if (!P.metal) { const R = rng(name.length), rows = P.h > 0.15 ? [0, 0.34, 0.67, 1] : [0, 0.5, 1]; for (let r = 0; r < rows.length - 1; r++) { let a = R() * TAU; const n = 4 + (r % 2), end = a + TAU; for (let i = 0; i < n; i++) { const w = i === n - 1 ? end - a : (TAU / n) * R.range(0.75, 1.25); if (w > 0.15) shards.push(centred(thrown(P.pts, { ...o, u0: a % TAU, len: Math.min(w, TAU), v0: rows[r], v1: rows[r + 1], seg: 6, inside: false }))); a += w; } } if (P.extra) shards.push(centred(P.extra())); shards.forEach((s) => { s.userData.c.y -= P.h / 2; }); }
  return { whole, shards, h: P.h, r: P.r };
}

/** A book standing up, its spine to the front. */
export const book = (color, w, h, d) => {
  const spine = canvasTexture(64, 256, (g) => { g.fillStyle = color; g.fillRect(0, 0, 64, 256); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, 0, 7, 256); g.fillRect(57, 0, 7, 256); g.fillStyle = '#d9b45a'; for (const y of [18, 26, 78, 210, 232]) g.fillRect(8, y, 48, 3); g.save(); g.translate(32, 145); g.rotate(-Math.PI / 2); for (let i = -2; i < 3; i++) g.fillRect(i * 20 - 7, -5, 14, 9); g.restore(); }), page = canvasTexture(32, 32, (g) => { g.fillStyle = '#e8dcbc'; g.fillRect(0, 0, 32, 32); g.fillStyle = 'rgba(110,80,40,.28)'; for (let x = 0; x < 32; x += 3) g.fillRect(x, 0, 1, 32); });
  const S = (o) => new THREE.MeshStandardMaterial({ roughness: 0.75, envMapIntensity: 0.4, ...o }), c = S({ color }), p = S({ map: page }), m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [c, c, p, p, S({ map: spine }), p]); return m;
};
