import * as THREE from 'three';
import { CatModel } from './catModel.js';
import { LOOKS, tabbyCoat } from './cats.js';
import { clamp, lerp, smooth } from '../core/util.js';

// Four cats that live on the island and belong to nobody: lean, sun-bleached, and in no hurry. Coats are written like those in cats.js: one call, one hair.

const pick = (l, r) => l[Math.min(l.length - 1, (r * l.length) | 0)], set = (o, c, k, band = 20) => { o[0] = c[0] * k; o[1] = c[1] * k; o[2] = c[2] * k; o[3] = band; }, mixIn = (o, c, t, band = o[3]) => { t = clamp(t); for (let i = 0; i < 3; i++) o[i] = lerp(o[i], c[i], t); o[3] = lerp(o[3], band, t); };
const TAU = Math.PI * 2, ring = (v, step) => Math.cos((v / step) * TAU), eye = (h) => Math.hypot(h.a - 28, (h.ay - 9.5) * 1.12);
const WHITE = [[240, 234, 224], [230, 223, 212], [247, 243, 235], [222, 214, 202]], INK = [[31, 27, 26], [23, 20, 20], [40, 34, 31], [48, 39, 34]], RUST = [[206, 134, 76], [190, 114, 58], [221, 156, 98], [176, 100, 48]], SLATE = [[116, 114, 119], [102, 100, 106], [130, 128, 132], [90, 88, 94]];

/** Black, going brown where the sun has been at it for years, with a few white hairs on the chest. */
function black(h, o) {
  const { r1, r2, S, z } = h; set(o, pick(INK, r1), 0.86 + r2 * 0.28); if (h.part > 0.5) { mixIn(o, [74, 52, 40], smooth(0.1, 0.7, h.w1) * 0.28); return; }
  mixIn(o, [92, 60, 42], smooth(-0.1, 0.8, h.w1 + h.fine * 0.4) * smooth(0.03, 0.07, S) * smooth(0.19, 0.13, S) * 0.42); if (h.tail > 0) mixIn(o, [80, 54, 40], 0.18); if (z > 0.15 && Math.abs(h.p[0]) < 0.018 && h.n[2] > 0.3 && h.p[1] < 0.33 && r1 < 0.3) set(o, pick(WHITE, r2), 0.9);
}
/** Ginger, with narrow stripes straight down the sides. */
function ginger(h, o) {
  const { r1, r2, r3, S, z, a, ay } = h, tone = 0.87 + r2 * 0.25, dark = [168, 88, 40], pale = [240, 208, 168]; set(o, pick([[222, 160, 104], [212, 146, 88], [232, 176, 124], [201, 134, 78]], r1), tone, 60);
  if (h.part > 0.5) {
    const w = a + h.fine * 1.6 + (r1 - 0.5) * 2.4, e = eye(h); if (ay > 24 && w < 34 && ring(w - 1.5, 10.5) > 0.35) mixIn(o, dark, 0.8); if (w > 40 && ay < 22 && ay > -26 && ring(ay + w * 0.12, 12.5) > 0.5) mixIn(o, dark, 0.7); mixIn(o, pale, smooth(20, 15, e) * 0.75, 0); if (e < 14) mixIn(o, dark, smooth(14, 10, e) * 0.4);
    mixIn(o, [246, 224, 194], smooth(17, 9, Math.hypot(a - 7, (ay + 14) * 1.05) + (r1 - 0.5) * 4) * 0.9, 0); mixIn(o, pale, smooth(-20, -40, ay) * 0.85); return;
  }
  const y = h.p[1], zz = z + h.w1 * 0.008 + (r1 - 0.5) * 0.008; if (h.tail > 0) { if (ring(z + h.w1 * 0.004 + (r1 - 0.5) * 0.008, 0.046) > 0.2 || h.tail > 0.88) mixIn(o, dark, 0.85); return; }
  if (h.leg && y < 0.21) { if (ring(y + h.w1 * 0.003 + (r3 - 0.5) * 0.005, 0.027) > 0.35 && h.out > -0.2) mixIn(o, dark, 0.75); mixIn(o, pale, smooth(0.07, 0.03, y) * 0.8 + (h.out < -0.1 ? 0.45 : 0)); return; }
  const u = ring(zz + S * 0.09 + h.w2 * 0.004, 0.039); if (u > 0.30 + smooth(0.10, 0.19, S) * 0.6 && S > 0.022 && S < 0.20) mixIn(o, dark, 0.82); if (S < 0.013 + h.w3 * 0.004 && z < 0.2) mixIn(o, dark, 0.8); mixIn(o, pale, smooth(0.155, 0.20, S + h.w2 * 0.008) * 0.85, 0);
}
/** Grey on top, white below, with a white wedge up between the eyes. */
function bicolour(h, o) {
  const { r1, r2, S, z, a, ay } = h, tone = 0.88 + r2 * 0.23, white = () => set(o, pick(WHITE, r1), 0.94 + r2 * 0.1, 0); set(o, pick(SLATE, r1), tone * (1 + h.w3 * 0.06), 70);
  if (h.part > 0.5) { if (ay > 26 && ring(a + h.fine * 1.5, 11) > 0.55) mixIn(o, [78, 76, 82], 0.45); mixIn(o, [206, 200, 194], smooth(18, 15, eye(h)) * 0.5); if (a + (r1 - 0.5) * 2 + h.w1 * 2 < lerp(2.5, 34, smooth(24, -16, ay)) - (h.side > 0 ? 0 : 1.5) && ay < 30) white(); if (ay < -20 - a * 0.1 && a < 90) white(); return; }
  const y = h.p[1]; if (h.tail > 0) { if (ring(z + h.w1 * 0.005, 0.05) > 0.5) mixIn(o, [80, 78, 84], 0.5); if (h.tail > 0.9) white(); return; }
  const low = 0.122 + h.w1 * 0.014 + h.w2 * 0.010 - smooth(0.05, 0.14, z) * 0.030 - Math.exp(-(((z + 0.045) / 0.03) ** 2)) * 0.03 * (h.side > 0 ? 1 : -0.4) + (r1 - 0.5) * 0.008; if (S > low && !(h.leg === 'h' && y > 0.13 + h.w1 * 0.02 && h.out > -0.2)) return white(); if (h.leg && y < (h.leg === 'f' ? 0.24 : 0.13 + h.w1 * 0.02)) return white(); if (z > 0.14 && h.n[2] > 0.0 && y < 0.40) return white();
  if (ring(z + h.w1 * 0.008 + S * 0.08, 0.045) > 0.5 && S > 0.03) mixIn(o, [84, 82, 88], 0.35); mixIn(o, [84, 82, 88], smooth(0.02, 0.006, S) * 0.5);
}
/** Tortoiseshell: black and orange stirred together, no two sides the same. */
function tortie(h, o) {
  const { r1, r2, a, ay, side } = h, tone = 0.86 + r2 * 0.28; let m = h.w1 * 0.75 + h.w2 * 0.45 + h.fine * 0.42 + (r1 - 0.5) * 0.62 - 0.10; if (h.part > 0.5) { m += side > 0 && a < 42 && ay < 18 ? 0.55 : -0.12; if (a < 5 && ay > 16 && ay < 60) m += 0.7; } else if (h.tail > 0) m -= 0.12; else if (h.leg && h.p[1] < 0.2) m += ring(h.p[1] + side * 0.02, 0.09) * 0.35 - 0.05;
  if (m > 0.16) set(o, pick(RUST, r1), tone); else set(o, pick(INK, r1), tone); if (h.part > 0.5) mixIn(o, [196, 150, 112], smooth(19, 15, eye(h)) * 0.28); if (h.part < 0.5 && !h.leg && h.S > 0.19) mixIn(o, [150, 112, 86], 0.4);
}

const lean = { chest: -0.0065, waist: -0.0095, hips: -0.0075, wide: [0.96, 0.99, 0.97], thigh: 0.40, neck: -0.0065, leg: -0.0016, tail: -0.0022, head: -0.0014, cheek: -0.003, pouch: 0 };
const look = (coat, base, iris, nose, ears, o = {}) => ({ coat, base, fur: 0.0062, lay: 0.0092, tailFur: 1.1, sheen: 0.03, body: { ...lean, ...o.body }, eyes: { r: 0.0189, z: 0.001, iris, pupil: [0.17, 0.36], tilt: 0.14, lid: o.lid || [120, 104, 90], pale: o.pale || [190, 172, 150], liner: [34, 26, 24] }, nose: { color: nose, rim: nose.map((v) => v * 0.8) }, mouth: [96, 66, 60], ears: { h: 0.075, w: 0.0335, tip: 0, ...ears }, whiskers: { l: 0.082, droop: 0.014 }, collar: [0.97, 1.02, 0.98], scarf: 1.0, snow: 0.001 });
const GOLD = ['#f0d36a', '#d6a636', '#93661c', '#3a270c'], GREEN = ['#dfe39a', '#b4c472', '#7d9a55', '#39492a'], COPPER = ['#f2c066', '#d28a34', '#8f5419', '#38200c'];
Object.assign(LOOKS, {
  'stray-black': look(black, [30, 27, 26, 20], GOLD, [62, 48, 46], { in: [128, 96, 90], rim: [66, 54, 48], back: [[34, 30, 29], [26, 23, 23], [48, 40, 36]], tuft: [92, 82, 76] }, { lid: [40, 34, 32], pale: [58, 48, 42] }),
  'stray-ginger': look(ginger, [214, 150, 94, 60], COPPER, [214, 134, 116], { in: [222, 160, 140], rim: [236, 206, 172], back: [[214, 148, 92], [196, 124, 68], [228, 172, 118]], tuft: [246, 230, 208] }, { lid: [204, 150, 104], pale: [240, 212, 176], body: { cheek: 0.004, neck: -0.001, head: 0.0008 } }),
  'stray-grey': look(bicolour, [112, 110, 114, 70], GREEN, [226, 158, 150], { in: [214, 160, 152], rim: [186, 182, 180], back: [[116, 114, 119], [100, 98, 104], [134, 132, 136]], tuft: [240, 234, 226] }, { lid: [150, 146, 146], pale: [226, 220, 212] }),
  'stray-tortie': look(tortie, [60, 44, 36, 20], GOLD, [70, 50, 46], { in: [150, 108, 96], rim: [120, 90, 70], back: [[40, 33, 30], [96, 62, 42], [30, 26, 25], [170, 108, 60]], tuft: [150, 122, 100] }, { lid: [74, 56, 46], pale: [176, 132, 98] }),
});

/** An old fight: a notch in the outer edge of one ear. */
function notch(model, side, at = 0.62, deep = 0.016, high = 0.0085) {
  const E = model.real.L.ears, seen = new Set(), G = model.real['ear' + side]; if (G.notched) return; G.notched = true;
  for (const g of G) { const p = g?.attributes.position; if (!p || seen.has(p)) continue; seen.add(p); for (let i = 0; i < p.count; i++) { const k = 1 - Math.abs(p.getY(i) - at * E.h) / high; if (k <= 0) continue; const v = p.getY(i) / E.h, w = E.w * Math.pow(Math.max(0, 1 - Math.pow(Math.max(v, 0), 1.75)), 0.72), x = p.getX(i) * side, limit = w - deep * k; if (x > limit) p.setX(i, side * (limit + (x - w) * 0.2)); } p.needsUpdate = true; }
}

export const STRAYS = ['stray-black', 'stray-ginger', 'stray-grey', 'stray-tortie'];
/** kind 0 black with a notched ear, 1 ginger, 2 grey and white, 3 tortoiseshell. The first of each kind takes a moment to paint. */
export function makeStray(kind, shells = 7) {
  const m = new CatModel({ look: STRAYS[kind], shells }); if (kind === 0) notch(m, 1); m.mesh.frustumCulled = false; const fine = [m.fur, ...m.ears.flatMap((e) => e.children.slice(2))].filter(Boolean);
  /** Single hairs only from close by. */
  m.detail = (d) => { const near = d < 13; if (near !== m.fineOn) { m.fineOn = near; fine.forEach((q) => { q.visible = near; }); } }; return m;
}

/** Old Sharktooth of Provincetown (levels/town/sharktooth.js): a big gray tomcat with broad dark stripes and heavy cheeks, both ears torn, and one tooth that stands out over his lip */
function oldTom(h, o) { tabbyCoat(h, o); const l = (o[0] + o[1] + o[2]) / 3, k = clamp((l - 100) * 1.95 + 116, 18, 236), t = [1.045, 1, 0.93]; for (let i = 0; i < 3; i++) o[i] = (o[i] - l) * 0.6 + k * t[i]; }
LOOKS.sharktooth = look(oldTom, [98, 94, 88, 80], GOLD, [122, 86, 78], { h: 0.064, w: 0.0345, in: [176, 140, 130], rim: [120, 112, 104], back: [[92, 88, 84], [70, 66, 63], [112, 107, 101]], tuft: [200, 192, 182] }, { lid: [66, 61, 57], pale: [150, 143, 133], body: { chest: 0.006, waist: 0.003, hips: 0.002, neck: 0.010, leg: 0.003, tail: 0.003, head: 0, cheek: 0.006, thigh: 0.52 } });
export function makeSharktooth(shells = 7) {
  const m = new CatModel({ look: 'sharktooth', shells }); notch(m, 1, 0.66, 0.02, 0.011); notch(m, -1, 0.5, 0.014, 0.008); m.mesh.frustumCulled = false; const g = new THREE.ConeGeometry(0.0042, 0.034, 10, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = (0.017 - p.getY(i)) / 0.034; p.setZ(i, p.getZ(i) - 0.006 * (1 - t) ** 2); } g.computeVertexNormals(); const tooth = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#efe6cf', roughness: 0.3 })); tooth.rotation.set(Math.PI - 0.16, 0, 0.06); tooth.position.set(0.0165, -0.0155, 0.1165); tooth.castShadow = tooth.receiveShadow = true; m.bones.head.add(tooth); m.tooth = tooth;
  const fine = [m.fur, ...m.ears.flatMap((e) => e.children.slice(2))].filter(Boolean); m.detail = (d) => { const near = d < 13; if (near !== m.fineOn) { m.fineOn = near; fine.forEach((q) => { q.visible = near; }); } }; return m;
}
