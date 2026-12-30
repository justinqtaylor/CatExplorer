import * as THREE from 'three';
import { clamp, lerp, rng, smooth, TAU } from '../core/util.js';
import { canvasTexture } from '../world/textures.js';

// An old tweed cap from the farm, with eight panels, a button on top and a short brim. The moths have been at it, so there is room for two ears.

/** Herringbone in brown and olive, with flecks of the other colors that are spun into the wool */
let cloth; const tweed = () => (cloth ||= canvasTexture(256, 256, (g) => {
  const R = rng(31); g.fillStyle = '#9a8660'; g.fillRect(0, 0, 256, 256); g.lineWidth = 2.6; for (let c = 0; c < 8; c++) for (let y = -32; y < 288; y += 8) { const up = c % 2 ? 32 : -32; g.strokeStyle = (y / 8) % 2 ? 'rgba(190,168,120,.85)' : 'rgba(96,82,56,.75)'; g.beginPath(); g.moveTo(c * 32, y); g.lineTo(c * 32 + 32, y + up); g.stroke(); }
  for (let i = 0; i < 900; i++) { g.fillStyle = ['#b98a3c', '#7d8f5a', '#94452f', '#d9cfae', '#59664f'][(R() * 5) | 0]; g.globalAlpha = 0.35 + R() * 0.5; g.fillRect(R() * 256, R() * 256, 1 + R() * 3, 1 + R() * 2); } g.globalAlpha = 1;
})).image;

/** How far out the cap goes at this angle (0 is forward), and the way from the button over the edge down to the band: [share of that, height] */
const wide = (a) => { const s = Math.abs(Math.sin(a)), c = Math.cos(a), b = c > 0 ? 0.060 : 0.057; return 1 / ((s / 0.053) ** 2.4 + (Math.abs(c) / b) ** 2.4) ** (1 / 2.4); };
const WAY = new THREE.CatmullRomCurve3([[0, 0.0330], [0.35, 0.0318], [0.66, 0.0275], [0.88, 0.0190], [0.99, 0.0085], [0.97, 0.0005], [0.85, -0.0035], [0.735, -0.0050], [0.715, -0.0090], [0.710, -0.0145]].map(([s, y]) => new THREE.Vector3(s, y, 0)));
const at = (u, a, out) => { const q = WAY.getPoint(u), f = Math.max(0, Math.cos(a)), seam = Math.abs(Math.cos(a * 4)) ** 0.5, r = q.x * wide(a) * lerp(1, 0.965 + 0.035 * seam, smooth(0.15, 0.4, u) * smooth(0.85, 0.6, u)); return out.set(Math.sin(a) * r, q.y - 0.0085 * f * smooth(0, 0.9, q.x) * (u < 0.7 ? 1 : 0.35) + 0.0012 * (seam - 1) * smooth(0, 0.3, u) * smooth(0.7, 0.4, u), Math.cos(a) * r); };

function crown() {
  const M = 30, K = 96, pos = [], uv = [], col = [], ix = [], p = new THREE.Vector3(); for (let i = 0; i <= M; i++) for (let j = 0; j <= K; j++) { const u = i / M, a = ((j + 6) / K) * TAU; at(u, a, p); pos.push(p.x, p.y, p.z); /* every panel has its own cut, so the pattern jumps at the seams */ const n = Math.floor(((a / TAU) * 8 + 0.5) % 8), b = ((n * TAU) / 8), t = Math.sin(a - b), l = Math.cos(a - b), d = Math.hypot(p.x, p.z) + (u > 0.55 ? (u - 0.55) * 0.05 : 0); uv.push(t * d * 13 + n * 0.37, l * d * 13); const s = lerp(1, 0.62, (1 - smooth(0, 0.16, Math.abs(Math.sin((a + TAU / 16) * 4)))) * smooth(0.04, 0.2, u) * smooth(0.8, 0.6, u)) * (u > 0.62 ? lerp(1, 0.6, smooth(0.62, 0.85, u)) : 1); col.push(s, s, s); }
  for (let i = 0; i < M; i++) for (let j = 0; j < K; j++) { const a = i * (K + 1) + j, b = a + K + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  return whole(pos, uv, col, ix, K);
}
function whole(pos, uv, col, ix, K) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); if (K) { const N = g.attributes.normal, n = N.count / (K + 1); for (let i = 0; i < n; i++) { const a = i * (K + 1), b = a + K, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); } } return g; }
/** The brim: a stiff crescent in front, lower at the sides */
function brim() {
  const J = 30, SEC = [[0, 0.0012], [0.35, 0.0014], [0.7, 0.0013], [0.94, 0.0010], [1, 0], [0.94, -0.0012], [0.6, -0.0014], [0, -0.0012]], pos = [], uv = [], col = [], ix = [], p = new THREE.Vector3(); for (let j = 0; j <= J; j++) { const k = (j / J) * 2 - 1, a = k * 1.12, long = 0.030 * Math.max(0, 1 - Math.abs(k) ** 2.6) ** 0.62; at(0.86, a, p); for (const [s, h] of SEC) { const z = p.z + s * long, x = p.x * (1 + s * 0.10); pos.push(x, p.y + 0.0005 + h - s * s * 0.0062 - (x / 0.05) ** 2 * 0.0065 * s, z); uv.push(x * 13, z * 13); const c = h < 0 ? 0.6 : lerp(0.72, 1, clamp(s * 2.2)); col.push(c, c, c); } }
  const S = SEC.length; for (let j = 0; j < J; j++) for (let s = 0; s < S; s++) { const a = j * S + s, b = j * S + ((s + 1) % S), c = a + S, d = b + S; ix.push(a, b, c, b, d, c); } return whole(pos, uv, col, ix);
}
/** The cap by itself, a good twelve centimeters long */
export function tweedCap(env) {
  const g = new THREE.Group(), map = new THREE.CanvasTexture(tweed()); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; const mat = new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.6, vertexColors: true, roughness: 1, side: THREE.DoubleSide, envMap: env || null, envMapIntensity: 0.6 });
  const add = (q) => { const o = new THREE.Mesh(q, mat); o.castShadow = o.receiveShadow = true; g.add(o); }, dot = new THREE.SphereGeometry(0.0048, 14, 8).scale(1, 0.55, 1).translate(0, 0.0338, 0); dot.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(dot.attributes.position.count * 3).fill(0.8), 3)); add(crown()); add(brim()); add(dot); return g;
}
/** The same cap on a cat, her ears come out through it. For the list of clothes in core/outfit.js */
export function makeCap(model, env) { const g = tweedCap(env), big = model.real?.L.snow > 0.006; g.scale.setScalar(big ? 1.08 : 1); g.position.set(0, big ? 0.094 : 0.088, 0.004); g.rotation.set(-0.1, 0, 0.05); return { parts: [[model.bones.head, g]] }; }
