import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, noise2, fbm, voronoi, lerp, smooth, clamp, TAU } from '../../core/util.js';
import { shared, patch, translucency, FOLIAGE_NORMAL, GLSL_WIND, GLSL_BUMP } from '../../world/materials.js';

// Trees, rocks, snow and ice of the mountain. Every shape stands on the origin (icicles hang from it) and can be instanced with scatter().

const V = THREE.Vector3, UP = new V(0, 1, 0), v = (x, y, z) => new V(x, y, z);
const bag = () => ({ pos: [], nor: [], uv: [], idx: [], col: [] });
const put = (o, p, n, s, t, c = [1, 1, 1]) => { o.pos.push(p.x, p.y, p.z); o.nor.push(n.x, n.y, n.z); o.uv.push(s, t); o.col.push(c[0], c[1], c[2]); return o.pos.length / 3 - 1; };
/** Joins two rows of vertices with a strip of quads. */
const sew = (o, a, b) => { for (let i = 0; i + 1 < a.length; i++) o.idx.push(a[i], b[i], a[i + 1], a[i + 1], b[i], b[i + 1]); };
function geom(o, { color = true, normals = false } = {}) {
  const g = new THREE.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
  f('position', o.pos, 3); f('normal', o.nor, 3); f('uv', o.uv, 2); if (color) f('color', o.col, 3);
  g.setIndex(o.idx); if (normals) g.computeVertexNormals(); return g;
}

/** Round tube through points, for trunks and branches. `long` stretches the bark into fibres. */
function tube(o, pts, radii, sides, { col = () => [1, 1, 1], long = 0.9, wrap = 2, lump = 0, seed = 0 } = {}) {
  let X = null, prev = null, len = 0; const T = v(), Y = v(), n = v(), p = v();
  pts.forEach((c, j) => {
    T.subVectors(pts[Math.min(j + 1, pts.length - 1)], pts[Math.max(j - 1, 0)]).normalize(); if (j) len += c.distanceTo(pts[j - 1]);
    if (!X) X = Math.abs(T.y) > 0.8 ? v(1, 0, 0) : v(0, 1, 0); X.addScaledVector(T, -X.dot(T)).normalize(); Y.crossVectors(T, X);
    const row = []; for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * TAU, r = radii[j] * (1 + (lump ? (noise2(Math.cos(a) * 1.3 + seed + 9, Math.sin(a) * 1.3 + j * 0.7 + 9) - 0.5) * lump : 0));
      n.set(0, 0, 0).addScaledVector(X, Math.cos(a)).addScaledVector(Y, Math.sin(a)); row.push(put(o, p.copy(c).addScaledVector(n, r), n, (i / sides) * wrap, len * long, col(j / (pts.length - 1), n)));
    }
    if (prev) sew(o, row, prev); prev = row;
  });
}

// ---- Needles ----

// The needle atlas, in pixels: two flat sprays for long branches, a fringe of hanging twigs, a coarser spray for short branches, and two pine brushes
const AW = 1024, AH = 2048, CELL = { sprayA: [0, 0, 1024, 448], sprayB: [0, 448, 1024, 448], fringe: [0, 896, 1024, 320], sprayC: [0, 1216, 1024, 320], brushA: [0, 1536, 512, 512], brushB: [512, 1536, 512, 512] };
const cell = (n) => { const [x, y, w, h] = CELL[n], e = 3; return { u0: (x + e) / AW, u1: (x + w - e) / AW, v0: (y + e) / AH, v1: (y + h - e) / AH }; };
const CUT = 0.42;

function drawNeedles(g, R) {
  const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;
  /** A twig covered in needles. `bow` bends it, `fan` is how far needles stand out. */
  const twig = (x, y, ang, len, nl, { bow = 0, fan = 0.85, light = 1, hue = 130, sat = 23, stem = 2, dense = 1.6, wide = 1 } = {}) => {
    const n = Math.max(5, Math.round(len / dense)), pts = []; let a = ang; for (let i = 0; i <= n; i++) { pts.push([x, y, a]); a += bow / n; x += (Math.cos(a) * len) / n; y += (Math.sin(a) * len) / n; }
    const tones = [9, 15, 22, 31], paths = tones.map(() => []);
    pts.forEach(([px, py, pa], i) => { const t = i / n, l = nl * (0.55 + 0.45 * Math.min(1, t * 6)) * (1 - 0.35 * t * t); for (const s of [-1, 1]) { const da = s * fan * R.range(0.55, 1.15) * (1 - t * t * 0.55); paths[Math.min(3, Math.floor(R() * 2.6 + (s < 0 ? 1.2 : 0)))].push([px, py, px + Math.cos(pa + da) * l * R.range(0.8, 1.1), py + Math.sin(pa + da) * l * R.range(0.8, 1.1)]); } if (R() < 0.5) { const da = R.range(-0.3, 0.3); paths[3].push([px, py, px + Math.cos(pa + da) * l * 0.7, py + Math.sin(pa + da) * l * 0.7]); } });
    paths.forEach((list, k) => {
      if (k === 2) { g.strokeStyle = hsl(26, 32, 20 * light + 4); g.lineWidth = stem; g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.stroke(); }
      g.strokeStyle = hsl(hue + R.range(-7, 7), sat + R.range(-4, 5), tones[k] * light); g.lineWidth = (k === 3 ? 1.3 : 1.6) * wide ** 0.8; g.beginPath(); for (const [ax, ay, bx, by] of list) { g.moveTo(ax, ay); g.lineTo(bx, by); } g.stroke();
    });
    return pts;
  };
  // Flat sprays: side twigs that point forward, each with twigs of its own, darker underneath
  for (const name of ['sprayA', 'sprayB', 'sprayC']) {
    const [x0, y0, w, h] = CELL[name], my = y0 + h / 2, flip = name === 'sprayB' ? -1 : 1, big = name === 'sprayC' ? 1.9 : 1; g.save(); g.beginPath(); g.rect(x0 + 8, y0 + 8, w - 16, h - 16); g.clip();
    const stemY = (t) => my + Math.sin(t * 3.4 + (flip > 0 ? 0 : 2)) * 11 * t, shape = (t) => smooth(-0.12, 0.3, t) * (1 - smooth(0.42, 1.04, t) * 0.88);
    for (const layer of [0, 1]) for (let i = 0, t = 0.03; t < 0.95; i++, t += R.range(0.017, 0.026) * (layer ? 1.25 : 1) * big) {
      const s = i % 2 ? 1 : -1, len = (h / 2 - 22) * shape(t) * R.range(0.8, 1.32) * (layer ? 0.94 : 0.98), ang = s * R.range(0.72, 1.0), light = layer ? R.range(0.92, 1.22) : 0.58, sx = x0 + 14 + t * (w - 60), sy = stemY(t);
      const p = twig(sx, sy, ang, len / Math.sin(Math.abs(ang)) * 0.95, 14 * big, { bow: -s * R.range(0.05, 0.5), light, stem: 2 * big, dense: 1.6 * big, wide: big });
      if (len > 60) for (let q = 0.3; q < 0.8; q += R.range(0.17, 0.26)) { const b = p[Math.floor(q * (p.length - 1))]; for (const e of [-1, 1]) if (R() < 0.6) twig(b[0], b[1], b[2] + e * R.range(0.5, 0.75), len * (1 - q) * R.range(0.4, 0.62) + 12, 12 * big, { light: light * R.range(0.86, 1.1), stem: 1.4, bow: -e * 0.2, dense: 1.6 * big, wide: big }); }
    }
    g.strokeStyle = hsl(24, 28, 16); g.lineCap = 'round'; for (let i = 0; i < 40; i++) { const t = i / 40, u = (i + 1) / 40; g.lineWidth = lerp(8, 2, t); g.beginPath(); g.moveTo(x0 + 4 + t * (w - 60), stemY(t)); g.lineTo(x0 + 4 + u * (w - 60), stemY(u)); g.stroke(); }
    twig(x0 + 14 + 0.12 * w, stemY(0.12), 0, w * 0.82, 13 * big, { light: 1.12, fan: 0.95, stem: 0.1, dense: 1.7 * big, wide: big }); g.restore();
  }
  { // Fringe: twigs that hang straight down from a branch
    const [x0, y0, w, h] = CELL.fringe; g.save(); g.beginPath(); g.rect(x0 + 6, y0, w - 12, h - 8); g.clip();
    for (const layer of [0, 1]) for (let x = 16; x < w - 16; x += R.range(13, 25)) {
      const t = x / w, len = (h - 26) * R.range(0.4, 1) * (0.55 + 0.45 * Math.sin(Math.PI * clamp(t * 0.9 + 0.12))), light = layer ? R.range(0.7, 1.0) : 0.5, p = twig(x0 + x, y0 - 4, Math.PI / 2 - R.range(-0.08, 0.3), len, 12, { bow: R.range(-0.25, 0.25), fan: 0.62, light, stem: 1.6 });
      for (let q = 0.2; q < 0.75; q += R.range(0.14, 0.26)) { const b = p[Math.floor(q * (p.length - 1))], e = R() < 0.5 ? -1 : 1; twig(b[0], b[1], b[2] + e * R.range(0.3, 0.6), len * (1 - q) * 0.6 + 8, 11, { light, stem: 1.2, fan: 0.6, bow: -e * 0.4 }); }
    } g.restore();
  }
  // Stone pine: tufts of long soft needles at the ends of short thick shoots
  for (const name of ['brushA', 'brushB']) {
    const [x0, y0, w, h] = CELL[name], bx = x0 + w / 2, by = y0 + h - 4; g.save(); g.beginPath(); g.rect(x0 + 6, y0 + 6, w - 12, h - 6); g.clip(); g.lineCap = 'round';
    const tufts = Array.from({ length: 12 }, (_, i) => { const a = -Math.PI / 2 + (i % 2 ? 1 : -1) * R.range(0.05, 1.02), d = R.range(0.3, 0.8) * h * (1 - Math.abs(a + Math.PI / 2) * 0.27); return [a, d, i / 12]; });
    g.strokeStyle = hsl(26, 20, 21); for (const [a, d] of tufts) { g.lineWidth = 6; g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + Math.cos(a) * d * 0.35, by - d * 0.55, bx + Math.cos(a) * d, by + Math.sin(a) * d); g.stroke(); }
    for (const [a, d, k] of tufts) { const cx = bx + Math.cos(a) * d, cy = by + Math.sin(a) * d, f = lerp(a, -Math.PI / 2, 0.35); for (const [tone, count, wd] of [[11, 80, 2.4], [19, 90, 2.1], [29, 80, 1.8], [44, 26, 1.1]]) { g.strokeStyle = hsl(146 + R.range(-6, 8), 21 + R.range(-3, 5), tone * lerp(0.72, 1.12, k)); g.lineWidth = wd; g.beginPath(); for (let i = 0; i < count; i++) { const s = R(), na = f + (R() + R() - 1) * lerp(2.2, 1.25, s), l = R.range(50, 82), sx = cx + Math.cos(f) * (s * 34 - 24), sy = cy + Math.sin(f) * (s * 34 - 24), b = R.range(-0.22, 0.22); g.moveTo(sx, sy); g.quadraticCurveTo(sx + Math.cos(na) * l * 0.55, sy + Math.sin(na) * l * 0.55, sx + Math.cos(na + b) * l, sy + Math.sin(na + b) * l); } g.stroke(); } }
    g.restore();
  }
}

/** Shrinks a cut-out texture step by step, keeping the same share of solid pixels so that trees do not go thin and see-through far away. */
function solidMips(data, w, h) {
  const share = (d, k) => { let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] * k > CUT * 255) n++; return n / (d.length / 4); }, want = share(data, 1), out = [{ data, width: w, height: h }]; let src = data;
  while (w > 1 || h > 1) {
    const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), d = new Uint8Array(W * H * 4), sx = w > 1 ? 4 : 0, sy = h > 1 ? w * 4 : 0;
    for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o += 4) { const i = (y * (h > 1 ? 2 : 1) * w + x * (w > 1 ? 2 : 1)) * 4; for (let c = 0; c < 4; c++) d[o + c] = (src[i + c] + src[i + sx + c] + src[i + sy + c] + src[i + sx + sy + c] + 2) >> 2; }
    let k = 1; if (W * H > 32) { let a = 0.5, b = 6; for (let i = 0; i < 9; i++) { k = (a + b) / 2; if (share(d, k) > want) b = k; else a = k; } }
    // The next size down is made from the untouched version, so the correction does not pile up
    const fixed = new Uint8Array(d); for (let i = 3; i < d.length; i += 4) fixed[i] = Math.min(255, d[i] * k);
    out.push({ data: fixed, width: W, height: H }); src = d; w = W; h = H;
  }
  return out;
}

let atlas = null;
function needleTexture() {
  if (atlas) return atlas;
  const c = document.createElement('canvas'); c.width = AW; c.height = AH; const g = c.getContext('2d'); drawNeedles(g, rng(77));
  // Clear pixels take the average colour of their cell, or edges would fade to black
  const px = g.getImageData(0, 0, AW, AH).data, out = new Uint8Array(px.length);
  for (const n in CELL) {
    const [x0, y0, w, h] = CELL[n], sum = [0, 0, 0]; let k = 0;
    for (let y = y0; y < y0 + h; y += 2) for (let x = x0; x < x0 + w; x += 2) { const i = (y * AW + x) * 4; if (px[i + 3] > 200) { k++; for (let c2 = 0; c2 < 3; c2++) sum[c2] += px[i + c2]; } }
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const i = (y * AW + x) * 4, a = px[i + 3] / 255; for (let c2 = 0; c2 < 3; c2++) out[i + c2] = lerp(sum[c2] / k, px[i + c2], a); out[i + 3] = px[i + 3]; }
  }
  const t = new THREE.DataTexture(out, AW, AH, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8;
  t.mipmaps = solidMips(out, AW, AH); t.generateMipmaps = false; t.needsUpdate = true; return (atlas = t);
}

let bark = null;
/** Scaly mountain bark: colour, and relief as a normal map. */
function barkTextures() {
  if (bark) return bark;
  const w = 256, h = 512, H = new Float32Array(w * h), col = new Uint8Array(w * h * 4), nor = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const s = x / w, t = y / h, wob = fbm(s * 6, t * 6, 2, 6) - 0.5, c = voronoi(s * 11 + wob * 4, t * 14 + (fbm(s * 12 + 7, t * 12, 2, 12) - 0.5) * 3.4, 11, 1, 14), g = fbm(s * 44, t * 26, 4, 44, 26), e = smooth(-0.1, 0.34, c.d2 - c.d1 + (g - 0.5) * 0.3), i = y * w + x, k = i * 4;
    H[i] = e * (0.55 + c.id * 0.35) + g * 0.3; const l = (0.6 + e * 0.36) * (0.45 + g * 0.95) * (0.9 + c.id * 0.2), red = 1 + c.id * 0.05;
    col[k] = 124 * l * red; col[k + 1] = 115 * l; col[k + 2] = 107 * l; col[k + 3] = 255; const lich = smooth(0.6, 0.72, fbm(s * 5 + 3, t * 8, 3, 5, 8)) * e * 0.55; col[k] = lerp(col[k], 150, lich); col[k + 1] = lerp(col[k + 1], 156, lich); col[k + 2] = lerp(col[k + 2], 138, lich);
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const at = (a, b) => H[((b + h) % h) * w + ((a + w) % w)], dx = at(x + 1, y) - at(x - 1, y), dy = at(x, y + 1) - at(x, y - 1), n = 127 / Math.hypot(dx * 2.6, dy * 2.6, 1), k = (y * w + x) * 4; nor[k] = 128 - dx * 2.6 * n; nor[k + 1] = 128 - dy * 2.6 * n; nor[k + 2] = 128 + n; nor[k + 3] = 255; }
  const tex = (d, srgb) => { const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return (bark = { map: tex(col, true), normalMap: tex(nor, false) });
}

// ---- Parts of a tree ----

/** Points and directions along one branch: out from the trunk, sagging under its snow, tip turned up. */
function branchPath(from, az, L, { rise, sag, tip, veer = 0, floor = -1 }, n) {
  const o = v(Math.cos(az), 0, Math.sin(az)), s = v(-o.z, 0, o.x);
  const at = (t) => { const p = from.clone().addScaledVector(o, L * (t - sag * 0.12 * t * t)).addScaledVector(s, veer * L * t * t); p.y = Math.max(from.y + L * (rise * t - sag * t * t + tip * t ** 4), floor + 0.05 * t); return p; };
  return { at, out: o, side: s, L, pts: Array.from({ length: n + 1 }, (_, i) => at(i / n)) };
}
const tangent = (P, t) => P.at(Math.min(1, t + 0.04)).sub(P.at(Math.max(0, t - 0.04))).normalize();

/** Needles along a branch: a spray folded down over it like a roof, and a fringe hanging below. */
function foliage(o, P, W, R, { spray, fringe, segs, droop, tint, fringeH, dark }) {
  const c = cell(spray), rows = [], e1 = v(), N = v(), n = v();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, p = P.pts.length === segs + 1 ? P.pts[i] : P.at(t), T = tangent(P, t), S = v().crossVectors(T, UP).normalize(); N.crossVectors(S, T);
    const ao = lerp(dark, 1, smooth(0.05, 0.75, t)), row = [];
    for (const s of [-1, 0, 1]) {
      const d = droop * (s ? R.range(0.75, 1.25) : 0); e1.copy(p).addScaledVector(S, s * W * 0.5 * Math.cos(d)).addScaledVector(N, -Math.abs(s) * W * 0.5 * Math.sin(d));
      n.copy(P.out).multiplyScalar(0.55 + t * 0.4).addScaledVector(UP, 0.75).addScaledVector(S, s * 0.55).normalize(); const k = ao * (s ? 1.06 : 0.9);
      row.push(put(o, e1, n, lerp(c.u0, c.u1, t), s < 0 ? c.v0 : s > 0 ? c.v1 : (c.v0 + c.v1) / 2, [tint[0] * k, tint[1] * k, tint[2] * k]));
    }
    if (rows.length) sew(o, row, rows[rows.length - 1]); rows.push(row);
  }
  if (!fringe) return;
  const f = cell('fringe'), m = fringe; let prev = null; const u0 = R() * 0.25;
  for (let i = 0; i <= m; i++) {
    const t = lerp(0.1, 0.97, i / m), p = P.at(t), T = tangent(P, t), S = v().crossVectors(T, UP).normalize(), u = lerp(f.u0, f.u1, clamp(u0 + (i / m) * 0.75)), ao = lerp(dark, 0.86, smooth(0.1, 0.9, t)), H = fringeH * (0.65 + 0.35 * Math.sin(t * 3));
    n.copy(P.out).multiplyScalar(0.8).addScaledVector(UP, 0.35).normalize(); const q = [tint[0] * ao, tint[1] * ao, tint[2] * ao], a = put(o, e1.copy(p).addScaledVector(UP, 0.012), n, u, f.v0, q);
    e1.copy(p).addScaledVector(S, (i % 2 ? 1 : -1) * H * R.range(0.1, 0.42)).addScaledVector(P.out, H * 0.12); e1.y -= H; const b = put(o, e1, n, u, f.v1, q); if (prev) sew(o, prev, [a, b]); prev = [a, b];
  }
}

/** Snow lying along a branch: a fat lumpy loaf. uv.y says how far a point is from the edge, which the material then frays. */
function pillow(o, P, t0, t1, half, thick, droop, R, segs, across) {
  const sd = R() * 90, rows = [], q = v(), z = v(0, 1, 0), wide = (s, k) => 0.3 + 1.15 * noise2(s * segs * 0.7 + sd, k);
  for (let i = 0; i <= segs; i++) {
    const s = i / segs, t = lerp(t0, t1, s), p = P.at(t), T = tangent(P, t), S = v().crossVectors(T, UP).normalize(), end = Math.sqrt(Math.max(0, 1 - Math.abs(2 * s - 1) ** 3)), row = [], N = v().crossVectors(S, T).lerp(UP, 0.5).normalize();
    const taper = lerp(1, 0.6, smooth(0.5, 1, t)) * smooth(-0.2, 0.35, t), hl = half * taper * (0.15 + 0.85 * end) * wide(s, 3), hr = half * taper * (0.15 + 0.85 * end) * wide(s, 9), th = thick * end * (0.35 + 1.3 * noise2(s * segs * 0.62 + sd, 15));
    for (let j = 0; j <= across; j++) {
      const a = (j / across) * Math.PI, x = -Math.cos(a), w = (x < 0 ? hl : hr) * x, e = Math.sin(a);
      q.copy(p).addScaledVector(S, w).addScaledVector(N, th * e ** 0.8 * (0.8 + 0.4 * noise2(s * 5 + sd, x * 1.7 + 40)) - (w * w) / half * Math.tan(droop) * 0.8 - (e < 0.01 ? 0.02 : 0)); row.push(put(o, q, z, s, e * Math.min(1, end * 1.5)));
    }
    if (rows.length) sew(o, row, rows[rows.length - 1]); rows.push(row);
  }
}

/** A round dollop of snow. */
function dollop(o, c, rx, h, R, sides = 7, rings = 3) {
  const sd = R() * 90, z = v(0, 1, 0), top = put(o, v(c.x, c.y + h, c.z), z, 0, 1); let prev = null; const q = v();
  for (let j = 1; j <= rings; j++) {
    const a = (j / rings) * 1.72, row = []; for (let i = 0; i < sides; i++) { const t = (i / sides) * TAU, r = rx * Math.sin(Math.min(a, 1.57)) * (0.72 + 0.56 * noise2(Math.cos(t) * 1.2 + sd, Math.sin(t) * 1.2 + sd)); q.set(c.x + Math.cos(t) * r, c.y + Math.cos(a) * h - Math.max(0, r - rx * 0.55) * 0.35, c.z + Math.sin(t) * r); row.push(put(o, q, z, i / sides, 1 - j / rings)); }
    row.push(row[0]); if (prev) sew(o, row, prev); else for (let i = 0; i < sides; i++) o.idx.push(top, row[i + 1], row[i]); prev = row;
  }
}

const cone = (o, p, len) => tube(o, [0, 0.15, 0.7, 1].map((t) => v(p.x + t * 0.012, p.y - len * t, p.z)), [0.004, 0.019, 0.017, 0.002].map((r) => (r * len) / 0.11), 5, { wrap: 1, long: 9, col: () => [1.35, 0.85, 0.55] });

// ---- Trees ----

/** Tall, narrow mountain spruce, loaded with snow. Its lowest branches reach the ground and leave a den around the trunk. */
export function spruce(seed, { h = 9, snow = 1 } = {}) {
  const R = rng(seed * 7919 + 13), W = bag(), N = bag(), S = bag(), k = Math.min(1, h / 5), r = 0.0185 * h * R.range(0.92, 1.1), R0 = h * 0.178 * R.range(0.92, 1.08), a1 = R() * TAU, wob = h * 0.008, lop = R() * TAU;
  const axis = (y) => v(Math.cos(a1 + (y / h) * 3) * wob * (y / h), y, Math.sin(a1 + (y / h) * 3) * wob * (y / h));
  // Trunk, spreading into the roots at the foot
  const ty = [-0.45, 0, 0.07, 0.2, 0.55, 1.15, 0.24 * h, 0.4 * h, 0.6 * h, 0.8 * h, h * 0.985].map((y, i) => (i < 6 && i > 1 ? y * k : y)), tr = ty.map((y, i) => (i < 2 ? r * 1.75 : r * Math.max(0.05, (1 - y / h) ** 1.05) * (1 + 0.62 * Math.exp(-y * 9 / k))));
  tube(W, ty.map(axis), tr, 12, { lump: 0.42, seed: seed % 97, col: (t) => { const q = lerp(1, 0.25, smooth(0.46, 0.6, t)); return [q * 0.95, q, q]; } });
  let skirt = 0, y = 1.08 * k, turn = R() * TAU, tier = 0; const y0 = y;
  while (y < h * 0.955) {
    const f = (y - y0) / (h - y0), low = tier < 2, n = Math.round(lerp(7, 4.6, f) + R.range(-0.4, 0.4)), R1 = R0 * (1 - f) ** 0.8 * (tier === 0 ? 0.96 : 1) + 0.13 * k, gap = lerp(0.47, 0.25, f ** 0.8) * lerp(0.45, 1, Math.min(1.35, h / 9));
    for (let i = 0; i < n; i++) {
      const az = turn + ((i + R.range(-0.24, 0.24)) / n) * TAU, L = R1 * R.range(0.74, 1.14) * (1 + 0.09 * Math.cos(az - lop)), by = y + R.range(-0.36, 0.36) * gap * (tier ? 1 : 0.2), segs = low ? 5 : f < 0.7 ? 4 : 3, load = snow * R.range(0.5, 1.2);
      const P = branchPath(axis(by), az, L, { rise: lerp(0.12, 0.95, f ** 1.3), sag: tier ? lerp(0.78, 0.55, f) * lerp(0.75, 1, Math.min(1, load)) * R.range(0.85, 1.12) : R.range(0.86, 1.02), tip: lerp(0.17, 0.1, f), veer: R.range(-0.14, 0.14), floor: 0.03 }, segs), g = R.range(0.88, 1.12);
      const width = Math.min(L * lerp(0.62, 0.8, f), 0.98) * R.range(0.92, 1.12), droop = R.range(0.3, 0.6);
      foliage(N, P, width, R, { spray: L < 0.75 * k + 0.1 ? 'sprayC' : R() < 0.5 ? 'sprayA' : 'sprayB', fringe: f > 0.86 ? 0 : low ? 4 : 3, segs, droop, dark: lerp(0.3, 0.55, f), tint: [g * R.range(0.92, 1.08), g, g * R.range(0.94, 1.08)], fringeH: Math.min(0.32, L * 0.2 + 0.06) });
      if (low) tube(W, [0, 0.3, 0.62, 0.92].map((t) => P.at(t).addScaledVector(UP, -0.012)), [0.026, 0.018, 0.011, 0.004].map((q) => q * k), 4, { wrap: 1, col: () => [0.75, 0.72, 0.7] });
      if (load > 0.12) {
        const half = width * 0.5 * lerp(0.4, 0.66, Math.min(1, load)) * (tier ? 1 : 0.8), thick = (0.05 + 0.065 * Math.min(L, 1.4)) * load, sg = low ? 8 : f < 0.7 ? 5 : 4, ac = low ? 5 : f < 0.4 ? 4 : 3, t0 = R.range(0.08, 0.22) + (low ? 0.12 : 0), t1 = R.range(0.86, 0.98);
        if (low || (R() < 0.3 && f < 0.6)) { const m = R.range(0.42, 0.62), b = low ? 4 : 3; pillow(S, P, t0, m + 0.02, half * 0.9, thick, droop, R, b, ac); pillow(S, P, m - 0.02, t1, half, thick * R.range(0.75, 1.1), droop, R, b, ac); } else pillow(S, P, t0, t1, half, thick, droop, R, sg, ac);
      }
      if (!tier) skirt += L * 0.9 / n;
      if (R() < (f > 0.5 && f < 0.9 ? 0.2 : 0.035)) cone(W, P.at(R.range(0.72, 0.9)).addScaledVector(P.side, R.range(-0.1, 0.1)), R.range(0.1, 0.14) * lerp(0.55, 1, k));
    }
    // Short dark growth close to the trunk, so that it does not show between the branches
    if (tier && f < 0.9) { const c = cell('fringe'), m = 6, u0 = R() * 0.5, a = [], b = [], o = axis(y), rb = Math.min(0.5, R1 * 0.36), g = lerp(0.3, 0.5, f); for (let i = 0; i <= m; i++) { const t = turn + (i / m) * TAU, d = v(Math.cos(t), 0.4, Math.sin(t)).normalize(), u = lerp(c.u0, c.u1, u0 + (i / m) * 0.5), j = 0.8 + 0.4 * noise2(i % m, y * 9); a.push(put(N, v(o.x + d.x * r * 0.5, y + gap * 0.5, o.z + d.z * r * 0.5), d, u, c.v0, [g, g, g])); b.push(put(N, v(o.x + d.x * rb * j, y - gap * 0.62 * j, o.z + d.z * rb * j), d, u, c.v1, [g * 1.5, g * 1.5, g * 1.5])); } sew(N, b, a); }
    turn += 2.4; tier++; y += gap * R.range(0.9, 1.1);
  }
  // The leading shoot, with a last dab of snow
  for (let i = 0; i < 4; i++) foliage(N, branchPath(axis(h * 0.93 + i * 0.05 * k), turn + i * 1.7, 0.3 * k, { rise: 1.5, sag: 0.3, tip: 0 }, 2), 0.2 * k, R, { spray: 'sprayC', segs: 2, droop: 0.4, dark: 0.7, tint: [1, 1, 1] });
  if (snow > 0.1) dollop(S, axis(h * 0.985), 0.07 * k, 0.12 * k * Math.min(1, snow), R, 6, 3);
  // Dry twigs in the den
  for (let i = 0; i < 7; i++) { const P = branchPath(axis(R.range(0.5, 1.0) * k), i * 2.4 + R(), R.range(0.3, 0.8) * k, { rise: 0.05, sag: 0.45, tip: 0.25, veer: R.range(-0.3, 0.3) }, 3), c = () => [0.95, 0.95, 0.98]; tube(W, P.pts, [0.011, 0.008, 0.005, 0.0015].map((q) => q * k), 3, { wrap: 0.5, col: c }); for (const e of [-1, 1]) { const a = P.at(R.range(0.35, 0.7)); tube(W, [a, a.clone().addScaledVector(P.side, e * R.range(0.1, 0.22) * k).addScaledVector(P.out, 0.1 * k).add(v(0, R.range(-0.08, 0.03) * k, 0))], [0.005 * k, 0.0012 * k], 3, { wrap: 0.5, col: c }); } }
  return { wood: geom(W), needles: geom(N), snow: geom(S, { color: false, normals: true }), r, top: h, skirt };
}

/** Swiss stone pine: thick, bent, round-headed, with needles in brushes. Some lean, some have a dead silver top. */
export function pine(seed, { h = 7, snow = 1, lean, dead } = {}) {
  const R = rng(seed * 6007 + 5), W = bag(), N = bag(), S = bag(), r = 0.034 * h * R.range(0.92, 1.12), la = R() * TAU, k = h / 7;
  lean ??= R() < 0.45 ? R.range(0.12, 0.3) : R.range(0.02, 0.07); dead ??= R() < 0.4;
  const live = dead ? 0.55 : 0.93, b1 = R() * TAU, b2 = R() * TAU, bend = h * 0.035;
  // The trunk leans, then straightens towards the light
  const axis = (y) => { const f = y / h, l = lean * h * (f - 0.42 * f * f) * 1.2; return v(Math.cos(la) * l + (Math.sin(f * 7 + b1) - Math.sin(b1)) * bend, y, Math.sin(la) * l + (Math.sin(f * 6 + b2) - Math.sin(b2)) * bend); };
  const ys = [-0.06, 0, 0.012, 0.035, 0.09, 0.18, 0.28, 0.38, 0.48, 0.58, 0.68, 0.78, 0.88, 0.97].map((f) => f * h), grey = (y) => (dead ? smooth(live - 0.1, live + 0.03, y / h) : 0);
  tube(W, ys.map(axis), ys.map((y, i) => (i < 2 ? r * 1.8 : r * Math.max(0.09, (1 - y / h) ** (dead ? 0.6 : 0.75)) * (1 + 0.6 * Math.exp((-y * 7) / k)))), 10, { lump: 0.6, seed: seed % 89, wrap: 3, col: (t) => { const g = grey(ys[Math.round(t * (ys.length - 1))]); return [lerp(0.95, 1.6, g), lerp(0.9, 1.85, g), lerp(0.88, 2.1, g)]; } });
  if (dead) for (let i = 0; i < 8; i++) { const y = lerp(live + 0.06, 0.94, i / 7) * h, P = branchPath(axis(y), i * 2.4 + la, R.range(0.5, 1.05) * k * (1.2 - i * 0.1), { rise: R.range(-0.1, 0.5), sag: 0.3, tip: 0.5, veer: R.range(-0.4, 0.4) }, 3); tube(W, P.pts, [0.035, 0.024, 0.014, 0.004].map((q) => q * k), 4, { wrap: 1, long: 0.3, col: () => [1.6, 1.85, 2.1] }); if (snow > 0.2) pillow(S, P, 0.05, 0.6, 0.045 * k, 0.04 * k * snow, 0.2, R, 3, 3); }
  const clump = (c, size, out, heaps = 3) => {
    const g = R.range(0.86, 1.12), n = 5, base = c.clone().addScaledVector(UP, -size * 0.22), m = v(), nn = v();
    for (let i = 0; i < n; i++) {
      // Each brush is a leaf-shaped cupped card that starts at the branch and curls up and outwards
      const a = (i / n) * TAU + R.range(-0.4, 0.4), el = i === 0 ? 1.2 : R.range(0.15, 0.95), d = v(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)).addScaledVector(out, 0.45).normalize(), s = v().crossVectors(d, UP).normalize(), u = v().crossVectors(s, d), cc = cell(R() < 0.5 ? 'brushA' : 'brushB'), L = size * R.range(0.95, 1.25), wd = L * 0.98, cup = R.range(0.2, 0.42); let prev = null;
      for (let j = 0; j <= 2; j++) { const t = j / 2, row = []; for (const x of [-1, 0, 1]) { m.copy(base).addScaledVector(d, L * t).addScaledVector(u, L * (0.26 * t * t - 0.12 * t) + (x ? cup * wd * 0.5 * (0.4 + 0.6 * t) : 0)).addScaledVector(s, x * wd * 0.5); nn.copy(m).sub(base).normalize().addScaledVector(UP, 0.7).addScaledVector(out, 0.35).normalize(); const q = g * lerp(0.34, 1.05, t); row.push(put(N, m, nn, x < 0 ? cc.u0 : x > 0 ? cc.u1 : (cc.u0 + cc.u1) / 2, lerp(cc.v1, cc.v0, t), [q * 0.98, q, q * 1.05])); } if (prev) sew(N, row, prev); prev = row; }
    }
    if (snow > 0.1) for (let i = 0, a = R() * TAU; i < heaps; i++, a += TAU / 3 + R.range(-0.5, 0.5)) { const d = i ? size * R.range(0.26, 0.46) : size * 0.1; dollop(S, c.clone().add(v(Math.cos(a) * d, size * (i ? R.range(0.02, 0.16) : 0.17), Math.sin(a) * d)).addScaledVector(out, size * 0.18), size * R.range(0.3, 0.46) * (i ? 1 : 1.2), size * R.range(0.17, 0.28) * Math.min(1.2, snow), R, i ? 5 : 7, 2); }
  };
  const count = 25, f0 = R.range(0.2, 0.27), Rm = 0.275 * h * R.range(0.92, 1.08); let skirt = 0;
  for (let i = 0; i < count; i++) {
    const s = i / (count - 1), f = lerp(f0, live, s ** 0.92), az = i * 2.4 + R.range(-0.35, 0.35) + b1, L = Rm * Math.sqrt(Math.max(0.03, 1 - ((s - 0.3) / 0.78) ** 2)) * R.range(0.76, 1.14), P = branchPath(axis(f * h), az, L, { rise: lerp(0.05, 0.7, s), sag: lerp(0.42, 0.2, s), tip: 0.34, veer: R.range(-0.3, 0.3) }, 4), rb = r * lerp(0.36, 0.16, s);
    tube(W, P.pts, [1, 0.8, 0.62, 0.42, 0.18].map((q) => q * rb), 5, { wrap: 1, col: () => [0.86, 0.8, 0.76] }); if (snow > 0.1 && s < 0.75) pillow(S, P, 0.1, 0.62, rb * 1.7, rb * 1.5 * Math.min(1, snow), 0.35, R, 3, 4);
    const size = 0.6 * k * R.range(0.88, 1.15); clump(P.at(0.97), size, P.out);
    for (const [t, side] of L > 0.9 * k ? [[0.62, 1], [0.7, -1]] : [[0.5, i % 2 ? 1 : -1]]) { const a = P.at(t * 0.8), b = P.at(t).addScaledVector(P.side, side * L * R.range(0.24, 0.38)).addScaledVector(UP, 0.1 * k); if (L > 0.7 * k) tube(W, [a, a.clone().lerp(b, 0.5).addScaledVector(UP, -0.02), b], [rb * 0.5, rb * 0.36, rb * 0.15], 4, { wrap: 1, col: () => [0.86, 0.8, 0.76] }); clump(b, size * R.range(0.8, 1), P.out.clone().addScaledVector(P.side, side * 0.6).normalize(), 2); }
    if (i < 5) skirt += L / 5;
  }
  if (!dead) for (let i = 0; i < 3; i++) clump(axis(h * (0.86 + i * 0.045)).add(v(R.range(-0.2, 0.2), 0, R.range(-0.2, 0.2))), 0.5 * k, v(R.range(-0.3, 0.3), 0.2, R.range(-0.3, 0.3)));
  return { wood: geom(W), needles: geom(N), snow: geom(S, { color: false, normals: true }), r, top: h, skirt };
}

/** Distant tree, 8 m tall: ragged tiers, white above and dark at the rim. */
export function farTree() {
  const o = bag(), R = rng(5), T = 5, white = [0.9, 0.94, 1], mid = [0.62, 0.66, 0.7], shade = [0.16, 0.18, 0.2], green = [0.03, 0.055, 0.04], q = v(), m = v();
  for (let i = 0; i < T; i++) {
    const f = i / T, n = i === T - 1 ? 5 : 8, y1 = lerp(2.9, 8, ((i + 1) / T) ** 0.94), y0 = lerp(0.3, 6.5, f ** 0.94), r = lerp(1.32, 0.4, f ** 0.9), turn = R() * TAU, apex = put(o, v(0, y1, 0), UP, 0.5, 1, i === T - 1 ? white : shade), a = [], b = [];
    // Every other point of the rim sticks out and hangs down, like a branch
    for (let j = 0; j < n; j++) { const t = turn + ((j + R.range(-0.2, 0.2)) / n) * TAU, far = n < 8 || j % 2 ? 1 : 0, rr = r * (far ? R.range(0.95, 1.25) : R.range(0.52, 0.68)), y = y0 + (far ? R.range(-0.28, 0.1) : R.range(0.15, 0.45)) * (1 - f * 0.5); m.set(Math.cos(t), 0.75, Math.sin(t)).normalize(); a.push(put(o, q.set(Math.cos(t) * rr * 0.6, lerp(y1, y, 0.5), Math.sin(t) * rr * 0.6), m, j / n, 0.4, mid)); m.y = 0.3; b.push(put(o, q.set(Math.cos(t) * rr, y, Math.sin(t) * rr), m.normalize(), j / n, 0, green)); }
    a.push(a[0]); b.push(b[0]); sew(o, b, a); for (let j = 0; j < n; j++) o.idx.push(apex, a[j + 1], a[j]);
  }
  const g = [0, 1, 2].map((j) => { const t = (j / 3) * TAU, d = v(Math.cos(t), 0, Math.sin(t)); return put(o, v(d.x * 0.2, 0.9, d.z * 0.2), d, 0, 1, green); }), foot = put(o, v(0, -0.9, 0), UP, 0, 0, green); for (let j = 0; j < 3; j++) o.idx.push(foot, g[j], g[(j + 1) % 3]);
  return geom(o);
}

// ---- Materials ----

/** Wood, needles and snow of a tree all move together, or the snow would come off its branch. Nothing below 0.8 m moves, so boulders may share the snow. `flutter` is extra for needles. */
const sway = (flutter = 0) => `
  #ifdef USE_INSTANCING
    mat4 natM = modelMatrix * instanceMatrix;
  #else
    mat4 natM = modelMatrix;
  #endif
  vEdge = uv.y; vWP = (natM * vec4(position, 1.)).xyz; vWN = normalize(mat3(natM) * normal);
  #ifdef NAT_SWAY
  { float hgt = max(position.y - .8, 0.); vec2 w = windAt(natM[3].xz + position.xz*.6) * uWind;
    transformed.xz += w * hgt * .006; transformed.y += sin(uTime*1.7 + position.x*2.3 + position.z*1.7) * uWind * min(hgt, 3.) * .0011;
    ${flutter ? `transformed += vec3(sin(uTime*5.3 + position.y*9. + position.x*7.), cos(uTime*4.1 + position.z*8.), sin(uTime*4.7 + position.x*9.)) * ${flutter.toFixed(4)} * uWind * smoothstep(.2, 1.4, length(position.xz)); ` : ''} }
  #endif`;
const wind = { value: 1 }, HEAD = 'varying vec3 vWP; varying vec3 vWN; varying float vEdge;\n';
const natural = (m, key, { flutter, moves, uniforms, fragHead = '', ...rest }) => { if (moves) m.defines = { ...m.defines, NAT_SWAY: 1 }; return patch(m, { key: 'nat-' + key + !!moves, uniforms: { uTime: shared.uTime, uSun: shared.uSun, uNoise: shared.uNoise, uWind: wind, ...uniforms }, vertHead: `uniform float uWind; ${HEAD}${GLSL_WIND}`, vert: { begin_vertex: sway(flutter) }, fragHead: `${HEAD} uniform sampler2D uNoise; uniform vec3 uSun; ${GLSL_BUMP}\n${fragHead}`, ...rest }); };

/** Light on snow: it soaks in and comes out blue a little further round, glows at thin edges against the sun, and glitters close up. */
const SNOW_LIGHT = /* glsl */`
#if NUM_DIR_LIGHTS > 0
{
  vec3 sL = directionalLights[0].direction, sC = directionalLights[0].color, sV = normalize(vViewPosition);
  float sh = dot(directLight.color, vec3(1.)) / max(dot(sC, vec3(1.)), 1e-4), nl = dot(normal, sL), dist = length(vViewPosition);
  float soak = max(0., (nl + .5) / 1.5) - max(0., nl);
  reflectedLight.directDiffuse += sC * soak * mix(.22, .85, sh) * vec3(.42,.60,.92) * diffuseColor.rgb * RECIPROCAL_PI;
  float back = pow(max(dot(-sV, sL), 0.), 4.), rim = pow(1. - clamp(dot(normal, sV), 0., 1.), 2.);
  reflectedLight.directDiffuse += sC * back * rim * mix(.10, 1., sh) * vec3(1.,.84,.66) * .16;
  if (dist < 14. && sh > .05) {
    vec3 hw = inverseTransformDirection(normalize(sL + sV), viewMatrix), gp = vWP * 300. / exp2(floor(log2(max(dist, .6)) + .5)), id = floor(gp);
    vec3 r = fract(sin(vec3(dot(id, vec3(12.9898,78.233,37.719)), dot(id, vec3(39.346,11.135,83.155)), dot(id, vec3(73.156,52.235,9.151)))) * 43758.5453);
    float dotR = length(fract(gp) - .5 - (r - .5) * .4), s = smoothstep(.9935, .9995, dot(normalize(r - .5), hw)) * smoothstep(.42, .18, dotR);
    reflectedLight.directSpecular += sC * s * sh * max(nl, 0.) * 2.2 * smoothstep(14., 5., dist);
  }
}
#endif`;

/** Fresh snow. With `moves` it sways along with a tree; leave it out for rocks and the ground. */
export function snowMaterial(env, { moves = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xf3f7ff, roughness: 0.82, ...(moves ? { side: THREE.DoubleSide, alphaTest: 0.5, alphaToCoverage: true } : {}) }); if (env) m.envMap = env;
  return natural(m, 'snow', { moves,
    frag: {
      color_fragment: `
        vec3 sw = pow(abs(vWN), vec3(3.)); sw /= sw.x+sw.y+sw.z; vec4 sA = texture2D(uNoise, vWP.xz*.55 + vWP.y*vec2(.23,.31)), sB = texture2D(uNoise, vWP.zy*1.7)*sw.x + texture2D(uNoise, vWP.xz*1.7)*sw.y + texture2D(uNoise, vWP.xy*1.7)*sw.z;
        diffuseColor.rgb *= .93 + sA.g*.07 + sB.a*.03;
        #ifdef NAT_SWAY
          diffuseColor.a = .5 + vEdge*1.5 - .8*smoothstep(.32,.68, sB.g); if (!gl_FrontFacing) diffuseColor.rgb *= vec3(.40,.50,.66);
        #endif`,
      normal_fragment_maps: `normal = bumpN(-vViewPosition, normal, sA.g*.035 + sB.g*${moves ? '.03' : '.013'});`,
      lights_fragment_end: SNOW_LIGHT,
    } });
}

/** Granite: pale and speckled, with cracks, yellow-green map lichen and grains of snow on its ledges. */
export function graniteMaterial(env) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, vertexColors: true }); if (env) m.envMap = env;
  return natural(m, 'granite', {
    fragHead: 'vec4 gTri(vec3 p, vec3 w){ return texture2D(uNoise, p.zy)*w.x + texture2D(uNoise, p.xz)*w.y + texture2D(uNoise, p.xy)*w.z; }',
    frag: {
      color_fragment: `
        vec3 gw = pow(abs(normalize(vWN)), vec3(4.)); gw /= gw.x+gw.y+gw.z;
        vec4 gA = gTri(vWP*.31, gw), gB = gTri(vWP*1.45, gw), gC = gTri(vWP*6.1, gw);
        float crack = smoothstep(.036, .008, abs(gA.g-.5)) * smoothstep(.42,.6,gB.r), pit = smoothstep(.36,.24,gB.g);
        vec3 gr = mix(vec3(.23,.235,.25), vec3(.40,.385,.37), smoothstep(.35,.65,gA.r)) * (.74 + gB.g*.5);
        gr = mix(gr, vec3(.58,.56,.55), smoothstep(.62,.8,gC.b)*.5); gr = mix(gr, vec3(.05,.05,.055), smoothstep(.30,.16,gC.b)*.62); gr *= (1.-pit*.3)*(1.-crack*.6);
        gr *= mix(1., .62, smoothstep(.48,.66, texture2D(uNoise, vec2((vWP.x+vWP.z)*.42, vWP.y*.05)).g) * (1.-gw.y));
        float li = smoothstep(.565,.61, gB.r*.72+gC.r*.28)*smoothstep(.40,.60,gA.r); gr = mix(gr, vec3(.27,.29,.11)*(.45+gC.g*1.1), li*.7); gr = mix(gr, vec3(.36,.17,.06), smoothstep(.64,.70,gB.g*.7+gC.g*.3)*.55);
        // Snow lies on ledges and is blown up against the foot
        float gn = max(smoothstep(.46,.80, vWN.y*.74 + (gB.g-.5)*1.0 + (gC.g-.5)*.4), smoothstep(.03,-.03, vEdge - .09 - (gA.g-.5)*.7 - (gB.g-.5)*.45 - (gC.g-.5)*.12)); gr = mix(gr, vec3(.86,.91,.98), gn*.95);
        diffuseColor.rgb *= gr; float gH = gA.g*.5 + gB.g*.34 + gC.g*.10 - crack*.12 - pit*.05;`,
      normal_fragment_maps: 'normal = bumpN(-vViewPosition, normal, gH*mix(.055,.02,gn));',
    } });
}

/** Everything a tree needs, and `rock` for the boulders. `wind.value` (1 = breeze) can be raised in a storm. */
export function treeMaterials(env) {
  const std = (o) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, ...o }); if (env) m.envMap = env; return m; };
  const wood = natural(std({ ...barkTextures(), roughness: 0.96 }), 'wood', { moves: true, frag: {
    // Driven snow sticks to one side of the trunk, above the den
    color_fragment: 'float wN = texture2D(uNoise, vec2(vWP.x - vWP.z, vWP.y*.6)*.9).g, wS = smoothstep(.78,.90, dot(vWN, vec3(.62,.25,-.74))*.5 + wN*.75) * smoothstep(1.1,1.7, vEdge); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.82,.87,.95), wS*.85);',
    normal_fragment_maps: 'normal = normalize(mix(normal, nonPerturbedNormal, wS*.8));',
  } });
  const needles = natural(std({ map: needleTexture(), alphaTest: CUT, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.72, envMapIntensity: 0.8 }), 'needles', { moves: true, flutter: 0.0035,
    fragReplace: { normal_fragment_begin: FOLIAGE_NORMAL },
    frag: {
      // Sprays are green below and dusted with snow above
      color_fragment: `float spr = step(vMapUv.y, .4375), face = gl_FrontFacing ? 1. : 0., nF = texture2D(uNoise, vWP.xz*1.3 + vWP.y*.4).g*.6 + texture2D(uNoise, vWP.xz*6.).g*.4;
        diffuseColor.rgb *= mix(1., mix(.55, 1., face), spr);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.84,.90,.98), smoothstep(.51,.64,nF) * mix(.12, .66*face, spr));`,
      lights_fragment_end: translucency(1.5),
    } });
  const far = natural(std({ side: THREE.DoubleSide, roughness: 0.95 }), 'far', { fragReplace: { normal_fragment_begin: FOLIAGE_NORMAL },
    // The pattern of snow sticks to each tree and starts somewhere else on every one
    vert: { begin_vertex: sway() + '\n vWN = normal; vWP = position + dot(natM[3].xyz, vec3(3.17,7.71,5.39));' },
    frag: {
    color_fragment: 'float fN = mix(texture2D(uNoise, vWP.xy*vec2(.06,.13)).g, texture2D(uNoise, vWP.zy*vec2(.06,.13)).g, smoothstep(.3,.7, abs(vWN.x))), fS = smoothstep(.26,.54, vColor.r + (fN-.5)*1.35); diffuseColor.rgb = gl_FrontFacing ? mix(vec3(.021,.042,.035), vec3(.86,.91,1.), fS) : vec3(.016,.03,.022);',
  } });
  return { wood, needles, snow: snowMaterial(env, { moves: true }), far, rock: graniteMaterial(env), wind };
}

/** Clear, bluish ice. Shows the sky bent through it instead of the costly real refraction. */
export function iceMaterial(env) {
  const m = new THREE.MeshStandardMaterial({ color: 0xbfe2f2, roughness: 0.08, transparent: true, envMapIntensity: 1.25 }); if (env) m.envMap = env;
  return natural(m, 'ice', {
    frag: { normal_fragment_maps: 'float iN = texture2D(uNoise, vWP.xz*3.1 + vWP.y*vec2(1.1,1.7)).g; normal = bumpN(-vViewPosition, normal, iN*.006);' },
    fragReplace: { opaque_fragment: `
      { vec3 iV = normalize(vViewPosition); float nv = clamp(dot(normal, iV), 0., 1.), edge = pow(1.-nv, 1.7), milk = smoothstep(.45,.75,iN)*nv*nv; vec3 thru = vec3(.55,.70,.85);
        #ifdef ENVMAP_TYPE_CUBE_UV
          thru = textureCubeUV(envMap, envMapRotation * inverseTransformDirection(refract(-iV, normal, .763), viewMatrix), .22).rgb * envMapIntensity;
        #endif
        vec3 body = thru * mix(vec3(.80,.95,1.02), vec3(.42,.70,.90), edge) + totalDiffuse * (.10 + milk*.75), spec = totalSpecular;
        #if NUM_DIR_LIGHTS > 0
          body += directionalLights[0].color * pow(max(dot(-iV, directionalLights[0].direction), 0.), 6.) * vec3(.8,.95,1.) * .22 * (.4 + edge);
        #endif
        float a = clamp(.34 + edge*.60 + milk*.4, 0., .96), s = max(spec.r, max(spec.g, spec.b)); a = max(a, min(1., s*.8)); diffuseColor.a = a; outgoingLight = body + spec / max(a, .3); }
      #include <opaque_fragment>` },
  });
}

// ---- Rocks, drifts and ice ----

/** Rounded granite boulder about 1 m across with a flat-topped cap of snow. `stand` is the height of the snow in the middle, `flat` how far out it stays level. */
export function boulder(seed) {
  const R = rng(seed * 4421 + 3), planes = [[v(R.range(-0.09, 0.09), 1, R.range(-0.09, 0.09)).normalize(), R.range(0.3, 0.36)], [v(0, -1, 0), 0.34]], cy = 0.25, sd = R() * 50;
  for (let i = 0, a = R() * TAU; i < 9; i++, a += TAU / 7 + R.range(-0.35, 0.35)) planes.push([v(Math.cos(a), i < 6 ? R.range(-0.2, 0.35) : R.range(0.5, 1.0), Math.sin(a)).normalize(), R.range(0.38, 0.54)]);
  // Smooth minimum of the distances to a few planes: flat faces with rounded edges
  const reach = (d) => { let s = 0; for (const [n, k] of planes) s += Math.max(0, d.dot(n) / k) ** 13; return s ** (-1 / 13) * (1 + (noise2(d.x * 1.9 + sd, d.y * 1.9 + d.z * 1.4 + sd) - 0.5) * 0.16 + (noise2(d.z * 4.3 + sd, d.x * 4.1 - d.y * 3.7 + sd) - 0.5) * 0.06); };
  const on = (d) => v(0, cy, 0).addScaledVector(d, reach(d));
  let g = new THREE.BoxGeometry(2, 2, 2, 9, 7, 9); const p = g.attributes.position, d = v();
  for (let i = 0; i < p.count; i++) { d.fromBufferAttribute(p, i); d.set(Math.tan(d.x * 0.785), Math.tan(d.y * 0.785), Math.tan(d.z * 0.785)).normalize(); const q = on(d); p.setXYZ(i, q.x, q.y, q.z); }
  g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-4); g.computeVertexNormals(); const n = g.attributes.position.count, uv = new Float32Array(n * 2), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const x = g.attributes.position.getX(i), y = g.attributes.position.getY(i), z = g.attributes.position.getZ(i), k = lerp(0.55, 1, smooth(-0.05, 0.3, y)); uv[i * 2] = x + z * 0.3; uv[i * 2 + 1] = y; col.fill(k, i * 3, i * 3 + 3); }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  // The cap reaches as far as the rock is not too steep, with a fat rolled edge
  const o = bag(), S = 28, rings = [0, 0.22, 0.44, 0.62, 0.77, 0.88, 0.95, 0.99, 1], thick = R.range(0.13, 0.18), dir = (th, a) => v(Math.sin(th) * Math.cos(a), Math.cos(th), Math.sin(th) * Math.sin(a));
  let edge = Array.from({ length: S }, (_, i) => { const a = (i / S) * TAU; let t = 0.5; while (t < 1.35) { const A = on(dir(t, a)), B = on(dir(t + 0.05, a)); if ((A.y - B.y) / (Math.hypot(B.x, B.z) - Math.hypot(A.x, A.z) + 1e-4) > 1.05 || B.x * B.x + B.z * B.z < A.x * A.x + A.z * A.z) break; t += 0.05; } return t + (noise2(Math.cos(a) * 2 + sd, Math.sin(a) * 2 + sd) - 0.5) * 0.62; });
  for (let k = 0; k < 2; k++) edge = edge.map((t, i) => (edge[(i + S - 1) % S] + t * 2 + edge[(i + 1) % S]) / 4);
  const mid = on(UP).y, z = v(0, 1, 0); let prev = null, flat = 0;
  rings.forEach((s, j) => {
    const row = []; for (let i = 0; i < S; i++) {
      const a = (i / S) * TAU, q = on(dir(edge[i] * s, a)), lift = thick * (1 - s ** 4) ** 0.6 * (0.72 + 0.56 * noise2(q.x * 3 + sd, q.z * 3 + sd)), puff = 1 + 0.10 * Math.sin(clamp((s - 0.4) / 0.6) * Math.PI) ** 1.5 * (s > 0.99 ? 0 : 1);
      q.y = lerp(q.y, Math.max(q.y, mid - 0.02), 0.45 * (1 - s ** 4)) + (j === rings.length - 1 ? -0.012 : lift); q.x *= puff; q.z *= puff; if (j === 4) flat += Math.hypot(q.x, q.z) / S; row.push(j || !i ? put(o, q, z, q.x, 1) : row[0]);
    }
    row.push(row[0]); if (prev) { if (j === 1) for (let i = 0; i < S; i++) o.idx.push(prev[0], row[i + 1], row[i]); else sew(o, row, prev); } prev = row;
  });
  return { rock: g, snow: geom(o, { color: false, normals: true }), stand: o.pos[1], flat };
}

/** Icicle hanging from the origin, about half a metre long. */
export function icicle(seed) {
  const R = rng(seed * 331 + 7), o = bag(), L = R.range(0.4, 0.6), n = 18, S = 8, r0 = L * R.range(0.062, 0.085), bx = R.range(-1, 1) * 0.018, bz = R.range(-1, 1) * 0.018, sd = R() * 50, f1 = R.range(34, 48), z = v(); let prev = null;
  for (let j = 0; j <= n; j++) {
    const t = (j / n) ** 1.12, y = 0.012 - (L + 0.012) * t, w = r0 * ((1 - t) ** 0.72 * 0.8 + 0.36 * Math.exp(-t * 13) + 0.085 * (1 - t ** 14)) * (1 + smooth(0, 0.2, t) * (0.10 * Math.sin(t * f1 + sd) * (1 - t * 0.5) + (noise2(t * 9 + sd, 2) - 0.5) * 0.42)), row = [];
    const cx = bx * Math.sin(t * 5 + sd) * t * 1.4, cz = bz * Math.cos(t * 4 + sd) * t * 1.4;
    for (let i = 0; i < S; i++) { const a = (i / S) * TAU, q = w * (1 + (noise2(Math.cos(a) * 1.1 + sd, Math.sin(a) * 1.1 + t * 0.9 + sd) - 0.5) * 0.6); row.push(put(o, v(cx + Math.cos(a) * q, j === n ? y - 0.002 : y, cz + Math.sin(a) * q), z, i / S, t)); }
    row.push(row[0]); if (prev) sew(o, row, prev); else for (let i = 1; i < S - 1; i++) o.idx.push(row[0], row[i + 1], row[i]); prev = row;
  }
  const tip = put(o, v(bx * Math.sin(5 + sd) * 1.4, -L - r0 * 0.12, bz * Math.cos(4 + sd) * 1.4), z, 0, 1); for (let i = 0; i < S; i++) o.idx.push(tip, prev[i], prev[i + 1]);
  return geom(o, { color: false, normals: true });
}

/** Wind-blown snow, about 1 x 0.3 x 1 m: a long gentle slope up from -x to a curved crest, and a steeper one down to +x. Flat at the rim. */
export function drift(seed) {
  const R = rng(seed * 577 + 11), o = bag(), S = 32, rings = [0, 0.1, 0.22, 0.35, 0.48, 0.61, 0.74, 0.86, 0.95, 1, 1.04], a1 = R() * TAU, a2 = R() * TAU, sd = R() * 50, H = 0.29 * R.range(0.9, 1.1), z = v(0, 1, 0), rim = [], q = v(); let prev = null;
  for (const s of rings) {
    const row = []; for (let i = 0; i < S; i++) {
      // Every point lies between the crest line and the outline
      const a = (i / S) * TAU, rad = 0.52 * (1 + 0.1 * Math.sin(2 * a + a1) + 0.06 * Math.sin(3 * a + a2)), c = Math.sin(a), e = clamp(1 - s), b = e * e * (3 - 2 * e), cz = c * 0.24, x = lerp(0.17 - cz * cz * 2.6, Math.cos(a) * rad, s), zz = lerp(cz, c * rad, s);
      const y = s > 1 ? -0.02 : H * b * (1 - 0.42 * c * c * e) * (0.86 + 0.28 * noise2(x * 3 + sd, zz * 3 + sd)) + Math.sin(x * 26 + noise2(x * 5 + sd, zz * 5) * 6) * 0.0035 * smooth(0, 0.3, e); row.push(put(o, q.set(x, y, zz), z, x, 1));
    }
    row.push(row[0]); if (prev) sew(o, row, prev); prev = row; if (s >= 0.95) rim.push([s, row]);
  }
  const g = geom(o, { color: false, normals: true }), n = g.attributes.normal, set = (i, k) => { q.fromBufferAttribute(n, i).lerp(UP, k).normalize(); n.setXYZ(i, q.x, q.y, q.z); };
  for (let i = 0; i < S; i++) set(i, 0.8); for (const [s, row] of rim) for (const i of row.slice(0, S)) set(i, s < 1 ? 0.5 : 1);
  return g;
}

/** Splinter of broken ice, 3 to 5 cm, with sharp faces. */
export function iceShard(seed) {
  const R = rng(seed * 97 + 29), n = 5, L = R.range(0.018, 0.028), top = [], bot = [];
  for (let i = 0; i < n; i++) { const a = ((i + R.range(-0.3, 0.3)) / n) * TAU, r = R.range(0.007, 0.013); top.push(v(Math.cos(a) * r * 0.8, L * R.range(0.5, 1.1), Math.sin(a) * r * 0.6)); bot.push(v(Math.cos(a) * r, -L * R.range(0.4, 1), Math.sin(a) * r * 0.75)); }
  const pos = [], tri = (...t) => t.forEach((p) => pos.push(p.x, p.y, p.z)); for (let i = 0; i < n; i++) { const k = (i + 1) % n; tri(bot[i], top[i], top[k]); tri(bot[i], top[k], bot[k]); } for (let i = 1; i < n - 1; i++) { tri(top[0], top[i + 1], top[i]); tri(bot[0], bot[i], bot[i + 1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2)); g.computeVertexNormals(); return g;
}
